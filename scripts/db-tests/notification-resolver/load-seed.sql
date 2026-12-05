SET session_replication_role = replica;
CREATE TABLE public.load_users AS SELECT g AS n, ('00000000-0000-0000-0001-' || lpad(g::text, 12, '0'))::uuid AS id FROM generate_series(1, 1000) g;
INSERT INTO auth.users SELECT id FROM public.load_users;
INSERT INTO public.profiles SELECT id, 'Asia/Kolkata', 22, 6 FROM public.load_users;
-- 300 history rows each (production average on 2026-12-04: 131 schedule rows a user, highest 325); user 1 has 2,000.
INSERT INTO public.notification_schedule (user_id, title, body, send_at, notification_type, status, notification_key, metadata)
SELECT u.id, 't', 'b', timestamptz '2027-03-01 06:00+00' - make_interval(days => 1 + i % 90, mins => i % 600),
  (ARRAY['japa','mood','shloka','quiz','festival','sattvic_reminder'])[1 + i % 6], 'sent', 'h:' || i,
  jsonb_build_object('timezone', 'Asia/Kolkata', 'local_date', (date '2027-03-01' - (1 + i % 90))::text)
FROM public.load_users u, LATERAL generate_series(1, CASE WHEN u.n = 1 THEN 1000 ELSE 150 END) i;
INSERT INTO public.notifications (user_id, title, body, created_at, type, notification_key, local_date, sent_timezone)
SELECT u.id, 't', 'b', timestamptz '2027-03-01 06:00+00' - make_interval(days => 1 + i % 90, mins => i % 600),
  'general', (ARRAY['japa','mood-evening','shloka','quiz','daily-digest'])[1 + i % 5] || ':b' || i,
  date '2027-03-01' - (1 + i % 90), 'Asia/Kolkata'
FROM public.load_users u, LATERAL generate_series(1, CASE WHEN u.n = 1 THEN 1000 ELSE 150 END) i;
-- A heavy target day for user 1: production's busiest user-day had 33 bell rows. Exempt, so the saves succeed.
INSERT INTO public.notifications (user_id, title, body, created_at, type, notification_key, local_date, sent_timezone)
SELECT id, 't', 'b', timestamptz '2027-03-02 00:00+00', 'general', 'japa:today' || i, date '2027-03-02', 'Asia/Kolkata'
FROM public.load_users, generate_series(1, 33) i WHERE n = 1;
SET session_replication_role = origin;
