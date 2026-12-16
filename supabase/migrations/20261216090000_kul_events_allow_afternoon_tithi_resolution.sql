-- Let a Kutumb lunar date say it was found by the afternoon rule. NOT applied to any database by this file's commit.
--
-- A death anniversary is the yearly shraddha, which the Dharmasindhu keeps in its normal (Parvana) form on the day whose
-- afternoon has the tithi (proposed reading, not checked by a pandit). The backend saves such a row as 'afternoon';
-- every other family date stays 'sunrise'. The column today allows only 'sunrise'.
--
-- Order: (1) the app update that accepts 'afternoon' is out (older builds reject a family snapshot that carries it),
-- (2) this migration, (3) the backend deploy. Deploying the backend first makes saving a tithi death anniversary fail.
--
-- ROC pre-flight (AGENTS.md section 4):
--   1. Overloads: no function is created or changed.
--   2. Callers: a wider set of allowed values. Every write the deployed code makes ('sunrise') stays valid.
--   3. Data: no row is updated, no default changes, no preference column is touched. Production on 2026-12-16 held no
--      tithi date and no death anniversary.
--   4. Locks: a table constraint only. Dropping and adding it takes a brief exclusive lock on kul_events and one scan of
--      it (a handful of rows); lock_timeout fails the migration rather than queueing other requests behind it.
--   5. Rollback: supabase/rollbacks/20261216090000_kul_events_allow_afternoon_tithi_resolution_rollback.sql

begin;
set local lock_timeout = '5s';

alter table public.kul_events
  drop constraint if exists kul_events_tithi_resolution_check,
  add constraint kul_events_tithi_resolution_check check (tithi_resolution in ('sunrise', 'afternoon'));

comment on column public.kul_events.tithi_resolution is
  'Which time of day fixed a tithi date: afternoon for a death anniversary (yearly shraddha), sunrise otherwise and for civil dates. Not a ritual muhurta.';

commit;
