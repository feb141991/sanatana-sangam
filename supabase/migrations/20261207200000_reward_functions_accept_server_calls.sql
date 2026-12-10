-- Step 1 of 2: let the server (service role) call the reward functions. NOT applied to any database by this commit.
-- Apply BEFORE deploying the routes that call them with the service-role client; they raise 'Not authenticated' for it today.
-- Signed-in callers behave exactly as before, so this step changes nothing for anyone on its own.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Overloads: increment_karma, increment_period_seva and increment_streak_freeze keep their names, argument types,
--      names, order and defaults, so CREATE OR REPLACE replaces them in place. mark_shloka_read is only altered.
--   2. Callers: unchanged signatures and results. mark_shloka_read becomes SECURITY DEFINER; it already derives the person
--      from auth.uid(), takes no user id and has a fixed search_path.
--   3. Data: none.
--   4. Locks: function definitions only.
--   5. Rollback: supabase/rollbacks/20261207200000_reward_functions_accept_server_calls_rollback.sql

begin;
set local lock_timeout = '5s';

create or replace function public.increment_karma(p_user_id uuid, p_amount integer)
returns void language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_amount integer;
begin
  if v_user_id is null and current_user not in ('service_role', 'postgres') then
    raise exception 'Not authenticated';
  end if;
  if v_user_id is not null and p_user_id is distinct from v_user_id then
    raise exception 'Cannot modify another user''s karma';
  end if;

  v_amount := greatest(-500, least(500, p_amount));

  update public.profiles
  set seva_score = coalesce(seva_score, 0) + v_amount
  where id = p_user_id;
end;
$function$;

create or replace function public.increment_period_seva(p_user_id uuid, p_points integer)
returns void language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null and current_user not in ('service_role', 'postgres') then
    raise exception 'Not authenticated';
  end if;
  if v_user_id is not null and p_user_id is distinct from v_user_id then
    raise exception 'Cannot award seva to another user';
  end if;
  if p_points is null or p_points < 1 or p_points > 500 then
    raise exception 'p_points out of allowed range (1-500)';
  end if;

  update public.profiles
  set seva_score   = coalesce(seva_score, 0) + p_points,
      weekly_seva  = coalesce(weekly_seva, 0) + p_points,
      monthly_seva = coalesce(monthly_seva, 0) + p_points
  where id = p_user_id;
end;
$function$;

create or replace function public.increment_streak_freeze(p_user_id uuid, p_amount integer default 1)
returns integer language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  next_count integer;
begin
  if v_user_id is null and current_user not in ('service_role', 'postgres') then
    raise exception 'Not authenticated';
  end if;
  if v_user_id is not null and p_user_id is distinct from v_user_id then
    raise exception 'Cannot modify another user''s streak freeze count';
  end if;

  update public.profiles
  set streak_freeze_count = least(3, greatest(0, coalesce(streak_freeze_count, 0) + p_amount))
  where id = p_user_id
  returning streak_freeze_count into next_count;

  return coalesce(next_count, 0);
end;
$function$;

alter function public.mark_shloka_read(text) security definer;

commit;
