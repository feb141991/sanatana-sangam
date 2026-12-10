-- Rollback for 20261207192539_guard_privileged_profile_fields.sql.
-- WARNING: this reopens the hole (self-made admin, self-unban, joining another family). Use only if the guard breaks a
-- legitimate write, and replace it with a corrected guard the same day.
begin;
set local lock_timeout = '5s';

drop trigger if exists guard_profile_privileged_fields on public.profiles;
drop function if exists public.guard_profile_privileged_fields();

grant insert on public.kul_members to authenticated, anon;
drop policy if exists kul_members_insert on public.kul_members;
create policy kul_members_insert on public.kul_members
  for insert to authenticated
  with check (user_id = (select auth.uid()));

commit;
