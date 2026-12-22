-- The activity log is kept for a limited time: 365 days. Until now nothing
-- removed old events. Run by the daily cleanup in bounded passes, oldest first.
CREATE INDEX audit_events_created_idx ON app.audit_events (created_at, id);

CREATE FUNCTION app.purge_expired_audit_events(batch_size integer DEFAULT 500) RETURNS integer
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, app, pg_temp
  AS $$
  DECLARE
    removed integer;
  BEGIN
    IF batch_size IS NULL OR batch_size NOT BETWEEN 1 AND 1000 THEN
      RAISE EXCEPTION 'invalid_cleanup_batch_size' USING ERRCODE = '22023';
    END IF;
    WITH expired AS (
      SELECT id FROM app.audit_events WHERE created_at < clock_timestamp() - interval '365 days'
        ORDER BY created_at, id LIMIT batch_size FOR UPDATE SKIP LOCKED
    )
    DELETE FROM app.audit_events AS event USING expired WHERE event.id = expired.id;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
  END
  $$;

REVOKE ALL ON FUNCTION app.purge_expired_audit_events(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.purge_expired_audit_events(integer) TO aisistent_runtime;
