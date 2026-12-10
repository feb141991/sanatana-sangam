-- Rollback for 20261204170000. Deploy the previous backend (or leave the new one: it falls back to the batch
-- claim when the functions are missing). Parked rows go back to 'expired' if their window has passed,
-- otherwise to 'pending', so the old status check can be restored.
BEGIN;
SET LOCAL lock_timeout = '5s';

DROP FUNCTION IF EXISTS public.claim_next_user_notification_candidates(INTEGER, TEXT, UUID[], INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.record_notification_candidate_save_failure(UUID[], TEXT, BOOLEAN, INTEGER);

UPDATE public.notification_candidates
SET status = CASE WHEN expires_at <= now() THEN 'expired' ELSE 'pending' END,
    decision_reason = CASE WHEN expires_at <= now() THEN 'window_expired' ELSE NULL END,
    resolved_at = CASE WHEN expires_at <= now() THEN now() ELSE NULL END,
    updated_at = now()
WHERE status = 'parked';

ALTER TABLE public.notification_candidates DROP CONSTRAINT IF EXISTS notification_candidates_status_check;
ALTER TABLE public.notification_candidates ADD CONSTRAINT notification_candidates_status_check
  CHECK (status IN ('pending', 'resolving', 'accepted', 'suppressed', 'expired', 'cancelled', 'deferred'));

ALTER TABLE public.notification_candidates
  DROP COLUMN IF EXISTS save_attempts,
  DROP COLUMN IF EXISTS last_error_code;

COMMIT;
