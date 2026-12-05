-- Notification resolver redesign, phase 1b: fill cadence_local_date on rows written before phase 1a.
--
-- WRITTEN, NOT APPLIED. Apply after 20261204150000. Writes ONLY cadence_local_date (about 4,700 schedule rows
-- and 5,400 bell rows on 2026-12-04). No preference, status, time or content column changes.
--
-- A single DO statement that commits every 500 rows, so no lock is held for long. Run it on its own, outside
-- an explicit transaction. Safe to run again: it only touches rows still empty. Setting the column to NULL
-- fires the phase 1a trigger, which computes the value, so there is one definition of the day.
--
-- Rollback: none needed on its own; the phase 1a rollback drops the column.

DO $backfill$
DECLARE
  v_rows INTEGER;
BEGIN
  LOOP
    UPDATE public.notification_schedule
    SET cadence_local_date = NULL
    WHERE id IN (
      SELECT id FROM public.notification_schedule
      WHERE cadence_local_date IS NULL
      ORDER BY id LIMIT 500
    );
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    COMMIT;
    EXIT WHEN v_rows < 500;
  END LOOP;

  LOOP
    UPDATE public.notifications
    SET cadence_local_date = NULL
    WHERE id IN (
      SELECT id FROM public.notifications
      WHERE cadence_local_date IS NULL
      ORDER BY id LIMIT 500
    );
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    COMMIT;
    EXIT WHEN v_rows < 500;
  END LOOP;
END
$backfill$;
