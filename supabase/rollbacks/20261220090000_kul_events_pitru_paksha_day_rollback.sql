-- Rollback for 20261220090000_kul_events_pitru_paksha_day.sql.
-- Families' chosen days are lost with the column. Redeploy the backend without the change-the-day route first, or that
-- route answers "not available yet". Restores the two trigger functions from 20261003174633.

begin;
set local lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.guard_kul_event_remembrance_generation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.event_type IS DISTINCT FROM OLD.event_type OR
     NEW.member_id IS DISTINCT FROM OLD.member_id OR
     NEW.event_date IS DISTINCT FROM OLD.event_date OR
     NEW.date_system IS DISTINCT FROM OLD.date_system OR
     NEW.masa IS DISTINCT FROM OLD.masa OR
     NEW.paksha IS DISTINCT FROM OLD.paksha OR
     NEW.tithi IS DISTINCT FROM OLD.tithi OR
     NEW.month_system IS DISTINCT FROM OLD.month_system OR
     NEW.masa_is_adhika IS DISTINCT FROM OLD.masa_is_adhika OR
     NEW.recurring IS DISTINCT FROM OLD.recurring OR
     NEW.kul_id IS DISTINCT FROM OLD.kul_id THEN
    NEW.remembrance_generation := OLD.remembrance_generation + 1;
  ELSE
    NEW.remembrance_generation := OLD.remembrance_generation;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_kul_event_remembrance_generation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_kul_event_remembrance_generation ON public.kul_events;
CREATE TRIGGER guard_kul_event_remembrance_generation
  BEFORE UPDATE OF event_type, member_id, event_date, date_system, masa, paksha, tithi,
    month_system, masa_is_adhika, recurring, kul_id, remembrance_generation
  ON public.kul_events
  FOR EACH ROW EXECUTE FUNCTION public.guard_kul_event_remembrance_generation();

CREATE OR REPLACE FUNCTION public.handle_kul_remembrance_event_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.event_type = 'death_anniversary' THEN
      PERFORM public.cancel_family_remembrance_for_event(OLD.id);
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.event_type = 'death_anniversary' AND (
    NEW.event_type IS DISTINCT FROM OLD.event_type OR
    NEW.member_id IS DISTINCT FROM OLD.member_id OR
    NEW.event_date IS DISTINCT FROM OLD.event_date OR
    NEW.date_system IS DISTINCT FROM OLD.date_system OR
    NEW.masa IS DISTINCT FROM OLD.masa OR
    NEW.paksha IS DISTINCT FROM OLD.paksha OR
    NEW.tithi IS DISTINCT FROM OLD.tithi OR
    NEW.month_system IS DISTINCT FROM OLD.month_system OR
    NEW.masa_is_adhika IS DISTINCT FROM OLD.masa_is_adhika OR
    NEW.recurring IS DISTINCT FROM OLD.recurring OR
    NEW.kul_id IS DISTINCT FROM OLD.kul_id
  ) THEN
    PERFORM public.cancel_family_remembrance_for_event(OLD.id);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_kul_remembrance_event_change() FROM PUBLIC, anon, authenticated;

alter table public.kul_events drop constraint if exists kul_events_pitru_paksha_day_check;
alter table public.kul_events drop column if exists pitru_paksha_day;

commit;
