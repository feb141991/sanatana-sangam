-- Shows the replay exercised each path; a replay where nothing is refused or shifted proves little.
SELECT '   saves accepted/refused: ' || count(*) FILTER (WHERE outcome LIKE '(%') || '/' || count(*) FILTER (WHERE outcome LIKE 'refused:%') FROM public.replay_log;
SELECT '   refusals: ' || string_agg(o || ' ' || n, ', ') FROM (SELECT substr(outcome, 10) o, count(*) n FROM public.replay_log WHERE outcome LIKE 'refused:%' GROUP BY 1 ORDER BY 1) x;
SELECT '   cadence decisions: ' || string_agg(d || ' ' || n, ', ') FROM (SELECT decision || coalesce('/' || reason, '') d, count(*) n FROM public.notification_cadence_events GROUP BY 1 ORDER BY 1) x;
