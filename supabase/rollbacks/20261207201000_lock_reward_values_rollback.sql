-- Rollback for 20261207201000_lock_reward_values.sql.
-- WARNING: reopens self-written scores and streaks. Restores the guard as 20261207192539 left it.
begin;
set local lock_timeout = '5s';

create or replace function public.guard_profile_privileged_fields() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- current_user is the invoking role (this function is SECURITY INVOKER; PostgREST runs as `authenticated` or `anon`).
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.is_admin is true or new.is_banned is true or new.ban_reason is not null
       or new.is_pro is true or new.kul_id is not null then
      raise exception 'profile_field_protected' using errcode = '42501';
    end if;
  elsif new.is_admin is distinct from old.is_admin
     or new.is_banned is distinct from old.is_banned
     or new.ban_reason is distinct from old.ban_reason
     or new.is_pro is distinct from old.is_pro
     or new.kul_id is distinct from old.kul_id then
    raise exception 'profile_field_protected' using errcode = '42501';
  end if;

  return new;
end;
$$;

grant execute on function public.increment_karma(uuid, integer) to authenticated;
grant execute on function public.increment_period_seva(uuid, integer) to authenticated;
grant execute on function public.increment_streak_freeze(uuid, integer) to authenticated;

grant insert, update, delete on public.karma_ledger to anon, authenticated;
grant insert, update, delete on public.nitya_karma_streaks to anon, authenticated;
drop policy if exists users_insert_own_karma_ledger on public.karma_ledger;
create policy users_insert_own_karma_ledger on public.karma_ledger
  for insert to authenticated with check (user_id = (select auth.uid()));

commit;
