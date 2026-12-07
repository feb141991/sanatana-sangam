-- Privileged profile fields and family membership are written by the server only. APPLIED to production on 2026-12-07 19:25 UTC (recorded as 20261207192539) and verified there.
--
-- Found 2026-12-07, confirmed from the production catalog (read only): `authenticated` held INSERT and UPDATE on profiles.is_admin,
-- is_banned, ban_reason, is_pro and kul_id, the only row policy checked ownership, and no trigger watched them; and
-- kul_members_insert allowed any signed-in person to add their own row to ANY family with ANY role (its only check was
-- user_id = auth.uid()). With a direct Supabase call a person could make themselves admin, lift their own ban, point their
-- profile at another family, or join another family as its guardian (the invite code never entered into it).
--
-- Rule, for the API roles `authenticated` and `anon` only (service_role, postgres and SECURITY DEFINER functions are exempt):
--   1. a new profile row cannot arrive with is_admin or is_banned true, a ban_reason, is_pro true or a kul_id;
--   2. an update cannot change any of those five. A write that re-sends the same value passes;
--   3. kul_members rows are created only by create_kul / join_kul (SECURITY DEFINER) and the service role.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Function overload trap (PGRST203): one NEW trigger function, public.guard_profile_privileged_fields(); nothing is
--      replaced. It returns trigger and is not callable as an RPC.
--   2. Callers: kul_id is set by create_kul, join_kul, leave_kul, remove_kul_member and repair_kul_membership, all SECURITY
--      DEFINER. is_admin, is_banned and ban_reason are written by the admin routes through the service-role client. No Native
--      or backend code inserts into kul_members or sends any of the five columns with a user's own token, so installed app
--      versions are unaffected. The retired web client's guardian promote (UPDATE) and self-delete are unchanged.
--      ON DELETE actions on profiles.kul_id run as the table owner and are exempt.
--   3. Data and opt-outs: no UPDATE, no default or column change; no consent or reminder flag is touched. Production on
--      2026-12-07: 37 profiles, 0 admin, 0 banned, 0 pro, 6 with a kul_id; 6 kul_members rows, all guardians who created
--      their own Kul; 0 profiles whose kul_id lacks a matching membership.
--   4. Locks: CREATE TRIGGER, DROP POLICY and REVOKE take brief locks on profiles and kul_members (no scan, no rewrite).
--      lock_timeout 5s so it fails fast instead of queueing behind a long transaction.
--   5. Rollback: supabase/rollbacks/20261207192539_guard_privileged_profile_fields_rollback.sql (it reopens the hole).
--      Both files are exercised by scripts/test-privileged-profile-guard.sh against a local Postgres.

begin;
set local lock_timeout = '5s';

create function public.guard_profile_privileged_fields() returns trigger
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

revoke all on function public.guard_profile_privileged_fields() from public;

create trigger guard_profile_privileged_fields
  before insert or update on public.profiles
  for each row execute function public.guard_profile_privileged_fields();

drop policy if exists kul_members_insert on public.kul_members;
revoke insert on public.kul_members from authenticated, anon;

commit;
