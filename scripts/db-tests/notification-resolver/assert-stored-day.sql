-- Every row's stored day must equal the expression the readers used before phase 2.
DO $$
DECLARE v_bad int; v_total int;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE ns.cadence_local_date IS DISTINCT FROM coalesce(
      public.try_parse_notification_date(ns.metadata ->> 'local_date'),
      public.try_parse_notification_date(substring(ns.notification_key FROM '([0-9]{4}-[0-9]{2}-[0-9]{2})')),
      (ns.send_at AT TIME ZONE public.notification_cadence_safe_timezone(
        coalesce(nullif(ns.metadata ->> 'timezone', ''), nullif(p.timezone, ''), 'UTC')))::date))
  INTO v_total, v_bad
  FROM public.notification_schedule ns LEFT JOIN public.profiles p ON p.id = ns.user_id;
  IF v_bad > 0 OR v_total = 0 THEN RAISE EXCEPTION 'schedule: % of % stored days differ', v_bad, v_total; END IF;

  SELECT count(*), count(*) FILTER (WHERE n.cadence_local_date IS DISTINCT FROM coalesce(
      public.try_parse_notification_date(to_jsonb(n) ->> 'local_date'),
      public.try_parse_notification_date(substring(n.notification_key FROM '([0-9]{4}-[0-9]{2}-[0-9]{2})')),
      (n.created_at AT TIME ZONE public.notification_cadence_safe_timezone(
        coalesce(nullif(n.sent_timezone, ''), nullif(p.timezone, ''), 'UTC')))::date))
  INTO v_total, v_bad
  FROM public.notifications n LEFT JOIN public.profiles p ON p.id = n.user_id;
  IF v_bad > 0 OR v_total = 0 THEN RAISE EXCEPTION 'bell: % of % stored days differ', v_bad, v_total; END IF;
END $$;
