-- Rollback for 20261204150000 / 151000 / 152000. Roll back 20261204160000 (phase 2) FIRST: its functions
-- read the column, and this script refuses to run while they do.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';

DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc AS p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN (
        'enforce_notification_schedule_cadence',
        'validate_notification_schedule_cadence_statement',
        'persist_notification_candidate_resolution_internal'
      )
      AND p.prosrc LIKE '%ns.cadence\_local\_date%'
  ) THEN
    RAISE EXCEPTION 'roll back 20261204160000_notification_cadence_reads_by_date first';
  END IF;
END
$guard$;

DROP TRIGGER IF EXISTS notification_schedule_zz_cadence_date ON public.notification_schedule;
DROP TRIGGER IF EXISTS notifications_zz_cadence_date ON public.notifications;
DROP FUNCTION IF EXISTS public.fill_notification_schedule_cadence_date();
DROP FUNCTION IF EXISTS public.fill_notification_bell_cadence_date();
ALTER TABLE public.notification_schedule DROP COLUMN IF EXISTS cadence_local_date;
ALTER TABLE public.notifications DROP COLUMN IF EXISTS cadence_local_date;

COMMIT;
