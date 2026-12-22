# Follow the Books for Day Rules

**Date:** 2026-12-16
**Session context:** Pitru Paksha shraddha day and the Kutumb death-anniversary date, after the founder asked not to be asked each time
**Category:** decision

## What we decided

When a question is which day, time or form a rite follows, the calendar engine, Kutumb dates and reminders follow the
written text (Dharmasindhu first, Nirnayasindhu second), not a choice put to the founder. The reading is recorded with
its section and page, and the result stays `proposed` and `read_by_human: false` until a pandit checks the pages.

Applied so far: the Pitru Paksha shraddha day and its reminder follow the afternoon rule (the day count of the journey
stays on the sunrise window). The Kutumb death-anniversary date is to follow the same afternoon rule, the text's normal
(Parvana) form for the yearly shraddha; it is being built in its own session.

Correction, same day: this record first said Kutumb follows the midday rule. That came from the line on the one-person
(Ekoddishta) form, read without the section that says which form the yearly shraddha takes. Read the section on the
occasion, not only the time rule, before mapping a feature to it.

Added 20 December: a family's Pitru Paksha day follows the same reading (founder approved the feature on 17 December).
Where the book allows two other days, the app takes Amavasya and lets the family choose; it does not ask how a person
died. Record: `docs/content-reviews/pitru-paksha-family-day-2026-12-17.md`.

Added 22 December: the founder asked for the six points left open to be settled from the text. They are (same record);
where the books allow two days with no preference, the app's default is called the app's, never the book's.

## Why

The founder is the pandit and the named approver, and had been asked the same kind of question several times (sunrise,
midday or afternoon; earlier or later day). The text answers these. Asking again only slows the work and puts an
engineering choice on someone who has already said the book decides. The sunrise rule gave a wrong day for about a
third of death tithis against the afternoon rule, and could not date 14 of 360 tithis at all (read 2026-12-16).

## Constraints this creates

- Following the text is not ratification. No "council ratified", no "pandit approved", no final date for an unpublished
  or unverified row; those need the human check and the publication steps already required.
- Ask only when the text is silent, unreadable or disagrees without a default, when the question is about the product
  rather than the rite, when published or locked data would change, or when the family's tradition decides and no
  profile field says which.
- Applying SQL, migrations, pushes, merges, deploys, updates and notifications to people stay the founder's call.
- A literal that installed apps check (`tithi_resolution = "sunrise"`) changes Native first, then the database, then the
  backend.

## What we explicitly rejected

- Letting the sunrise tithi date a shraddha (it counts days of a journey; it does not date the rite).
- Treating the founder's yes to a direction as the pandit's check of the text.
- Offering each family its own day rule before the book's default is built.

The procedure is the `shoonaya-book-rules` skill (`.claude/skills/shoonaya-book-rules/SKILL.md`).
