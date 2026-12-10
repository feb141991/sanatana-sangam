INSERT INTO public.notification_candidates (user_id, event_type, event_id, local_date, scheduled_for, expires_at, title, body, action_url)
SELECT u.id, v.kind, 'load', date '2027-09-01', now() + interval '1 minute', now() + interval '400 days', 't', 'b', '/'
FROM public.load_users u, (VALUES ('shloka'), ('quiz'), ('mood')) v(kind);
CREATE TABLE public.drain_times (ms numeric);
-- What the backend does for each user, minus its own reads: claim, then save in one transaction.
CREATE PROCEDURE public.drain() LANGUAGE plpgsql AS $$
DECLARE seen uuid[] := '{}'; claimed public.notification_candidates[]; t0 timestamptz;
BEGIN
  LOOP
    t0 := clock_timestamp();
    SELECT array_agg(c) INTO claimed FROM public.claim_next_user_notification_candidates(p_exclude_user_ids => seen) c;
    EXIT WHEN claimed IS NULL;
    seen := seen || claimed[1].user_id;
    COMMIT;
    PERFORM * FROM public.persist_notification_candidate_resolution(
      (SELECT jsonb_agg(jsonb_build_object('user_id', c.user_id, 'notification_type', c.event_type, 'title', 't', 'body', 'b',
          'send_at', ((c.local_date + time '08:00' + (CASE c.event_type WHEN 'shloka' THEN 0 WHEN 'quiz' THEN 4 ELSE 9 END) * interval '1 hour') AT TIME ZONE 'Asia/Kolkata'),
          'notification_key', c.event_type || ':load', 'metadata', jsonb_build_object('timezone', 'Asia/Kolkata', 'local_date', c.local_date::text))) FROM unnest(claimed) c),
      (SELECT jsonb_agg(jsonb_build_object('candidate_id', c.id, 'status', 'accepted', 'reason', 'accepted', 'resolved_at', now())) FROM unnest(claimed) c),
      '[]'::jsonb);
    COMMIT;
    INSERT INTO public.drain_times VALUES (extract(epoch FROM clock_timestamp() - t0) * 1000);
    COMMIT;
  END LOOP;
END $$;
CALL public.drain();
SELECT '  users saved: ' || count(*) || ', total ' || round(sum(ms) / 1000, 1) || ' s, per user median '
  || round(percentile_cont(0.5) WITHIN GROUP (ORDER BY ms)::numeric, 1) || ' ms, slowest ' || round(max(ms), 1) || ' ms' FROM public.drain_times;
SELECT '  candidates accepted: ' || count(*) FILTER (WHERE status = 'accepted') || ' of ' || count(*) FROM public.notification_candidates;
