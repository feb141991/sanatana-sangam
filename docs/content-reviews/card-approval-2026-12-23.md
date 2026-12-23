# Hindi, verses and page text: approval, 23 December 2026

**Status:** approved in chat by the founder. Placed in `festival-content.json` on 2026-12-23. Not released, not merged,
not pushed.

**Reviewer:** the founder (Council Reviewer), in chat on 23 December 2026. The approval was given in another working
session and passed to this one with the founder's words: they quoted the line "Awaiting your approval: Hindi for 90 cards
(hidden until then), 33 verses and 19 pages" and answered "approved". One reviewer; no other council member has seen the
texts.

**What this is not:** it is not a native Hindi review, a Sikh review or a Jain scholar review, and no pandit, granthi,
monk or Jain scholar has checked any of it. The approval covers the wording. It is not a check of the sources' pages.

**Exact list, field by field:** `packages/dharma-rules/src/festivals/__tests__/approval-2026-12-23.json`, checked by
`festival-content.test.ts`.

## What was switched on

- **Hindi:** 367 fields on 90 cards. Claude wrote it from the approved English; no native
  speaker has read it.
- **Verses:** 33 verses on 51 pages, with their English and Hindi meanings
  (the check is `mantra-check-2026-12-22.md`).
- **Pages:** 19 new or fuller pages: ganeshotsav-day-10, ganeshotsav-day-2, ganeshotsav-day-3, ganeshotsav-day-4, ganeshotsav-day-5, ganeshotsav-day-6, ganeshotsav-day-7, ganeshotsav-day-8, ganeshotsav-day-9, gita-jayanti, mokshada-ekadashi, onam, padmini-ekadashi, parama-ekadashi, paryushana-day-2, paryushana-day-3, paryushana-day-5, paryushana-day-6, paryushana-day-7. They are English only. Padmini and Parama Ekadashi are new
  cards; their date rules stay deferred.
- **The Ekadashi vow** on Mokshada, Padmini and Parama is credited to Padma Purana, Uttara Khanda, chapter 62, verse 33,
  read in the Sanskrit Wikisource copy, which spells it अपरेऽहंनि and पुंडरीकाक्ष where the card has the standard
  अपरेऽहनि and पुण्डरीकाक्ष.

## What was left off

- **Hindi for 7 fields** (paryushana-day-2.significance, paryushana-day-3.significance, paryushana-day-5.significance, paryushana-day-6.significance, paryushana-day-7.significance, mokshada-ekadashi.significance, mokshada-ekadashi.pujaItems). The English under them was replaced or
  added to on the same day, so the old Hindi no longer says the same thing. These show English until new Hindi is
  approved.
- **Punjabi meanings of the verses** stay hidden (they were not checked).
- **Story copies.** A published story could have put its own older verse or description in place of the approved
  one (never reviewed for this). Fields approved here are marked `replacesStory`, so the app shows the card's text.
  The story rows in the database were not changed.

## Not covered by this approval

The 4 March and 9 December database change, any publishing of a date for 9 December, the Nirjala caution line, and any
push, merge, app update or database write.
