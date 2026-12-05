#!/usr/bin/env bash
# Load test for the resolver redesign on a throwaway local PostgreSQL: 1,000 users with history, one with 2,000
# rows, three due reminders each. Database time only: the backend's own reads and network are not included.
# A laptop is much faster than the production instance, so compare old with new, not with production.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$REPO"
HERE=scripts/db-tests/notification-resolver
WORK="$(mktemp -d /tmp/nrl.XXXXXX)"; PORT="${SCRATCH_PGPORT:-54348}"
export LC_ALL=en_US.UTF-8; unset PGHOST PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGUSER
initdb --locale=en_US.UTF-8 -E UTF8 -D "$WORK/data" -U postgres --auth=trust --no-instructions >/dev/null
pg_ctl -D "$WORK/data" -l "$WORK/postgres.log" -o "-k $WORK -p $PORT -h ''" -w start >/dev/null
trap 'pg_ctl -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT
sql() { local db="$1"; shift; psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d "$db" "$@"; }
sql postgres -c "CREATE DATABASE old_db"
python3 -I "$HERE/extract-baseline-functions.py" > "$WORK/functions.sql"
sql old_db -f "$HERE/baseline.sql" >/dev/null
sql old_db -f "$WORK/functions.sql" >/dev/null
sql old_db -f "$HERE/triggers.sql" >/dev/null
echo "seeding"
sql old_db -f "$HERE/load-seed.sql" >/dev/null
sql postgres -c "CREATE DATABASE new_db TEMPLATE old_db"
for f in 150000_notification_cadence_local_date 151000_notification_cadence_local_date_backfill 152000_notification_cadence_local_date_indexes 160000_notification_cadence_reads_by_date 170000_notification_resolver_per_user_claim; do
  start=$(python3 -c 'import time;print(time.time())')
  sql new_db -f "supabase/migrations/20261204$f.sql" 2>/dev/null
  python3 -c "import time;print('  %s: %.1f s' % ('$f', time.time()-$start))"
done
sql old_db -c "ANALYZE"; sql new_db -c "ANALYZE"
for db in old_db new_db; do echo "== $db: one save of three reminders for the user with 2,000 history rows"; sql "$db" -At -f "$HERE/load-one-user.sql"; done
echo "== new_db: 1,000 due users, one transaction each"
sql new_db -At -f "$HERE/load-drain.sql"
