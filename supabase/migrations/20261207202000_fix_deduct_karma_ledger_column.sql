-- deduct_karma inserted into karma_ledger.date, a column that does not exist (it is earned_date), so every call failed.
-- NOT applied to any database by this commit. Independent of the other 20261207 migrations.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Overloads: same name, argument types, names and order, so CREATE OR REPLACE replaces it in place.
--   2. Callers: only /api/challenge/unlock, which now calls it with the service-role client. Execute grants are unchanged.
--   3. Data: none.
--   4. Locks: function definition only.
--   5. Rollback: supabase/rollbacks/20261207202000_fix_deduct_karma_ledger_column_rollback.sql (restores the broken body).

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

  insert into public.karma_ledger (user_id, reason, amount, earned_date)
  values (p_user_id, 'challenge_unlock_seva', -p_amount, current_date);

  return true;
end;
$function$;

commit;
