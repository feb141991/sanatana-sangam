-- Register the definitions that 74 new rules in rules.json write against
-- (the occasions the books date that the app did not). No occurrence is created
-- or published by this migration, and no reminder is sent: new occurrences are
-- written unverified until someone reviews them.
-- NOT APPLIED: needs the founder's approval and the pre-flight in AGENTS.md.
-- RLS/privileges/types: no table, policy, grant, function or column changes.
-- Existing rows are left untouched (on conflict do nothing), with one exception at the end: Hanuman Jayanti's
-- description gains the Ekadashi note the founder accepted on 2026-12-15 (only if it still reads as it did then).
-- Rollback: supabase/rollbacks/20261215090000_register_book_occasion_definitions_rollback.sql
begin;

insert into public.observance_definitions (
  slug, display_name, kind, tradition, calendar_rule_type,
  verification_type, route_kind, route_slug, emoji, active,
  is_shared, guarantee_level, description
) values
  ('matsya-jayanti', 'Matsya Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐟', true, false, 'manual_review_required', 'The fish avatar''s day: Chaitra Shukla Tritiya, in the afternoon. Other texts give other months and tithis by sect.'),
  ('damanotsava', 'Damanotsava', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌿', true, false, 'manual_review_required', 'Offering of the damana leaf to Vishnu on Chaitra Shukla Dvadashi.'),
  ('ananga-trayodashi', 'Ananga Trayodashi', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌸', true, false, 'manual_review_required', 'Worship of Ananga on Chaitra Shukla Trayodashi.'),
  ('parashurama-jayanti', 'Parashurama Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪓', true, false, 'manual_review_required', 'Vaishakha Shukla Tritiya, in the first watch of the night.'),
  ('kurma-jayanti', 'Kurma Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐢', true, false, 'manual_review_required', 'The tortoise avatar''s day: Vaishakha Purnima, toward evening. Other texts give other months and tithis by sect.'),
  ('ganga-dashahara', 'Ganga Dashahara', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌊', true, false, 'manual_review_required', 'Jyeshtha Shukla Dashami, a day of bathing and giving.'),
  ('rambha-tritiya', 'Rambha Tritiya', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌺', true, false, 'manual_review_required', 'Rambha vrata on Jyeshtha Shukla Tritiya.'),
  ('vishnu-pavitraropana', 'Vishnu Pavitraropana', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🧵', true, false, 'manual_review_required', 'Offering of the sacred thread to Vishnu, Shravana Shukla Dvadashi.'),
  ('shiva-pavitraropana', 'Shiva Pavitraropana', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🧵', true, false, 'manual_review_required', 'Offering of the sacred thread to Shiva, Shravana Shukla Chaturdashi.'),
  ('upakarma-rigveda', 'Rigveda Upakarma', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📿', true, false, 'manual_review_required', 'For Rigvedis: the Shravana-star day in the bright half of Shravana. No date is shown where the text rules the day out.'),
  ('upakarma-yajurveda', 'Yajurveda Upakarma', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📿', true, false, 'manual_review_required', 'For Yajurvedis: Shravana Purnima. Branches differ in some years; no date is shown where the text rules the day out.'),
  ('kalki-jayanti', 'Kalki Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐎', true, false, 'manual_review_required', 'Shravana Shukla Shashthi, toward evening. Other texts give other months and tithis by sect.'),
  ('varaha-jayanti', 'Varaha Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐗', true, false, 'manual_review_required', 'The boar avatar''s day: Bhadrapada Shukla Tritiya, in the afternoon. Other texts give other months and tithis by sect.'),
  ('rishi-panchami', 'Rishi Panchami', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🙏', true, false, 'manual_review_required', 'Vrat honouring the seven sages on Bhadrapada Shukla Panchami.'),
  ('surya-shashthi', 'Surya Shashthi', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '☀️', true, false, 'manual_review_required', 'Bhadrapada Shukla Shashthi joined with Saptami. Some years have no such day.'),
  ('shravana-dvadashi', 'Shravana Dvadashi', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Fast on the Bhadrapada Dvadashi that has the Shravana star. Some years have none.'),
  ('vamana-jayanti', 'Vamana Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '☂️', true, false, 'manual_review_required', 'The dwarf avatar''s day: Bhadrapada Shukla Dvadashi at midday, with the Shravana star.'),
  ('kapila-shashthi', 'Kapila Shashthi', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐄', true, false, 'manual_review_required', 'A rare coincidence on Bhadrapada Krishna Shashthi: Tuesday, the Rohini star and Vyatipata together.'),
  ('pratipada-shraddha', 'Pratipada Shraddha (Pitru Paksha begins)', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Pratipada tithi: the day whose afternoon has it.'),
  ('dvitiya-shraddha', 'Dvitiya Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Dvitiya tithi: the day whose afternoon has it.'),
  ('tritiya-shraddha', 'Tritiya Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Tritiya tithi: the day whose afternoon has it.'),
  ('chaturthi-shraddha', 'Chaturthi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Chaturthi tithi: the day whose afternoon has it.'),
  ('panchami-shraddha', 'Panchami Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Panchami tithi: the day whose afternoon has it.'),
  ('shashthi-shraddha', 'Shashthi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Shashthi tithi: the day whose afternoon has it.'),
  ('saptami-shraddha', 'Saptami Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Saptami tithi: the day whose afternoon has it.'),
  ('ashtami-shraddha', 'Ashtami Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Ashtami tithi: the day whose afternoon has it.'),
  ('navami-shraddha', 'Navami Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Navami tithi: the day whose afternoon has it.'),
  ('dashami-shraddha', 'Dashami Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Dashami tithi: the day whose afternoon has it.'),
  ('ekadashi-shraddha', 'Ekadashi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Ekadashi tithi: the day whose afternoon has it.'),
  ('dvadashi-shraddha', 'Dvadashi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Dvadashi tithi: the day whose afternoon has it.'),
  ('trayodashi-shraddha', 'Trayodashi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Trayodashi tithi: the day whose afternoon has it.'),
  ('chaturdashi-shraddha', 'Chaturdashi Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Pitru Paksha shraddha of the Chaturdashi tithi: the day whose afternoon has it.'),
  ('dauhitra-shraddha', 'Dauhitra Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Shraddha for a maternal grandfather on Ashwin Shukla Pratipada.'),
  ('lalita-panchami', 'Lalita Panchami', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌸', true, false, 'manual_review_required', 'Lalita vrata on Ashwin Shukla Panchami.'),
  ('saraswati-avahan', 'Saraswati Avahan', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📖', true, false, 'manual_review_required', 'Invocation of Saraswati in Navratri, on the Mula star.'),
  ('saraswati-puja', 'Saraswati Puja', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📖', true, false, 'manual_review_required', 'Worship of Saraswati in Navratri, on the Purvashadha star.'),
  ('saraswati-balidan', 'Saraswati Balidan', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📖', true, false, 'manual_review_required', 'Offering to Saraswati in Navratri, on the Uttarashadha star.'),
  ('saraswati-visarjan', 'Saraswati Visarjan', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '📖', true, false, 'manual_review_required', 'Farewell to Saraswati, on the first quarter of the Shravana star.'),
  ('patrika-puja', 'Patrika Puja', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌿', true, false, 'manual_review_required', 'Worship of the nine leaves on Ashwin Shukla Saptami of Navratri.'),
  ('buddha-avatar-jayanti', 'Buddha Avatar Jayanti (Ashwin)', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪷', true, false, 'manual_review_required', 'Ashwin Shukla Dashami, toward evening. Other texts give other months and tithis by sect.'),
  ('sharad-purnima', 'Sharad Purnima (Kojagara)', 'major', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌕', true, false, 'manual_review_required', 'Ashwin Purnima, kept awake with worship of Lakshmi at night.'),
  ('govatsa-dvadashi', 'Vasu Baras (Govatsa Dvadashi)', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐄', true, false, 'manual_review_required', 'Worship of the cow with her calf on Ashwin Krishna Dvadashi.'),
  ('amla-navami', 'Amla Navami', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌳', true, false, 'manual_review_required', 'Worship of the amla tree on Kartik Shukla Navami.'),
  ('vaikuntha-chaturdashi', 'Vaikuntha Chaturdashi', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪷', true, false, 'manual_review_required', 'Kartik Shukla Chaturdashi, worship of Vishnu and Shiva before dawn.'),
  ('bhishma-panchaka', 'Bhishma Panchaka begins', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🏹', true, false, 'manual_review_required', 'First day of the five-day Bhishma fast ending on Kartik Purnima.'),
  ('chaturmasya-ends', 'Chaturmasya ends', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🛕', true, false, 'manual_review_required', 'Completion of the four-month vows on Kartik Purnima.'),
  ('kalashtami', 'Kalabhairava Jayanti (Kalashtami)', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🔱', true, false, 'manual_review_required', 'Kartik Krishna Ashtami (Margashirsha in north Indian month naming), worship of Kalabhairava.'),
  ('champa-shashthi', 'Champa Shashthi', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🌼', true, false, 'manual_review_required', 'Margashirsha Shukla Shashthi.'),
  ('datta-jayanti', 'Datta Jayanti', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🙏', true, false, 'manual_review_required', 'Birth of Dattatreya on Margashirsha Purnima, in the evening.'),
  ('ashtaka-shraddha', 'Ashtaka Shraddha', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🪔', true, false, 'manual_review_required', 'Shraddha on the Krishna Ashtami of the Ashtaka season.'),
  ('ganesh-jayanti', 'Ganesh Jayanti (Magha)', 'vrat', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🐘', true, false, 'manual_review_required', 'Magha Shukla Chaturthi, the Dhundhiraja vrata, in the evening.'),
  ('ratha-saptami', 'Ratha Saptami', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '☀️', true, false, 'manual_review_required', 'Magha Shukla Saptami, a bath before sunrise for the Sun.'),
  ('bhishmashtami', 'Bhishmashtami', 'regional', 'hindu', 'lunar_tithi', 'lunar_tithi', null, null, '🏹', true, false, 'manual_review_required', 'Magha Shukla Ashtami, offerings of water for Bhishma.'),
  ('mesha-sankranti', 'Mesha Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Mesha. The day is that of the auspicious time for bathing and giving.'),
  ('vrishabha-sankranti', 'Vrishabha Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Vrishabha. The day is that of the auspicious time for bathing and giving.'),
  ('mithuna-sankranti', 'Mithuna Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Mithuna. The day is that of the auspicious time for bathing and giving.'),
  ('karka-sankranti', 'Karka Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Karka. The day is that of the auspicious time for bathing and giving.'),
  ('simha-sankranti', 'Simha Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Simha. The day is that of the auspicious time for bathing and giving.'),
  ('kanya-sankranti', 'Kanya Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Kanya. The day is that of the auspicious time for bathing and giving.'),
  ('tula-sankranti', 'Tula Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Tula. The day is that of the auspicious time for bathing and giving.'),
  ('vrishchika-sankranti', 'Vrishchika Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Vrishchika. The day is that of the auspicious time for bathing and giving.'),
  ('dhanu-sankranti', 'Dhanu Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Dhanu. The day is that of the auspicious time for bathing and giving.'),
  ('kumbha-sankranti', 'Kumbha Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Kumbha. The day is that of the auspicious time for bathing and giving.'),
  ('meena-sankranti', 'Meena Sankranti', 'regional', 'hindu', 'solar_sankranti', 'solar_fixed', null, null, '🌞', true, false, 'manual_review_required', 'The Sun enters Meena. The day is that of the auspicious time for bathing and giving.'),
  ('chandra-grahan', 'Chandra Grahan (lunar eclipse)', 'regional', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌑', true, false, 'manual_review_required', 'A lunar eclipse visible from the reference city (Ujjain by default). Visibility differs elsewhere.'),
  ('surya-grahan', 'Surya Grahan (solar eclipse)', 'regional', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌑', true, false, 'manual_review_required', 'A solar eclipse visible from the reference city (Ujjain by default). Visibility differs elsewhere.'),
  ('unmilani-mahadvadashi', 'Unmilani Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Ekadashi at two sunrises and Dvadashi not: the fast is the second.'),
  ('vanjuli-mahadvadashi', 'Vanjuli Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Dvadashi at two sunrises and Ekadashi not: the fast is the first.'),
  ('trisprisha-mahadvadashi', 'Trisprisha Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Ekadashi, Dvadashi and Trayodashi in one day.'),
  ('pakshavardhini-mahadvadashi', 'Pakshavardhini Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Purnima or Amavasya at two sunrises: the fast is that fortnight''s Dvadashi.'),
  ('jaya-mahadvadashi', 'Jaya Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Shukla Dvadashi with Punarvasu at sunrise.'),
  ('vijaya-mahadvadashi', 'Vijaya Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Shukla Dvadashi with Shravana at sunrise.'),
  ('jayanti-mahadvadashi', 'Jayanti Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Shukla Dvadashi with Rohini at sunrise.'),
  ('papanashini-mahadvadashi', 'Papanashini Mahadvadashi (Vaishnava)', 'vrat', 'hindu', 'lunar_tithi_recurring', 'lunar_tithi', null, null, '🌙', true, false, 'manual_review_required', 'Vaishnava fast day. Shukla Dvadashi with Pushya at sunrise.')
on conflict (slug) do nothing;

-- Refuse to treat a different row under one of these slugs as a successful run.
do $$
declare
  matched integer;
begin
  select count(*) into matched
  from (values
    ('matsya-jayanti', 'Matsya Jayanti'),
    ('damanotsava', 'Damanotsava'),
    ('ananga-trayodashi', 'Ananga Trayodashi'),
    ('parashurama-jayanti', 'Parashurama Jayanti'),
    ('kurma-jayanti', 'Kurma Jayanti'),
    ('ganga-dashahara', 'Ganga Dashahara'),
    ('rambha-tritiya', 'Rambha Tritiya'),
    ('vishnu-pavitraropana', 'Vishnu Pavitraropana'),
    ('shiva-pavitraropana', 'Shiva Pavitraropana'),
    ('upakarma-rigveda', 'Rigveda Upakarma'),
    ('upakarma-yajurveda', 'Yajurveda Upakarma'),
    ('kalki-jayanti', 'Kalki Jayanti'),
    ('varaha-jayanti', 'Varaha Jayanti'),
    ('rishi-panchami', 'Rishi Panchami'),
    ('surya-shashthi', 'Surya Shashthi'),
    ('shravana-dvadashi', 'Shravana Dvadashi'),
    ('vamana-jayanti', 'Vamana Jayanti'),
    ('kapila-shashthi', 'Kapila Shashthi'),
    ('pratipada-shraddha', 'Pratipada Shraddha (Pitru Paksha begins)'),
    ('dvitiya-shraddha', 'Dvitiya Shraddha'),
    ('tritiya-shraddha', 'Tritiya Shraddha'),
    ('chaturthi-shraddha', 'Chaturthi Shraddha'),
    ('panchami-shraddha', 'Panchami Shraddha'),
    ('shashthi-shraddha', 'Shashthi Shraddha'),
    ('saptami-shraddha', 'Saptami Shraddha'),
    ('ashtami-shraddha', 'Ashtami Shraddha'),
    ('navami-shraddha', 'Navami Shraddha'),
    ('dashami-shraddha', 'Dashami Shraddha'),
    ('ekadashi-shraddha', 'Ekadashi Shraddha'),
    ('dvadashi-shraddha', 'Dvadashi Shraddha'),
    ('trayodashi-shraddha', 'Trayodashi Shraddha'),
    ('chaturdashi-shraddha', 'Chaturdashi Shraddha'),
    ('dauhitra-shraddha', 'Dauhitra Shraddha'),
    ('lalita-panchami', 'Lalita Panchami'),
    ('saraswati-avahan', 'Saraswati Avahan'),
    ('saraswati-puja', 'Saraswati Puja'),
    ('saraswati-balidan', 'Saraswati Balidan'),
    ('saraswati-visarjan', 'Saraswati Visarjan'),
    ('patrika-puja', 'Patrika Puja'),
    ('buddha-avatar-jayanti', 'Buddha Avatar Jayanti (Ashwin)'),
    ('sharad-purnima', 'Sharad Purnima (Kojagara)'),
    ('govatsa-dvadashi', 'Vasu Baras (Govatsa Dvadashi)'),
    ('amla-navami', 'Amla Navami'),
    ('vaikuntha-chaturdashi', 'Vaikuntha Chaturdashi'),
    ('bhishma-panchaka', 'Bhishma Panchaka begins'),
    ('chaturmasya-ends', 'Chaturmasya ends'),
    ('kalashtami', 'Kalabhairava Jayanti (Kalashtami)'),
    ('champa-shashthi', 'Champa Shashthi'),
    ('datta-jayanti', 'Datta Jayanti'),
    ('ashtaka-shraddha', 'Ashtaka Shraddha'),
    ('ganesh-jayanti', 'Ganesh Jayanti (Magha)'),
    ('ratha-saptami', 'Ratha Saptami'),
    ('bhishmashtami', 'Bhishmashtami'),
    ('mesha-sankranti', 'Mesha Sankranti'),
    ('vrishabha-sankranti', 'Vrishabha Sankranti'),
    ('mithuna-sankranti', 'Mithuna Sankranti'),
    ('karka-sankranti', 'Karka Sankranti'),
    ('simha-sankranti', 'Simha Sankranti'),
    ('kanya-sankranti', 'Kanya Sankranti'),
    ('tula-sankranti', 'Tula Sankranti'),
    ('vrishchika-sankranti', 'Vrishchika Sankranti'),
    ('dhanu-sankranti', 'Dhanu Sankranti'),
    ('kumbha-sankranti', 'Kumbha Sankranti'),
    ('meena-sankranti', 'Meena Sankranti'),
    ('chandra-grahan', 'Chandra Grahan (lunar eclipse)'),
    ('surya-grahan', 'Surya Grahan (solar eclipse)'),
    ('unmilani-mahadvadashi', 'Unmilani Mahadvadashi (Vaishnava)'),
    ('vanjuli-mahadvadashi', 'Vanjuli Mahadvadashi (Vaishnava)'),
    ('trisprisha-mahadvadashi', 'Trisprisha Mahadvadashi (Vaishnava)'),
    ('pakshavardhini-mahadvadashi', 'Pakshavardhini Mahadvadashi (Vaishnava)'),
    ('jaya-mahadvadashi', 'Jaya Mahadvadashi (Vaishnava)'),
    ('vijaya-mahadvadashi', 'Vijaya Mahadvadashi (Vaishnava)'),
    ('jayanti-mahadvadashi', 'Jayanti Mahadvadashi (Vaishnava)'),
    ('papanashini-mahadvadashi', 'Papanashini Mahadvadashi (Vaishnava)')
  ) as expected(slug, display_name)
  join public.observance_definitions d
    on d.slug = expected.slug
   and d.display_name = expected.display_name
   and d.active = true
   and d.guarantee_level = 'manual_review_required';
  if matched <> 74 then
    raise exception 'Expected 74 book occasion definitions to match rules.json, found %', matched;
  end if;
end $$;

update public.observance_definitions
set description = 'Celebration of the birth of Lord Hanuman — Chaitra Purnima in most of India. Some texts (Ananda Ramayana) place the birth on Chaitra Ekadashi.'
where slug = 'hanuman-jayanti'
  and description = 'Celebration of the birth of Lord Hanuman — Chaitra Purnima in most of India';

commit;
