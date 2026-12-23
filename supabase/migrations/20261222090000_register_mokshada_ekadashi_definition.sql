-- Register the Mokshada Ekadashi definition that the rules in rules.json write
-- against. No occurrence is created or published by this migration, and no
-- reminder is sent. New occurrences are written unverified but are visible at once
-- (publication_status defaults to 'published').
-- APPLIED to production on 2026-12-23 with the founder's approval; recorded as 20261222090000.
-- RLS/privileges/types: no table, policy, grant, function or column changes.
-- Rollback: supabase/rollbacks/20261222090000_register_mokshada_ekadashi_definition_rollback.sql
begin;

insert into public.observance_definitions (
  slug, display_name, kind, tradition, calendar_rule_type,
  verification_type, route_kind, route_slug, emoji, active,
  is_shared, guarantee_level, description
) values (
  'mokshada-ekadashi',
  'Mokshada Ekadashi',
  'vrat', 'hindu', 'lunar_tithi',
  'lunar_tithi', 'festival', 'mokshada-ekadashi', '🌿', true,
  false, 'manual_review_required',
  'Margashirsha bright fortnight Ekadashi.'
)
on conflict (slug) do nothing;

-- Refuse to treat a different row under this slug as a successful run.
do $$
begin
  if not exists (
    select 1 from public.observance_definitions
    where slug = 'mokshada-ekadashi'
      and display_name = 'Mokshada Ekadashi'
      and kind = 'vrat'
      and tradition = 'hindu'
      and calendar_rule_type = 'lunar_tithi'
      and verification_type = 'lunar_tithi'
      and route_kind = 'festival'
      and route_slug = 'mokshada-ekadashi'
      and active = true
      and guarantee_level = 'manual_review_required'
  ) then
    raise exception 'Mokshada Ekadashi definition metadata differs from the rule in rules.json';
  end if;
end $$;

commit;
