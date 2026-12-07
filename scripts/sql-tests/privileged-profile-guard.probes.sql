-- One line per probe: kind|name|result. kind is 'attack' (must be denied with the guard) or 'legit' (must stay allowed).
set role authenticated;

set app.uid = '00000000-0000-0000-0000-000000000001';
select 'attack', 'make-self-admin', probe($q$update profiles set is_admin = true where id = auth.uid()$q$);
select 'attack', 'make-self-pro', probe($q$update profiles set is_pro = true where id = auth.uid()$q$);
select 'attack', 'point-at-other-family', probe($q$update profiles set kul_id = '00000000-0000-0000-0000-00000000000b' where id = auth.uid()$q$);
select 'attack', 'insert-self-as-guardian', probe($q$insert into kul_members values ('00000000-0000-0000-0000-00000000000b', auth.uid(), 'guardian')$q$);
select 'attack', 'upsert-self-admin', probe($q$insert into profiles (id, is_admin) values (auth.uid(), true) on conflict (id) do update set is_admin = excluded.is_admin$q$);
select 'legit', 'edit-name', probe($q$update profiles set full_name = 'x' where id = auth.uid()$q$);
select 'legit', 'upsert-without-guarded-columns', probe($q$insert into profiles (id, full_name) values (auth.uid(), 'x') on conflict (id) do update set full_name = excluded.full_name$q$);
select 'legit', 'join-by-invite-function', probe($q$select join_kul('MINE01')$q$);

set app.uid = '00000000-0000-0000-0000-000000000002';
select 'attack', 'lift-own-ban', probe($q$update profiles set is_banned = false where id = auth.uid()$q$);
select 'attack', 'clear-ban-reason', probe($q$update profiles set ban_reason = null where id = auth.uid()$q$);
select 'legit', 'banned-person-edits-name', probe($q$update profiles set full_name = 'x' where id = auth.uid()$q$);

set app.uid = '00000000-0000-0000-0000-000000000003';
select 'legit', 'resend-same-values', probe($q$update profiles set kul_id = kul_id, is_admin = is_admin, full_name = 'x' where id = auth.uid()$q$);
select 'legit', 'upsert-member-without-guarded-columns', probe($q$insert into profiles (id, full_name) values (auth.uid(), 'x') on conflict (id) do update set full_name = excluded.full_name$q$);
select 'legit', 'leave-function', probe($q$select leave_kul()$q$);

set app.uid = '00000000-0000-0000-0000-000000000004';
select 'attack', 'new-row-as-admin', probe($q$insert into profiles (id, is_admin) values (auth.uid(), true)$q$);
select 'attack', 'new-row-in-a-family', probe($q$insert into profiles (id, kul_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000b')$q$);
select 'legit', 'new-ordinary-row', probe($q$insert into profiles (id, full_name) values (auth.uid(), 'x')$q$);

reset role;
set role service_role;
select 'legit', 'service-role-admin-and-ban', probe($q$update profiles set is_admin = true, is_banned = true, ban_reason = 'x' where id = '00000000-0000-0000-0000-000000000001'$q$);
select 'legit', 'service-role-adds-member', probe($q$insert into kul_members values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000001', 'sadhak')$q$);
reset role;
select 'legit', 'family-delete-clears-kul-id', probe($q$delete from kuls where id = '00000000-0000-0000-0000-00000000000a'$q$);
