-- The sign-in warning e-mail: the member's own time, advice that fits how they sign in, and no warning about the
-- device a brand-new account signs up on (until now most of these warnings were about a member's own first device).
--
-- Same name, arguments, return type and privileges, so no overload is created and no caller changes. No table or row
-- is altered. Safe to apply before or after the website deploy: the body's line breaks show as spaces on the old
-- layout. Rollback: supabase/rollbacks/20261228150000_new_device_warning_wording_rollback.sql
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
  v_account_created timestamptz;
  v_app_meta jsonb;
  v_first_device boolean;
  v_inserted_hash text;
  v_platform_label text;
  v_recent_new_devices integer;
  v_zone text;
  v_local timestamp;
  v_zone_label text;
  v_advice text;
begin
  if p_user_id is null or p_device_hash is null or p_device_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid device registration';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android', 'other') then
    raise exception 'invalid device platform';
  end if;

  select auth_user.email, auth_user.created_at, auth_user.raw_app_meta_data
    into v_email, v_account_created, v_app_meta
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

  v_first_device := not exists (
    select 1 from public.email_security_devices as device where device.user_id = p_user_id
  );

  insert into public.email_security_devices (user_id, device_hash, platform)
  values (p_user_id, p_device_hash, p_platform)
  on conflict (user_id, device_hash) do nothing
  returning device_hash into v_inserted_hash;

  if v_inserted_hash is null then return false; end if;

  -- The device an account is opened on is not news to its owner. An older account's first recorded device still warns,
  -- and so does an account whose age is not known.
  if v_first_device and v_account_created > now() - interval '24 hours' then return false; end if;

  v_platform_label := case p_platform
    when 'ios' then 'an iOS device'
    when 'android' then 'an Android device'
    else 'a device'
  end;

  select nullif(btrim(profile.timezone), '') into v_zone
    from public.profiles as profile
   where profile.id = p_user_id;

  v_local := now() at time zone 'UTC';
  v_zone_label := ' UTC';
  if v_zone ~ '^[A-Za-z]+(/[A-Za-z0-9_+-]+)+$' and v_zone !~ '^Etc/' then
    begin
      v_local := now() at time zone v_zone;
      v_zone_label := ' (' || replace(regexp_replace(v_zone, '^.*/', ''), '_', ' ') || ' time)';
    exception when invalid_parameter_value then
      null; -- a stored zone the database does not know: keep UTC
    end;
  end if;

  v_advice := case v_app_meta -> 'providers'
    when '["google"]'::jsonb then 'change the password of the Google account you use for Shoonaya'
    when '["apple"]'::jsonb then 'change the password of the Apple Account you use for Shoonaya'
    when '["email"]'::jsonb then 'reset your Shoonaya password from the sign-in screen'
    else 'change the password you use to sign in to Shoonaya'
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
      'title', 'New sign-in to your account',
      'body', 'Your Shoonaya account was signed in on ' || v_platform_label
        || ' on ' || to_char(v_local, 'FMDD FMMonth YYYY') || ' at ' || to_char(v_local, 'HH24:MI') || v_zone_label || '.'
        || E'\n\nIf this was you, there is nothing to do.'
        || E'\n\nIf it was not you, ' || v_advice || ', then write to us at support@shoonaya.com.',
      'ctaText', 'Open Settings',
      'ctaUrl', 'https://www.shoonaya.com/settings'
    ),
    10
  ) on conflict (idempotency_key) do nothing;

  return true;
end;
$$;
revoke all on function public.register_email_security_device(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_email_security_device(uuid, text, text) to service_role;
