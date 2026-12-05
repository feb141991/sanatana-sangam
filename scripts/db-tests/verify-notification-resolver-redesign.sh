#!/usr/bin/env bash
# Verifies migrations 20261204150000..170000 on a throwaway PostgreSQL cluster.
#   1. Baseline equals production: every function body is fingerprint-checked before use.
#   2. The stored day equals the day the old readers worked out, for every seeded row.
#   3. Replay: the same saves go through the old and the new functions; every outcome, schedule row,
#      send time and cadence audit row must be identical.
#   4. Per-user claim, failure recording and parking.
#   5. Rollbacks restore the production bodies; migrations apply again.
# Needs only a local PostgreSQL (initdb, pg_ctl, psql) and python3. Touches no remote database.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO"
HERE=scripts/db-tests/notification-resolver
WORK="$(mktemp -d /tmp/nr.XXXXXX)"
PORT="${SCRATCH_PGPORT:-54347}"
export LC_ALL=en_US.UTF-8
unset PGHOST PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGUSER

initdb --locale=en_US.UTF-8 -E UTF8 -D "$WORK/data" -U postgres --auth=trust --no-instructions >/dev/null
pg_ctl -D "$WORK/data" -l "$WORK/postgres.log" -o "-k $WORK -p $PORT -h ''" -w start >/dev/null
trap 'pg_ctl -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT
sql() { local db="$1"; shift; psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d "$db" "$@"; }

echo "1. baseline"
sql postgres -c "CREATE DATABASE old_db"
python3 -I "$HERE/extract-baseline-functions.py" > "$WORK/functions.sql"
sql old_db -f "$HERE/baseline.sql" >/dev/null
sql old_db -f "$WORK/functions.sql" >/dev/null
sql old_db -f "$HERE/triggers.sql" >/dev/null
python3 -I "$HERE/generate-data.py" history > "$WORK/history.sql"
sql old_db -f "$WORK/history.sql" >/dev/null
sql postgres -c "CREATE DATABASE new_db TEMPLATE old_db"

apply_all() {
  sql "$1" -f supabase/migrations/20261204150000_notification_cadence_local_date.sql
  sql "$1" -f supabase/migrations/20261204151000_notification_cadence_local_date_backfill.sql
  sql "$1" -f supabase/migrations/20261204152000_notification_cadence_local_date_indexes.sql
  sql "$1" -f supabase/migrations/20261204160000_notification_cadence_reads_by_date.sql
  sql "$1" -f supabase/migrations/20261204170000_notification_resolver_per_user_claim.sql
}

echo "   phase 2 refuses to apply before the backfill"
sql postgres -c "CREATE DATABASE early_db TEMPLATE old_db"
sql early_db -f supabase/migrations/20261204150000_notification_cadence_local_date.sql
if sql early_db -f supabase/migrations/20261204160000_notification_cadence_reads_by_date.sql 2>"$WORK/early.log"; then
  echo "FAIL: phase 2 applied without a backfill"; exit 1
fi
grep -q "backfill is incomplete" "$WORK/early.log"

apply_all new_db

echo "2. stored day equals the old read-time day"
sql new_db -f "$HERE/assert-stored-day.sql"

echo "3. replay"
python3 -I "$HERE/generate-data.py" replay > "$WORK/replay.sql"
for db in old_db new_db; do
  sql "$db" -f "$WORK/replay.sql" >/dev/null
  sql "$db" -At -f "$HERE/dump-outcomes.sql" > "$WORK/$db.out"
done
if ! diff -q "$WORK/old_db.out" "$WORK/new_db.out" >/dev/null; then
  diff "$WORK/old_db.out" "$WORK/new_db.out" | head -20 || true; echo "FAIL: old and new decided differently"; exit 1
fi
echo "   identical: $(wc -l < "$WORK/new_db.out" | tr -d ' ') result lines"
sql new_db -At -f "$HERE/replay-summary.sql"
sql new_db -f "$HERE/assert-stored-day.sql"

echo "   existing cadence test, old and new functions"
for db in old new; do
  sql postgres -c "CREATE DATABASE tap_$db TEMPLATE old_db"
  # A copy of the baseline without the replayed rows.
  sql "tap_$db" -c "TRUNCATE auth.users, public.profiles CASCADE; DROP TABLE public.replay_log" >/dev/null
  sql "tap_$db" -f "$HERE/pgtap-shim.sql" >/dev/null
  [ "$db" = new ] && apply_all tap_new 2>/dev/null
  sed '/^ROLLBACK;$/i\
SELECT * FROM public.tap_result WHERE NOT ok;
' supabase/tests/notification_cadence_atomicity.test.sql > "$WORK/tap.sql"
  sql "tap_$db" -At -f "$WORK/tap.sql" > "$WORK/tap_$db.out"
  grep -E "^(not )?ok " "$WORK/tap_$db.out" > "$WORK/tap_$db.lines" || true
  echo "   $db: $(grep -c '^ok ' "$WORK/tap_$db.lines" || true) ok, $(grep -c '^not ok ' "$WORK/tap_$db.lines" || true) not ok, of 89 planned"
done
grep '^not ok ' "$WORK/tap_new.lines" || true
diff <(cut -d' ' -f1-2 "$WORK/tap_old.lines") <(cut -d' ' -f1-2 "$WORK/tap_new.lines") >/dev/null || { echo "FAIL: the existing test differs between old and new"; exit 1; }
[ "$(grep -c '^ok ' "$WORK/tap_new.lines")" = "89" ] || { echo "FAIL: existing cadence test did not pass in full"; exit 1; }

echo "4. per-user claim and parking"
sql postgres -c "CREATE DATABASE claim_db TEMPLATE new_db"
sql claim_db -f "$HERE/assert-claim.sql"

echo "5. rollback and re-apply"
if sql new_db -f supabase/rollbacks/20261204150000_notification_cadence_local_date_rollback.sql 2>"$WORK/order.log"; then
  echo "FAIL: phase 1 rolled back while phase 2 still reads the column"; exit 1
fi
grep -q "roll back 20261204160000" "$WORK/order.log"
sql new_db -f supabase/rollbacks/20261204170000_notification_resolver_per_user_claim_rollback.sql
sql new_db -f supabase/rollbacks/20261204160000_notification_cadence_reads_by_date_rollback.sql
sql new_db -f supabase/rollbacks/20261204150000_notification_cadence_local_date_rollback.sql
fingerprint="SELECT string_agg(proname || ':' || md5(prosrc), ',' ORDER BY proname) FROM pg_proc WHERE pronamespace = 'public'::regnamespace"
sql postgres -c "CREATE DATABASE pristine_db"
sql pristine_db -f "$HERE/baseline.sql" >/dev/null
sql pristine_db -f "$WORK/functions.sql" >/dev/null
[ "$(sql new_db -Atc "$fingerprint")" = "$(sql pristine_db -Atc "$fingerprint")" ] || { echo "FAIL: rollback did not restore the functions"; exit 1; }
[ "$(sql new_db -Atc "SELECT count(*) FROM information_schema.columns WHERE column_name IN ('cadence_local_date','save_attempts','last_error_code')")" = "0" ] || { echo "FAIL: columns remain"; exit 1; }
apply_all new_db
apply_all new_db 2>/dev/null || { echo "FAIL: migrations are not re-runnable"; exit 1; }
echo "PASS"
