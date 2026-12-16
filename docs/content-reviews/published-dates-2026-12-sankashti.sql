-- Corrects Sankashti Chaturthi, December 2026, Ujjain: 27 December -> 26 December.
-- NOT APPLIED. Prepared 2026-12-15. Needs the founder's go; must be run before 26 December.
-- Why 26: Chaturthi begins about 20:10 on 26 December and the moon rises at 20:29, so Chaturthi is present at
-- that moonrise. On 27 December the tithi ends about 17:15, before that evening's moonrise. Dharmasindhu's rule
-- (Chaturthi at moonrise; if on both days the first, if on neither the later) therefore gives the 26th.
-- Running it is your approval of 26 December: the row stays marked reviewed and verified, so reminders go out for the 26th.
-- It changes one row or none.  Undo: published-dates-2026-12-sankashti-rollback.sql
do $$
declare n integer;
begin
  update public.observance_occurrences
  set date = '2026-12-26'::date,
      occurrence_date = '2026-12-26',
      reviewed_at = now(),
      verification_note = 'Date corrected 2026-12-15 from the Dharmasindhu moonrise rule (Ujjain).',
      review_notes = 'Date corrected from 2026-12-27 to 2026-12-26 on 2026-12-15 and approved by the founder. Chaturthi begins about 20:10 on 26 Dec, moonrise 20:29; the tithi ends about 17:15 on 27 Dec, before that moonrise.'
  where id = '53d5e65f-b66d-4b06-bbca-06284c2b6d9f'
    and date = '2026-12-27'::date
    and calendar_profile = 'legacy-ujjain'
    and locked_for_regeneration = false
    and manual_date_override is null;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'Expected 1 row, matched %. Nothing was changed.', n;
  end if;
end $$;
