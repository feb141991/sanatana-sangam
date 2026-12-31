-- Rollback for 20261231095812_new_device_warning_wording.sql (formerly 20261228150000): puts back the function exactly as
-- 20261004113946_email_outbox_delivery.sql defined it. Device rows and queued e-mails are left as they are.
create or replace function public.register_email_security_device(
  p_user_id uuid,
  p_device_hash text,
  p_platform text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
  v_inserted_hash text;
  v_platform_label text;
  v_recent_new_devices integer;
begin
  if p_user_id is null or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid device registration';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android', 'other') then
    raise exception 'invalid device platform';
  end if;

  select auth_user.email into v_email
    from auth.users as auth_user
   where auth_user.id = p_user_id;
  if v_email is null then return false; end if;

  -- Serialize a user's registrations while enforcing an account-level
  -- notification ceiling against clients submitting many random IDs.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select count(*) into v_recent_new_devices
    from public.email_security_devices as device
   where device.user_id = p_user_id
     and device.first_seen_at > now() - interval '24 hours';

  if v_recent_new_devices >= 5 then return false; end if;

  insert into public.email_security_devices (user_id, device_hash, platform)
  values (p_user_id, p_device_hash, p_platform)
  on conflict (user_id, device_hash) do nothing
  returning device_hash into v_inserted_hash;

  if v_inserted_hash is null then return false; end if;
  select nullif(btrim(profile.full_name), '') into v_name
    from public.profiles as profile
   where profile.id = p_user_id;

  v_platform_label := case p_platform
    when 'ios' then 'an iOS device'
    when 'android' then 'an Android device'
    else 'a device'
  end;

  insert into public.email_outbox (
    idempotency_key, recipient_email, recipient_user_id, template_key,
    email_class, payload, priority
  ) values (
    'new-device:' || p_user_id::text || ':' || p_device_hash,
    lower(v_email), p_user_id, 'new_device_login', 'transactional',
    jsonb_build_object(
      'subject', 'New sign-in to your Shoonaya account',
      'shloka', '',
      'meaning', '',
      'title', coalesce('Hello ' || v_name, 'New sign-in detected'),
      'body', 'A sign-in to your Shoonaya account was made from ' || v_platform_label || ' at ' || to_char(now() at time zone 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC. If this was you, no action is needed. If you do not recognize it, secure your account by changing your password and reviewing your sign-in methods.',
      'ctaText', 'Review account security',
      'ctaUrl', 'https://www.shoonaya.com/settings'
    ),
    10
  ) on conflict (idempotency_key) do nothing;

  return true;
end;
$$;
revoke all on function public.register_email_security_device(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_email_security_device(uuid, text, text) to service_role;
