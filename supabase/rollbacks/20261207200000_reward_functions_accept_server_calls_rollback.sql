-- Rollback for 20261207200000_reward_functions_accept_server_calls.sql.
-- Only valid before step 2 (the reward lock) or after step 2 has itself been rolled back.
begin;
set local lock_timeout = '5s';

create or replace function public.increment_karma(p_user_id uuid, p_amount integer)
returns void language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_amount integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'Cannot modify another user''s karma';
  end if;

  v_amount := greatest(-500, least(500, p_amount));

  update public.profiles
  set seva_score = coalesce(seva_score, 0) + v_amount
  where id = v_user_id;
end;
$function$;

create or replace function public.increment_period_seva(p_user_id uuid, p_points integer)
returns void language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'Cannot award seva to another user';
  end if;
  if p_points is null or p_points < 1 or p_points > 500 then
    raise exception 'p_points out of allowed range (1-500)';
  end if;

  update public.profiles
  set seva_score   = coalesce(seva_score, 0) + p_points,
      weekly_seva  = coalesce(weekly_seva, 0) + p_points,
      monthly_seva = coalesce(monthly_seva, 0) + p_points
  where id = v_user_id;
end;
$function$;

create or replace function public.increment_streak_freeze(p_user_id uuid, p_amount integer default 1)
returns integer language plpgsql set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  next_count integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'Cannot modify another user''s streak freeze count';
  end if;

  update public.profiles
  set streak_freeze_count = least(3, greatest(0, coalesce(streak_freeze_count, 0) + p_amount))
  where id = v_user_id
  returning streak_freeze_count into next_count;

  return coalesce(next_count, 0);
end;
$function$;

alter function public.mark_shloka_read(text) security invoker;

commit;
