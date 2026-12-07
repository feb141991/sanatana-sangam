-- Rollback for 20261207202000_fix_deduct_karma_ledger_column.sql. Restores the previous body, which always fails.
begin;
set local lock_timeout = '5s';

create or replace function public.deduct_karma(p_user_id uuid, p_amount integer)
returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  v_current_score integer;
begin
  -- Lock the row so concurrent calls don't double-deduct
  select seva_score into v_current_score from public.profiles where id = p_user_id for update;

  if v_current_score is null then
    return false;
  end if;

  if v_current_score < p_amount then
    return false;
  end if;

  update public.profiles set seva_score = seva_score - p_amount where id = p_user_id;

  insert into public.karma_ledger (user_id, reason, amount, date)
  values (p_user_id, 'challenge_unlock_seva', -p_amount, current_date)
  on conflict do nothing;

  return true;
end;
$function$;

commit;
