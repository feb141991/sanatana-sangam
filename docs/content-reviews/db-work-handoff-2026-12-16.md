# Database work still to do: handoff for Antigravity (16 December 2026)

For the agent that finishes the database side. Nothing below has been run. The founder (Pt. Prince Sharma) applies each
step, or tells the agent to, one step at a time, after seeing the dry run.

## Hard rules (from AGENTS.md section 4 and the founder's standing instructions)
* **Never run `supabase db push`.** Production has migration-history drift and it would push every unapplied file. Apply one file at a time.
* Test each file on a shadow or Supabase branch first. Production only on the founder's explicit go for that exact file.
* Give the Root-Cause Risk Assessment (function overload `PGRST203`, caller contract, user opt-out safety, lock contention, rollback) before asking for approval. For these files: none of them creates or changes a function, a column, a default or a policy; none touches a user preference column; the only tables written are `observance_definitions` (inserts) and `observance_occurrences` (updates by id). All have a rollback file. The Kutumb migration (item 6) is the exception to that description: it changes one CHECK constraint and a column comment on `kul_events` and writes no rows.
* Do not work around a permission denial for a production write: hand the SQL to the founder.
* Never put secrets in a commit or message. The repositories are public.

## State checked on 2026-12-16 (read-only)
* Project `mnbwodcswxoojndytngu`. The newest applied migration is `20261209100000` (vaishnava tradition profile). `20261213090000`, `20261215090000` and `20261216090000` are **not applied**.
* Backend branch `calendar/onam-vivah-shani-ahoi`, worktree `/Users/Business(C)/Sanatan Sangam/Shoonaya.worktrees/calendar-new-rules`, is 14 commits ahead of `origin/main`, not pushed, not merged, not deployed.
* The Native branch `festival-card-sync` is 6 commits ahead of `origin/main`, not pushed. It needs no database change and no backend change (it only reads the generated card snapshot).
* The SQL files below are in `docs/content-reviews/` of the backend worktree. They are committed (`ac6b3db`). None has been run.

## Order
1. **Sankashti Chaturthi, 26 December** (due before 26 December 2026).
   * `published-dates-2026-12-sankashti.sql`, undo `published-dates-2026-12-sankashti-rollback.sql`.
   * One row, id `53d5e65f-b66d-4b06-bbca-06284c2b6d9f`, `legacy-ujjain`: date 2026-12-27 to 2026-12-26 (Chaturthi begins about 20:10 on 26 Dec, moonrise 20:29; on 27 Dec the tithi ends about 17:15, before moonrise; Dharmasindhu rule). It raises an error unless exactly one row matches, so it changes one row or none.
   * Running it is the founder's approval of 26 December: the row stays reviewed and verified, so the reminder goes out for the 26th. This one is independent of everything else and is the only step with a deadline.
2. **Correction of 37 published rows (2027 to 2031, Ujjain).**
   * `published-dates-2026-12-correction.sql`, undo `published-dates-2026-12-correction-rollback.sql`. Errors unless exactly 37 rows match. Clears the reviewed mark on four rows whose date it moves (Holi 2027, Makar Sankranti 2027, two Pradosh). Dhanteras 2028 goes to 15 October on the founder's instruction.
   * Must run **before** step 3.
3. **Release of 15 rows** (seven festivals and Sarva Pitru Amavasya, 2027 and 2028).
   * `book-occasions-2026-12-release.sql`, undo `book-occasions-2026-12-release-rollback.sql`. Marks 15 rows published, reviewed, verified: running it is the founder's approval of those 15 dates and lets reminders go out. Errors unless exactly 15 rows match, and stops if Guru Purnima 2028 (`f4131147-0a0b-4742-8b48-73fed6040c1f`) is still on 2028-08-05, which means step 2 has not run.
   * Undo order is the reverse: release-rollback first, then correction-rollback.
4. **Two migrations, one at a time, never together with `db push`.**
   * `supabase/migrations/20261213090000_register_ahoi_ashtami_definition.sql` (rollback `supabase/rollbacks/20261213090000_register_ahoi_ashtami_definition_rollback.sql`): one `observance_definitions` row.
   * `supabase/migrations/20261215090000_register_book_occasion_definitions.sql` (rollback `supabase/rollbacks/20261215090000_register_book_occasion_definitions_rollback.sql`): about 74 `observance_definitions` rows, `on conflict do nothing`, plus one description update on `hanuman-jayanti` made only if it still reads as it did on 2026-12-15. No occurrence is created or published and no reminder is sent.
   * Neither is needed by steps 1 to 3 (those update rows that already exist). They are needed before the new rules in `rules.json` write occurrences, so they must be applied before the branch is deployed and the regeneration runs. Confirm on the shadow branch that nothing in steps 2 and 3 refers to a definition these add.
5. **Code.** The dates in step 3 "appear once the new code is deployed". That means pushing and merging the branch, which only the founder decides. Native does not wait for it.
   * **Read item 6 first if the Kutumb files are part of what is merged.** Deploying that backend code before its app update and migration makes saving a lunar death anniversary fail.
6. **Kutumb death-anniversary dates (afternoon rule).** Independent of items 1 to 4. The code is committed, not pushed: backend `24a248d` and, for the death-tithi helper, `f26a290`; in this worktree (`annual-shraddha.ts`, `native-kul-tithi.ts`, the Kutumb routes, the reminder builder and cron, their tests) and in the `shoonaya-mobile` worktree `affectionate-maxwell-a08360` (snapshot check, types, `KulHomeSection`, two test files). In this order, never another:
   1. **App first.** Commit and merge the Native change, then publish the update (`npm run eas:update -- ...`; JavaScript only). Give phones time to take it: a phone on the old code rejects a whole family snapshot once one row says `'afternoon'`.
   2. **Re-count** (read-only; on 16 December all three were 0): `select count(*) filter (where date_system = 'tithi') as tithi_rows, count(*) filter (where event_type = 'death_anniversary') as death_rows, count(*) filter (where date_system = 'tithi' and event_type = 'death_anniversary') as tithi_death_rows from public.kul_events;` A tithi death anniversary saved meanwhile stays on sunrise until edited and saved again: tell the founder.
   3. **Migration** `supabase/migrations/20261216090000_kul_events_allow_afternoon_tithi_resolution.sql`, shadow branch first, then production on the founder's go. Pre-flight: no function created or changed, no data or default changed, no preference column touched, brief exclusive lock on a table of a few rows with `lock_timeout` 5 s.
   4. **Backend deploy.**
   * Undo, in reverse: roll the backend back first, then `supabase/rollbacks/20261216090000_kul_events_allow_afternoon_tithi_resolution_rollback.sql`. It refuses, changing nothing, while any row says `'afternoon'`; what to do with those rows is the founder's decision.
   * **The death-tithi helper (Step 1) rides on the same two releases and needs no database work.** Its route `POST /api/native/kul/death-tithi` arrives with the backend deploy; its sheet arrives with the app update. An app updated first says the helper is not available yet, so the order above holds. The same deploy carries the added-month rule.
   * Not pandit-checked; not run on a device or in production. Details: `source-check-2026-12-16.md`, Kutumb section.

7. **A family's chosen Pitru Paksha day (added 20 December).** `supabase/migrations/20261220090000_kul_events_pitru_paksha_day.sql`, undo `supabase/rollbacks/20261220090000_kul_events_pitru_paksha_day_rollback.sql`. One nullable column on `kul_events`, one CHECK constraint, and two reminder trigger functions replaced with the same signature. Writes no rows; touches no preference. **Not applied.** It can be applied at any time and is best applied with the other three, before the backend deploy and before the app publish (whose check refuses while a database file is unapplied). Deployed code does not read or write the column. If the backend is deployed first, the family page and the reminder show the book's day and "Change day" answers "not available yet". Apply one file at a time, never `db push`. Undo loses the families' chosen days. The same code moves the family remembrance reminder's link from `/kul?section=family` (the family tree) to `/kul?section=home` (where the dates are); installed apps already open it.

## Not database work, but waiting on the founder
* Published stories: 30 of 31 are approved by the shared admin login with no named reviewer or source. Native already refuses a story's copy of anything the card withholds. Whether to unpublish or re-review the 30 is the founder's call. If unpublish is chosen, prepare an explicit list of story ids and a rollback that restores the previous status; do not run a blanket update.
* Card data: the Mokshada Ekadashi card was placed in `festival-content.json` on 16 December (committed `af39009`, with its test changes). The Padmini and Parama names and the held cards stay held: see `source-check-2026-12-16.md`. A card-data change in the backend must merge before the Native snapshot is regenerated.
* Pitru Paksha (decisions, then data): production holds Day 1 to 13 and Mahalaya for 2026 only. 2027 and 2028 need either generated Day 1 to 13 rows or a decision that the series follows the per-tithi shraddha rules instead; and production's daily reminder and Kutumb death-tithi resolver use the sunrise tithi while the new rules use the afternoon (both are fixed and committed, not released; Kutumb is item 6). The founder decided on 16 December that the afternoon rule is the app's rule for the shraddha day (the day count stays on sunrise). Still do not generate or publish rows until a pandit has checked the afternoon rule's tie cases; the 2027 Mahalaya row in production says 30 September and the release file moves it to 29 September. Details: `source-check-2026-12-16.md`.
* Govardhan Puja stays on hold; change nothing for it.

## After each step
Read the affected rows back (count and dates) and report passed, failed and skipped separately. Do not report a reminder as sent from a row change: delivery needs the scheduler, the user's preference and a provider receipt (AGENTS.md section 6).

## Added 22 December: Mokshada Ekadashi definition (applied 23 December)

`supabase/migrations/20261222090000_register_mokshada_ekadashi_definition.sql`, rollback of the same name in
`supabase/rollbacks/`. Adds one definition; publishes no date. An app update with the card and the nickname fix must
go out before any date is published. See `source-check-2026-12-22.md`.
