-- Rollback for 20261209100000_vaishnava_tradition_profile_and_retire_kannada_telugu.sql.
-- Restores the kannada_telugu_amanta calendar profile exactly as production held it on 2026-12-08, and removes the
-- `vaishnava` tradition profile only if nothing references it. With the row gone, a profile holding `vaishnava` falls
-- back to `unspecified` (Smarta) through the server's lookup, not to an unknown method.

begin;
set local lock_timeout = '5s';

insert into public.calendar_profiles (
  slug, display_name, region, month_system, solar_month_rule, era, month_name_locale, ayanamsha, sunrise_rule,
  version, citation, scholarly_status, reviewed_by, reviewed_at, review_notes, effective_from, created_at, updated_at
) values (
  'kannada_telugu_amanta', 'Kannada & Telugu', 'Karnataka / Andhra / Telangana', 'amanta', null, 'shaka', 'kn',
  'lahiri', 'upper_limb_refracted', '1.0.0', 'calendar-profiles.md §4', 'approved', 'Prince Sharma',
  '2026-08-17T23:26:41.620953+00:00',
  'Ratifies the amanta/purnimanta month-system determination for this profile -- era is a display label only, never read by the date-computation path (verified 2026-08-17). Does not certify that every festival date has been individually human-checked under this specific profile; the 8 krishna-paksha rules (D32) still need their own per-festival system ruling regardless.',
  '2026-08-17', '2026-08-05T22:12:32.096015+00:00', '2026-08-05T22:12:32.096015+00:00'
)
on conflict (slug) do nothing;

do $$
begin
  if exists (select 1 from public.observance_occurrences where spiritual_tradition = 'vaishnava')
     or exists (select 1 from public.observance_review_queue where spiritual_tradition = 'vaishnava')
  then
    raise exception 'tradition profile vaishnava is referenced; remove those rows first';
  end if;
end $$;

delete from public.tradition_profiles where slug = 'vaishnava';

commit;
