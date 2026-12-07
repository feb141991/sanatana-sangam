-- Loaded after privileged-profile-guard.fixture.sql and 20261207192539. Functions as read from production on 2026-12-08.
alter table public.profiles
  add column seva_score integer default 0,
  add column weekly_seva integer default 0,
  add column monthly_seva integer default 0,
  add column karma_points integer not null default 0,
  add column shloka_streak integer default 0,
  add column last_shloka_date date,
  add column streak_freeze_count integer default 0,
  add column last_freeze_used date,
  add column pro_activated_at timestamptz,
  add column pro_note text,
  add column is_founding_member boolean not null default false,
  add column founding_number integer;

create table public.karma_ledger (user_id uuid not null, amount integer not null, reason text);
create table public.nitya_karma_streaks (user_id uuid primary key, current_streak integer);
grant all on public.karma_ledger, public.nitya_karma_streaks to anon, authenticated, service_role;
alter table public.karma_ledger enable row level security;
alter table public.nitya_karma_streaks enable row level security;
create policy users_insert_own_karma_ledger on public.karma_ledger for insert to authenticated with check (user_id = auth.uid());
create policy "Users manage own nitya streaks" on public.nitya_karma_streaks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create function public.increment_karma(p_user_id uuid, p_amount integer) returns void
language plpgsql set search_path to 'public' as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_user_id is distinct from v_user_id then raise exception 'Cannot modify another user''s karma'; end if;
  update public.profiles set seva_score = coalesce(seva_score, 0) + greatest(-500, least(500, p_amount)) where id = v_user_id;
end $$;
create function public.increment_period_seva(p_user_id uuid, p_points integer) returns void
language plpgsql set search_path to 'public' as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_user_id is distinct from v_user_id then raise exception 'Cannot award seva to another user'; end if;
  update public.profiles set seva_score = coalesce(seva_score, 0) + p_points where id = v_user_id;
end $$;
create function public.increment_streak_freeze(p_user_id uuid, p_amount integer default 1) returns integer
language plpgsql set search_path to 'public' as $$
declare v_user_id uuid := auth.uid(); next_count integer;
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_user_id is distinct from v_user_id then raise exception 'Cannot modify another user''s streak freeze count'; end if;
  update public.profiles set streak_freeze_count = least(3, greatest(0, coalesce(streak_freeze_count, 0) + p_amount))
  where id = v_user_id returning streak_freeze_count into next_count;
  return coalesce(next_count, 0);
end $$;
create function public.mark_shloka_read(p_timezone text default 'UTC') returns integer
language plpgsql set search_path to 'public' as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  update public.profiles set shloka_streak = coalesce(shloka_streak, 0) + 1, last_shloka_date = current_date,
    seva_score = coalesce(seva_score, 0) + 5 where id = v_user_id;
  return 1;
end $$;

revoke all on function public.increment_karma(uuid, integer), public.increment_period_seva(uuid, integer),
  public.increment_streak_freeze(uuid, integer), public.mark_shloka_read(text) from public;
grant execute on function public.increment_karma(uuid, integer), public.increment_period_seva(uuid, integer),
  public.increment_streak_freeze(uuid, integer), public.mark_shloka_read(text) to authenticated, service_role;
