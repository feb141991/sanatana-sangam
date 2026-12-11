-- Calendar variant clean-up (founder decisions 2026-12-08).
--
-- 1. Adds a `vaishnava` tradition profile. The app offers "Vaishnava" as a Hindu sampradaya (tradition_subcategories key
--    `vaishnava`) but tradition_profiles had no row for it, so the festival-date method was unknown and Janmashtami and
--    Yogini Ekadashi showed no date. Founder decision: a plain Vaishnava choice uses the Vaishnava method, the same values
--    as the existing gaudiya_iskcon, sri_vaishnava and swaminarayan rows. Not council ratified: '[S] ratification pending',
--    like every other tradition profile. (The server-side lookup that maps `iskcon` to `gaudiya_iskcon` and falls back to
--    `unspecified` is code: src/lib/calendar/tradition-profile-lookup.ts.)
-- 2. Removes the calendar profile `kannada_telugu_amanta`. It was split into kannada_amanta and telugu_amanta on
--    2026-08-05, is not offered by the app, and on 2026-12-08 production had 0 profiles and 0 observance_occurrences
--    using it. The 34 observance_materialisation_batches rows naming it (all status 'retired', 2026-08-12) have no
--    foreign key and are kept as history.
--
-- ROC pre-flight (AGENTS.md section 4):
--  1. Function overload trap (PGRST203): no function is created or changed.
--  2. Caller contract: tradition_profiles is read by slug (request-profile.ts, home-summary, festival quiz series); a new
--     row changes nothing for a profile that does not hold `vaishnava` (0 profiles on 2026-12-08). Older deployed
--     servers look up `vaishnava` by slug and simply start finding it. No client reads calendar_profiles for this slug.
--  3. User data and opt-out safety: no user row is updated. The delete is guarded: it refuses to run if any profile,
--     occurrence or review-queue row references the slug.
--  4. Locks: both tables have about ten rows. lock_timeout 5s fails fast.
--  5. Rollback: supabase/rollbacks/20261209100000_vaishnava_tradition_profile_and_retire_kannada_telugu_rollback.sql.
--  RLS/privileges: no policy or grant changes; the new row inherits the table's existing read policy.

begin;
set local lock_timeout = '5s';

insert into public.tradition_profiles (
  slug, display_name, ekadashi_method, janmashtami_method, shivaratri_method, paran_rule, scholarly_status
) values (
  'vaishnava', 'Vaishnava', 'vaishnava_suddha', 'vaishnava_rohini', 'nishita', 'vaishnava_strict', '[S] ratification pending'
)
on conflict (slug) do nothing;

do $$
begin
  if exists (select 1 from public.profiles where calendar_profile = 'kannada_telugu_amanta')
     or exists (select 1 from public.observance_occurrences where calendar_profile = 'kannada_telugu_amanta')
     or exists (select 1 from public.observance_review_queue where calendar_profile = 'kannada_telugu_amanta')
     or exists (select 1 from public.observance_materialisation_manifests where calendar_profile = 'kannada_telugu_amanta')
  then
    raise exception 'kannada_telugu_amanta is still referenced; not removing it';
  end if;
end $$;

delete from public.calendar_profiles where slug = 'kannada_telugu_amanta';

commit;
