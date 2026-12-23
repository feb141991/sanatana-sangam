---
name: shoonaya-book-rules
description: Standing procedure for deciding which day, time or form a rite or festival follows in the Shoonaya calendar engine, Kutumb family dates and reminders (shraddha, Pitru Paksha, annual death anniversary, tithi, vrat, festival day rules). Follow the written text (Dharmasindhu first, Nirnayasindhu second), record the reading, keep it marked proposed, and ask the founder only when the text is silent or disagrees. Use whenever the question is "which day, time or rule should X use", before asking the founder to choose.
---

# Follow the book

Standing instruction from the founder (Pt. Prince Sharma), 2026-12-16, in chat: for questions of which day, time or
form a rite follows, always follow the book (the text source). Do not ask him to choose between rules the text already
settles, and do not wait for an instruction each time. This skill is that instruction and the plan behind it.

## 1. What this changes

- A question like "sunrise, midday or afternoon?" or "earlier day or later day?" is answered by the text, not by asking.
  Read it, apply it, record it, tell him in one or two plain sentences.
- It does NOT make the result ratified. A rule built from the books stays `window_source.status: proposed` and
  `read_by_human: false` until a pandit has checked the pages. His "yes" to a direction is not that check. Never write
  "council ratified", "pandit approved" or a final date for a row that has not been published and verified
  (`AGENTS.md` sections 2 and 3).
- Reminders and screens may follow a book rule once it is built, but publishing rows, sending notifications to people,
  applying SQL, pushing and deploying stay his call (section 6).

## 2. Ask only when

1. The text is silent on the case, or the OCR is too damaged to read with confidence. Say which page and what is unclear.
2. The texts disagree and none gives a default (for example Dharmasindhu against Madhava on a tie). Report both; apply
   the one the repository already uses, mark the result `provisional`, and name the difference.
3. The choice is not about the rite but about the product: what to show, whether to build a new feature, what to do
   with existing family data, who is notified, a release, a spend, a deletion.
4. The change would alter something already published, approved, locked or manually overridden.
5. Which tradition or sampradaya applies is itself unknown (a rite done in one form by one family and another by the
   next, with no profile field that says which). Apply the book's default for the rite and say so.

## 3. Procedure

1. **Find the rule in the text.** Dharmasindhu first (the repository's practice since 2026-12-08: where an earlier
   tie-break differs from Dharmasindhu, the text wins), Nirnayasindhu second, then the original authorities they cite
   (Manu and the Puranas). Scans are on archive.org; the list with identifiers is in
   `docs/content-reviews/source-check-2026-12-16.md`. Sites behind a bot check (sacred-texts.com, wisdomlib.org) are
   not worked around. OCR of Devanagari is noisy: read the Sanskrit, not a count of hits, and say it is OCR.
   Before mapping an app feature to a time rule, read the section on that occasion for which form of the rite it takes.
   Origin 2026-12-16: the yearly anniversary was reported as midday from the one-person (Ekoddishta) line alone.
2. **Write the reading down**: book, section (paricheda), page, what it says in plain English, and every tie case it
   names. Do not quote Sanskrit at length; paraphrase.
3. **Find what the code does today.** Engine: `packages/dharma-rules/src/conditions/book-days.ts` (`bookDays`,
   `sarvaPitru`) and `book-occasions.ts` (`shraddha`, `tithiWindow`); rules in `packages/dharma-rules/src/festivals/rules.json`
   (`book_rule`, `window_source`). Check every consumer of a date before changing one (cron, candidate producer,
   Kutumb resolver, Native screens, the web pages).
4. **Measure the gap read-only**, in a scratch test file that you delete afterwards: run the engine for many years at
   Ujjain (2026 to 2060 is cheap) and count how many dates differ from the book's reading, which are tie cases, and
   which tithis no sunrise carries. Report numbers, not impressions.
5. **Change the code to follow the text.** Keep the day count or label the founder did not ask to change. Where the
   text gives a default for a tie and the code differs, follow the text and say so. A reason string shown to people must
   name the right tithi or rule.
6. **Guard tests that call the logic** (never source-grepping tests): pin the dates, the tie cases and the wording, then
   prove each guard red by breaking the fix on a copy and restoring it. Backend: from `packages/dharma-rules`,
   `../../node_modules/.bin/vitest run`; the harness test there needs Supabase credentials and fails without them.
7. **Record it**: a dated entry in `docs/content-reviews/source-check-*.md`, a line in the DB-work handoff for anything
   that must be applied, and a memory note. A decision goes in `.claude/knowledge/decisions/`.
8. **Report** in plain English, short: what the book says (section and page), what the code did, what changed, numbers
   from the measurement, and what was not verified (no pandit check, no device, no production run).

## 4. What the books say (read from OCR, not yet checked by a pandit)

Dharmasindhu, third paricheda.

| Rite | The day is the one whose... | Chief time |
|---|---|---|
| Parvana shraddha: the Pitru Paksha tithis, Amavasya, Mahalaya, Sarva Pitru | afternoon (aparahna: the 4th of five parts of the daytime, 0.6 to 0.8) holds the tithi | the five muhurtas from Kutapa (the 8th of 15); not morning, evening or night |
| The yearly death anniversary (barsi, tithi) and the monthly, in the normal case | afternoon, the same test | as Parvana |
| The single Mahalaya shraddha on the death tithi | afternoon, the same test | as Parvana |
| Ekoddishta, the one-person form, only where that form is what is done (for example before sapindikarana; some give it, by regional custom, for relatives other than parents and maternal grandparents) | midday (madhyahna: 0.4 to 0.6, the 7th to 9th muhurta) holds the tithi | Kutapa (8th) and Rauhina (9th) |

Why the yearly rite is afternoon: the section on the death-day rite (kshayaha shraddha) gives the annual shraddha of a
father and others as the three-ancestor (Parvana) form, decided by the tithi's presence in the afternoon, and the
Parvana day rule says it covers the annual, the monthly and the single Mahalaya. The midday line is for Ekoddishta, not
for every annual.

Which tithi is the death tithi: the tithi running at the moment of death (the text: for parana and for death, the tithi
of that moment is meant), not the sunrise tithi of that date. So a date without a time usually leaves two candidates:
measured for 2016 to 2025 (India time), 97% of dates hold two or more tithis, and taking the morning's tithi for an
unknown time would be wrong about 3 times in 10.

Added (adhika) month: the second and later yearly rites and the Mahalaya are in the regular month, nothing in the added
month; but for a death in an added month, in a year when that same month is added again, the yearly rite is in the
added month. The first anniversary with an added month in between is counted differently (same section).

Unknown cases, as the text gives them: tithi known but not the month, keep the tithi in Margashirsha, Magha or
Bhadrapada; month known but not the tithi, Amavasya or an Ekadashi of that month; neither, the month and tithi the
person left home, else when the news arrived, else Amavasya of Magha or Margashirsha.

Ties, as Dharmasindhu gives them: one day holds the tithi in the window, that day; both days, neither day, or equal
shares, the earlier day; unequal shares, the day with the larger share. Madhava (quoted there, for the Parvana when
both days hold it fully or equally): the earlier day if the next tithi shrinks, the later if it grows. A tithi that no
sunrise carries still has its day by these tests (the kshaya rule applies to the annual, the monthly and the single
Mahalaya).

Special cases read: the Chaturdashi shraddha of Mahalaya is for a death by weapon only; others who died on Chaturdashi
do theirs on Dvadashi or Amavasya. A sannyasi's is on Dvadashi in the afternoon. A married woman who died before her
husband: Navami of Pitru Paksha (Avidhava Navami). In the first year after a parent's death the Mahalaya is optional.
No Mahalaya in an added (adhika) month. When the annual falls inside Pitru Paksha on the death tithi, the annual is done
on that tithi and the single Mahalaya on another tithi. Sunrise counts days of a journey; it does not date a shraddha.
Not yet found in the text: which day in the fortnight serves a death on Purnima.

## 5. Decisions already made

| Date | Question | Answer | State |
|---|---|---|---|
| 2026-12-08 | A tie-break that differs from Dharmasindhu | the text wins | in force |
| 2026-12-16 | Pitru Paksha shraddha day and its reminder | afternoon rule; the "Day N" count stays on the sunrise window | built in the backend (`392231d`, not pushed): `src/lib/pitru-paksha-shraddha.ts`, the reminder cron, the shraddha rule reasons |
| 2026-12-16 | Kutumb death-anniversary date | afternoon (the yearly rite's normal Parvana form). First recorded as midday in error, corrected the same day | built with the death-tithi helper (`24a248d`, `f26a290`), not released: Native update first, then the migration, then the backend |
| 2026-12-16 | Day rule when asked again | follow the book, do not ask | this skill |

Open, for the pandit and not for engineering: the engine's `sarvaPitru` takes the later day when both afternoons hold
the tithi fully or when no afternoon holds it, while Dharmasindhu (as read) says the earlier (the second case occurs
once in 2026 to 2060: Pratipada, 2042). Follow the text for the "neither" case when next touching that rule; for
the "both fully" case Madhava differs, so keep it `provisional`.

## 6. Never, whatever the book says

- Apply SQL or a migration, run `supabase db push`, push, merge, deploy, ship an update or send a notification to
  people. Prepare it, write the rollback and the handoff, and leave applying it to the founder. Read-only production
  queries are fine.
- Migrations need the pre-flight in `AGENTS.md` section 4. A literal the installed Native app checks (for example
  `tithi_resolution = "sunrise"` in `lib/kulSnapshotContract.ts`) is changed Native-first by an over-the-air update,
  then the database, then the backend.
- Change `masaName`, evaluator or materialisation flags, council decisions, locked rows or manual overrides outside a task
  that names them.
- Fabricate a source, page, verse or approval. A reading you could not check says so.
- Commit private review sheets (`card-drafts-2026-12.md`, `hand-written-text-withheld-2026-12.md`): both repositories
  are public. Do not name any secret exposure in a public commit message.
- Work on the retired web frontend, or use the PWA as an acceptance test.

## 7. Where the code and records are

Pitru window `src/lib/pitru-paksha.ts`; afternoon Mahalaya `src/lib/pitru-paksha-shraddha.ts`; reminder cron
`src/app/api/cron/pitru-paksha-reminder/route.ts`; Kutumb dates `src/lib/native-kul-tithi.ts`,
`src/lib/kul-family-remembrance-candidate.ts`, `src/app/api/native/kul/events/route.ts`; the database check
`kul_events_tithi_resolution_check`; Native `lib/kulSnapshotContract.ts` and `components/kul/KulHomeSection.tsx`.
Records: `docs/content-reviews/source-check-2026-12-16.md`, `docs/content-reviews/db-work-handoff-2026-12-16.md`,
`.claude/knowledge/decisions/follow-the-books-for-day-rules.md`.

A copy of this skill is kept in `~/.claude/skills/shoonaya-book-rules/` so sessions started from the Native repository
also have it. Keep the two in step.
