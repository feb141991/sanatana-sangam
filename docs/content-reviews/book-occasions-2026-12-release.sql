-- Show the 2027 and 2028 Ujjain dates of the seven festivals and Sarva Pitru Amavasya, using the book dates.
-- NOT APPLIED. Running it is your approval of these 15 dates: they are marked reviewed and verified, so they
-- appear once the new code is deployed, and reminders can be sent for them.
-- 5 dates change (marked "was ..." below); 10 stay as they are. It changes all 15 rows or none.
-- RUN published-dates-2026-12-correction.sql FIRST. Guru Purnima 2028 is in both files: that row is already published
-- with the wrong date (5 August), so the correction file moves its date to 6 July 2028 and this file only marks it
-- reviewed and verified. If the correction has not run, this file stops before changing anything.
-- Undo: book-occasions-2026-12-release-rollback.sql (run it BEFORE the correction's rollback).
do $$
declare n integer;
begin
  if exists (
    select 1 from public.observance_occurrences
    where id = 'f4131147-0a0b-4742-8b48-73fed6040c1f' and date = '2028-08-05'
  ) then
    raise exception 'Guru Purnima 2028 is still on 2028-08-05. Run published-dates-2026-12-correction.sql first. Nothing was changed.';
  end if;

  update public.observance_occurrences o
  set date = w.book_date::date,
      occurrence_date = w.book_date::date,
      publication_status = 'published',
      review_status = 'reviewed',
      verification_status = 'verified',
      audit_status = 'completed',
      reviewed_at = now(),
      review_notes = concat_ws(' ', o.review_notes, 'Released: date from the book day rule, approved by the founder.')
  from (values
    ('b01e15ca-adc4-4a78-85e7-fd70d2cdd941', '2027-07-05', '2027-07-04'),  -- Gupt Navratri (Ashadha), was 2027-07-05
    ('fb3f938f-eb20-476e-bbe2-7989d353e1fc', '2028-06-23', '2028-06-23'),  -- Gupt Navratri (Ashadha)
    ('00727263-be19-42ac-bee7-b18416f5d48c', '2027-02-07', '2027-02-07'),  -- Gupt Navratri (Magha)
    ('962b47ea-b532-4d53-ad51-f9cb010fa276', '2028-01-27', '2028-01-27'),  -- Gupt Navratri (Magha)
    ('f4131147-0a0b-4742-8b48-73fed6040c1f', '2028-07-06', '2028-07-06'),  -- Guru Purnima: date already moved from 2028-08-05 by the correction file
    ('d3ebc577-6e3b-41eb-b8c0-bc6ade13bfe5', '2027-07-05', '2027-07-05'),  -- Rath Yatra
    ('c56444ea-06e2-48cb-9977-72b5ee227ba7', '2028-06-24', '2028-06-24'),  -- Rath Yatra
    ('50d0de29-2ef0-4fb8-9c3e-89e7da549f0e', '2027-09-30', '2027-09-29'),  -- Sarva Pitru Amavasya, was 2027-09-30
    ('c5fc7039-3f15-4e1c-be62-51760a087f8d', '2028-09-18', '2028-09-18'),  -- Sarva Pitru Amavasya
    ('6b895b6c-676a-4577-a85f-e14e33040816', '2027-08-06', '2027-08-06'),  -- Nag Panchami
    ('35fd302e-daef-49c7-81ee-d3da60bb36de', '2028-07-26', '2028-07-26'),  -- Nag Panchami
    ('4b870569-4a92-4da3-9a34-b7a4034c46e9', '2027-06-04', '2027-06-04'),  -- Vat Savitri (Amavasya)
    ('ff904413-6d50-451e-acb9-75eb20e5a04f', '2028-05-24', '2028-05-23'),  -- Vat Savitri (Amavasya), was 2028-05-24
    ('c702cbd0-222d-41c8-a502-3417ca63f68d', '2027-05-20', '2027-06-18'),  -- Vat Savitri (Purnima), was 2027-05-20
    ('90427755-6fe6-4d85-abb9-f19eda2f71a4', '2028-06-07', '2028-06-06')  -- Vat Savitri (Purnima), was 2028-06-07
  ) as w(id, stored_date, book_date)
  where o.id = w.id::uuid and o.date = w.stored_date::date and o.manual_date_override is null;
  get diagnostics n = row_count;
  if n <> 15 then
    raise exception 'Expected 15 rows, matched %. Nothing was changed.', n;
  end if;
end $$;
