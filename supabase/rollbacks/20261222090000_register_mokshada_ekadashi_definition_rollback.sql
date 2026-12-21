-- Undo 20261222090000. Deletes the definition only while nothing depends on it;
-- once occurrences exist, set active = false instead (a delete would cascade).
begin;

do $$
begin
  if exists (
    select 1 from public.observance_occurrences o
    join public.observance_definitions d on d.id = o.definition_id
    where d.slug = 'mokshada-ekadashi'
  ) then
    raise exception 'Mokshada Ekadashi has occurrences: deactivate the definition instead of deleting it';
  end if;
end $$;

delete from public.observance_definitions where slug = 'mokshada-ekadashi';

commit;
