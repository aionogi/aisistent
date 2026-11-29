-- The website chat can be turned on before any website is listed: it then
-- works only on the firm's preview page in the workspace and on its own chat
-- page, never framed by another site. Everything else is as in 0010.

CREATE OR REPLACE FUNCTION app.set_site_chat(enable boolean, origins text[], daily_limit integer) RETURNS text
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = app, pg_temp
  AS $$
  DECLARE
    org uuid := app.require_editor();
    -- The first 12 hex digits of a random UUID are all random: 80 random bits in total.
    created text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    result text;
  BEGIN
    IF enable IS NULL OR origins IS NULL OR daily_limit IS NULL OR daily_limit NOT BETWEEN 10 AND 5000
      OR cardinality(origins) > 5 OR array_position(origins, NULL) IS NOT NULL
      OR EXISTS (SELECT 1 FROM unnest(origins) AS origin
        WHERE length(origin) > 260 OR origin !~ '^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
          -- A numeric last label is an IP address, not a website name.
          OR origin ~ '\.[0-9]+$') THEN
      RAISE EXCEPTION 'invalid_site_chat' USING ERRCODE = '22023';
    END IF;
    INSERT INTO app.site_chat_settings AS settings (organization_id, public_id, enabled, allowed_origins, daily_message_limit, updated_by)
      VALUES (org, created, enable, origins, daily_limit, app.current_user_id())
      ON CONFLICT (organization_id) DO UPDATE SET
        enabled = excluded.enabled, allowed_origins = excluded.allowed_origins, daily_message_limit = excluded.daily_message_limit,
        updated_at = now(), updated_by = excluded.updated_by
      RETURNING settings.public_id INTO result;
    INSERT INTO app.audit_events (organization_id, actor_user_id, action, target, result)
      VALUES (org, app.current_user_id(), 'site_chat.change', CASE WHEN enable THEN 'on' ELSE 'off' END, 'success');
    RETURN result;
  END
  $$;

REVOKE ALL ON FUNCTION app.set_site_chat(boolean, text[], integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.set_site_chat(boolean, text[], integer) TO aisistent_runtime;
