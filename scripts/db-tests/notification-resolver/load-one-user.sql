DO $$
DECLARE u uuid; rows jsonb; t0 timestamptz; times numeric[] := '{}'; i int;
BEGIN
  SELECT id INTO u FROM public.load_users WHERE n = 1;
  FOR i IN 1..5 LOOP
    SELECT jsonb_agg(jsonb_build_object('user_id', u, 'notification_type', kind, 'title', 't', 'body', 'b',
      'send_at', ((date '2027-03-02' + at) AT TIME ZONE 'Asia/Kolkata'), 'notification_key', kind || ':one',
      'metadata', jsonb_build_object('timezone', 'Asia/Kolkata', 'local_date', '2027-03-02')))
    INTO rows FROM (VALUES ('shloka', time '08:00'), ('quiz', time '12:00'), ('mood', time '18:00')) v(kind, at);
    BEGIN
      t0 := clock_timestamp();
      PERFORM * FROM public.persist_notification_candidate_resolution(rows, '[]', '[]');
      times := times || round((extract(epoch FROM clock_timestamp() - t0) * 1000)::numeric, 1);
      RAISE EXCEPTION 'undo';  -- same starting state for each repetition
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'undo' THEN RAISE; END IF;
    END;
  END LOOP;
  CREATE TEMP TABLE t AS SELECT array_to_string(times, ', ') AS ms;
END $$;
SELECT '  milliseconds, 5 runs: ' || ms FROM t;
