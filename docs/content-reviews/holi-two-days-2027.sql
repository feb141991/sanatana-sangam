-- Holi 2027 shows as two days: 21 March "Holika Dahan" and 22 March "Holi" (the colours).
-- Founder instruction 2026-12-21 (Pt. Prince Sharma): "Add both days".
--   * The `holi` entry is the Holika Dahan night (rules.json: "Holika Dahan — Holi"), but its live name and description
--     were the colour festival. It is renamed. The name is shared by every year of that entry (2025 to 2031).
--   * `rangwali-holi` (the day after `holi`, already in rules.json) gets a live entry, with the colour-festival wording,
--     and one row for 2027 at the Ujjain reference. Other years have no row yet.
--   * Neither day is marked reviewed here, so no reminder is sent for them.
-- All of it or none. Undo: holi-two-days-2027-rollback.sql
do $$
declare
  holi_def uuid;
  new_def uuid;
  n integer;
begin
  select id into holi_def from public.observance_definitions
  where slug = 'holi' and display_name = 'Holi'
    and description = 'Festival of colours celebrating victory of good over evil — Holika Dahan the night before';
  if holi_def is null then
    raise exception 'The holi entry is not as expected. Nothing was changed.';
  end if;
  if exists (select 1 from public.observance_definitions where slug = 'rangwali-holi') then
    raise exception 'rangwali-holi already has a live entry. Nothing was changed.';
  end if;
  if not exists (
    select 1 from public.observance_occurrences
    where id = '4bb81b69-112b-4e18-82d7-23d977cac120' and definition_id = holi_def and date = '2027-03-21'
  ) then
    raise exception 'Holika Dahan 2027 is not on 21 March. Nothing was changed.';
  end if;

  update public.observance_definitions
  set display_name = 'Holika Dahan',
      emoji = '🔥',
      description = 'The Holika Dahan bonfire on Phalguna Purnima. Holi, the festival of colours, is the next day.',
      updated_at = now()
  where id = holi_def;

  insert into public.observance_definitions
    (slug, display_name, emoji, description, kind, tradition, is_shared, active, guarantee_level, verification_type, calendar_rule_type)
  values
    ('rangwali-holi', 'Holi', '🎨', 'Festival of colours celebrating victory of good over evil — Holika Dahan the night before',
     'major', 'hindu', false, true, 'canonical_engine', 'lunar_tithi', 'lunar_tithi')
  returning id into new_def;

  insert into public.observance_occurrences
    (definition_id, year, date, occurrence_date, calendar_profile, variant_key, is_primary_variant,
     computed_latitude, computed_longitude, computed_timezone,
     publication_status, final_date_source, calculated_by, verification_status, audit_status, review_notes)
  values
    (new_def, 2027, '2027-03-22', '2027-03-22', 'legacy-ujjain', 'legacy-default', true,
     23.1765, 75.7885, 'Asia/Kolkata',
     'published', 'calculation_engine', 'founder_instruction_20261221', 'not_checked', 'not_run',
     'Added 2026-12-21 on the founder''s instruction: the colour festival, the day after Holika Dahan (rangwali-holi = holi + 1).');
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Expected to add 1 row, added %. Nothing was changed.', n;
  end if;
end $$;
