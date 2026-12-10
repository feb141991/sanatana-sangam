"""Synthetic history and a replay script, seeded so both databases receive identical input.
The type/key combinations are the ones present in production on 2026-12-04; no production rows are used.
Usage: generate-data.py history|replay"""
import json, random, sys, uuid
from datetime import date, datetime, timedelta, timezone

SCHEDULE_COMBOS = [('japa', 'japa'), ('mood', 'mood-evening'), ('shloka', 'shloka'), ('streak', 'shloka'),
    ('brahma_muhurta', 'brahma_muhurta'), ('daily_digest', 'daily-digest'), ('mood_checkin', 'mood_checkin'),
    ('sattvic_reminder', 'sattvic_reminder'), ('quiz', 'quiz'), ('festival', 'observance'),
    ('dharm_veer', 'dharm_veer'), ('nitya', 'nitya'), ('general', 'mood-evening'), ('devotional_engagement', 'prompt')]
BELL_COMBOS = [('general', 'japa'), ('general', 'mood-evening'), ('streak', 'shloka'), ('general', 'daily-digest'),
    ('general', 'quiz'), ('general', 'dharm_veer'), ('nitya', 'sattvic_reminder'), ('post_reaction', 'post_reaction'),
    ('mandali_comment', 'mandali_comment'), ('festival', 'festival'), ('general', 'weekly-summary'), ('system', None)]
ZONES = ['Asia/Kolkata', 'Europe/London', 'America/New_York', 'Pacific/Auckland', 'UTC', None, 'Not/AZone']
USERS = [str(uuid.UUID(int=0x1000 + i)) for i in range(14)]
DAYS = [date(2027, 3, 1) + timedelta(days=i) for i in range(20)]  # spans no past instant: no clock dependence

def q(value):
    if value is None: return 'NULL'
    return "'" + str(value).replace("'", "''") + "'"

def at(day, minute):
    return (datetime(day.year, day.month, day.day, tzinfo=timezone.utc) + timedelta(minutes=minute)).isoformat()

def history(rng):
    out = ["SET session_replication_role = replica;"]  # history as it exists, not re-judged
    for i, user in enumerate(USERS):
        zone = ZONES[i % len(ZONES)]
        quiet = (22, 6) if i % 3 == 0 else (None, None) if i % 3 == 1 else (12, 15)
        out.append(f"INSERT INTO auth.users VALUES ({q(user)});")
        out.append(f"INSERT INTO public.profiles VALUES ({q(user)}, {q(zone)}, {q(quiet[0])}, {q(quiet[1])});")
    n = 0
    for user in USERS:
        for day in DAYS:
            for table, combos, count in (('s', SCHEDULE_COMBOS, rng.randint(0, 3)), ('n', BELL_COMBOS, rng.randint(0, 4))):
                for _ in range(count):
                    n += 1
                    kind, prefix = rng.choice(combos)
                    shape = rng.randint(0, 3)  # 0 recorded date, 1 date only in key, 2 neither, 3 both and different
                    minute = rng.randint(-300, 1700)
                    key_day = day + timedelta(days=1) if shape == 3 else day
                    key = None if prefix is None else f"{prefix}:h{n}" + (f":{key_day}" if shape in (0, 1, 3) else '')
                    zone = rng.choice([None, 'Asia/Kolkata', 'America/Los_Angeles', ''])
                    if table == 's':
                        meta = {}
                        if shape in (0, 3): meta['local_date'] = str(day)
                        if zone is not None: meta['timezone'] = zone
                        status = rng.choice(['sent', 'sent', 'pending', 'skipped', 'cancelled'])
                        out.append("INSERT INTO public.notification_schedule (user_id,title,body,send_at,notification_type,status,metadata,notification_key) VALUES "
                            f"({q(user)},'t','b',{q(at(day, minute))},{q(kind)},{q(status)},{q(json.dumps(meta))},{q(key or f'k{n}')});")
                    else:
                        out.append("INSERT INTO public.notifications (user_id,title,body,created_at,type,notification_key,local_date,sent_timezone) VALUES "
                            f"({q(user)},'t','b',{q(at(day, minute))},{q(kind)},{q(key)},{q(str(day) if shape in (0, 3) else None)},{q(zone)});")
    out.append("SET session_replication_role = origin;")
    return out

def replay(rng):
    """Batch saves (several users at once, as production did), single-user saves, direct producer inserts and
    bell rows. Every outcome, including a refusal and its message, is recorded in replay_log."""
    out = ["CREATE TABLE public.replay_log (step int PRIMARY KEY, outcome text);"]
    types = ['shloka', 'quiz', 'dharm_veer', 'mood', 'sattvic_reminder', 'japa', 'festival', 'devotional_engagement', 'streak', 'brahma_muhurta']
    made = []
    for step in range(1, 901):
        day = rng.choice(DAYS)
        shape = rng.random()
        if shape < 0.62:
            schedule, updates, audits = [], [], []
            for user in rng.sample(USERS, rng.choice([1, 1, 1, 3])):
                for k in range(rng.randint(1, 3)):
                    kind = rng.choice(types)
                    cid = str(uuid.UUID(int=(step << 20) + len(schedule) + 1))
                    key = rng.choice(made) if made and rng.random() < 0.06 else f"{kind}:r{step}-{len(schedule)}:{day}:general"
                    made.append(key)
                    send = at(day, rng.randint(0, 1439))
                    out.append("INSERT INTO public.notification_candidates (id,user_id,event_type,event_id,local_date,scheduled_for,expires_at,title,body,action_url,status,claimed_at) VALUES "
                        f"({q(cid)},{q(user)},{q(kind)},{q(f'r{step}-{len(schedule)}')},{q(day)},{q(send)},{q(at(day, 2880))},'t','b','/home','resolving',now());")
                    meta = {'local_date': str(day)}
                    if rng.random() < 0.7: meta['timezone'] = rng.choice(['Asia/Kolkata', 'Europe/London', 'America/New_York'])
                    schedule.append({'user_id': user, 'notification_type': kind, 'title': 't', 'body': 'b', 'send_at': send, 'notification_key': key, 'metadata': meta})
                    updates.append({'candidate_id': cid, 'status': 'accepted', 'reason': 'accepted', 'resolved_at': send})
                    audits.append({'candidate_id': cid, 'user_id': user, 'event_type': kind, 'decision': 'accepted', 'reason': 'accepted', 'winning_candidate_id': None, 'policy_version': 'engagement-cadence-v3', 'metadata': {}, 'resolved_at': send})
            call = f"public.persist_notification_candidate_resolution({q(json.dumps(schedule))}::jsonb,{q(json.dumps(updates))}::jsonb,{q(json.dumps(audits))}::jsonb)"
            body = f"SELECT r::text INTO v FROM {call} AS r;"
        elif shape < 0.85:
            user, (kind, prefix) = rng.choice(USERS), rng.choice(SCHEDULE_COMBOS)
            meta = {}
            if rng.random() < 0.6: meta['local_date'] = str(day)
            if rng.random() < 0.5: meta['timezone'] = rng.choice(['Asia/Kolkata', 'America/New_York', 'Not/AZone'])
            key = f"{prefix}:d{step}" + (f":{day}" if rng.random() < 0.6 else '')
            body = ("INSERT INTO public.notification_schedule (user_id,title,body,send_at,notification_type,notification_key,metadata) VALUES "
                f"({q(user)},'t','b',{q(at(day, rng.randint(0, 1439)))},{q(kind)},{q(key)},{q(json.dumps(meta))}) ON CONFLICT (user_id,notification_key) DO NOTHING; GET DIAGNOSTICS c = ROW_COUNT; v := 'direct ' || c;")
        else:
            user, (kind, prefix) = rng.choice(USERS), rng.choice(BELL_COMBOS)
            key = None if prefix is None else f"{prefix}:b{step}" + (f":{day}" if rng.random() < 0.5 else '')
            body = ("INSERT INTO public.notifications (user_id,title,body,created_at,type,notification_key,local_date,sent_timezone) VALUES "
                f"({q(user)},'t','b',{q(at(day, rng.randint(0, 1439)))},{q(kind)},{q(key)},{q(str(day) if rng.random() < 0.5 else None)},{q(rng.choice([None, 'Asia/Kolkata']))}); v := 'bell';")
        out.append(f"DO $step$ DECLARE v text; c int; BEGIN {body} INSERT INTO public.replay_log VALUES ({step}, v); "
                   f"EXCEPTION WHEN raise_exception THEN INSERT INTO public.replay_log VALUES ({step}, 'refused: ' || SQLERRM); END $step$;")
    return out

kind = sys.argv[1]
print('\n'.join({'history': history, 'replay': replay}[kind](random.Random(20261204 if kind == 'history' else 7))))
