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

-- Original connection trigger function (20260727225429).
CREATE OR REPLACE FUNCTION public.handle_mandali_connection_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  requester_name text;
  recipient_name text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.log_user_activity(OLD.requester_id, OLD.recipient_id, 'connection_cancelled', 'mandali_connection', OLD.id, '{}'::jsonb);

    IF COALESCE((SELECT wants_community_notifications FROM public.profiles WHERE id = OLD.recipient_id), true)
       AND NOT EXISTS (
         SELECT 1 FROM public.user_blocked_profiles
         WHERE (blocker_id = OLD.recipient_id AND blocked_user_id = OLD.requester_id)
            OR (blocker_id = OLD.requester_id AND blocked_user_id = OLD.recipient_id)
       )
    THEN
      SELECT COALESCE(full_name, username, 'A fellow seeker') INTO requester_name FROM public.profiles WHERE id = OLD.requester_id;
      INSERT INTO public.notifications (user_id, title, body, emoji, type, action_url, notification_key)
      VALUES (OLD.recipient_id, requester_name || ' withdrew their connection request', 'Their request is no longer pending.', '🤝', 'connection_cancelled', '/mandali', 'connection_cancelled:' || OLD.id)
      ON CONFLICT (user_id, notification_key) WHERE notification_key IS NOT NULL DO NOTHING;
    END IF;

    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_user_activity(NEW.requester_id, NEW.recipient_id, 'connection_request_sent', 'mandali_connection', NEW.id, '{}'::jsonb);

    IF COALESCE((SELECT wants_community_notifications FROM public.profiles WHERE id = NEW.recipient_id), true)
       AND NOT EXISTS (
         SELECT 1 FROM public.user_blocked_profiles
         WHERE (blocker_id = NEW.recipient_id AND blocked_user_id = NEW.requester_id)
            OR (blocker_id = NEW.requester_id AND blocked_user_id = NEW.recipient_id)
       )
    THEN
      SELECT COALESCE(full_name, username, 'A fellow seeker') INTO requester_name FROM public.profiles WHERE id = NEW.requester_id;
      INSERT INTO public.notifications (user_id, title, body, emoji, type, action_url, notification_key)
      VALUES (NEW.recipient_id, requester_name || ' wants to connect', 'Tap to view their request.', '🤝', 'connection_request', '/mandali', 'connection_request:' || NEW.id)
      ON CONFLICT (user_id, notification_key) WHERE notification_key IS NOT NULL DO NOTHING;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'accepted' THEN
      PERFORM public.log_user_activity(NEW.recipient_id, NEW.requester_id, 'connection_accepted', 'mandali_connection', NEW.id, '{}'::jsonb);

      IF COALESCE((SELECT wants_community_notifications FROM public.profiles WHERE id = NEW.requester_id), true) THEN
        SELECT COALESCE(full_name, username, 'A fellow seeker') INTO recipient_name FROM public.profiles WHERE id = NEW.recipient_id;
        INSERT INTO public.notifications (user_id, title, body, emoji, type, action_url, notification_key)
        VALUES (NEW.requester_id, recipient_name || ' accepted your connection request', 'You''re now connected.', '🤝', 'connection_accepted', '/mandali', 'connection_accepted:' || NEW.id)
        ON CONFLICT (user_id, notification_key) WHERE notification_key IS NOT NULL DO NOTHING;
      END IF;
    ELSIF NEW.status = 'rejected' THEN
      PERFORM public.log_user_activity(NEW.recipient_id, NEW.requester_id, 'connection_rejected', 'mandali_connection', NEW.id, '{}'::jsonb);

      IF COALESCE((SELECT wants_community_notifications FROM public.profiles WHERE id = NEW.requester_id), true)
         AND NOT EXISTS (
           SELECT 1 FROM public.user_blocked_profiles
           WHERE (blocker_id = NEW.recipient_id AND blocked_user_id = NEW.requester_id)
              OR (blocker_id = NEW.requester_id AND blocked_user_id = NEW.recipient_id)
         )
      THEN
        SELECT COALESCE(full_name, username, 'A fellow seeker') INTO recipient_name FROM public.profiles WHERE id = NEW.recipient_id;
        INSERT INTO public.notifications (user_id, title, body, emoji, type, action_url, notification_key)
        VALUES (NEW.requester_id, recipient_name || ' declined your connection request', 'You can always try connecting again later.', '🤝', 'connection_rejected', '/mandali', 'connection_rejected:' || NEW.id)
        ON CONFLICT (user_id, notification_key) WHERE notification_key IS NOT NULL DO NOTHING;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
