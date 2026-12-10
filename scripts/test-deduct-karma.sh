#!/usr/bin/env bash
# deduct_karma against a throwaway local Postgres: broken before 20261207202000, works after it. Needs PG_BIN or PATH.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME=20261207202000_fix_deduct_karma_ledger_column
[ -n "${PG_BIN:-}" ] && export PATH="$PG_BIN:$PATH"
PORT="${PGTEST_PORT:-54397}"
export LC_ALL=C

DIR="$(mktemp -d)"
cleanup() { pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT

initdb -D "$DIR/data" -U postgres --auth=trust --locale=C --encoding=UTF8 >/dev/null
pg_ctl -D "$DIR/data" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$DIR/log" -w start >/dev/null
run() { psql -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

run <<'SQL'
create table public.profiles (id uuid primary key, seva_score integer);
-- Columns as in production on 2026-12-08.
create table public.karma_ledger (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, amount integer not null, reason text not null,
  source_route text, metadata jsonb, created_at timestamptz not null default now(), earned_date date default current_date);
insert into public.profiles values ('00000000-0000-0000-0000-000000000001', 60);
SQL

passed=0
failed=0
expect() { # $1 = name, $2 = wanted, $3 = got
  if [ "$2" = "$3" ]; then passed=$((passed + 1)); else failed=$((failed + 1)); echo "FAIL $1: expected $2, got $3"; fi
}
call="select public.deduct_karma('00000000-0000-0000-0000-000000000001', 50)"
broken() { if run -c "$call" >/dev/null 2>"$DIR/err"; then echo works; elif grep -q 'column "date"' "$DIR/err"; then echo missing-column; else cat "$DIR/err"; fi; }

run -f "$ROOT/supabase/rollbacks/${NAME}_rollback.sql"
expect "original function fails" missing-column "$(broken)"
run -f "$ROOT/supabase/migrations/$NAME.sql"
expect "deducts" t "$(run -c "$call")"
expect "balance" 10 "$(run -c 'select seva_score from public.profiles')"
expect "records it" -50 "$(run -c 'select amount from public.karma_ledger')"
expect "refuses when short" f "$(run -c "$call")"
expect "balance unchanged" 10 "$(run -c 'select seva_score from public.profiles')"
run -f "$ROOT/supabase/rollbacks/${NAME}_rollback.sql"
run -c 'update public.profiles set seva_score = 60'
expect "rollback restores the original" missing-column "$(broken)"

echo "passed $passed, failed $failed, skipped 0"
[ "$failed" -eq 0 ]
