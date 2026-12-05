-- Notification resolver redesign, phase 3: claim one user at a time, count failed saves, park what keeps failing.
--
-- WRITTEN, NOT APPLIED. Apply before deploying the backend that calls the new functions (the new backend
-- falls back to the old batch claim while they are missing, so the other order is also safe).
--
-- Why: one transaction saved every user's reminders. One slow or failing save lost the whole batch, which
-- was reclaimed and failed again until the reminders expired, and nothing recorded that it had happened.
--
-- ROC pre-flight (AGENTS.md section 4)
--   1. Overload trap: two new function names. claim_pending_notification_candidates is not touched.
--   2. Callers: new columns have defaults, so every producer's insert is unchanged. A new status value,
--      'parked', is added; readers of the status column are the resolver, its admin counts and retention.
--   3. User data / opt-outs: no preference column read or written. No existing row is updated.
--   4. Locks: ADD COLUMN with a constant default is metadata only. The status check is re-added NOT VALID
--      and validated separately, which does not block reads or writes while it scans.
--   5. Rollback: supabase/rollbacks/20261204170000_notification_resolver_per_user_claim_rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.notification_candidates
  ADD COLUMN IF NOT EXISTS save_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_error_code TEXT;

ALTER TABLE public.notification_candidates DROP CONSTRAINT IF EXISTS notification_candidates_status_check;
ALTER TABLE public.notification_candidates ADD CONSTRAINT notification_candidates_status_check
  CHECK (status IN ('pending', 'resolving', 'accepted', 'suppressed', 'expired', 'cancelled', 'deferred', 'parked'))
  NOT VALID;

-- Returns every due candidate of ONE user (daily limits are per user and day, so they are judged together).
-- Users whose saves have failed go last, so a user that cannot be saved never stands in front of the rest;
-- then by most urgent priority, then soonest expiry.
CREATE OR REPLACE FUNCTION public.claim_next_user_notification_candidates(
  p_lease_minutes INTEGER DEFAULT 10,
  p_event_type TEXT DEFAULT NULL,
  p_exclude_user_ids UUID[] DEFAULT '{}'::UUID[],
  p_max_attempts INTEGER DEFAULT 3,
  p_limit INTEGER DEFAULT 200
)
RETURNS SETOF public.notification_candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_stale_before TIMESTAMPTZ := now() - make_interval(mins => p_lease_minutes);
  v_user_id UUID;
BEGIN
  -- Close what can no longer be sent, including rows left in 'resolving' by a save that never finished.
  UPDATE public.notification_candidates AS c
  SET status = 'expired', decision_reason = 'window_expired', resolved_at = now(), claimed_at = NULL,
      updated_at = now()
  WHERE c.expires_at <= now()
    AND (c.status = 'pending'
      OR (c.status = 'resolving' AND (c.claimed_at IS NULL OR c.claimed_at <= v_stale_before)))
    AND (p_event_type IS NULL OR c.event_type = p_event_type);

  -- A stale 'resolving' row is a save that died without reporting. It counts as a failed attempt.
  UPDATE public.notification_candidates AS c
  SET status = 'parked', save_attempts = c.save_attempts + 1, last_error_code = 'resolver_did_not_finish',
      claimed_at = NULL, updated_at = now()
  WHERE c.status = 'resolving'
    AND (c.claimed_at IS NULL OR c.claimed_at <= v_stale_before)
    AND c.save_attempts + 1 >= p_max_attempts
    AND (p_event_type IS NULL OR c.event_type = p_event_type);

  SELECT due.user_id
  INTO v_user_id
  FROM public.notification_candidates AS due
  WHERE ((due.status = 'pending' AND due.scheduled_for <= now() + interval '10 minutes' AND due.expires_at > now())
      OR (due.status = 'resolving' AND (due.claimed_at IS NULL OR due.claimed_at <= v_stale_before)))
    AND (p_event_type IS NULL OR due.event_type = p_event_type)
    AND due.user_id <> ALL (coalesce(p_exclude_user_ids, '{}'::UUID[]))
  GROUP BY due.user_id
  ORDER BY max(due.save_attempts), min(due.priority), min(due.expires_at), due.user_id
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH to_claim AS (
    SELECT c.id, c.status AS previous_status
    FROM public.notification_candidates AS c
    WHERE c.user_id = v_user_id
      AND ((c.status = 'pending' AND c.scheduled_for <= now() + interval '10 minutes' AND c.expires_at > now())
        OR (c.status = 'resolving' AND (c.claimed_at IS NULL OR c.claimed_at <= v_stale_before)))
      AND (p_event_type IS NULL OR c.event_type = p_event_type)
    ORDER BY c.priority, c.scheduled_for
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.notification_candidates AS c
  SET status = 'resolving',
      claimed_at = now(),
      save_attempts = c.save_attempts + CASE WHEN to_claim.previous_status = 'resolving' THEN 1 ELSE 0 END,
      updated_at = now()
  FROM to_claim
  WHERE c.id = to_claim.id
  RETURNING c.*;
END;
$$;

-- Called when a save fails and the worker is still alive to say so. p_may_park is false when nothing else could
-- be saved in the same run: then the fault is probably not this user's, and a database outage must not set
-- everyone aside.
CREATE OR REPLACE FUNCTION public.record_notification_candidate_save_failure(
  p_candidate_ids UUID[],
  p_error_code TEXT,
  p_may_park BOOLEAN,
  p_max_attempts INTEGER DEFAULT 3
)
RETURNS TABLE(requeued_count INTEGER, parked_count INTEGER)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH failed AS (
    UPDATE public.notification_candidates AS c
    SET save_attempts = c.save_attempts + 1,
        last_error_code = left(p_error_code, 64),
        status = CASE WHEN p_may_park AND c.save_attempts + 1 >= p_max_attempts THEN 'parked' ELSE 'pending' END,
        claimed_at = NULL,
        updated_at = now()
    WHERE c.id = ANY (p_candidate_ids)
      AND c.status = 'resolving'
    RETURNING c.status
  )
  SELECT count(*) FILTER (WHERE failed.status = 'pending')::INTEGER,
         count(*) FILTER (WHERE failed.status = 'parked')::INTEGER
  FROM failed;
$$;

REVOKE ALL ON FUNCTION public.claim_next_user_notification_candidates(INTEGER, TEXT, UUID[], INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_next_user_notification_candidates(INTEGER, TEXT, UUID[], INTEGER, INTEGER)
  TO service_role;
REVOKE ALL ON FUNCTION public.record_notification_candidate_save_failure(UUID[], TEXT, BOOLEAN, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_notification_candidate_save_failure(UUID[], TEXT, BOOLEAN, INTEGER)
  TO service_role;

COMMIT;

ALTER TABLE public.notification_candidates VALIDATE CONSTRAINT notification_candidates_status_check;
