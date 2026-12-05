-- Notification resolver redesign, phase 1a: record each row's cadence day when it is written.
--
-- WRITTEN, NOT APPLIED. Design "Notification Resolver Redesign", approved for local build 2026-12-04.
--
-- Why: the batch save and both cadence triggers on notification_schedule read a user's WHOLE schedule and
-- bell history, and work out each row's local day while reading, to count one day. The cost grows with the
-- history, and a morning batch no longer fits in the 8 second statement timeout.
--
-- What: a stored cadence_local_date on notification_schedule and notifications, filled by a trigger with
-- exactly the expression the three readers use today. Nothing reads it until phase 2.
--
-- The triggers are named *_zz_* on purpose: BEFORE row triggers run in name order, and on
-- notification_schedule this one must run AFTER notification_schedule_cadence_guard, which writes
-- metadata.local_date and may move send_at. Filling the column first would record the wrong day for a row
-- whose key carries a date that differs from the day the guard assigns.
--
-- One consequence: a row with no recorded date (no metadata/local_date and no date in its key) gets its day
-- fixed from the profile's timezone at write time. Before, it was worked out again at every read.
--
-- ROC pre-flight (AGENTS.md section 4)
--   1. Overload trap: only new function names. No signature changes.
--   2. Callers: no existing column, argument or return type changes. Writers need no change.
--   3. User data / opt-outs: no preference column read or written; no default changed.
--   4. Locks: ADD COLUMN without default is metadata only; CREATE TRIGGER takes a brief lock.
--      Two tables, each lock wait capped at 2s, so the worst-case total stays under the API's 8s timeouts.
--      If it gives up, nothing changed: run it again.
--   5. Rollback: supabase/rollbacks/20261204150000_notification_cadence_local_date_rollback.sql

BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';

ALTER TABLE public.notification_schedule ADD COLUMN IF NOT EXISTS cadence_local_date DATE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS cadence_local_date DATE;

CREATE OR REPLACE FUNCTION public.fill_notification_schedule_cadence_date()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.cadence_local_date := coalesce(
    public.try_parse_notification_date(NEW.metadata ->> 'local_date'),
    public.try_parse_notification_date(substring(NEW.notification_key FROM '([0-9]{4}-[0-9]{2}-[0-9]{2})'))
  );
  -- Only a row with no recorded date needs the profile's timezone.
  IF NEW.cadence_local_date IS NULL THEN
    NEW.cadence_local_date := (NEW.send_at AT TIME ZONE public.notification_cadence_safe_timezone(
      coalesce(
        nullif(NEW.metadata ->> 'timezone', ''),
        nullif((SELECT profile.timezone FROM public.profiles AS profile WHERE profile.id = NEW.user_id), ''),
        'UTC'
      )
    ))::DATE;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fill_notification_bell_cadence_date()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.cadence_local_date := coalesce(
    public.try_parse_notification_date(to_jsonb(NEW) ->> 'local_date'),
    public.try_parse_notification_date(substring(NEW.notification_key FROM '([0-9]{4}-[0-9]{2}-[0-9]{2})'))
  );
  IF NEW.cadence_local_date IS NULL THEN
    NEW.cadence_local_date := (NEW.created_at AT TIME ZONE public.notification_cadence_safe_timezone(
      coalesce(
        nullif(NEW.sent_timezone, ''),
        nullif((SELECT profile.timezone FROM public.profiles AS profile WHERE profile.id = NEW.user_id), ''),
        'UTC'
      )
    ))::DATE;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fill_notification_schedule_cadence_date() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fill_notification_bell_cadence_date() FROM PUBLIC, anon, authenticated;

-- cadence_local_date is in each column list so a direct write cannot set or clear it: the trigger recomputes.
DROP TRIGGER IF EXISTS notification_schedule_zz_cadence_date ON public.notification_schedule;
CREATE TRIGGER notification_schedule_zz_cadence_date
  BEFORE INSERT OR UPDATE OF user_id, notification_key, metadata, send_at, cadence_local_date
  ON public.notification_schedule
  FOR EACH ROW EXECUTE FUNCTION public.fill_notification_schedule_cadence_date();

DROP TRIGGER IF EXISTS notifications_zz_cadence_date ON public.notifications;
CREATE TRIGGER notifications_zz_cadence_date
  BEFORE INSERT OR UPDATE OF user_id, notification_key, local_date, created_at, sent_timezone, cadence_local_date
  ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.fill_notification_bell_cadence_date();

COMMIT;
