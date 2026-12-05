CREATE TRIGGER notification_schedule_cadence_guard BEFORE INSERT ON public.notification_schedule
  FOR EACH ROW EXECUTE FUNCTION public.enforce_notification_schedule_cadence();
CREATE TRIGGER notification_schedule_cadence_statement_guard AFTER INSERT ON public.notification_schedule
  REFERENCING NEW TABLE AS inserted_rows FOR EACH STATEMENT
  EXECUTE FUNCTION public.validate_notification_schedule_cadence_statement();
