# Database stall of 2026-11-12: what was verified, what changed, what was not changed

**Status:** on branch `infra-load-shedding` (from `origin/main` 6c922a3). Committed. **Not pushed, not deployed, nothing applied to
production.** Read-only queries against the live project `mnbwodcswxoojndytngu` (counts, settings and logs; no data read, nothing written).
This follows `docs/DB_CRON_STALL_PROFILE_2026-10-31.md`, which found the same family of symptoms. The cause is **not established**.

## 1. Timeline of 2026-11-12 (UTC, from the Postgres and pg_cron logs)

| Time | Event |
|---|---|
| 05:00 to 05:58 | Healthy. Every checkpoint took a constant 100 ms per buffer written, which matches the checkpointer's own pacing sleep rather than a slow disk, and every fsync took milliseconds. **No storage stall is visible in this hour.** |
| 06:00 | `observance-schedule?daysAhead=30` and `shloka-reminder` both fire (`0 6 * * *`). |
| 06:03:00 | pg_cron cannot start the 06:03 job (`job startup timeout`, after about 10 s). More startup timeouts follow at 06:05, 06:07, 06:11 and 06:15. |
| 06:03:45 | First `canceling statement due to statement timeout`. |
| 06:12:22 and 06:19:04 | The database is shut down twice by **`terminating connection due to administrator command`**. A deliberate restart, not an out-of-memory kill or a crash (none logged). Who ordered it is not known. |
| 06:19:40 | Up again; healthy at 06:27. |

The first sign of trouble came three minutes after the shared 06:00 slot. That is consistent with the collision being a trigger. It does not
prove it: 06:00 UTC is also 11:30 IST, a busy time for people, and the platform may have had its own event.

## 2. Findings that change what to do

* **Query load is tiny.** Over 156.6 hours (since 2026-11-05 18:18) the whole database executed 4,368 s of queries, **0.77% of wall-clock**.
  The database is 93 MB with a 99.99% cache hit ratio. This is not a heavy-query problem and not a data-size problem.
* **Realtime polling is not a load source worth acting on.** It is 28% of that tiny total (1,224 s, 0.22% of wall-clock), about one 9 ms call
  every 4 seconds, and it ran with **zero** rows in `realtime.subscription`. Changing the app's subscriptions would not reduce it.
  (Side finding, separate from load: `app/(tabs)/mandali.tsx` subscribes to `posts`, `profiles`, `post_upvotes`, `post_comments` and
  `event_rsvps`, none of which is in the `supabase_realtime` publication, so those subscriptions cannot receive changes.)
* **Trivial work stalls.** A 9 ms poll once took 12.9 s; `pgbouncer.get_auth` once took 9.1 s; a one-row `push_token_events` insert averages
  603 ms; catalog queries took 19 to 29 s. That is an instance that sometimes cannot make progress, whatever the workload.
* **Role timeouts already exist** for `anon` (3 s), `authenticated` (8 s) and `authenticator` (8 s, plus `lock_timeout` 8 s). Only
  `service_role` has none.
* **Native already behaves.** It treats `409 ACCOUNT_DELETION_PENDING` as terminal and retries `503` only at 2 s, 10 s and 60 s with jitter.
  Every `register-token` diagnostics row shows `attempt_count: 1`.
* **Anonymous crawlers do not reach the database** on `/bhakti/katha/[id]`: `auth.getUser()` with no session returns locally
  (auth-js 2.112.3). They cost Vercel compute, not database time.
* **Not visible from here:** CPU, disk I/O budget and compute size (Dashboard > Reports), and Vercel function durations. The earlier
  evidence (org plan free, 60 connections, 224 MB shared buffers) matches the smallest compute tier.

## 3. What changed on this branch

**Cron schedules (`vercel.json`).** Three pairs shared an identical schedule. The background job of each pair moved; no reminder moved.

| Job | Before | After | Why it is safe to move |
|---|---|---|---|
| `observance-schedule` | `0 6 * * *` | `8 6 * * *` | Writes pending `notification_schedule` rows 30 days ahead; delivery is by `notification-dispatch`. |
| `sync-live-darshans` | `0 5 * * *` | `8 5 * * *` | Refreshes video ids from a public feed. |
| `check-live-darshans` | `30 5 * * *` | `38 5 * * *` | Health check; stays 30 minutes after the sync. |
| `telemetry-audit` | `0 */4 * * *` | `9 */4 * * *` | Monitoring; it shared the minute with `nitya-reminder` (04:00), `journal-anniversary` (08:00) and `japa-reminder` (16:00). |

New minutes avoid the five-minute `email-outbox` ticks and the pg_cron pipeline minutes. The cron-telemetry registry and
`NOTIFICATION_TOPOLOGY.md` were updated to match. `src/lib/cron-schedule-collisions.test.ts` fails if two crons share a schedule, if any
of 17 reminder times moves, or if a moved job lands on a reminder's or the pipeline's minute.

**Bounded Supabase requests (`src/lib/supabase-timeouts.ts`).** A limit on the HTTP call frees the Vercel function when the database cannot
answer. It does **not** cancel work already running in Postgres.

| Client | Limit | Notes |
|---|---|---|
| `createServerSupabaseClient` (95 callers) | 10 s, by default | Acts as `authenticated`, whose database limit is 8 s, so this cannot cut off a query the database allows. Pass `{}` to opt out. |
| Bearer client in `api-auth.ts` | 10 s | Same reasoning. |
| 13 admin-client sites under `api/native` and `register-token` | 10 s | The app gives up at 8 to 12 s anyway. |
| `email-outbox`, `personalise` (`maxDuration` 60) | 55 s | |
| `sync-live-darshans`, `check-live-darshans`, `materialize-occurrences`, `purge-deleted-accounts`, `verify-festival-dates` | 125 s | Just above Postgres's default 2 min, so the database limit binds legitimate work. |

`createAdminClient()` and `createServiceRoleSupabaseClient()` without an argument behave exactly as before.

**Coverage is partial, on purpose.** Still unbounded: **123** admin-factory calls (65 in other API routes, the rest in libraries) and the **32**
cron routes that build their own service-role client with `createClient(` directly. A limit is added where the right value is known, not
guessed for every caller. A source-scan test keeps `api/native` from regressing; extending it to the rest is a follow-up that needs the
per-route durations below.

## 4. Duration report (the step that gates a database timeout)

Database side, `pg_stat_statements` for 156.6 h, by the role that ran the statement:

| Role | Statements | Calls | Mean | Longest | Over 8 s | Over 30 s |
|---|---|---|---|---|---|---|
| `service_role` | 288 | 60,177 | 25 ms | **7.5 s** | 0 | 0 |
| `authenticated` | 159 | 13,872 | 26 ms | 4.3 s | 0 | 0 |
| `postgres` (pg_cron, management tools) | 935 | 29,097 | 20 ms | 28.9 s | 7 | 0 |

The longest `service_role` statements are ordinary PostgREST calls (an RPC averaging 760 ms, a `push_token_events` insert at 599 ms) that
were slowed by the stalls, not statements that need a long time. **Limits of this report:** statements that a timeout cancelled are not
recorded, the window includes the 11-12 episode, and this is the database half only.

**Vercel function durations are only partly known.** `monitoring_events` holds 7 days of durations for eight routes:

| Route | Rows | Mean | Longest |
|---|---|---|---|
| `notification-dispatch` | 140 | 4.7 s | **48.4 s** |
| `quiz/generate-daily` | 169 | 3.8 s | 5.3 s |
| `mood-reminder` | 6 | 3.1 s | 3.6 s |
| `sattvic-reminder` | 7 | 2.7 s | 4.6 s |
| `check-live-darshans` | 7 | 1.5 s | 2.6 s |
| `personalise` | 19 | 0.7 s | 0.9 s |
| `brahma-muhurta` | 6 | 0.7 s | 0.8 s |
| `telemetry-audit` | 40 | none recorded | |

**None of the routes involved in the 06:00, 05:30 or 05:00 collisions records a duration** (`observance-schedule`, `shloka-reminder`,
`sync-live-darshans`, `tithi-reminder`, `festival-reminder`), so how long they run, and whether they overlapped, cannot be shown. Before any
role timeout, the cron routes need a duration record; that is a small, separate change. `notification-dispatch` (48 s at worst) is not
covered by the limits above.

## 5. Pre-flight for a `service_role` statement timeout (not written, not applied)

`ALTER ROLE service_role SET statement_timeout = '30s'` is not recommended yet. If it is done later:

1. **Overload trap (PGRST203):** no function is created or redefined. Not applicable.
2. **Callers:** every Vercel cron and every admin-client route reaches Postgres as `service_role` through PostgREST, which applies the
   role setting per request. `postgres` (pg_cron) and direct connections are unaffected. A statement that legitimately runs over the limit
   fails with `57014`; the database half of section 4 shows none over 7.5 s, but cancelled statements are invisible there.
3. **User data and opt-outs:** no row is read or changed.
4. **Locks:** a catalog update on the role; new requests pick it up. Negligible.
5. **Rollback:** `ALTER ROLE service_role RESET statement_timeout;`. There is no `supabase/rollbacks/` file because it would be a migration
   only if applied through one; if it is, the rollback file is that single statement.

It would not have prevented the 06:03 episode: those were tiny statements that could not make progress, not long statements.

## 6. Not done, and what decides the next step

* **Compute capacity** is the likely durable fix and is a paid decision for the founder. Evidence to look at first: Dashboard > Reports
  > Database > CPU and Disk IO for 2026-11-12 05:50 to 06:25 UTC, and the compute size.
* **Ask:** who restarted the database at 06:12 and 06:19?
* Moving the eight pg_cron purge jobs out of 03:15 to 03:55 (recommended in the 10-31 profile) is a database change and is not part of this branch.
* The Native client was **not** changed.

## 7. Rollback of this branch

Revert the commit. The schedule change takes effect on the next deploy; the client limits take effect on the next deploy. Neither touches data.

## 8. Duration recording for cron routes (follow-up, same branch family)

Section 4 could not show how long the routes involved in the collisions run, because they recorded nothing. Every one of the 41 cron
routes now exports its handlers through `withCronTelemetry` (`src/lib/monitoring/with-cron-telemetry.ts`).

**What is recorded.** Route, HTTP status, elapsed milliseconds and who started it (`vercel_cron`, or `pg_cron` for the four routes the database
calls), as a `monitoring_events` row with `domain = 'cron'`, the same shape the admin Cron dashboard already reads. Nothing from the response body.

**Rules it keeps** (each has a test, and 27 of 27 deliberate breakages turn the tests red):
* A refused call (401 or 403) is never recorded, so anyone requesting a cron URL cannot make the database write.
* The write runs after the response (`after()`), so it cannot push a route near its `maxDuration` over it, and it is bounded at 5 s.
* A thrown handler is recorded as a 500 and re-thrown unchanged. A failing write changes nothing for the caller.
* Seven routes run more than four times a day (`email-outbox`, `sanskara-reminders`, `telemetry-audit` and the four pg_cron routes). They write a
  row only for a slow (5 s or more) or failed run, so a starved database is not asked for a write every five minutes. Every run of every route still
  writes one `[cron-run]` line to the function log. A test fails if a new frequent route is not on that list.
* The dashboard's "run now" button already records its own run, so it sends `x-shoonaya-cron-trigger: admin_manual` and the route skips its own record.

**Read it** (after a deploy, once a few days have passed):

```sql
select route, count(*) runs, round(avg(latency_ms)) avg_ms, max(latency_ms) max_ms
from monitoring_events where domain = 'cron' and timestamp > now() - interval '7 days'
group by 1 order by max_ms desc;
```

`timestamp` is when the row was written (the end of the run), so a run started at `timestamp - latency_ms`; two runs overlapped if their intervals do.

**Side effects to know about.**
* Roughly 35 rows a day more in `monitoring_events` (plus slow or failed runs of the seven frequent routes). The table has 3,278 rows (4.8 MB) and
  **no retention job, by decision**: the founder unscheduled the purge on 2026-11-01 (migration `20261102150000`) because the table holds the only record of AI-provider
  usage, and asked for a daily rollup before any raw-row deletion is scheduled again. No purge is proposed here; the rollup is the prerequisite.
* The admin matrix reads the newest 1,000 `domain = 'cron'` rows. At the new rate that is about 25 days, so a monthly cron (`calendar-health`,
  `verify-festival-dates`) can fall out of the matrix between runs. The dashboard query was not changed.
* Two route tests (`kul-family-remembrance`, `sanskara-reminders`) count the Supabase clients a route creates; they now mock the recorder, because
  the duration write is not what they are about.

**Not done.** Nothing is deployed, so there is no data yet. The decision on a `service_role` statement timeout waits for a few days of it.

## 9. Closing the remaining items (2026-11-18)

* **Every Supabase client in `src` is now bounded**, except the send log (`notification-delivery-audit.ts`, deliberately; see its comment). About 120 call sites: 10 s for server-rendered pages and
  app-facing routes; 55 s for crons, the admin console, the `user`/`calendar`/`ai` routes and the shared libraries (they are also used by crons); 125 s for the 300 s crons. 32 crons that built their own
  service-role client with `createClient` now use `supabaseGlobalOptions`. A limit applies to one HTTP request, not to a whole route, so a route that makes many short requests is unaffected.
* **Guard:** `src/lib/supabase-timeouts-reach.test.ts` scans all of `src` and fails on any unbounded client that is not listed with a reason.
* **Run in a real Next server** (`next dev`, dummy credentials, a fake Supabase that logs every request):

| Case | Result |
|---|---|
| Signed-in page, profile reads fine | 1 read, 0 writes, the person's tradition rendered |
| Profile read fails with a 500 | error page, 0 writes to `profiles`, no sign-out redirect (HTTP status is 200: Next streams the error UI) |
| Profile really missing | 1 insert with `Prefer: resolution=ignore-duplicates` |
| Missing, then a conflict | 1 insert, then a re-read; the existing row is used |
| Profile read hangs | ends at 10.09 s with exactly 1 request received (4 would mean retries) |
| Cron run that fails (500) | exactly 1 P1 row, no second row after 9 s |

* **Not done, by decision:** a `monitoring_events` purge (section 8). **Not done, not requested:** the Native client, the compute upgrade, a `service_role` statement timeout (wait for duration data).
* **Not verified:** production, a live deploy, a 5xx run's Slack path (no webhook was configured; the absence of a second row is the evidence), and the Android or iOS apps.

## 10. Brought up to date (2026-12-23)

The seven commits were replayed on the current site. **Not pushed or deployed.** What differs from the sections above:

* The live site had since gained its own 8 second bound on the e-mail job, admin stats and the telemetry audit (2026-12-12). Those three keep
  8 seconds, now through `supabaseGlobalOptions`, so a timed-out read is not retried. Section 3's 55 seconds no longer applies to `email-outbox`.
* Twelve places added to the site after the work was written had no bound. Routes that hand out, spend or record points, and the shared
  consent library, have 55 seconds; the two app-facing routes (audio manifest, e-mail preferences) have 10.
* Section 9's run in a real Next server was not repeated.
