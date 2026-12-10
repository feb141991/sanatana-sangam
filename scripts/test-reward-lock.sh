#!/usr/bin/env bash
# The two reward migrations against a throwaway local Postgres, with both rollbacks. Needs initdb/pg_ctl/psql, or PG_BIN.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SQL="$ROOT/scripts/sql-tests"
STEP1=20261207200000_reward_functions_accept_server_calls
STEP2=20261207201000_lock_reward_values
[ -n "${PG_BIN:-}" ] && export PATH="$PG_BIN:$PATH"
PORT="${PGTEST_PORT:-54398}"
export LC_ALL=C

DIR="$(mktemp -d)"
cleanup() { pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT

initdb -D "$DIR/data" -U postgres --auth=trust --locale=C --encoding=UTF8 >/dev/null
pg_ctl -D "$DIR/data" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$DIR/log" -w start >/dev/null
run() { PGOPTIONS='-c client_min_messages=warning' psql -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

passed=0
failed=0
check() { # $1 = phase name, $2 = expected for attacks, $3 = expected for server calls
  local out kind name result want
  out="$(run -f "$SQL/reward-lock.probes.sql")"
  while IFS='|' read -r kind name result; do
    [ -z "$kind" ] && continue
    case "$kind" in attack) want="$2" ;; server) want="$3" ;; *) want=allowed ;; esac
    [ "$want" = error ] && result="${result%% *}"
    if [ "$result" = "$want" ]; then passed=$((passed + 1)); else
      failed=$((failed + 1)); echo "FAIL [$1] $name: expected $want, got $result"
    fi
  done <<< "$out"
}
apply() { run -f "$ROOT/supabase/migrations/$1.sql"; }
undo() { run -f "$ROOT/supabase/rollbacks/${1}_rollback.sql"; }

run -f "$SQL/privileged-profile-guard.fixture.sql"
apply 20261207192539_guard_privileged_profile_fields
run -f "$SQL/reward-lock.fixture.sql"
check "today" allowed error
apply "$STEP1"; check "step 1" allowed allowed
apply "$STEP2"; check "step 2" denied allowed
undo "$STEP2"; check "step 2 rolled back" allowed allowed
undo "$STEP1"; check "both rolled back" allowed error
apply "$STEP1"; apply "$STEP2"; check "re-applied" denied allowed

echo "passed $passed, failed $failed, skipped 0"
[ "$failed" -eq 0 ]
