-- Reminders for birthdays and anniversaries saved in a Kutumb (family_occasion): the day before and on the day.
-- Applied on 2026-12-31 as version 20261231100359 (local filename aligned from 20261224160000 per AGENTS.md section 2).
--
-- The reminder is opt-in and OFF for everyone, existing accounts included. It has its own switch: it does not reuse
-- wants_family_remembrance_reminders, which is on for most accounts only because that column's default is on.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Function overload trap (PGRST203): one function is redefined, public.notification_is_budget_exempt, with the same
--      argument names, types and defaults, so CREATE OR REPLACE creates no overload. Every other function is new.
--   2. Callers: no installed app version reads or writes the three new profile columns, and none of the existing
--      columns, functions or response shapes change. The producer route and the dispatcher that read the new columns
--      ship separately; the dispatcher treats a missing column as "off".
--   3. Data and opt-outs: no UPDATE of existing rows. The new columns are added with constant defaults (off, 09:00, 0).
--      No existing preference is read, changed or inferred.
--   4. Locks: ADD COLUMN with a constant default does not rewrite the table. The CHECK constraints scan profiles once
--      (tens of rows). lock_timeout makes it fail fast instead of queueing behind a long transaction.
--   5. Rollback: supabase/rollbacks/20261231100359_kul_family_occasion_reminders_rollback.sql.
--
-- Depends on 20261003174633 (remembrance_generation on kuls, kul_events and kul_family_members, which its triggers bump
-- on every edit of any event, not only death anniversaries). Also needs the event date columns of 20261003140809 and
-- kul_family_members.linked_user_id from 20261026010000.

begin;
set local lock_timeout = '5s';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS wants_family_occasion_reminders boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS family_occasion_time text NOT NULL DEFAULT '09:00',
  ADD COLUMN IF NOT EXISTS family_occasion_opt_in_generation integer NOT NULL DEFAULT 0;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_family_occasion_time_check,
  ADD CONSTRAINT profiles_family_occasion_time_check
    CHECK (family_occasion_time ~ '^(0[8-9]|1[0-9]|2[01]):[0-5][0-9]$'),
  DROP CONSTRAINT IF EXISTS profiles_family_occasion_generation_check,
  ADD CONSTRAINT profiles_family_occasion_generation_check
    CHECK (family_occasion_opt_in_generation >= 0);

CREATE INDEX IF NOT EXISTS idx_profiles_family_occasion_opted_in
  ON public.profiles (id)
  WHERE wants_family_occasion_reminders IS TRUE AND is_deleting IS NOT TRUE;

-- One place cancels queued reminders. Every filter given must match; with no filter nothing is touched. A candidate the
-- resolver has already accepted is cancelled only while its send time is still ahead, so it can be planned again.
CREATE OR REPLACE FUNCTION public.cancel_family_occasion(
  p_user_id uuid,
  p_kul_id uuid,
  p_event_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL AND p_kul_id IS NULL AND p_event_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.notification_candidates
  SET status = 'cancelled', decision_reason = p_reason, resolved_at = now(), updated_at = now()
  WHERE event_type = 'family_occasion'
    AND (status IN ('pending', 'resolving', 'deferred', 'parked') OR (status = 'accepted' AND scheduled_for > now()))
    AND (p_user_id IS NULL OR user_id = p_user_id)
    AND (p_kul_id IS NULL OR COALESCE(metadata -> 'kul_ids', '[]'::jsonb) ? p_kul_id::text)
    AND (p_event_id IS NULL OR COALESCE(metadata -> 'event_ids', '[]'::jsonb) ? p_event_id::text);

  UPDATE public.notification_schedule
  SET status = 'cancelled', error = p_reason
  WHERE notification_type = 'family_occasion'
    AND status IN ('pending', 'sending')
    AND (p_user_id IS NULL OR user_id = p_user_id)
    AND (p_kul_id IS NULL OR COALESCE(metadata -> 'kul_ids', '[]'::jsonb) ? p_kul_id::text)
    AND (p_event_id IS NULL OR COALESCE(metadata -> 'event_ids', '[]'::jsonb) ? p_event_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_family_occasion(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_family_occasion_event_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.event_type NOT IN ('birthday', 'anniversary') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    PERFORM public.cancel_family_occasion(NULL, NULL, OLD.id, 'family_event_changed');
    RETURN OLD;
  END IF;
  -- A title or description edit changes nothing a reminder says, so it cancels nothing.
  IF (NEW.event_type, NEW.member_id, NEW.event_date, NEW.date_system, NEW.masa, NEW.paksha, NEW.tithi,
      NEW.month_system, NEW.masa_is_adhika, NEW.recurring, NEW.kul_id)
     IS DISTINCT FROM
     (OLD.event_type, OLD.member_id, OLD.event_date, OLD.date_system, OLD.masa, OLD.paksha, OLD.tithi,
      OLD.month_system, OLD.masa_is_adhika, OLD.recurring, OLD.kul_id) THEN
    PERFORM public.cancel_family_occasion(NULL, NULL, OLD.id, 'family_event_changed');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_family_occasion_event_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS handle_family_occasion_event_change ON public.kul_events;
CREATE TRIGGER handle_family_occasion_event_change
  AFTER UPDATE OR DELETE ON public.kul_events
  FOR EACH ROW EXECUTE FUNCTION public.handle_family_occasion_event_change();

-- Passed away, partner, or linked account changed: drop the family's queued reminders; the producer plans them again.
CREATE OR REPLACE FUNCTION public.handle_family_occasion_member_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.cancel_family_occasion(NULL, OLD.kul_id, NULL, 'family_member_changed');
    RETURN OLD;
  END IF;
  IF (NEW.is_alive, NEW.spouse_id, NEW.linked_user_id, NEW.kul_id)
     IS DISTINCT FROM (OLD.is_alive, OLD.spouse_id, OLD.linked_user_id, OLD.kul_id) THEN
    PERFORM public.cancel_family_occasion(NULL, OLD.kul_id, NULL, 'family_member_changed');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_family_occasion_member_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS handle_family_occasion_member_change ON public.kul_family_members;
CREATE TRIGGER handle_family_occasion_member_change
  AFTER UPDATE OF is_alive, spouse_id, linked_user_id, kul_id OR DELETE ON public.kul_family_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_family_occasion_member_change();

CREATE OR REPLACE FUNCTION public.handle_family_occasion_calendar_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.calendar_latitude, NEW.calendar_longitude, NEW.calendar_timezone, NEW.calendar_month_system)
     IS DISTINCT FROM
     (OLD.calendar_latitude, OLD.calendar_longitude, OLD.calendar_timezone, OLD.calendar_month_system) THEN
    PERFORM public.cancel_family_occasion(NULL, OLD.id, NULL, 'kul_calendar_changed');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_family_occasion_calendar_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS handle_family_occasion_calendar_change ON public.kuls;
CREATE TRIGGER handle_family_occasion_calendar_change
  AFTER UPDATE OF calendar_latitude, calendar_longitude, calendar_timezone, calendar_month_system ON public.kuls
  FOR EACH ROW EXECUTE FUNCTION public.handle_family_occasion_calendar_change();

CREATE OR REPLACE FUNCTION public.handle_family_occasion_membership_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.cancel_family_occasion(OLD.user_id, OLD.kul_id, NULL, 'kul_membership_left');
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_family_occasion_membership_delete() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS handle_family_occasion_membership_delete ON public.kul_members;
CREATE TRIGGER handle_family_occasion_membership_delete
  AFTER DELETE ON public.kul_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_family_occasion_membership_delete();

-- date_of_birth is here because the producer uses it to leave out a person's own birthday.
CREATE OR REPLACE FUNCTION public.handle_family_occasion_preference_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.wants_family_occasion_reminders, NEW.family_occasion_time, NEW.timezone, NEW.app_language,
      NEW.notification_quiet_hours_start, NEW.notification_quiet_hours_end, NEW.is_deleting, NEW.date_of_birth)
     IS NOT DISTINCT FROM
     (OLD.wants_family_occasion_reminders, OLD.family_occasion_time, OLD.timezone, OLD.app_language,
      OLD.notification_quiet_hours_start, OLD.notification_quiet_hours_end, OLD.is_deleting, OLD.date_of_birth) THEN
    NEW.family_occasion_opt_in_generation := OLD.family_occasion_opt_in_generation;
    RETURN NEW;
  END IF;

  IF NEW.wants_family_occasion_reminders IS TRUE THEN
    NEW.family_occasion_opt_in_generation := OLD.family_occasion_opt_in_generation + 1;
  ELSE
    NEW.family_occasion_opt_in_generation := OLD.family_occasion_opt_in_generation;
  END IF;
  IF OLD.wants_family_occasion_reminders IS TRUE OR NEW.wants_family_occasion_reminders IS TRUE THEN
    PERFORM public.cancel_family_occasion(OLD.id, NULL, NULL, 'family_occasion_preference_changed');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_family_occasion_preference_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS handle_family_occasion_preference_change ON public.profiles;
CREATE TRIGGER handle_family_occasion_preference_change
  BEFORE UPDATE OF wants_family_occasion_reminders, family_occasion_time, timezone, app_language,
    notification_quiet_hours_start, notification_quiet_hours_end, is_deleting, date_of_birth,
    family_occasion_opt_in_generation
  ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_family_occasion_preference_change();

-- The producer reads and inserts in separate requests. Refuse a candidate whose family data or consent has changed in
-- between, and one whose send day does not match the date and "day before" it claims.
CREATE OR REPLACE FUNCTION public.validate_family_occasion_candidate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_source jsonb;
  v_lead integer;
BEGIN
  IF NEW.event_type IS DISTINCT FROM 'family_occasion' THEN
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.metadata -> 'event_sources') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'family_occasion_candidate_source_snapshot_required' USING ERRCODE = '23514';
  END IF;
  v_lead := (NEW.metadata ->> 'lead_days')::integer;
  IF jsonb_array_length(NEW.metadata -> 'event_sources') = 0
     OR v_lead IS NULL OR v_lead NOT IN (0, 1)
     OR (NEW.metadata ->> 'local_date') IS DISTINCT FROM NEW.local_date::text
     OR (NEW.metadata ->> 'timezone') IS DISTINCT FROM NEW.timezone THEN
    RAISE EXCEPTION 'family_occasion_candidate_source_snapshot_required' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.user_id;
  IF NOT FOUND
     OR v_profile.wants_family_occasion_reminders IS DISTINCT FROM TRUE
     OR v_profile.is_deleting IS TRUE
     OR v_profile.family_occasion_opt_in_generation IS DISTINCT FROM (NEW.metadata ->> 'profile_generation')::integer
     OR v_profile.family_occasion_time IS DISTINCT FROM (NEW.metadata ->> 'reminder_time')
     OR v_profile.notification_quiet_hours_start IS DISTINCT FROM NULLIF(NEW.metadata ->> 'quiet_hours_start', '')::integer
     OR v_profile.notification_quiet_hours_end IS DISTINCT FROM NULLIF(NEW.metadata ->> 'quiet_hours_end', '')::integer THEN
    RAISE EXCEPTION 'family_occasion_candidate_requires_current_opt_in' USING ERRCODE = '23514';
  END IF;

  FOR v_source IN SELECT value FROM jsonb_array_elements(NEW.metadata -> 'event_sources') AS source(value)
  LOOP
    IF NOT (COALESCE(NEW.metadata -> 'event_ids', '[]'::jsonb) ? (v_source ->> 'event_id'))
       OR NOT (COALESCE(NEW.metadata -> 'kul_ids', '[]'::jsonb) ? (v_source ->> 'kul_id'))
       OR ((v_source ->> 'occurrence_date')::date - v_lead) IS DISTINCT FROM NEW.local_date
       OR NOT EXISTS (
         SELECT 1
         FROM public.kul_events AS e
         JOIN public.kul_members AS membership ON membership.kul_id = e.kul_id AND membership.user_id = NEW.user_id
         JOIN public.kuls AS kul ON kul.id = e.kul_id
         WHERE e.id = (v_source ->> 'event_id')::uuid
           AND e.kul_id = (v_source ->> 'kul_id')::uuid
           AND membership.id = (v_source ->> 'membership_id')::uuid
           AND e.event_type IN ('birthday', 'anniversary')
           AND e.event_type = (v_source ->> 'event_type')
           AND e.remembrance_generation = (v_source ->> 'event_generation')::integer
           AND e.event_date::text = (v_source ->> 'event_date')
           AND e.member_id IS NOT DISTINCT FROM (v_source ->> 'member_id')::uuid
           AND kul.remembrance_generation = (v_source ->> 'calendar_generation')::integer
           -- Nothing for a person who has passed away, and no one is told about their own birthday.
           AND (e.member_id IS NULL OR EXISTS (
             SELECT 1 FROM public.kul_family_members AS person
             WHERE person.id = e.member_id AND person.kul_id = e.kul_id
               AND person.is_alive IS NOT FALSE
               AND person.remembrance_generation = (v_source ->> 'member_generation')::integer
               AND (e.event_type <> 'birthday' OR person.linked_user_id IS DISTINCT FROM NEW.user_id)
           ))
           AND (e.event_type <> 'anniversary' OR e.member_id IS NULL OR NOT EXISTS (
             SELECT 1
             FROM public.kul_family_members AS person
             JOIN public.kul_family_members AS partner
               ON partner.kul_id = person.kul_id AND (partner.id = person.spouse_id OR partner.spouse_id = person.id)
             WHERE person.id = e.member_id AND partner.is_alive IS FALSE
           ))
       ) THEN
      RAISE EXCEPTION 'family_occasion_candidate_source_changed' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_family_occasion_candidate() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS validate_family_occasion_candidate ON public.notification_candidates;
CREATE TRIGGER validate_family_occasion_candidate
  BEFORE INSERT OR UPDATE OF event_type, metadata, user_id ON public.notification_candidates
  FOR EACH ROW EXECUTE FUNCTION public.validate_family_occasion_candidate();

-- One reminder per person, send day and "day before or on the day". A newer one (a date was added to that day)
-- replaces the queued one in the same transaction, so two are never waiting together.
CREATE OR REPLACE FUNCTION public.supersede_family_occasion_candidate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.event_type IS DISTINCT FROM 'family_occasion' THEN
    RETURN NULL;
  END IF;

  UPDATE public.notification_candidates
  SET status = 'cancelled', decision_reason = 'family_occasion_superseded', resolved_at = now(), updated_at = now()
  WHERE event_type = 'family_occasion'
    AND user_id = NEW.user_id AND local_date = NEW.local_date
    AND id <> NEW.id
    AND (metadata ->> 'lead_days') = (NEW.metadata ->> 'lead_days')
    AND (status IN ('pending', 'resolving', 'deferred', 'parked') OR (status = 'accepted' AND scheduled_for > now()));

  UPDATE public.notification_schedule
  SET status = 'cancelled', error = 'family_occasion_superseded'
  WHERE notification_type = 'family_occasion'
    AND user_id = NEW.user_id
    AND status IN ('pending', 'sending')
    AND (metadata ->> 'local_date') = NEW.local_date::text
    AND (metadata ->> 'lead_days') = (NEW.metadata ->> 'lead_days')
    AND (metadata ->> 'candidate_id') IS DISTINCT FROM NEW.id::text;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.supersede_family_occasion_candidate() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS supersede_family_occasion_candidate ON public.notification_candidates;
CREATE TRIGGER supersede_family_occasion_candidate
  AFTER INSERT ON public.notification_candidates
  FOR EACH ROW EXECUTE FUNCTION public.supersede_family_occasion_candidate();

-- Asked for by the person, at a time they chose: outside the daily nudge limit, like family_remembrance.
-- Keep equal to BUDGET_EXEMPT_EVENT_TYPES in src/lib/notification-cadence-policy.ts.
CREATE OR REPLACE FUNCTION public.notification_is_budget_exempt(
  p_event_type TEXT,
  p_notification_key TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
SET search_path = ''
AS $$
  SELECT public.canonical_notification_budget_type(p_event_type, p_notification_key) = ANY(ARRAY[
    'security', 'account', 'moderation', 'auth', 'transactional', 'critical_alert',
    'user_reminder', 'custom_reminder', 'explicit_request', 'user_sadhana_reminder',
    'sankalpa_midpoint', 'japa', 'brahma_muhurta', 'sandhya', 'nitya_madhyahn',
    'nitya_sandhya', 'ritual_window', 'pradosha_window', 'pradosha_kala',
    'ekadashi_parana', 'nitya', 'aarti', 'observance', 'festival', 'vrat', 'tithi',
    'observance_series', 'sankranti', 'sanskar_milestone', 'family_remembrance', 'family_occasion'
  ]::TEXT[]);
$$;

REVOKE ALL ON FUNCTION public.notification_is_budget_exempt(TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notification_is_budget_exempt(TEXT, TEXT)
  TO service_role;

COMMENT ON COLUMN public.profiles.wants_family_occasion_reminders IS
  'Explicit opt-in for Kutumb birthday and anniversary reminders; defaults off.';
COMMENT ON COLUMN public.profiles.family_occasion_time IS
  'Local delivery time (HH:MM) for Kutumb birthday and anniversary reminders.';
COMMENT ON COLUMN public.profiles.family_occasion_opt_in_generation IS
  'Server-managed candidate generation, incremented when an enabled preference or schedule changes.';

commit;
