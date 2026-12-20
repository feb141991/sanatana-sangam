-- Hot-path index optimizations derived from production pg_stat_statements (2026-12-15)
-- and verified against PostgREST generic-plan behavior and live schema snapshots.
--
-- WRITTEN, NOT APPLIED. CONCURRENTLY cannot run inside a transaction block (SQLSTATE 25001):
-- run each block standalone (autocommit / outside BEGIN...COMMIT), NEVER via `supabase db push`.
--
-- Pre-flight & post-build verification:
--   1. Confirm each created index is valid afterward:
--      SELECT indexrelid::regclass, indisvalid FROM pg_index
--      WHERE indexrelid::regclass::text LIKE 'idx_%';
--      If any build is interrupted and marked indisvalid = false, DROP INDEX CONCURRENTLY and re-run.
--   2. Post-verification optional cleanup (separate standalone statements once valid):
--      - DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_schedule_user;
--        (leftmost-prefix duplicate once idx_notification_schedule_user_send_at is valid)
--      - DROP INDEX CONCURRENTLY IF EXISTS public.idx_observance_definitions_slug;
--        (exact duplicate of unique constraint observance_definitions_slug_key)
--
-- Rollback: supabase/rollbacks/20261218132000_pg_stat_statements_hotpath_indexes_rollback.sql

-- 1. observance_occurrences (25.06% DB time): pairs with 2-step slug -> definition_id lookup
--    in src/lib/seo/festival-city-facts.ts. publication_status is kept in the key (not WHERE)
--    so PostgREST parameterized generic plans ($n) always use this index.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_observance_occurrences_published_lookup
  ON public.observance_occurrences (publication_status, calendar_profile, definition_id, date);
RESET lock_timeout;

-- 2. notification_candidates (4.08% DB time): resolver backlog expired-window count
--    in src/lib/notification-resolver-health.ts. status is in the key (not WHERE) for PostgREST.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_candidates_status_reason_resolved
  ON public.notification_candidates (status, decision_reason, resolved_at);
RESET lock_timeout;

-- 3. notification_candidates: parked-row 24h window count in readResolverBacklog()
--    (supports pending migration 20261204170000 once applied).
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_candidates_status_updated
  ON public.notification_candidates (status, updated_at);
RESET lock_timeout;

-- 4. notification_schedule (cleanup_old_scheduled_notifications: 439.8ms avg, hourly):
--    PL/pgSQL function hardcodes terminal statuses, so partial WHERE predicate always matches.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_schedule_terminal_created
  ON public.notification_schedule (created_at)
  WHERE status IN ('sent', 'failed', 'skipped', 'cancelled');
RESET lock_timeout;

-- 5. notification_schedule (claim_due_scheduled_notifications: 148.6ms avg, every 10 min):
--    Restores lease-recovery partial index missing from the 2026-12-04 baseline snapshot.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_schedule_claimed_lease
  ON public.notification_schedule (status, claimed_at)
  WHERE status = 'sending';
RESET lock_timeout;

-- 6. notification_schedule (1.07% DB time, lowest 98.73% cache-hit rate):
--    Stopgap for send_at history reads in src/lib/notification-resolver-pipeline.ts until
--    cadence_local_date (20261204150000-170000) is applied. Deliberately omits INCLUDE (metadata)
--    to prevent B-tree leaf bloat and 2,704-byte index row size failures.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notification_schedule_user_send_at
  ON public.notification_schedule (user_id, send_at);
RESET lock_timeout;
