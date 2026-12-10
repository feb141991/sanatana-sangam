-- Notification resolver redesign, phase 1c: indexes for reading one user's one day.
--
-- WRITTEN, NOT APPLIED. Apply after the backfill. CONCURRENTLY cannot run inside a transaction: run each
-- statement on its own. If a build is interrupted it leaves an INVALID index: drop it and run again
-- (the phase 2 migration refuses to apply unless both indexes are valid).
--
-- Rollback: dropped with the column by the phase 1a rollback.

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_schedule_user_cadence_date
  ON public.notification_schedule (user_id, cadence_local_date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_user_cadence_date
  ON public.notifications (user_id, cadence_local_date);
