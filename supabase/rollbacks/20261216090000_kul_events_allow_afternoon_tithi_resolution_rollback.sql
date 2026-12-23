-- Rollback for 20261216090000_kul_events_allow_afternoon_tithi_resolution.sql.
-- Roll the backend back first: code that saves 'afternoon' cannot write once this has run.
-- It refuses, and changes nothing, while any row is saved as 'afternoon'. Those families' dates were found by that rule;
-- relabelling them 'sunrise' would be false, so an operator decides what happens to them before this can run.

begin;
set local lock_timeout = '5s';

-- Held until commit, so no 'afternoon' row can arrive between the check and the narrower constraint.
lock table public.kul_events in share row exclusive mode;

do $$
declare
  v_afternoon bigint;
begin
  select count(*) into v_afternoon from public.kul_events where tithi_resolution = 'afternoon';
  if v_afternoon > 0 then
    raise exception '% family date(s) are saved by the afternoon rule; decide what happens to them before rolling back', v_afternoon;
  end if;
end;
$$;

alter table public.kul_events
  drop constraint if exists kul_events_tithi_resolution_check,
  add constraint kul_events_tithi_resolution_check check (tithi_resolution = 'sunrise');

comment on column public.kul_events.tithi_resolution is
  'This release supports only tithi active at local sunrise; it does not claim ritual muhurta selection.';

commit;
