-- M4 telephony, step 1: owners and admins talk to their assistant by voice
-- from the browser ("Probni poziv"). A separate voice worker (voice/, run on
-- LiveKit) handles the audio. It has no database access: it reaches the
-- application through two secret-protected endpoints, which use the
-- functions below.
--
-- A voice session is created by an editor, can be opened by the worker once
-- within 10 minutes, and is finished once, which stores the transcript as a
-- conversation with channel 'test_call' (retention, export and deletion as
-- for every conversation). Sessions hold no personal data.

ALTER TABLE app.conversations DROP CONSTRAINT conversations_channel_check;
ALTER TABLE app.conversations ADD CONSTRAINT conversations_channel_check CHECK (channel IN ('call', 'message', 'test', 'web', 'test_call'));

CREATE TABLE app.voice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations (id) ON DELETE CASCADE,
  created_by uuid REFERENCES app.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  opened_at timestamptz,
  finished_at timestamptz,
  conversation_id uuid REFERENCES app.conversations (id) ON DELETE SET NULL
);
CREATE INDEX voice_sessions_org_idx ON app.voice_sessions (organization_id, created_at DESC);
-- No direct access for the runtime: only the functions below.
ALTER TABLE app.voice_sessions ENABLE ROW LEVEL SECURITY;

-- An owner or admin starts a test call in the current organization.
CREATE FUNCTION app.start_voice_session() RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid := app.require_editor();
    created uuid;
  BEGIN
    INSERT INTO app.voice_sessions (organization_id, created_by, expires_at)
      VALUES (org, app.current_user_id(), clock_timestamp() + interval '10 minutes')
      RETURNING id INTO created;
    RETURN created;
  END
  $$;

-- The worker opens a session once, before it expires, and gets what the
-- assistant needs: the firm's settings and knowledge. No row otherwise.
CREATE FUNCTION app.open_voice_session(session uuid)
  RETURNS TABLE (organization_id uuid, config jsonb, config_updated_at timestamptz, knowledge jsonb)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid;
  BEGIN
    UPDATE app.voice_sessions SET opened_at = clock_timestamp()
      WHERE id = session AND opened_at IS NULL AND finished_at IS NULL AND expires_at > clock_timestamp()
      RETURNING voice_sessions.organization_id INTO org;
    IF org IS NULL THEN
      RETURN;
    END IF;
    RETURN QUERY
      SELECT org, c.config, c.updated_at,
        coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'question', k.question, 'answer', k.answer) ORDER BY k.created_at, k.id)
          FROM app.knowledge_entries k WHERE k.organization_id = org), '[]'::jsonb)
      FROM (SELECT org AS id) o LEFT JOIN app.assistant_configs c ON c.organization_id = o.id;
  END
  $$;

-- The worker finishes an opened session once, within an hour of opening, with
-- the transcript ([{speaker: 'customer' | 'assistant', body}], at most 200).
-- Returns the new conversation's id, or null when nothing was said.
CREATE FUNCTION app.finish_voice_session(session uuid, messages jsonb) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    found_session app.voice_sessions%ROWTYPE;
    conversation uuid;
    first_question text;
  BEGIN
    SELECT * INTO found_session FROM app.voice_sessions WHERE id = session FOR UPDATE;
    IF NOT FOUND OR found_session.opened_at IS NULL OR found_session.finished_at IS NOT NULL
      OR found_session.opened_at < clock_timestamp() - interval '1 hour' THEN
      RAISE EXCEPTION 'voice_session_unavailable' USING ERRCODE = '42501';
    END IF;
    IF messages IS NULL OR jsonb_typeof(messages) <> 'array' OR jsonb_array_length(messages) > 200
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(messages) AS item (message)
        WHERE jsonb_typeof(item.message) <> 'object'
          OR coalesce(item.message ->> 'speaker', '') NOT IN ('customer', 'assistant')
          OR length(btrim(coalesce(item.message ->> 'body', ''))) NOT BETWEEN 1 AND 4000) THEN
      RAISE EXCEPTION 'invalid_messages' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(messages) > 0 THEN
      first_question := (SELECT left(btrim(item.message ->> 'body'), 200) FROM jsonb_array_elements(messages) WITH ORDINALITY AS item (message, position)
        WHERE item.message ->> 'speaker' = 'customer' ORDER BY item.position LIMIT 1);
      INSERT INTO app.conversations (organization_id, channel, outcome, summary, started_at, ended_at)
        VALUES (found_session.organization_id, 'test_call', 'answered', nullif(first_question, ''), found_session.opened_at, clock_timestamp())
        RETURNING id INTO conversation;
      INSERT INTO app.conversation_messages (conversation_id, organization_id, position, speaker, body, spoken_at)
        SELECT conversation, found_session.organization_id, item.position::integer, item.message ->> 'speaker', btrim(item.message ->> 'body'), NULL
        FROM jsonb_array_elements(messages) WITH ORDINALITY AS item (message, position);
    END IF;
    UPDATE app.voice_sessions SET finished_at = clock_timestamp(), conversation_id = conversation WHERE id = session;
    RETURN conversation;
  END
  $$;

-- Adds a voice session's provider costs to today's totals; within a day of opening.
CREATE FUNCTION app.record_voice_usage(session uuid, request_input_tokens integer, request_output_tokens integer, request_cost_microdollars bigint) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM app.voice_sessions WHERE id = session AND opened_at IS NOT NULL AND opened_at > clock_timestamp() - interval '1 day') THEN
      RAISE EXCEPTION 'voice_session_unavailable' USING ERRCODE = '42501';
    END IF;
    IF request_input_tokens IS NULL OR request_output_tokens IS NULL OR request_cost_microdollars IS NULL
      OR request_input_tokens < 0 OR request_output_tokens < 0 OR request_cost_microdollars < 0 THEN
      RAISE EXCEPTION 'invalid_usage' USING ERRCODE = '22023';
    END IF;
    INSERT INTO app.assistant_daily_spend AS spend (usage_day, requests, input_tokens, output_tokens, cost_microdollars)
      VALUES ((clock_timestamp() AT TIME ZONE 'UTC')::date, 1, request_input_tokens, request_output_tokens, request_cost_microdollars)
      ON CONFLICT (usage_day) DO UPDATE SET
        requests = spend.requests + 1,
        input_tokens = spend.input_tokens + excluded.input_tokens,
        output_tokens = spend.output_tokens + excluded.output_tokens,
        cost_microdollars = spend.cost_microdollars + excluded.cost_microdollars;
  END
  $$;

-- The transcript of a finished session, for the request extraction: [{speaker, body}] or null.
CREATE FUNCTION app.voice_session_transcript(session uuid) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
    SELECT coalesce((SELECT jsonb_agg(jsonb_build_object('speaker', m.speaker, 'body', m.body) ORDER BY m.position)
      FROM app.conversation_messages m WHERE m.conversation_id = s.conversation_id), '[]'::jsonb)
    FROM app.voice_sessions s
    WHERE s.id = session AND s.conversation_id IS NOT NULL AND s.finished_at > clock_timestamp() - interval '1 day'
  $$;

-- A request for the team from a finished test call.
CREATE FUNCTION app.record_voice_request(session uuid, request jsonb) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid;
    conversation uuid;
  BEGIN
    SELECT s.organization_id, s.conversation_id INTO org, conversation FROM app.voice_sessions s
      WHERE s.id = session AND s.conversation_id IS NOT NULL AND s.finished_at > clock_timestamp() - interval '1 day';
    IF conversation IS NULL THEN
      RAISE EXCEPTION 'voice_session_unavailable' USING ERRCODE = '42501';
    END IF;
    RETURN app.upsert_customer_request(org, conversation, request);
  END
  $$;

REVOKE ALL ON FUNCTION app.start_voice_session(), app.open_voice_session(uuid), app.finish_voice_session(uuid, jsonb),
  app.record_voice_usage(uuid, integer, integer, bigint), app.voice_session_transcript(uuid), app.record_voice_request(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.start_voice_session(), app.open_voice_session(uuid), app.finish_voice_session(uuid, jsonb),
  app.record_voice_usage(uuid, integer, integer, bigint), app.voice_session_transcript(uuid), app.record_voice_request(uuid, jsonb) TO aisistent_runtime;
