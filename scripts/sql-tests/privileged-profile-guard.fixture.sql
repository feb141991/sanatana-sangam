-- Minimal replica of the production objects the guard touches (policies and helper functions as read on 2026-12-07).
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;

create table public.kuls (id uuid primary key, invite_code text unique);
create table public.profiles (
  id uuid primary key,
  full_name text,
  is_admin boolean default false,
  is_banned boolean default false,
  ban_reason text,
  is_pro boolean not null default false,
  kul_id uuid references public.kuls(id) on delete set null
);
create table public.kul_members (
  kul_id uuid not null references public.kuls(id) on delete cascade,
  user_id uuid not null,
  role text not null,
  unique (kul_id, user_id)
);

grant usage on schema public to anon, authenticated, service_role;
grant all on public.profiles, public.kuls, public.kul_members to anon, authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.kul_members enable row level security;
create policy "read own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Users can insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "Users can update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy kul_members_select on public.kul_members for select to authenticated using (user_id = auth.uid());
create policy kul_members_insert on public.kul_members for insert to authenticated with check (user_id = auth.uid());
create policy kul_members_delete on public.kul_members for delete to authenticated using (user_id = auth.uid());

-- Stand-ins for create_kul / join_kul / leave_kul: SECURITY DEFINER writers of membership and profiles.kul_id.
create function public.join_kul(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare v_kul uuid;
begin
  select id into v_kul from kuls where invite_code = p_code;
  insert into kul_members values (v_kul, auth.uid(), 'sadhak');
  update profiles set kul_id = v_kul where id = auth.uid();
end $$;
create function public.leave_kul() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from kul_members where user_id = auth.uid();
  update profiles set kul_id = null where id = auth.uid();
end $$;

-- Runs one statement as the current role and always rolls it back: 'allowed' if it changed or returned a row.
create function public.probe(p_sql text) returns text language plpgsql as $$
declare n bigint;
begin
  begin
    execute p_sql;
    get diagnostics n = row_count;
    if n > 0 then raise exception 'probe_rollback'; end if;
    return 'denied';
  exception when others then
    if sqlerrm = 'probe_rollback' then return 'allowed'; end if;
    if sqlstate = '42501' then return 'denied'; end if;
    return 'error ' || sqlstate || ' ' || sqlerrm;
  end;
end $$;
grant execute on function public.probe(text), public.join_kul(text), public.leave_kul() to authenticated, service_role;

insert into public.kuls values
  ('00000000-0000-0000-0000-00000000000a', 'MINE01'),
  ('00000000-0000-0000-0000-00000000000b', 'THEIRS');
-- 1: ordinary person with no family. 2: banned person. 3: family member. 4: signed up, no profile row yet.
insert into public.profiles (id, is_banned, ban_reason, kul_id) values
  ('00000000-0000-0000-0000-000000000001', false, null, null),
  ('00000000-0000-0000-0000-000000000002', true, 'spam', null),
  ('00000000-0000-0000-0000-000000000003', false, null, '00000000-0000-0000-0000-00000000000a');
insert into public.kul_members values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000003', 'guardian');
