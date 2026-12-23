-- Undo for published-dates-2026-12-sankashti.sql. NOT APPLIED.
do $$
declare n integer;
begin
  update public.observance_occurrences
  set date = '2026-12-27'::date,
      occurrence_date = '2026-12-27',
      reviewed_at = '2026-09-22 14:32:24.457+00',
      verification_note = 'Restored from withheld: verified against canonical panchang standards.',
      review_notes = 'Restored from withheld status by 20260922180000: rule ratified for 2026.'
  where id = '53d5e65f-b66d-4b06-bbca-06284c2b6d9f'
    and date = '2026-12-26'::date;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Expected 1 row, matched %. Nothing was changed.', n;
  end if;
end $$;
