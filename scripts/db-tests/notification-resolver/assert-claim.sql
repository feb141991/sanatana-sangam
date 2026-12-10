DO $$
DECLARE
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  c uuid := '00000000-0000-0000-0000-00000000000c';
  n int; who uuid; r record; ids uuid[];
BEGIN
  DELETE FROM public.notification_candidates;
  INSERT INTO auth.users VALUES (a), (b), (c);
  INSERT INTO public.notification_candidates (user_id, event_type, event_id, local_date, scheduled_for, expires_at, priority, title, body, action_url) VALUES
    (a, 'shloka', 'a1', current_date, now(), now() + interval '5 hours', 50, 't', 'b', '/'),
    (a, 'quiz',   'a2', current_date, now(), now() + interval '6 hours', 60, 't', 'b', '/'),
    (b, 'shloka', 'b1', current_date, now(), now() + interval '1 hour', 50, 't', 'b', '/'),
    (c, 'shloka', 'c1', current_date, now(), now() + interval '9 hours', 10, 't', 'b', '/'),
    (c, 'quiz',   'c-later', current_date, now() + interval '3 hours', now() + interval '9 hours', 10, 't', 'b', '/');
  INSERT INTO public.notification_candidates (user_id, event_type, event_id, local_date, scheduled_for, expires_at, title, body, action_url, status, claimed_at, save_attempts) VALUES
    (a, 'mood', 'a-dead', current_date, now() - interval '2 hours', now() - interval '1 minute', 't', 'b', '/', 'resolving', now() - interval '1 hour', 0),
    (a, 'mood', 'a-busy', current_date, now(), now() + interval '1 hour', 't', 'b', '/', 'resolving', now(), 0),
    (b, 'mood', 'b-died-twice', current_date, now(), now() + interval '2 hours', 't', 'b', '/', 'resolving', now() - interval '1 hour', 2);

  -- urgent priority first; only due rows; the whole user at once
  SELECT count(*), min(user_id::text)::uuid INTO n, who FROM public.claim_next_user_notification_candidates();
  ASSERT who = c AND n = 1, format('first claim should be user c with 1 due row, got %s %s', who, n);
  ASSERT (SELECT status = 'expired' FROM public.notification_candidates WHERE event_id = 'a-dead'), 'a stuck, past-window row is closed';
  ASSERT (SELECT status = 'parked' AND save_attempts = 3 AND last_error_code = 'resolver_did_not_finish'
          FROM public.notification_candidates WHERE event_id = 'b-died-twice'), 'a third unreported death parks';
  ASSERT (SELECT status = 'resolving' AND save_attempts = 0 FROM public.notification_candidates WHERE event_id = 'a-busy'), 'a live claim is left alone';

  -- equal priority: the sooner expiry first
  SELECT count(*), min(user_id::text)::uuid, array_agg(id) INTO n, who, ids FROM public.claim_next_user_notification_candidates(p_exclude_user_ids => ARRAY[c]);
  ASSERT who = b AND n = 1, 'user b expires sooner than a';
  SELECT * INTO r FROM public.record_notification_candidate_save_failure(ids, '57014', false);
  ASSERT r.requeued_count = 1 AND r.parked_count = 0, 'a failure is requeued';
  ASSERT (SELECT status = 'pending' AND save_attempts = 1 AND last_error_code = '57014' AND claimed_at IS NULL FROM public.notification_candidates WHERE event_id = 'b1'), 'and counted';

  -- a user that has failed goes behind one that has not
  SELECT count(*), min(user_id::text)::uuid INTO n, who FROM public.claim_next_user_notification_candidates(p_exclude_user_ids => ARRAY[c]);
  ASSERT who = a AND n = 2, format('user a goes before the failed user b, got %s %s', who, n);
  SELECT count(*), min(user_id::text)::uuid, array_agg(id) INTO n, who, ids FROM public.claim_next_user_notification_candidates(p_exclude_user_ids => ARRAY[c, a]);
  ASSERT who = b AND n = 1, 'then b';

  -- never parked while nothing else could be saved, parked once it can be blamed
  PERFORM public.record_notification_candidate_save_failure(ids, '57014', false);
  UPDATE public.notification_candidates SET status = 'resolving', claimed_at = now() WHERE id = ANY (ids);
  SELECT * INTO r FROM public.record_notification_candidate_save_failure(ids, '57014', false);
  ASSERT r.parked_count = 0, 'no parking during a general failure';
  UPDATE public.notification_candidates SET status = 'resolving', claimed_at = now() WHERE id = ANY (ids);
  SELECT * INTO r FROM public.record_notification_candidate_save_failure(ids, '57014', true);
  ASSERT r.parked_count = 1, 'parked once other users were saved';
  SELECT count(*) INTO n FROM public.claim_next_user_notification_candidates(p_exclude_user_ids => ARRAY[c, a]);
  ASSERT n = 0, 'parked rows are never claimed again';

  -- privileges
  ASSERT NOT has_function_privilege('anon', 'public.claim_next_user_notification_candidates(integer,text,uuid[],integer,integer)', 'EXECUTE'), 'anon cannot claim';
  ASSERT NOT has_function_privilege('authenticated', 'public.record_notification_candidate_save_failure(uuid[],text,boolean,integer)', 'EXECUTE'), 'users cannot record failures';
  ASSERT has_function_privilege('service_role', 'public.claim_next_user_notification_candidates(integer,text,uuid[],integer,integer)', 'EXECUTE'), 'service role claims';
END $$;
