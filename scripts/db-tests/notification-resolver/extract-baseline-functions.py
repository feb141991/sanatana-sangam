"""Prints the newest repository definition of every function the notification resolver depends on, and fails
unless each body matches the production fingerprint (md5 of prosrc, read from production on 2026-12-04).
Used to build a scratch database that runs what production runs. Reads repository files only."""
import glob, hashlib, os, re, sys

PRODUCTION_PROSRC_MD5 = {
    'safe_timezone': 'fb54164c58252b223445bddeca3abe26',
    'try_parse_notification_date': '800a1a7e2b5760802564fd52b91aa2ac',
    'canonical_notification_budget_type': '17c13380789513f6dd417f670624c9ee',
    'notification_is_budget_exempt': '6f49693a9223d7a1cd53e8c73cca6ef3',
    'notification_cadence_class': '11b25ae47f38d8a8fb06e4fab39b7d23',
    'notification_cadence_limit': 'cd725828e74c313c207317df45c254d4',
    'notification_cadence_policy_version': '897bdfadf4a4341eba065a89ad902364',
    'notification_cadence_safe_timezone': '343230f3ef3bcc0686d7a376f8e72fcc',
    'try_acquire_notification_resolver_lock': 'c074aa3fbf851201200c2bc2647f24cf',
    'release_notification_resolver_lock': '4e272410cdf0e5a6bbe85bdaefad3dc6',
    'claim_pending_notification_candidates': '64f41c8067241751730e16efd21f691f',
    'enforce_notification_schedule_cadence': '7b40b37ead88cceafa9df29d6c979d82',
    'persist_notification_candidate_resolution_internal': '76d506408dd11fd73eb5d2e590e55691',
    'persist_notification_candidate_resolution_checked': '1c99e9290864ddd05430eb5326551346',
    'persist_notification_candidate_resolution': '651a0295e0d4a680e24cc2536cb9a45c',
    'persist_notification_candidate_resolution_with_lock': '703aaa3d0e1de0edd7cbd33a7423de7e',
    # Not part of the resolver; the existing cadence test calls it. Unchecked: not read from production.
    'update_seva_tier_and_queue_notification': None,
    'validate_notification_schedule_cadence_statement': '6063f73aca3decd2c07ba7d923437298',
}

# Migrations written by this redesign are the thing under test, never part of the baseline.
FIRST_NEW_MIGRATION = '20261204150000'

found = {}
for path in sorted(glob.glob('supabase/migrations/*.sql')):
    if os.path.basename(path) >= FIRST_NEW_MIGRATION:
        continue
    sql = open(path, encoding='utf-8').read()
    for match in re.finditer(r'CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.(\w+)\s*\(', sql, re.I):
        name = match.group(1)
        if name not in PRODUCTION_PROSRC_MD5:
            continue
        opening = re.compile(r'\bAS\s+(\$\w*\$)', re.I).search(sql, match.start())
        tag = opening.group(1)
        close = sql.index(tag, opening.end())
        end = sql.index(';', close + len(tag)) + 1
        found[name] = (sql[match.start():end], sql[opening.end():close])

print('SET check_function_bodies = off;')
for name, expected in PRODUCTION_PROSRC_MD5.items():
    if name not in found:
        sys.exit(f'{name}: no definition in supabase/migrations')
    statement, body = found[name]
    actual = hashlib.md5(body.encode()).hexdigest()
    if expected and actual != expected:
        sys.exit(f'{name}: repository body differs from production ({actual})')
    print(statement)
