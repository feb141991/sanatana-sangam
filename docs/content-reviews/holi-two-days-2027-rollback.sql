-- Undo holi-two-days-2027.sql: gives the `holi` entry its old name, removes the rows of `rangwali-holi` and switches that
-- entry off (it is kept, so nothing that points at it breaks). All of it or none.
do $$
declare
  holi_def uuid;
  new_def uuid;
begin
  select id into holi_def from public.observance_definitions where slug = 'holi' and display_name = 'Holika Dahan';
  select id into new_def from public.observance_definitions where slug = 'rangwali-holi';
  if holi_def is null or new_def is null then
    raise exception 'The two entries are not as expected. Nothing was changed.';
  end if;

  update public.observance_definitions
  set display_name = 'Holi',
      emoji = '🎨',
      description = 'Festival of colours celebrating victory of good over evil — Holika Dahan the night before',
      updated_at = now()
  where id = holi_def;

  delete from public.observance_occurrences where definition_id = new_def;
  update public.observance_definitions set active = false, updated_at = now() where id = new_def;
end $$;
