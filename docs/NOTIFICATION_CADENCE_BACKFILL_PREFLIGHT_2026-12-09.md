# Pre-flight: migration 20261204151000 (fill `cadence_local_date` on old rows)

Status on 2026-12-09: **not applied.** (Checked 2026-12-13: applied and recorded in production, no empty rows.) 20261204150000 was applied on 2026-12-08 at 12:08:18 UTC. This file prepares the
second step only. The founder has not yet approved applying it. 152000, 160000 and 170000 each need their own pre-flight.

## What it does
One `DO` block that, 500 rows at a time and committing after each batch, sets `cadence_local_date = NULL` on rows where it
is already empty. Naming the column in `UPDATE ... SET` fires the trigger added by 150000, which computes the day from the
row's recorded date, then its key, then its own timestamp in the person's timezone. It changes no other column: no status,
send time, content or preference. It can be run again; it only touches rows still empty.

## Root-cause risk assessment (AGENTS.md section 4)

| Check | Result |
|---|---|
| 1. Function overload (PGRST203) | Pass. No function is created, replaced or dropped. |
| 2. Callers and installed apps | Pass. No client reads the column. The dispatcher's claim returns the whole schedule row, so it already carries one extra field since 150000. Nothing about updated rows changes for a reader except that the column now has a value. |
| 3. User data and opt-outs | Pass. No preference, default or status column is written. Only one derived column changes. Counts below. |
| 4. Locks and concurrency | Low. Row locks only, no `ACCESS EXCLUSIVE`; each batch of 500 commits before the next. A batch can wait if the dispatcher or resolver holds one of the same rows; run it away from :03/:13 (dispatch) and :01/:11 (resolver). It sets no `lock_timeout` of its own, so a stuck wait is bounded only by the API's statement limit; if it stops part-way, nothing is lost and a re-run continues. |
| 5. Rollback | Pass. `supabase/rollbacks/20261204150000_notification_cadence_local_date_rollback.sql` drops the column (it covers 150000, 151000 and 152000). Only derived data is lost. |

**Realtime:** `notifications` is the only one of the two tables in `supabase_realtime`. The backfill emits one UPDATE event
for each of about 5,770 bell rows. The app subscribes to inserts only (checked in the 150000 pre-flight), so no device
should act on them; this has not been observed on a device.

## Production facts (read-only, 2026-12-09)
- `notification_schedule`: 5,186 rows, 5,119 empty, 67 filled. All 67 filled rows were written after 150000, so the
  insert trigger works in production. 23 rows are `pending`.
- `notifications`: 5,852 rows, 5,770 empty, 82 filled.
- No schedule row lacks `send_at` and no bell row lacks `created_at`, so the trigger can always compute a day and the loop
  cannot stall on a row that stays empty. 44 bell rows have no date in `local_date` or the key; they get the creation day
  in the person's timezone (the same fallback the old readers used), not a spiritual date.
- Triggers on UPDATE of these tables: only the two new ones. The older guards fire on INSERT only.
- No client transaction older than 30 seconds at the time of the check.
- `COMMIT` inside a `DO` block runs on the route used for 150000 (`supabase db query --linked -f`): tested with an empty
  probe block that writes nothing. A file with several statements would not work, so keep this file as the only statement.

## Local tests
`scripts/db-tests/verify-notification-resolver-redesign.sh` applies this file on PostgreSQL 18.3 and 15.18 and asserts
that the stored day equals the day the old readers worked out for every seeded row; it also shows 160000 refuses to
apply until a backfill is complete. Not run: PostgreSQL 17, a Supabase branch, Realtime, any device.

## When
Between 08:00 and 10:30 UTC (13:30 to 16:00 IST) at minute :08, :28 or :48, so it finishes before dispatch at :13.
Expected run time is seconds (about 11 batches).

## Apply
```bash
supabase db query --linked -f supabase/migrations/20261204151000_notification_cadence_local_date_backfill.sql
```
```bash
supabase migration repair --status applied 20261204151000 --linked
```
Then `npm run verify:migrations:linked` should list only 152000, 160000 and 170000 as local-only (plus the other
session's `20261207192539`, which exists only in production).

## Checks after applying (read-only)
```sql
select
  (select count(*) from public.notification_schedule where cadence_local_date is null) as schedule_empty,
  (select count(*) from public.notifications where cadence_local_date is null) as bell_empty,
  (select count(*) from public.notification_schedule where status = 'pending') as schedule_pending;
```
Both empty counts should be 0 and `pending` unchanged apart from normal sends. Also read the Postgres logs for errors
naming `cadence` and confirm the next dispatch run still claims due rows.

## Rollback
Re-running is safe. To undo, use the 150000 rollback file, then `supabase migration repair --status reverted` for
150000 and 151000. Nothing but derived data changes.
