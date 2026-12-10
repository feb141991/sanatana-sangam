-- The five pgTAP calls notification_cadence_atomicity.test.sql uses, for a PostgreSQL without pgTAP installed.
CREATE TABLE public.tap_result (n serial, ok boolean, description text, detail text);
CREATE FUNCTION public.plan(integer) RETURNS text LANGUAGE sql AS $$ SELECT '1..' || $1 $$;
CREATE FUNCTION public.record_tap(p_ok boolean, p_description text, p_detail text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  INSERT INTO public.tap_result (ok, description, detail) VALUES (coalesce(p_ok, false), p_description, p_detail)
  RETURNING CASE WHEN ok THEN 'ok ' ELSE 'not ok ' END || n || ' - ' || description || coalesce(' [' || detail || ']', '') $$;
CREATE FUNCTION public.ok(boolean, text) RETURNS text LANGUAGE sql AS $$ SELECT public.record_tap($1, $2) $$;
CREATE FUNCTION public.is(anyelement, anyelement, text) RETURNS text LANGUAGE sql AS $$
  SELECT public.record_tap($1 IS NOT DISTINCT FROM $2, $3, CASE WHEN $1 IS DISTINCT FROM $2 THEN 'got ' || coalesce($1::text, 'NULL') END) $$;
CREATE FUNCTION public.lives_ok(text, text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE $1; RETURN public.record_tap(true, $2);
EXCEPTION WHEN OTHERS THEN RETURN public.record_tap(false, $2, SQLERRM); END $$;
CREATE FUNCTION public.throws_ok(text, text, text, text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE $1; RETURN public.record_tap(false, $4, 'no error');
EXCEPTION WHEN OTHERS THEN RETURN public.record_tap(SQLSTATE = $2 AND SQLERRM = $3, $4, SQLSTATE || ' ' || SQLERRM); END $$;
CREATE FUNCTION public.finish() RETURNS SETOF text LANGUAGE sql AS $$ SELECT 'finished' $$;
ALTER TABLE public.profiles
  ADD COLUMN seva_score integer DEFAULT 0, ADD COLUMN spiritual_level text, ADD COLUMN full_name text;
