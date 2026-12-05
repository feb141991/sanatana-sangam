SELECT 'log', step, outcome FROM public.replay_log ORDER BY step;
SELECT 'sched', user_id, notification_key, notification_type, status, extract(epoch FROM send_at), metadata
  FROM public.notification_schedule ORDER BY user_id, notification_key;
SELECT 'cadence', user_id, notification_key, decision, reason, local_date, canonical_type,
  extract(epoch FROM requested_at), extract(epoch FROM scheduled_at), metadata
  FROM public.notification_cadence_events ORDER BY user_id, notification_key, decision;
SELECT 'candidate', id, status, decision_reason FROM public.notification_candidates ORDER BY id;
SELECT 'audit', candidate_id, decision, reason FROM public.notification_resolver_events ORDER BY candidate_id;
