-- Assertions for 20261231095812_new_device_warning_wording.sql.
-- Run against an isolated Supabase branch/local database after applying the migration. Rolls back.
begin;

do $test$
declare
  v_new uuid := '00000000-0000-0000-0000-0000000000f1';
  v_old uuid := '00000000-0000-0000-0000-0000000000f2';
  v_body text;
  v_count integer;
begin
  insert into auth.users (id, email, created_at, raw_app_meta_data) values
    (v_new, 'new-device-a@example.invalid', now(), '{"providers":["google"]}'::jsonb),
    (v_old, 'new-device-b@example.invalid', now() - interval '90 days', '{"providers":["email"]}'::jsonb)
  on conflict (id) do nothing;
  insert into public.profiles (id) values (v_new), (v_old) on conflict (id) do nothing;
  update public.profiles set timezone = 'America/Los_Angeles' where id = v_new;
  update public.profiles set timezone = 'Nowhere/Nothing' where id = v_old;

  assert not public.register_email_security_device(v_new, repeat('1', 64), 'android'),
    'the device a new account signs up on must not be warned about';
  select count(*) into v_count from public.email_security_devices where user_id = v_new;
  assert v_count = 1, 'the sign-up device must still be remembered';
  select count(*) into v_count from public.email_outbox where recipient_user_id = v_new and template_key = 'new_device_login';
  assert v_count = 0, 'no e-mail for the sign-up device';

  assert public.register_email_security_device(v_new, repeat('2', 64), 'android'), 'a second device must be warned about';
  select payload ->> 'body' into v_body from public.email_outbox
   where idempotency_key = 'new-device:' || v_new::text || ':' || repeat('2', 64);
  assert v_body ~ '^Your Shoonaya account was signed in on an Android device on [0-9]{1,2} [A-Z][a-z]+ [0-9]{4} at [0-2][0-9]:[0-5][0-9] \(Los Angeles time\)\.\n\n',
    format('time and place of the sign-in: %s', v_body);
  assert position(to_char(now() at time zone 'America/Los_Angeles', 'FMDD FMMonth YYYY') || ' at '
    || to_char(now() at time zone 'America/Los_Angeles', 'HH24:MI') in v_body) > 0, 'the time must be the member''s own';
  assert position('password of the Google account' in v_body) > 0, 'a Google member is told about their Google password';
  assert position('support@shoonaya.com' in v_body) > 0, 'the warning names where to write';

  assert public.register_email_security_device(v_old, repeat('3', 64), 'ios'), 'an older account''s first device must warn';
  select payload ->> 'body' into v_body from public.email_outbox
   where idempotency_key = 'new-device:' || v_old::text || ':' || repeat('3', 64);
  assert v_body ~ ' at [0-2][0-9]:[0-5][0-9] UTC\.', format('an unknown time zone falls back to UTC: %s', v_body);
  assert position('reset your Shoonaya password' in v_body) > 0, 'a password member is told to reset it';
  assert not public.register_email_security_device(v_old, repeat('3', 64), 'ios'), 'a known device stays quiet';

  assert has_function_privilege('service_role', 'public.register_email_security_device(uuid,text,text)', 'execute'), 'service role must register devices';
  assert not has_function_privilege('anon', 'public.register_email_security_device(uuid,text,text)', 'execute'), 'anon must not register devices';
  assert not has_function_privilege('authenticated', 'public.register_email_security_device(uuid,text,text)', 'execute'), 'a member must not register devices directly';
  select count(*) into v_count from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'register_email_security_device';
  assert v_count = 1, 'there must be exactly one signature';
end
$test$;

rollback;
