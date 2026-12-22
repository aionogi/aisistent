-- Account deletion: a signed-in person permanently removes their own account.
--
-- The person's record, memberships and sign-in sessions go at once. What
-- belongs to a firm stays with the firm, no longer linked to the person. The
-- sign-in identity lives at the identity provider, so its subject waits in a
-- queue until the server has removed it there.

-- Identities still to be removed at the identity provider. The runtime role
-- has no direct access; it uses the functions below.
CREATE TABLE app.identity_deletions (
  subject text PRIMARY KEY CHECK (length(subject) BETWEEN 1 AND 255),
  requested_at timestamptz NOT NULL DEFAULT now(),
  attempted_at timestamptz
);
ALTER TABLE app.identity_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.identity_deletions FROM PUBLIC, aisistent_runtime;

-- Organizations whose only owner is the current user. They must get another
-- owner, or be deleted, before the account can go.
CREATE FUNCTION app.my_sole_ownerships()
  RETURNS TABLE (organization_id uuid, organization_name text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
    SELECT o.id, o.name
    FROM app.memberships m JOIN app.organizations o ON o.id = m.organization_id
    WHERE m.user_id = app.current_user_id() AND m.role = 'owner'
      AND NOT EXISTS (
        SELECT 1 FROM app.memberships other
        WHERE other.organization_id = m.organization_id AND other.role = 'owner' AND other.user_id <> m.user_id
      )
    ORDER BY o.name, o.id
  $$;

-- Deletes the current user's account. Organization rows are locked first, in
-- one order and before any user row, as in migration 0005; the ownership check
-- runs after that, so two owners leaving together cannot orphan a firm.
CREATE FUNCTION app.delete_account() RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    actor uuid := app.current_user_id();
    actor_subject text;
    locked uuid[];
  BEGIN
    IF actor IS NULL THEN
      RAISE EXCEPTION 'user_required' USING ERRCODE = '42501';
    END IF;
    SELECT coalesce(array_agg(o.id), '{}') INTO locked FROM (
      SELECT id FROM app.organizations
        WHERE id IN (SELECT organization_id FROM app.memberships WHERE user_id = actor)
        ORDER BY id FOR NO KEY UPDATE
    ) AS o;
    -- Blocks new memberships of this person (their foreign key needs this row).
    SELECT auth_subject INTO actor_subject FROM app.users WHERE id = actor FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'user_required' USING ERRCODE = '42501';
    END IF;
    -- VOLATILE gives these queries a fresh snapshot after any lock wait.
    IF EXISTS (SELECT 1 FROM app.memberships WHERE user_id = actor AND organization_id <> ALL (locked)) THEN
      RAISE EXCEPTION 'memberships_changed' USING ERRCODE = '40001';
    END IF;
    IF EXISTS (SELECT 1 FROM app.my_sole_ownerships()) THEN
      RAISE EXCEPTION 'last_owner' USING ERRCODE = '23514';
    END IF;

    -- Each firm's log says that a member left. Deleting the user clears the
    -- actor on these and all earlier events, so no name remains in any log.
    INSERT INTO app.audit_events (organization_id, actor_user_id, action, target, result)
      SELECT organization_id, actor, 'member.leave', actor::text, 'success' FROM app.memberships WHERE user_id = actor;
    -- An accepted invitation still holds the person's address.
    DELETE FROM app.invitations WHERE accepted_by = actor;
    DELETE FROM app.auth_sessions WHERE subject = actor_subject;
    INSERT INTO app.identity_deletions AS pending (subject) VALUES (actor_subject)
      ON CONFLICT (subject) DO UPDATE SET requested_at = now(), attempted_at = NULL;
    DELETE FROM app.users WHERE id = actor;
    -- Only the deleted record's random id, so that an account brought back by
    -- a database restore can be found and deleted again.
    INSERT INTO app.audit_events (organization_id, actor_user_id, action, target, result)
      VALUES (NULL, NULL, 'account.delete', actor::text, 'success');
  END
  $$;

-- The next identities to remove at the provider, least recently tried first.
-- Someone who signed in again since has a new account and keeps their identity.
CREATE FUNCTION app.claim_identity_deletions(batch_size integer) RETURNS SETOF text
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  BEGIN
    IF batch_size IS NULL OR batch_size NOT BETWEEN 1 AND 100 THEN
      RAISE EXCEPTION 'invalid_batch_size' USING ERRCODE = '22023';
    END IF;
    DELETE FROM app.identity_deletions AS pending USING app.users AS u WHERE u.auth_subject = pending.subject;
    RETURN QUERY
      UPDATE app.identity_deletions AS pending SET attempted_at = clock_timestamp()
        WHERE pending.subject IN (
          SELECT waiting.subject FROM app.identity_deletions AS waiting
            ORDER BY waiting.attempted_at NULLS FIRST, waiting.requested_at, waiting.subject
            LIMIT batch_size FOR UPDATE SKIP LOCKED
        )
        RETURNING pending.subject;
  END
  $$;

CREATE FUNCTION app.finish_identity_deletion(deleted_subject text) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$ DELETE FROM app.identity_deletions WHERE subject = deleted_subject $$;

-- How many identities still wait, for the daily job's log.
CREATE FUNCTION app.count_identity_deletions() RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$ SELECT count(*)::integer FROM app.identity_deletions $$;

REVOKE ALL ON FUNCTION
  app.my_sole_ownerships(),
  app.delete_account(),
  app.claim_identity_deletions(integer),
  app.finish_identity_deletion(text),
  app.count_identity_deletions()
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  app.my_sole_ownerships(),
  app.delete_account(),
  app.claim_identity_deletions(integer),
  app.finish_identity_deletion(text),
  app.count_identity_deletions()
TO aisistent_runtime;
