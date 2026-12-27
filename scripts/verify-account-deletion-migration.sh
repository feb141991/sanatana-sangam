#!/usr/bin/env bash
# Proves 20261227100000 on a throwaway local Postgres: account deletion fails before
# the migration, succeeds after it, and fails again after the rollback.
# Tables are a minimal copy (same foreign keys and NOT NULLs); the functions are the
# repository's own. Needs pg_ctl and psql. Touches no other database.
set -euo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C
DIR="$(mktemp -d /tmp/acct-del.XXXXXX)"
trap 'pg_ctl -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
initdb -D "$DIR/db" -U postgres >/dev/null
pg_ctl -D "$DIR/db" -o "-k $DIR -h ''" -l "$DIR/log" -w start >/dev/null
q() { psql -X -q -v ON_ERROR_STOP=1 -h "$DIR" -U postgres "$@"; }

extract() { # <file> <function name>
  awk -v n="FUNCTION public.$2(" 'index($0,n){f=1} f{print} f&&/^\$function\$;/{exit}' "$1"
}

q <<'SQL'
create table profiles(id uuid primary key, full_name text, username text, wants_community_notifications boolean);
create table user_activity_log(id bigint generated always as identity primary key,
  actor_id uuid references profiles(id) on delete set null, target_id uuid references profiles(id) on delete set null,
  action text, entity_type text, entity_id uuid, metadata jsonb);
create table notifications(id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade, title text not null, body text not null,
  emoji text, type text, action_url text, notification_key text);
create unique index on notifications(user_id, notification_key) where notification_key is not null;
create table user_blocked_profiles(blocker_id uuid, blocked_user_id uuid);
create table user_muted_profiles(muter_id uuid, muted_user_id uuid);
create table mandali_connections(id uuid primary key default gen_random_uuid(),
  requester_id uuid references profiles(id) on delete cascade, recipient_id uuid references profiles(id) on delete cascade, status text default 'pending');
create table posts(id uuid primary key, author_id uuid);
create table post_comments(id uuid primary key, author_id uuid);
create table post_upvotes(post_id uuid, user_id uuid references profiles(id) on delete cascade, reaction_type text);
create table comment_upvotes(comment_id uuid, user_id uuid references profiles(id) on delete cascade);
SQL

ORIGINAL=supabase/migrations/20260727225429_wire_silent_mandali_notifications.sql
extract supabase/rollbacks/20261227100000_*.sql log_user_activity | q
for f in handle_mandali_connection_change log_post_reaction; do extract "$ORIGINAL" "$f" | q; done
q <<'SQL'
create function log_comment_reaction() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    perform log_user_activity(old.user_id, null, 'comment_reaction_removed', 'post_comment', old.comment_id, '{}'::jsonb);
    return old;
  end if;
  return new;
end $$;
create trigger t1 after insert or delete or update on mandali_connections for each row execute function handle_mandali_connection_change();
create trigger t2 after insert or delete on post_upvotes for each row execute function log_post_reaction();
create trigger t3 after insert or delete on comment_upvotes for each row execute function log_comment_reaction();
insert into profiles(id, full_name) values
 ('00000000-0000-0000-0000-00000000000a','A'), ('00000000-0000-0000-0000-00000000000b','B'),
 ('00000000-0000-0000-0000-00000000000c','C'), ('00000000-0000-0000-0000-00000000000d','D');
insert into mandali_connections(requester_id, recipient_id) values
 ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b');
insert into posts values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b');
insert into post_upvotes values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c','love');
insert into comment_upvotes values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d');
SQL

failures=0
delete_account() { # <letter> -> succeeds only if the delete would commit; always rolls back
  q -c "begin; delete from profiles where id='00000000-0000-0000-0000-00000000000$1'; set constraints all immediate; rollback;" >/dev/null 2>"$DIR/err"
}
expect() { # <label> <fails|succeeds>
  for case in "a:connection requester" "b:connection recipient" "c:post reactor" "d:comment reactor"; do
    if delete_account "${case%%:*}"; then got=succeeds; else got=fails; fi
    mark=ok; [ "$got" = "$2" ] || { mark=WRONG; failures=$((failures+1)); }
    echo "$mark  $1: deleting the ${case#*:} $got $(grep -m1 -o 'ERROR:.*' "$DIR/err" | cut -c1-90 || true)"
    : > "$DIR/err"
  done
}
expect before fails
q -f supabase/migrations/20261227100000_*.sql
expect after succeeds
# A withdrawal between two living accounts still tells the recipient.
q -c "delete from mandali_connections"
told=$(q -tA -c "select count(*) from notifications where type='connection_cancelled'")
[ "$told" = 1 ] && echo "ok  withdrawal still notifies" || { echo "WRONG  withdrawal notifications: $told"; failures=$((failures+1)); }
q -c "insert into mandali_connections(requester_id, recipient_id) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')"
q -f supabase/rollbacks/20261227100000_*.sql
expect rolled-back fails
[ "$failures" = 0 ] && echo PASS || { echo "FAIL ($failures)"; exit 1; }
