-- Undo 20261231100359_kul_family_occasion_reminders (formerly 20261224160000). Turn the producer off first (remove
-- NOTIFICATION_CANDIDATE_MODE_FAMILY_OCCASION), and deploy a backend that no longer selects these columns, or accept
-- that the dispatcher falls back to treating the reminder as off. Run this BEFORE any rollback of 20261003174633.
-- It deletes every family_occasion opt-in; export them first if they must be restored.

begin;
set local lock_timeout = '5s';

UPDATE public.notification_candidates
SET status = 'cancelled', decision_reason = 'family_occasion_feature_rollback', resolved_at = now(), updated_at = now()
WHERE event_type = 'family_occasion'
  AND (status IN ('pending', 'resolving', 'deferred', 'parked') OR (status = 'accepted' AND scheduled_for > now()));

UPDATE public.notification_schedule
SET status = 'cancelled', error = 'family_occasion_feature_rollback'
WHERE notification_type = 'family_occasion' AND status IN ('pending', 'sending');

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
    'observance_series', 'sankranti', 'sanskar_milestone', 'family_remembrance'
  ]::TEXT[]);
$$;

REVOKE ALL ON FUNCTION public.notification_is_budget_exempt(TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notification_is_budget_exempt(TEXT, TEXT)
  TO service_role;

DROP TRIGGER IF EXISTS handle_family_occasion_preference_change ON public.profiles;
DROP TRIGGER IF EXISTS validate_family_occasion_candidate ON public.notification_candidates;
DROP TRIGGER IF EXISTS supersede_family_occasion_candidate ON public.notification_candidates;
DROP TRIGGER IF EXISTS handle_family_occasion_membership_delete ON public.kul_members;
DROP TRIGGER IF EXISTS handle_family_occasion_calendar_change ON public.kuls;
DROP TRIGGER IF EXISTS handle_family_occasion_member_change ON public.kul_family_members;
DROP TRIGGER IF EXISTS handle_family_occasion_event_change ON public.kul_events;

DROP FUNCTION IF EXISTS public.handle_family_occasion_preference_change();
DROP FUNCTION IF EXISTS public.validate_family_occasion_candidate();
DROP FUNCTION IF EXISTS public.supersede_family_occasion_candidate();
DROP FUNCTION IF EXISTS public.handle_family_occasion_membership_delete();
DROP FUNCTION IF EXISTS public.handle_family_occasion_calendar_change();
DROP FUNCTION IF EXISTS public.handle_family_occasion_member_change();
DROP FUNCTION IF EXISTS public.handle_family_occasion_event_change();
DROP FUNCTION IF EXISTS public.cancel_family_occasion(uuid, uuid, uuid, text);

DROP INDEX IF EXISTS public.idx_profiles_family_occasion_opted_in;
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_family_occasion_time_check,
  DROP CONSTRAINT IF EXISTS profiles_family_occasion_generation_check,
  DROP COLUMN IF EXISTS wants_family_occasion_reminders,
  DROP COLUMN IF EXISTS family_occasion_time,
  DROP COLUMN IF EXISTS family_occasion_opt_in_generation;

commit;
