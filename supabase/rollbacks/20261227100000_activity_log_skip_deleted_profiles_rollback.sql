-- Restores the original helper from 20260727165847 (same signature; privileges unchanged).
CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_actor_id uuid, p_target_id uuid, p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.user_activity_log (actor_id, target_id, action, entity_type, entity_id, metadata)
  VALUES (p_actor_id, p_target_id, p_action, p_entity_type, p_entity_id, p_metadata);
END;
$function$;
