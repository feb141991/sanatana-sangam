#!/usr/bin/env bash
# Behaviour test for 20261224160000_kul_family_occasion_reminders.sql on a scratch PostgreSQL.
#
# Applies the real remembrance migration first (its generation triggers are what this one builds on), then this one,
# checks opt-in, invalidation, supersede and refusal behaviour, then runs the rollback and re-applies.
#
#   PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres bash scripts/db-tests/verify-kul-family-occasion-migration.sh
#
# Roles anon, authenticated and service_role must exist on the cluster. MIGRATION_FILE may be overridden to prove the
# test rejects a wrong migration.
set -euo pipefail

BASE="${BASE_FILE:-supabase/migrations/20261003174633_native_kul_deceased_remembrance_notifications.sql}"
MIGRATION="${MIGRATION_FILE:-supabase/migrations/20261224160000_kul_family_occasion_reminders.sql}"
ROLLBACK="${ROLLBACK_FILE:-supabase/rollbacks/20261224160000_kul_family_occasion_reminders_rollback.sql}"

export PGHOST="${PGHOST:-/tmp}"
export PGPORT="${PGPORT:-5432}"
unset PGDATABASE PGSERVICE PGSERVICEFILE

DB="scratch_family_occasion_$$"
createdb "$DB"
OUT="$(mktemp)"
trap 'dropdb --if-exists "$DB"; rm -f "$OUT"' EXIT
PSQL=(psql -X -q -t -A -v ON_ERROR_STOP=1 -d "$DB")

"${PSQL[@]}" <<'SQL'
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY, timezone text, app_language text, is_deleting boolean, date_of_birth date,
  notification_quiet_hours_start integer, notification_quiet_hours_end integer
);
CREATE TABLE public.kuls (
  id uuid PRIMARY KEY, calendar_latitude double precision, calendar_longitude double precision,
  calendar_timezone text, calendar_month_system text
);
CREATE TABLE public.kul_members (
  id uuid PRIMARY KEY, kul_id uuid NOT NULL REFERENCES public.kuls(id) ON DELETE CASCADE, user_id uuid NOT NULL
);
CREATE TABLE public.kul_family_members (
  id uuid PRIMARY KEY, kul_id uuid NOT NULL REFERENCES public.kuls(id) ON DELETE CASCADE,
  is_alive boolean DEFAULT true, spouse_id uuid REFERENCES public.kul_family_members(id) ON DELETE SET NULL,
  linked_user_id uuid
);
CREATE TABLE public.kul_events (
  id uuid PRIMARY KEY, kul_id uuid NOT NULL REFERENCES public.kuls(id) ON DELETE CASCADE, title text,
  member_id uuid REFERENCES public.kul_family_members(id) ON DELETE SET NULL, event_type text NOT NULL,
  event_date date NOT NULL, recurring boolean NOT NULL DEFAULT false, date_system text NOT NULL DEFAULT 'gregorian',
  masa smallint, paksha text, tithi smallint, month_system text, masa_is_adhika boolean NOT NULL DEFAULT false
);
CREATE TABLE public.notification_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, event_type text NOT NULL,
  event_id text NOT NULL, event_instance text NOT NULL, local_date date NOT NULL,
  audience_variant text NOT NULL DEFAULT 'general', scheduled_for timestamptz NOT NULL, timezone text,
  status text NOT NULL DEFAULT 'pending', decision_reason text, resolved_at timestamptz, updated_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, event_type, event_id, event_instance, local_date, audience_variant)
);
CREATE TABLE public.notification_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, notification_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending', error text, metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE FUNCTION public.canonical_notification_budget_type(text, text) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT $1';

CREATE FUNCTION public.t(p_ok boolean, p_name text) RETURNS text LANGUAGE sql AS
  $$ SELECT CASE WHEN p_ok IS TRUE THEN 'ok - ' ELSE 'not ok - ' END || p_name $$;
CREATE FUNCTION public.refused(p_sql text, p_message text, p_name text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RETURN 'not ok - ' || p_name || ' (accepted)';
EXCEPTION WHEN OTHERS THEN
  RETURN CASE WHEN SQLERRM = p_message THEN 'ok - ' ELSE 'not ok - ' END || p_name || ' [' || SQLERRM || ']';
END $$;
SQL

"${PSQL[@]}" -f "$BASE" >/dev/null
"${PSQL[@]}" -f "$MIGRATION" >/dev/null
"${PSQL[@]}" -f "$MIGRATION" >/dev/null   # applying twice must work

"${PSQL[@]}" >"$OUT" <<'SQL'
-- One family: guardian u1 and member u2; a living couple, a birthday person and a relative who has passed away.
INSERT INTO public.profiles (id, timezone, app_language, date_of_birth) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Asia/Kolkata', 'en', '1990-03-09'),
  ('00000000-0000-0000-0000-000000000002', 'Asia/Kolkata', 'hi', NULL);
SELECT public.t(bool_and(NOT wants_family_occasion_reminders AND family_occasion_time = '09:00'), 'off for existing accounts, 09:00')
  FROM public.profiles;
INSERT INTO public.kuls VALUES ('10000000-0000-0000-0000-000000000001', 23.1, 75.7, 'Asia/Kolkata', 'amanta');
INSERT INTO public.kul_members VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002');
INSERT INTO public.kul_family_members (id, kul_id, is_alive) VALUES
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', true),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', false);
UPDATE public.kul_family_members SET spouse_id = '30000000-0000-0000-0000-000000000002'
  WHERE id = '30000000-0000-0000-0000-000000000001';
INSERT INTO public.kul_events (id, kul_id, title, member_id, event_type, event_date, recurring) VALUES
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'A birthday', '30000000-0000-0000-0000-000000000001', 'birthday', '2027-01-05', true),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'An anniversary', '30000000-0000-0000-0000-000000000002', 'anniversary', '2027-01-05', true),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Passed away', '30000000-0000-0000-0000-000000000003', 'birthday', '2027-01-05', true);

SELECT public.t(public.notification_is_budget_exempt('family_occasion'), 'family_occasion is outside the daily limit');
SELECT public.t(public.notification_is_budget_exempt('family_remembrance'), 'family_remembrance still is too');

-- The candidate the producer would send for user u, events e, on the day (lead 0) or the day before (lead 1).
CREATE FUNCTION public.candidate(p_user uuid, p_events uuid[], p_lead int, p_instance text, p_generation int DEFAULT NULL)
RETURNS text LANGUAGE sql AS $$
  SELECT format(
    $q$INSERT INTO public.notification_candidates (user_id, event_type, event_id, event_instance, local_date, scheduled_for, timezone, metadata)
       VALUES (%L, 'family_occasion', 'kul-family-occasion', %L, %L, '2999-01-01', 'Asia/Kolkata', %L)$q$,
    p_user, p_instance, (DATE '2027-01-05' - p_lead),
    jsonb_build_object(
      'lead_days', p_lead, 'local_date', (DATE '2027-01-05' - p_lead)::text, 'timezone', 'Asia/Kolkata',
      'profile_generation', COALESCE(p_generation, p.family_occasion_opt_in_generation),
      'reminder_time', p.family_occasion_time, 'quiet_hours_start', p.notification_quiet_hours_start,
      'quiet_hours_end', p.notification_quiet_hours_end,
      'event_ids', to_jsonb(p_events), 'kul_ids', jsonb_build_array('10000000-0000-0000-0000-000000000001'),
      'event_sources', (SELECT jsonb_agg(jsonb_build_object(
          'event_id', e.id, 'event_generation', e.remembrance_generation, 'event_type', e.event_type, 'kul_id', e.kul_id,
          'membership_id', m.id, 'member_id', e.member_id, 'member_generation', fm.remembrance_generation,
          'event_date', e.event_date::text, 'occurrence_date', '2027-01-05',
          'calendar_generation', k.remembrance_generation))
        FROM public.kul_events e
        JOIN public.kul_members m ON m.kul_id = e.kul_id AND m.user_id = p_user
        JOIN public.kuls k ON k.id = e.kul_id
        LEFT JOIN public.kul_family_members fm ON fm.id = e.member_id
        WHERE e.id = ANY(p_events))))
  FROM public.profiles p WHERE p.id = p_user
$$;
CREATE FUNCTION public.run(p_sql text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN EXECUTE p_sql; END $$;
CREATE FUNCTION public.status_of(p_instance text) RETURNS text LANGUAGE sql AS
  $$ SELECT string_agg(status, ',' ORDER BY status) FROM public.notification_candidates WHERE event_instance = p_instance $$;

SELECT public.refused(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'off'),
  'family_occasion_candidate_requires_current_opt_in', 'nothing can be queued while the switch is off');
UPDATE public.profiles SET wants_family_occasion_reminders = true;
SELECT public.t(bool_and(family_occasion_opt_in_generation = 1), 'turning it on starts a new generation') FROM public.profiles;

SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'day-a'));
SELECT public.t(public.status_of('day-a') = 'pending', 'a current candidate is accepted');
SELECT public.refused(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'stale', 0),
  'family_occasion_candidate_requires_current_opt_in', 'an old opt-in generation is refused');
SELECT public.refused(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000003']::uuid[], 0, 'dead'),
  'family_occasion_candidate_source_changed', 'nothing for a person who has passed away');

SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 1, 'eve-a'));
SELECT public.t(public.status_of('day-a') = 'pending' AND public.status_of('eve-a') = 'pending', 'the day before and the day both wait');
INSERT INTO public.notification_schedule (user_id, notification_type, metadata)
  SELECT user_id, 'family_occasion', metadata || jsonb_build_object('candidate_id', id, 'local_date', local_date)
  FROM public.notification_candidates WHERE event_instance = 'day-a';
SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001',
  ARRAY['40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002']::uuid[], 0, 'day-ab'));
SELECT public.t(public.status_of('day-a') = 'cancelled' AND public.status_of('day-ab') = 'pending' AND public.status_of('eve-a') = 'pending',
  'a date added to the day replaces that reminder only');
SELECT public.t((SELECT status FROM public.notification_schedule) = 'cancelled', 'and its queued push');

UPDATE public.kul_events SET title = 'Renamed' WHERE id = '40000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-ab') = 'pending', 'renaming a date cancels nothing');
UPDATE public.kul_events SET event_date = '1990-01-06' WHERE id = '40000000-0000-0000-0000-000000000002';
SELECT public.t(public.status_of('day-ab') = 'cancelled' AND public.status_of('eve-a') = 'pending', 'moving a date cancels its reminders only');
UPDATE public.kul_events SET event_date = '2027-01-05' WHERE id = '40000000-0000-0000-0000-000000000002';

UPDATE public.kul_family_members SET is_alive = false WHERE id = '30000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('eve-a') = 'cancelled', 'marking someone passed away cancels queued reminders');
SELECT public.refused(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000002']::uuid[], 0, 'widow'),
  'family_occasion_candidate_source_changed', 'no anniversary reminder once either partner has passed away');
UPDATE public.kul_family_members SET is_alive = true WHERE id = '30000000-0000-0000-0000-000000000001';

UPDATE public.kul_family_members SET linked_user_id = '00000000-0000-0000-0000-000000000002'
  WHERE id = '30000000-0000-0000-0000-000000000001';
SELECT public.refused(public.candidate('00000000-0000-0000-0000-000000000002', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'own'),
  'family_occasion_candidate_source_changed', 'no one is reminded of their own birthday');
SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000002', ARRAY['40000000-0000-0000-0000-000000000002']::uuid[], 0, 'u2'));

SELECT public.refused(replace(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'wrongday'),
  '"occurrence_date": "2027-01-05"', '"occurrence_date": "2027-01-07"'),
  'family_occasion_candidate_source_changed', 'the send day must match the date it claims');

SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'day-c'));
UPDATE public.profiles SET family_occasion_time = '10:00' WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-c') = 'cancelled' AND public.status_of('u2') = 'pending', 'changing my time cancels my reminders only');
UPDATE public.profiles SET family_occasion_opt_in_generation = 99 WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT public.t(family_occasion_opt_in_generation = 2, 'the generation cannot be written by hand')
  FROM public.profiles WHERE id = '00000000-0000-0000-0000-000000000001';

SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'day-d'));
UPDATE public.profiles SET wants_family_occasion_reminders = false WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-d') = 'cancelled', 'turning it off cancels queued reminders');

DELETE FROM public.kul_members WHERE user_id = '00000000-0000-0000-0000-000000000002';
SELECT public.t(public.status_of('u2') = 'cancelled', 'leaving the Kutumb cancels my queued reminders');

UPDATE public.profiles SET wants_family_occasion_reminders = true WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000001']::uuid[], 0, 'day-e'));
DELETE FROM public.kul_events WHERE id = '40000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-e') = 'cancelled', 'deleting a date cancels its reminders');

-- The remaining ways family data changes: each cancels what it should, and none of them makes the write itself fail.
CREATE FUNCTION public.queue(p_instance text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-000000000002']::uuid[], 0, p_instance));
END $$;
INSERT INTO public.kul_events (id, kul_id, title, event_type, event_date) VALUES
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', 'A puja', 'puja', '2027-01-05');
SELECT public.queue('day-f');
UPDATE public.kul_events SET event_date = '2027-01-09' WHERE id = '40000000-0000-0000-0000-000000000009';
DELETE FROM public.kul_events WHERE id = '40000000-0000-0000-0000-000000000009';
SELECT public.t(public.status_of('day-f') = 'pending', 'another kind of date can be changed and deleted without touching them');
UPDATE public.kul_family_members SET spouse_id = NULL WHERE id = '30000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-f') = 'cancelled', 'changing who is married to whom cancels queued reminders');
SELECT public.queue('day-g');
UPDATE public.kuls SET calendar_timezone = 'Europe/London' WHERE id = '10000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('day-g') = 'cancelled', 'changing the family calendar cancels queued reminders');
SELECT public.queue('day-h');
DELETE FROM public.kul_family_members WHERE id = '30000000-0000-0000-0000-000000000002';
SELECT public.t(public.status_of('day-h') = 'cancelled', 'removing a person from the family tree works and cancels');

-- A reminder whose time has passed has been delivered: nothing relabels it.
INSERT INTO public.kul_events (id, kul_id, title, event_type, event_date, recurring) VALUES
  ('40000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'Delivered', 'birthday', '2027-01-05', true);
SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-00000000000a']::uuid[], 0, 'sent'));
UPDATE public.notification_candidates SET status = 'accepted', scheduled_for = now() - interval '1 minute' WHERE event_instance = 'sent';
UPDATE public.profiles SET family_occasion_time = '11:00' WHERE id = '00000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('sent') = 'accepted', 'a delivered reminder is left as delivered');
SELECT public.run(public.candidate('00000000-0000-0000-0000-000000000001', ARRAY['40000000-0000-0000-0000-00000000000a']::uuid[], 0, 'waiting'));
DELETE FROM public.kuls WHERE id = '10000000-0000-0000-0000-000000000001';
SELECT public.t(public.status_of('waiting') = 'cancelled' AND public.status_of('sent') = 'accepted',
  'deleting the whole Kutumb works and cancels only what had not gone out');
SQL

"${PSQL[@]}" -f "$ROLLBACK" >/dev/null
"${PSQL[@]}" >>"$OUT" <<'SQL'
SELECT public.t(NOT EXISTS (SELECT 1 FROM information_schema.columns
  WHERE table_name = 'profiles' AND column_name LIKE '%family_occasion%'), 'rollback removes the columns');
SELECT public.t(NOT public.notification_is_budget_exempt('family_occasion') AND public.notification_is_budget_exempt('family_remembrance'),
  'rollback restores the daily-limit list');
SELECT public.t(NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname LIKE '%family_occasion%'), 'rollback removes the functions');
SELECT public.t((SELECT status FROM public.notification_candidates WHERE event_instance = 'sent') = 'accepted', 'rollback keeps delivered history');
UPDATE public.profiles SET timezone = 'Europe/London';
SELECT public.t(true, 'profile edits still work after rollback');
SQL
"${PSQL[@]}" -f "$MIGRATION" >/dev/null
echo "ok - applies again after rollback" >>"$OUT"

grep -E "^(ok|not ok)" "$OUT"
passed=$(grep -c "^ok" "$OUT" || true)
failed=$(grep -c "^not ok" "$OUT" || true)
echo "passed=$passed failed=$failed"
[ "$failed" -eq 0 ]
