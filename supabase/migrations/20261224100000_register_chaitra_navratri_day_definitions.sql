-- Names for the nine days of Chaitra Navratri. The rules have dated them since September; without a row here the
-- calendar has nothing to save the dates under. No date is created or published by this migration.
-- Names: Devi Kavacham (Durga Saptashati), verses 3 to 5, read on 24 December 2026 in two transcriptions
-- (devimahatmyam.aurobharati.in, greenmesg.org), not in a printed edition. "Ram Navami" is left out of the ninth name:
-- the two fall on different days in some years (2028: 3 and 4 April).
-- NOT APPLIED: needs the founder's approval.
-- Risk review: rows only. No function, column, policy, grant or default changes; no existing row is touched; no lock
-- beyond the insert; every reader already handles the nine autumn days, which have the same form.
-- Rollback: supabase/rollbacks/20261224100000_register_chaitra_navratri_day_definitions_rollback.sql
begin;

insert into public.observance_definitions (
  slug, display_name, kind, tradition, calendar_rule_type,
  verification_type, route_kind, route_slug, emoji, active,
  is_shared, guarantee_level, description
) values
  ('chaitra-navratri-day-1-shailaputri', 'Chaitra Navratri Day 1 — Shailaputri', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'First day of Chaitra Navratri, worship of Goddess Shailaputri.'),
  ('chaitra-navratri-day-2-brahmacharini', 'Chaitra Navratri Day 2 — Brahmacharini', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Second day of Chaitra Navratri, worship of Goddess Brahmacharini.'),
  ('chaitra-navratri-day-3-chandraghanta', 'Chaitra Navratri Day 3 — Chandraghanta', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Third day of Chaitra Navratri, worship of Goddess Chandraghanta.'),
  ('chaitra-navratri-day-4-kushmanda', 'Chaitra Navratri Day 4 — Kushmanda', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Fourth day of Chaitra Navratri, worship of Goddess Kushmanda.'),
  ('chaitra-navratri-day-5-skandamata', 'Chaitra Navratri Day 5 — Skandamata', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Fifth day of Chaitra Navratri, worship of Goddess Skandamata.'),
  ('chaitra-navratri-day-6-katyayani', 'Chaitra Navratri Day 6 — Katyayani', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Sixth day of Chaitra Navratri, worship of Goddess Katyayani.'),
  ('chaitra-navratri-day-7-kalaratri', 'Chaitra Navratri Day 7 — Kalaratri', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Seventh day of Chaitra Navratri, worship of Goddess Kalaratri.'),
  ('chaitra-navratri-day-8-mahagauri', 'Chaitra Navratri Day 8 — Mahagauri', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Eighth day of Chaitra Navratri, worship of Goddess Mahagauri.'),
  ('chaitra-navratri-day-9-siddhidatri', 'Chaitra Navratri Day 9 — Siddhidatri', 'major', 'hindu', 'lunar_tithi_span', 'lunar_tithi', 'vrat', 'chaitra-navratri', '🪔', true, false, 'manual_review_required', 'Ninth day of Chaitra Navratri, worship of Goddess Siddhidatri.')
on conflict (slug) do nothing;

do $$
begin
  if (select count(*) from public.observance_definitions
      where slug like 'chaitra-navratri-day-%' and route_slug = 'chaitra-navratri' and kind = 'major' and active) <> 9 then
    raise exception 'The nine Chaitra Navratri days are not all there in the expected form';
  end if;
end $$;

commit;
