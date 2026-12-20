-- Rollback for supabase/migrations/20261218132000_pg_stat_statements_hotpath_indexes.sql
--
-- CONCURRENTLY cannot run inside a transaction block (SQLSTATE 25001):
-- run each statement standalone outside BEGIN...COMMIT.

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_schedule_user_send_at;
RESET lock_timeout;

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_schedule_claimed_lease;
RESET lock_timeout;

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_schedule_terminal_created;
RESET lock_timeout;

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_candidates_status_updated;
RESET lock_timeout;

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_notification_candidates_status_reason_resolved;
RESET lock_timeout;

SET lock_timeout = '5s';
DROP INDEX CONCURRENTLY IF EXISTS public.idx_observance_occurrences_published_lookup;
RESET lock_timeout;
