-- Step 2 of 2: scores, karma and streaks are written by the server only. NOT applied to any database by this commit.
-- Apply AFTER step 1 (20261207200000) AND after the routes using the service-role client are live in production.
--
-- Found 2026-12-07/08: a signed-in person could UPDATE their own seva_score, karma_points and streak columns, call
-- increment_karma / increment_period_seva / increment_streak_freeze directly and repeatedly, and write their own rows in
-- karma_ledger and nitya_karma_streaks. The earlier guard (20261207192539) did not cover these.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Overloads: guard_profile_privileged_fields() is replaced with the same (empty) signature.
--   2. Callers: complete_japa_session, award_karma, record_vrat_observation and mark_shloka_read are SECURITY DEFINER and
--      exempt. /api/quiz/save, /api/quiz/practice, /api/sadhana/perfect-day, /api/sadhana/use-freeze and
--      /api/sankalpa/complete use the service-role client (deploy first). Native writes none of these directly since
--      5095a1b (2026-07-11); a build older than that would fail to record a shloka read. The retired web Japa screen's
--      browser-side bonus stops applying.
--   3. Data: no UPDATE, no default or column change.
--   4. Locks: brief catalog locks on profiles, karma_ledger and nitya_karma_streaks.
--   5. Rollback: supabase/rollbacks/20261207201000_lock_reward_values_rollback.sql (it reopens the hole).

begin;
set local lock_timeout = '5s';

create or replace function public.guard_profile_privileged_fields() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.is_admin is true or new.is_banned is true or new.ban_reason is not null
       or new.is_pro is true or new.kul_id is not null
       or new.pro_activated_at is not null or new.pro_note is not null
       or new.is_founding_member is true or new.founding_number is not null
       or coalesce(new.seva_score, 0) <> 0 or coalesce(new.weekly_seva, 0) <> 0 or coalesce(new.monthly_seva, 0) <> 0
       or coalesce(new.karma_points, 0) <> 0 or coalesce(new.shloka_streak, 0) <> 0 or new.last_shloka_date is not null
       or coalesce(new.streak_freeze_count, 0) <> 0 or new.last_freeze_used is not null then
      raise exception 'profile_field_protected' using errcode = '42501';
    end if;
  elsif (new.is_admin, new.is_banned, new.ban_reason, new.is_pro, new.kul_id,
         new.pro_activated_at, new.pro_note, new.is_founding_member, new.founding_number,
         new.seva_score, new.weekly_seva, new.monthly_seva, new.karma_points,
         new.shloka_streak, new.last_shloka_date, new.streak_freeze_count, new.last_freeze_used)
        is distinct from
        (old.is_admin, old.is_banned, old.ban_reason, old.is_pro, old.kul_id,
         old.pro_activated_at, old.pro_note, old.is_founding_member, old.founding_number,
         old.seva_score, old.weekly_seva, old.monthly_seva, old.karma_points,
         old.shloka_streak, old.last_shloka_date, old.streak_freeze_count, old.last_freeze_used) then
    raise exception 'profile_field_protected' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function public.increment_karma(uuid, integer) from public, anon, authenticated;
revoke execute on function public.increment_period_seva(uuid, integer) from public, anon, authenticated;
revoke execute on function public.increment_streak_freeze(uuid, integer) from public, anon, authenticated;

drop policy if exists users_insert_own_karma_ledger on public.karma_ledger;
revoke insert, update, delete on public.karma_ledger from anon, authenticated;
revoke insert, update, delete on public.nitya_karma_streaks from anon, authenticated;

commit;
