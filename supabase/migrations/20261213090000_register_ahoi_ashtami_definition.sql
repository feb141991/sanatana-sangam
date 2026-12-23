-- Register the Ahoi Ashtami definition that the new rule in rules.json writes
-- against. No occurrence is created or published by this migration.
-- NOT APPLIED: needs the founder's approval and the pre-flight in AGENTS.md.
-- RLS/privileges/types: no table, policy, grant, or column changes.
-- Rollback: supabase/rollbacks/20261213090000_register_ahoi_ashtami_definition_rollback.sql
begin;

insert into public.observance_definitions (
  slug, display_name, kind, tradition, calendar_rule_type,
  verification_type, route_kind, route_slug, emoji, active,
  is_shared, guarantee_level, description
) values (
  'ahoi-ashtami',
  'Ahoi Ashtami',
  'vrat', 'hindu', 'lunar_tithi',
  'lunar_tithi', null, null, '🌟', true,
  false, 'manual_review_required',
  'Vrat kept by custom on Ashwin Krishna Ashtami (Kartik in north Indian month naming).'
)
on conflict (slug) do nothing;

-- Refuse to treat a different row under this slug as a successful run.
do $$
begin
  if not exists (
    select 1 from public.observance_definitions
    where slug = 'ahoi-ashtami'
      and display_name = 'Ahoi Ashtami'
      and kind = 'vrat'
      and tradition = 'hindu'
      and calendar_rule_type = 'lunar_tithi'
      and verification_type = 'lunar_tithi'
      and active = true
      and guarantee_level = 'manual_review_required'
  ) then
    raise exception 'Ahoi Ashtami definition metadata differs from the rule in rules.json';
  end if;
end $$;

commit;
