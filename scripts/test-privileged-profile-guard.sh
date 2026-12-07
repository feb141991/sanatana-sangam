#!/usr/bin/env bash
# Runs the privileged-profile-field guard against a throwaway local Postgres. Needs initdb/pg_ctl/psql on PATH, or PG_BIN.
# Checks: before the migration every attack succeeds, after it every attack is denied and every legitimate write still
# works, and after the rollback the attacks succeed again.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SQL="$ROOT/scripts/sql-tests"
MIGRATION="$ROOT/supabase/migrations/20261207192539_guard_privileged_profile_fields.sql"
ROLLBACK="$ROOT/supabase/rollbacks/20261207192539_guard_privileged_profile_fields_rollback.sql"
[ -n "${PG_BIN:-}" ] && export PATH="$PG_BIN:$PATH"
PORT="${PGTEST_PORT:-54399}"

DIR="$(mktemp -d)"
cleanup() { pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT

export LC_ALL=C
initdb -D "$DIR/data" -U postgres --auth=trust --locale=C --encoding=UTF8 >/dev/null
pg_ctl -D "$DIR/data" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$DIR/log" -w start >/dev/null
run() { psql -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

passed=0
failed=0
check() { # $1 = phase, $2 = expected result for attacks
  local out kind name result want
  out="$(run -f "$SQL/privileged-profile-guard.probes.sql")"
  while IFS='|' read -r kind name result; do
    [ -z "$kind" ] && continue
    want=allowed
    [ "$kind" = attack ] && want="$2"
    if [ "$result" = "$want" ]; then passed=$((passed + 1)); else
      failed=$((failed + 1)); echo "FAIL [$1] $name: expected $want, got $result"
    fi
  done <<< "$out"
}

run -f "$SQL/privileged-profile-guard.fixture.sql"
check "before migration" allowed
run -f "$MIGRATION"
check "after migration" denied
run -f "$ROLLBACK"
check "after rollback" allowed
run -f "$MIGRATION"
check "re-applied" denied

echo "passed $passed, failed $failed, skipped 0"
[ "$failed" -eq 0 ]
