-- Account deletion failed with 23503 on user_activity_log_actor_id_fkey.
-- Deleting a profile cascades into mandali_connections, post_upvotes and
-- comment_upvotes; their AFTER DELETE triggers call log_user_activity() with the
-- user being deleted as actor, after the profile row is already gone, so the
-- insert violates the foreign key and the whole deletion rolls back.
--
-- One fix in the one shared helper, so every present and future trigger is covered:
-- an event whose actor no longer exists is not logged (nobody to attribute it to),
-- and a target that no longer exists is stored as NULL (as the FK's SET NULL would).
-- Signature, grants and return type are unchanged: CREATE OR REPLACE, no overload.
CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_actor_id uuid, p_target_id uuid, p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF p_actor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_id) THEN
    RETURN;
  END IF;
  IF p_target_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_target_id) THEN
    p_target_id := NULL;
  END IF;
  INSERT INTO public.user_activity_log (actor_id, target_id, action, entity_type, entity_id, metadata)
  VALUES (p_actor_id, p_target_id, p_action, p_entity_type, p_entity_id, p_metadata);
END;
$function$;
