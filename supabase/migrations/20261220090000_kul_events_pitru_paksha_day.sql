-- A family's chosen day in Pitru Paksha for one relative. NOT applied to any database by this file's commit.
--
-- The app works the day out from the saved death tithi (Dharmasindhu reading, proposed, not checked by a pandit). Families
-- differ, so a guardian may choose another day; NULL means "as the book reads". 0 is Bhadrapada Purnima, 1 to 14 the
-- dark fortnight's Pratipada to Chaturdashi, 15 Sarva Pitru Amavasya. Approved: Pt. Prince Sharma, 2026-12-17.
--
-- Order: safe to apply at any time, before the backend deploy. Code already deployed does not read or write the column.
-- Until it is applied, changing the day answers "not available yet" and the book day is shown and reminded.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Overloads: two trigger functions are replaced with the same signature (no arguments, returns trigger).
--   2. Callers: no existing write names the column. Older app versions ignore the extra value in the family snapshot.
--   3. Data: no row is updated, no default changes, no preference column is touched.
--   4. Locks: a nullable column with no default is a catalogue change; the check constraint scans kul_events once (a
--      near-empty table). lock_timeout fails the migration rather than queueing other requests behind it.
--   5. Rollback: supabase/rollbacks/20261220090000_kul_events_pitru_paksha_day_rollback.sql
--
-- Row level security and grants are unchanged: the column is covered by the existing kul_events policies.

begin;
set local lock_timeout = '5s';

alter table public.kul_events
  add column if not exists pitru_paksha_day smallint;

alter table public.kul_events
  drop constraint if exists kul_events_pitru_paksha_day_check,
  add constraint kul_events_pitru_paksha_day_check check (
    pitru_paksha_day is null or (
      pitru_paksha_day between 0 and 15 and event_type = 'death_anniversary' and date_system = 'tithi'
    )
  );

comment on column public.kul_events.pitru_paksha_day is
  'The Pitru Paksha day a family chose for this relative: 0 Purnima, 1-14 Pratipada-Chaturdashi, 15 Amavasya. NULL: as the book reads.';

-- A change of the chosen day invalidates reminders already planned from the old one.
CREATE OR REPLACE FUNCTION public.guard_kul_event_remembrance_generation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- A chosen Pitru Paksha day belongs to a lunar death anniversary only.
  IF NEW.event_type IS DISTINCT FROM 'death_anniversary' OR NEW.date_system IS DISTINCT FROM 'tithi' THEN
    NEW.pitru_paksha_day := NULL;
  END IF;

  IF NEW.pitru_paksha_day IS DISTINCT FROM OLD.pitru_paksha_day OR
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
    month_system, masa_is_adhika, recurring, kul_id, remembrance_generation, pitru_paksha_day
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
    NEW.pitru_paksha_day IS DISTINCT FROM OLD.pitru_paksha_day OR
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

commit;
