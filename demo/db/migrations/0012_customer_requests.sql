-- M4: requests for the team. When a customer leaves a name and a phone number
-- in a conversation, the application extracts the request (what they want,
-- and when) and records it here, one per conversation. Members see open
-- requests and mark them done. Requests belong to their conversation: they
-- follow its retention, export and deletion.

CREATE TABLE app.customer_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  conversation_id uuid NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('appointment', 'callback', 'question', 'complaint', 'other')),
  customer_name text NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 1 AND 120),
  customer_phone text NOT NULL CHECK (length(btrim(customer_phone)) BETWEEN 6 AND 40),
  details text NOT NULL CHECK (length(btrim(details)) BETWEEN 1 AND 500),
  preferred_time text CHECK (preferred_time IS NULL OR length(btrim(preferred_time)) BETWEEN 1 AND 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz,
  handled_by uuid REFERENCES app.users (id) ON DELETE SET NULL,
  FOREIGN KEY (conversation_id, organization_id) REFERENCES app.conversations (id, organization_id) ON DELETE CASCADE
);
CREATE INDEX customer_requests_org_status_idx ON app.customer_requests (organization_id, status, created_at DESC);

ALTER TABLE app.customer_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY customer_requests_read ON app.customer_requests FOR SELECT TO aisistent_runtime
  USING (organization_id = app.current_organization_id() AND app.member_role(organization_id) IS NOT NULL);
GRANT SELECT ON app.customer_requests TO aisistent_runtime;

-- Records or updates the request of one conversation from the application's
-- extraction: {kind, name, phone, details, preferred_time}. Marks the
-- conversation as one for the team and puts the customer's name and phone on it.
-- Not granted to the runtime; the two functions below decide who may call it.
CREATE FUNCTION app.upsert_customer_request(org uuid, conversation uuid, request jsonb) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    result uuid;
    preferred text := nullif(btrim(coalesce(request ->> 'preferred_time', '')), '');
  BEGIN
    IF request IS NULL OR jsonb_typeof(request) <> 'object'
      OR coalesce(request ->> 'kind', '') NOT IN ('appointment', 'callback', 'question', 'complaint', 'other')
      OR length(btrim(coalesce(request ->> 'name', ''))) NOT BETWEEN 1 AND 120
      OR length(btrim(coalesce(request ->> 'phone', ''))) NOT BETWEEN 6 AND 40
      OR length(btrim(coalesce(request ->> 'details', ''))) NOT BETWEEN 1 AND 500
      OR (preferred IS NOT NULL AND length(preferred) > 120) THEN
      RAISE EXCEPTION 'invalid_request' USING ERRCODE = '22023';
    END IF;
    INSERT INTO app.customer_requests AS r (organization_id, conversation_id, kind, customer_name, customer_phone, details, preferred_time)
      VALUES (org, conversation, request ->> 'kind', btrim(request ->> 'name'), btrim(request ->> 'phone'), btrim(request ->> 'details'), preferred)
      ON CONFLICT (conversation_id) DO UPDATE SET
        kind = excluded.kind, customer_name = excluded.customer_name, customer_phone = excluded.customer_phone,
        details = excluded.details, preferred_time = excluded.preferred_time, updated_at = now()
      RETURNING r.id INTO result;
    UPDATE app.conversations
      SET customer_name = btrim(request ->> 'name'), customer_contact = btrim(request ->> 'phone'), outcome = 'handoff'
      WHERE id = conversation AND organization_id = org;
    RETURN result;
  END
  $$;

-- A website visitor's request, for the conversation that visitor's token reaches.
CREATE FUNCTION app.site_chat_record_request(widget text, visitor_hash bytea, request jsonb) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid;
    conversation uuid;
  BEGIN
    SELECT t.organization_id, t.conversation_id INTO org, conversation
      FROM app.site_chat_threads t JOIN app.site_chat_settings s ON s.organization_id = t.organization_id
      WHERE s.public_id = widget AND s.enabled AND t.token_hash = visitor_hash;
    IF conversation IS NULL THEN
      RAISE EXCEPTION 'site_chat_unavailable' USING ERRCODE = '42501';
    END IF;
    RETURN app.upsert_customer_request(org, conversation, request);
  END
  $$;

-- A request from an owner's or admin's test conversation in the current organization.
CREATE FUNCTION app.record_test_request(target_conversation uuid, request jsonb) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid := app.require_editor();
  BEGIN
    PERFORM 1 FROM app.conversations WHERE id = target_conversation AND organization_id = org AND channel = 'test';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'conversation_not_found' USING ERRCODE = '42501';
    END IF;
    RETURN app.upsert_customer_request(org, target_conversation, request);
  END
  $$;

-- Any member marks a request of the current organization done, or open again.
CREATE FUNCTION app.set_request_status(target_request uuid, new_status text) RETURNS boolean
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid := app.current_organization_id();
  BEGIN
    IF org IS NULL OR app.current_user_id() IS NULL OR app.member_role(org) IS NULL THEN
      RAISE EXCEPTION 'member_required' USING ERRCODE = '42501';
    END IF;
    IF new_status IS NULL OR new_status NOT IN ('open', 'done') THEN
      RAISE EXCEPTION 'invalid_status' USING ERRCODE = '22023';
    END IF;
    UPDATE app.customer_requests
      SET status = new_status,
        handled_at = CASE WHEN new_status = 'done' THEN now() END,
        handled_by = CASE WHEN new_status = 'done' THEN app.current_user_id() END
      WHERE id = target_request AND organization_id = org AND status <> new_status;
    IF NOT FOUND THEN
      RETURN false;
    END IF;
    INSERT INTO app.audit_events (organization_id, actor_user_id, action, result)
      VALUES (org, app.current_user_id(), CASE WHEN new_status = 'done' THEN 'request.done' ELSE 'request.reopen' END, 'success');
    RETURN true;
  END
  $$;

-- The export from migration 0010, now with requests.
CREATE OR REPLACE FUNCTION app.export_organization() RETURNS jsonb
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid := app.require_owner();
    document jsonb;
  BEGIN
    SELECT jsonb_build_object(
      'organization', (SELECT jsonb_build_object('name', o.name, 'createdAt', o.created_at, 'conversationRetentionDays', o.conversation_retention_days) FROM app.organizations o WHERE o.id = org),
      'members', coalesce((
        SELECT jsonb_agg(jsonb_build_object('name', u.display_name, 'email', u.email, 'role', m.role, 'joinedAt', m.created_at)
          ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created_at, u.id)
        FROM app.memberships m JOIN app.users u ON u.id = m.user_id WHERE m.organization_id = org), '[]'::jsonb),
      'invitations', coalesce((
        SELECT jsonb_agg(jsonb_build_object('email', i.email, 'role', i.role, 'createdAt', i.created_at, 'expiresAt', i.expires_at, 'acceptedAt', i.accepted_at, 'revokedAt', i.revoked_at) ORDER BY i.created_at, i.id)
        FROM app.invitations i WHERE i.organization_id = org), '[]'::jsonb),
      'assistantConfig', (
        SELECT jsonb_build_object('config', c.config, 'revision', c.revision, 'updatedAt', c.updated_at)
        FROM app.assistant_configs c WHERE c.organization_id = org),
      'siteChat', (
        SELECT jsonb_build_object('enabled', s.enabled, 'allowedOrigins', to_jsonb(s.allowed_origins), 'dailyMessageLimit', s.daily_message_limit, 'updatedAt', s.updated_at)
        FROM app.site_chat_settings s WHERE s.organization_id = org),
      'requests', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
            'kind', r.kind, 'customerName', r.customer_name, 'customerPhone', r.customer_phone, 'details', r.details,
            'preferredTime', r.preferred_time, 'status', r.status, 'createdAt', r.created_at, 'updatedAt', r.updated_at, 'handledAt', r.handled_at)
          ORDER BY r.created_at, r.id)
        FROM app.customer_requests r WHERE r.organization_id = org), '[]'::jsonb),
      'knowledge', coalesce((
        SELECT jsonb_agg(jsonb_build_object('question', k.question, 'answer', k.answer, 'createdAt', k.created_at, 'updatedAt', k.updated_at) ORDER BY k.created_at, k.id)
        FROM app.knowledge_entries k WHERE k.organization_id = org), '[]'::jsonb),
      'conversations', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
            'channel', c.channel, 'outcome', c.outcome, 'customerName', c.customer_name, 'customerContact', c.customer_contact,
            'summary', c.summary, 'startedAt', c.started_at, 'endedAt', c.ended_at,
            'messages', coalesce((
              SELECT jsonb_agg(jsonb_build_object('speaker', m.speaker, 'body', m.body, 'spokenAt', m.spoken_at) ORDER BY m.position)
              FROM app.conversation_messages m WHERE m.conversation_id = c.id), '[]'::jsonb))
          ORDER BY c.started_at, c.id)
        FROM app.conversations c WHERE c.organization_id = org), '[]'::jsonb),
      'activity', coalesce((
        SELECT jsonb_agg(jsonb_build_object('at', a.created_at, 'actor', coalesce(u.display_name, u.email), 'action', a.action, 'target', a.target, 'result', a.result) ORDER BY a.created_at, a.id)
        FROM app.audit_events a LEFT JOIN app.users u ON u.id = a.actor_user_id WHERE a.organization_id = org), '[]'::jsonb)
    ) INTO document;
    INSERT INTO app.audit_events (organization_id, actor_user_id, action, result)
      VALUES (org, app.current_user_id(), 'organization.export', 'success');
    RETURN document;
  END
  $$;

REVOKE ALL ON FUNCTION app.upsert_customer_request(uuid, uuid, jsonb), app.site_chat_record_request(text, bytea, jsonb),
  app.record_test_request(uuid, jsonb), app.set_request_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.site_chat_record_request(text, bytea, jsonb), app.record_test_request(uuid, jsonb),
  app.set_request_status(uuid, text) TO aisistent_runtime;
