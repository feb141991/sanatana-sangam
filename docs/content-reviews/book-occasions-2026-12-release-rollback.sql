-- Undo book-occasions-2026-12-release.sql: puts the 15 rows back as they were before it ran (statuses, notes and, for five
-- rows, dates).
-- Guru Purnima 2028 keeps its corrected date (6 July 2028) here: the correction file moved it, and
-- published-dates-2026-12-correction-rollback.sql moves it back. Run THIS file first, then that one.
do $$
declare n integer;
begin
  update public.observance_occurrences o
  set date = w.stored_date::date,
      occurrence_date = w.stored_date::date,
      publication_status = w.pub,
      review_status = nullif(w.review, ''),
      verification_status = nullif(w.verif, ''),
      audit_status = w.audit,
      reviewed_at = null,
      review_notes = nullif(w.notes, '')
  from (values
    ('b01e15ca-adc4-4a78-85e7-fd70d2cdd941', '2027-07-05', '2027-07-04', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Gupt Navratri (Ashadha), was 2027-07-05
    ('fb3f938f-eb20-476e-bbe2-7989d353e1fc', '2028-06-23', '2028-06-23', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Gupt Navratri (Ashadha)
    ('00727263-be19-42ac-bee7-b18416f5d48c', '2027-02-07', '2027-02-07', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Gupt Navratri (Magha)
    ('962b47ea-b532-4d53-ad51-f9cb010fa276', '2028-01-27', '2028-01-27', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Gupt Navratri (Magha)
    ('f4131147-0a0b-4742-8b48-73fed6040c1f', '2028-07-06', '2028-07-06', 'published', '', 'not_checked', 'not_run', ''),  -- Guru Purnima: date stays as corrected
    ('d3ebc577-6e3b-41eb-b8c0-bc6ade13bfe5', '2027-07-05', '2027-07-05', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Rath Yatra
    ('c56444ea-06e2-48cb-9977-72b5ee227ba7', '2028-06-24', '2028-06-24', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Rath Yatra
    ('50d0de29-2ef0-4fb8-9c3e-89e7da549f0e', '2027-09-30', '2027-09-29', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Sarva Pitru Amavasya, was 2027-09-30
    ('c5fc7039-3f15-4e1c-be62-51760a087f8d', '2028-09-18', '2028-09-18', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Sarva Pitru Amavasya
    ('6b895b6c-676a-4577-a85f-e14e33040816', '2027-08-06', '2027-08-06', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Nag Panchami
    ('35fd302e-daef-49c7-81ee-d3da60bb36de', '2028-07-26', '2028-07-26', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Nag Panchami
    ('4b870569-4a92-4da3-9a34-b7a4034c46e9', '2027-06-04', '2027-06-04', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Vat Savitri (Amavasya)
    ('ff904413-6d50-451e-acb9-75eb20e5a04f', '2028-05-24', '2028-05-23', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Vat Savitri (Amavasya), was 2028-05-24
    ('c702cbd0-222d-41c8-a502-3417ca63f68d', '2027-05-20', '2027-06-18', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.'),  -- Vat Savitri (Purnima), was 2027-05-20
    ('90427755-6fe6-4d85-abb9-f19eda2f71a4', '2028-06-07', '2028-06-06', 'withheld_disputed', 'needs_review', 'not_checked', 'completed', 'Withheld by 20260908164500_withhold_deferred_observance_occurrences: deferred canonical rule should not appear in app.')  -- Vat Savitri (Purnima), was 2028-06-07
  ) as w(id, stored_date, book_date, pub, review, verif, audit, notes)
  where o.id = w.id::uuid and o.date = w.book_date::date;
  get diagnostics n = row_count;
  if n <> 15 then
    raise exception 'Expected 15 rows, matched %. Nothing was changed.', n;
  end if;
end $$;
