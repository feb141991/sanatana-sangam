# Pre-flight: migration 20261204150000 (notification cadence date)

Status on 2026-12-05: **not applied anywhere** when this file was committed. The founder approved committing and
applying this one migration the same day. 151000, 152000, 160000 and 170000 each need their own pre-flight and approval.

## What it does
Adds an empty `cadence_local_date` column to `notification_schedule` and `notifications`, and two triggers that fill it
on new rows. Nothing reads it until 160000. It changes no existing row, no preference and no function signature.
On its own it does not speed up the resolver; the `batchLimit=8` stopgap stays.

## Root-cause risk assessment (AGENTS.md section 4)

| Check | Result |
|---|---|
| 1. Function overload (PGRST203) | Pass. Two new trigger functions with no arguments; no existing signature changes. |
| 2. Callers and installed apps | Pass. Native selects explicit columns, updates only `read` (does not fire the trigger) and subscribes to inserts only. No writer needs a change. `claim_due_scheduled_notifications` returns the whole schedule row, so the dispatcher receives one extra, unused field. |
| 3. User data and opt-outs | Pass. No UPDATE, backfill or default change; no preference column touched. |
| 4. Locks | Pass, low. Metadata-only `ADD COLUMN` plus `CREATE TRIGGER`; `ACCESS EXCLUSIVE` on both tables until commit. `lock_timeout` lowered from 5s to 2s after review, so two waits stay under the API's 8s timeouts; `statement_timeout` 15s. A deadlock with an account deletion cascading into both tables was not ruled out. |
| 5. Rollback | Pass. Tested locally: removes triggers, functions and columns; apply-again works. |

**Main risk:** a fault in either trigger would break every new notification, including those written inside a person's
Mandali comment or reaction. Mitigation: both date helpers catch their own errors, both table owners and `postgres`
bypass RLS (checked), and inserts and updates were run locally as `service_role` and `authenticated`.

## Production facts (read-only, 2026-12-05)
- PostgreSQL 17.6. Neither column nor function exists. Local and linked migration histories match exactly.
- `notifications` 5,489 rows (3.1 MB), 45 without a date in `local_date` or key; `notification_schedule` 4,803 rows
  (5.6 MB), none without. 36 profiles.
- Triggers on the two tables: `notification_schedule_cadence_guard`, `notification_schedule_cadence_statement_guard`,
  `notification_item_destination`, `notifications_skip_deleting_accounts`. The new ones sort after the BEFORE triggers.
- Date helpers match the repository (md5 of source). No client transaction older than 30 s at the time of the check.
- `notifications` is in `supabase_realtime`. This migration emits no row changes; **151000 will**, one per updated row.

## Local tests (2026-12-05)
- `scripts/db-tests/verify-notification-resolver-redesign.sh`: passed on PostgreSQL 18.3 and 15.18. Old and new
  functions identical on 3,677 result lines; existing cadence test 89 passed, 0 failed (pgTAP stubbed).
- A one-off check of 150000 alone passed on both: inserts and updates as `service_role` and `authenticated`, trigger
  refires on `metadata`, `send_at` and `local_date` changes, direct writes to the column recomputed, rollback, double apply.
- Not run: PostgreSQL 17, a Supabase branch, the two other `notifications` triggers in the local baseline, Realtime,
  any device. No calendar data is touched.

## When
Between 08:00 and 10:30 UTC (13:30 to 16:00 IST), starting at minute :08, :28 or :48. That is clear of the resolver
(:01), dispatch (:03), quiz (:05) and social (:07) jobs and the dated Vercel notification crons. No cron needs pausing.
If it stops on a lock timeout, nothing has changed; retry at the next slot.

## Apply
1. Commit the migration and rollback first, so history never records a file that is not in git.
2. From a checkout linked to `mnbwodcswxoojndytngu` that contains the file (never `supabase db push`):

```bash
supabase db query --linked -f supabase/migrations/20261204150000_notification_cadence_local_date.sql
```

```bash
supabase migration repair --status applied 20261204150000
```

3. `npm run verify:migrations:linked` should then list only 151000, 152000, 160000 and 170000 as local-only.

## Checks after applying (read-only; replace APPLIED_AT)

```sql
select
  (select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'cadence_local_date') as columns_2,
  (select count(*) from pg_trigger where tgname in ('notification_schedule_zz_cadence_date', 'notifications_zz_cadence_date') and tgenabled = 'O') as triggers_2,
  (select count(*) from public.notification_schedule where created_at > 'APPLIED_AT') as new_schedule,
  (select count(*) from public.notification_schedule where created_at > 'APPLIED_AT' and cadence_local_date is null) as new_schedule_missing_0,
  (select count(*) from public.notifications where created_at > 'APPLIED_AT') as new_bell,
  (select count(*) from public.notifications where created_at > 'APPLIED_AT' and cadence_local_date is null) as new_bell_missing_0;
```

Zero new rows proves nothing: re-run after the next resolver and dispatch runs have written some. Also read the
Postgres logs for errors naming `cadence`, and confirm dispatch still claims due rows. Then regenerate
`src/types/database.generated.ts`.

## Rollback
`supabase/rollbacks/20261204150000_notification_cadence_local_date_rollback.sql`, then
`supabase migration repair --status reverted 20261204150000`. Only derived data is lost.

## Seen in review, unrelated to this migration
`supabase/functions/ai-kul-summary`, `ai-kul-nudge` and `ai-nudge` upsert `notifications` with
`onConflict: 'notification_key'`. Production has no unique index on that column alone (only `(user_id,
notification_key)`), so those writes would fail if the functions run. Deployed versions were not checked.
