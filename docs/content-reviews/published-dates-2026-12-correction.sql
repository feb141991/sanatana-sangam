-- Corrects 37 published 2027-2031 rows (Ujjain) to the book dates, as the next regeneration would.
-- NOT APPLIED. Prepared 2026-12-15. Needs the founder's go before it is run.
-- What it does
--   * Moves the date of 37 rows (calendar_profile legacy-ujjain). 32 were out of date even before the book rules
--     (27 Pradosh, 2 Purnima vrat, Ekadashi 2027, Holi 2031, Raksha Bandhan 2031); 5 move because of the book
--     rules (Holi 2027, Makar Sankranti 2027 and 2031, Guru Purnima 2028, Dhanteras 2028). Each line below says which.
--   * Dhanteras 2028 goes from 16 to 15 October on the founder's instruction of 2026-12-15. Its note is replaced to say so
--     (the row has no approval to clear: review_status is empty and verification_status is not_checked).
--   * Four rows (Holi 2027, Makar Sankranti 2027, two Pradosh) were marked reviewed for the OLD date. That mark is
--     cleared, because the new date has not been approved. Every other row keeps the status it has.
--   * It changes all 37 rows or none: it stops with an error if the number of matching rows is not exactly 37.
-- Order: run this file BEFORE book-occasions-2026-12-release.sql. Guru Purnima 2028 is in both; this file moves its date,
--   and the release file then only marks it reviewed (it stops with an error if this file has not run).
-- Not in this file: the nine Ekadashi rows that need a second (Smarta) day added, not replaced; Sankashti 26 December
--   (own file, due before that date).
-- Undo: published-dates-2026-12-correction-rollback.sql
do $$
declare n integer;
begin
  update public.observance_occurrences o
  set date = w.new_date::date,
      occurrence_date = w.new_date,
      suggested_date = null
  from (values
    ('holi', '2027-03-22', '2027-03-21'),  -- book rule
    ('makar-sankranti', '2027-01-14', '2027-01-15'),  -- book rule
    ('makar-sankranti', '2031-01-14', '2031-01-15'),  -- book rule
    ('ekadashi', '2027-03-03', '2027-03-04'),  -- stored row out of date
    ('holi', '2031-03-09', '2031-03-08'),  -- stored row out of date
    ('pradosh-vrat', '2027-02-04', '2027-02-03'),  -- stored row out of date
    ('pradosh-vrat', '2027-02-19', '2027-02-18'),  -- stored row out of date
    ('pradosh-vrat', '2027-04-19', '2027-04-18'),  -- stored row out of date
    ('pradosh-vrat', '2027-05-04', '2027-05-03'),  -- stored row out of date
    ('pradosh-vrat', '2027-05-18', '2027-05-17'),  -- stored row out of date
    ('pradosh-vrat', '2027-06-03', '2027-06-02'),  -- stored row out of date
    ('pradosh-vrat', '2027-07-02', '2027-07-01'),  -- stored row out of date
    ('pradosh-vrat', '2027-07-16', '2027-07-15'),  -- stored row out of date
    ('pradosh-vrat', '2027-08-30', '2027-08-29'),  -- stored row out of date
    ('pradosh-vrat', '2027-09-28', '2027-09-27'),  -- stored row out of date
    ('pradosh-vrat', '2027-10-13', '2027-10-12'),  -- stored row out of date
    ('pradosh-vrat', '2027-11-12', '2027-11-11'),  -- stored row out of date
    ('pradosh-vrat', '2027-11-26', '2027-11-25'),  -- stored row out of date
    ('pradosh-vrat', '2028-01-10', '2028-01-09'),  -- stored row out of date
    ('pradosh-vrat', '2028-01-24', '2028-01-23'),  -- stored row out of date
    ('pradosh-vrat', '2028-02-09', '2028-02-08'),  -- stored row out of date
    ('pradosh-vrat', '2028-03-09', '2028-03-08'),  -- stored row out of date
    ('pradosh-vrat', '2028-05-07', '2028-05-06'),  -- stored row out of date
    ('pradosh-vrat', '2028-05-22', '2028-05-21'),  -- stored row out of date
    ('pradosh-vrat', '2028-06-05', '2028-06-04'),  -- stored row out of date
    ('pradosh-vrat', '2028-07-20', '2028-07-19'),  -- stored row out of date
    ('pradosh-vrat', '2028-08-03', '2028-08-02'),  -- stored row out of date
    ('pradosh-vrat', '2028-09-17', '2028-09-16'),  -- stored row out of date
    ('pradosh-vrat', '2028-10-01', '2028-09-30'),  -- stored row out of date
    ('pradosh-vrat', '2028-10-16', '2028-10-15'),  -- stored row out of date
    ('pradosh-vrat', '2028-10-31', '2028-10-30'),  -- stored row out of date
    ('pradosh-vrat', '2028-12-14', '2028-12-13'),  -- stored row out of date
    ('purnima-vrat', '2027-02-21', '2027-02-20'),  -- stored row out of date
    ('purnima-vrat', '2028-12-02', '2028-12-01'),  -- stored row out of date
    ('raksha-bandhan', '2031-08-03', '2031-08-02'),  -- stored row out of date
    ('guru-purnima', '2028-08-05', '2028-07-06'),  -- book rule
    ('dhanteras', '2028-10-16', '2028-10-15')  -- book rule, founder instruction 2026-12-15
  ) as w(slug, old_date, new_date)
  join public.observance_definitions d on d.slug = w.slug
  where o.definition_id = d.id
    and o.calendar_profile = 'legacy-ujjain'
    and o.date = w.old_date::date
    and o.locked_for_regeneration = false
    and o.manual_date_override is null
    and o.final_date_source in ('calculation_engine', 'calculation_engine_reviewed');
  get diagnostics n = row_count;
  if n <> 37 then
    raise exception 'Expected 37 rows, matched %. Nothing was changed.', n;
  end if;

  -- The four rows approved for the old date lose that approval (same values the regeneration writes for a moved date).
  update public.observance_occurrences
  set final_date_source = 'calculation_engine',
      audit_status = 'not_run',
      audit_failure_reason = null,
      last_audited_at = null,
      audit_retry_count = 0,
      verification_status = 'not_checked',
      verification_note = null,
      verification_confidence = null,
      verification_run_at = null,
      review_status = null,
      reviewed_at = null,
      review_notes = null
  where id in (
    '4bb81b69-112b-4e18-82d7-23d977cac120',  -- Holi 2027
    'faf24fa4-7352-49a3-9015-8ef0a1c7b80e',  -- Makar Sankranti 2027
    'cf28aa2f-687d-402d-b873-9ddd930b075a',  -- Pradosh 2027-04-19 -> 18 Apr
    'f60afbc5-5dc7-4657-8750-7359b0d684f5'   -- Pradosh 2028-05-07 -> 6 May
  );
  get diagnostics n = row_count;
  if n <> 4 then
    raise exception 'Expected 4 approved rows, matched %. Nothing was changed.', n;
  end if;

  -- Dhanteras 2028: the note of 2026-11-27 no longer matches the date, so it is replaced.
  update public.observance_occurrences
  set review_notes = 'Date corrected 2026-12-15 by founder instruction (Pt Prince Sharma): was 2028-10-16, now 2028-10-15. Dharmasindhu gives the Yama lamp at the start of the night (nishamukha) on Trayodashi. At Ujjain, Ashwin Krishna Trayodashi runs from 2028-10-15 19:17 IST to 2028-10-16 15:45 IST, so 15 October is the only evening that has it. The book rule gives 2028-10-15 and Drik Panchang (New Delhi, Tier 5) agrees. Rollback: previous date was 2028-10-16.'
  where id = '1d6ef932-13a6-43e6-b04c-0a60375edb13'
    and date = '2028-10-15'
    and review_notes = 'Date corrected 2026-11-27 by founder instruction (Pt Prince Sharma): was 2028-11-13, now 2028-10-16. Engine output for the Ujjain reference under the Dhanteras fallback ruling of 2026-11-26 (commit a08ec4c): Ashwin Krishna Trayodashi touches neither evening, so the date is the day Trayodashi is at sunrise. Drik Panchang (New Delhi, Tier 5) gives 2028-10-15, the day that ruling excludes. No Tier 1 source covers this year. Rollback: previous date was 2028-11-13.';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Expected the Dhanteras 2028 row with its old note, matched %. Nothing was changed.', n;
  end if;
end $$;
