-- Undo 20261215090000_register_book_occasion_definitions. Deletes the definitions only while nothing
-- depends on them; once occurrences exist, set active = false instead (a delete
-- would cascade).
begin;

create temporary table book_occasion_slugs (slug text primary key) on commit drop;
insert into book_occasion_slugs (slug)
select unnest(array[
  'matsya-jayanti',
  'damanotsava',
  'ananga-trayodashi',
  'parashurama-jayanti',
  'kurma-jayanti',
  'ganga-dashahara',
  'rambha-tritiya',
  'vishnu-pavitraropana',
  'shiva-pavitraropana',
  'upakarma-rigveda',
  'upakarma-yajurveda',
  'kalki-jayanti',
  'varaha-jayanti',
  'rishi-panchami',
  'surya-shashthi',
  'shravana-dvadashi',
  'vamana-jayanti',
  'kapila-shashthi',
  'pratipada-shraddha',
  'dvitiya-shraddha',
  'tritiya-shraddha',
  'chaturthi-shraddha',
  'panchami-shraddha',
  'shashthi-shraddha',
  'saptami-shraddha',
  'ashtami-shraddha',
  'navami-shraddha',
  'dashami-shraddha',
  'ekadashi-shraddha',
  'dvadashi-shraddha',
  'trayodashi-shraddha',
  'chaturdashi-shraddha',
  'dauhitra-shraddha',
  'lalita-panchami',
  'saraswati-avahan',
  'saraswati-puja',
  'saraswati-balidan',
  'saraswati-visarjan',
  'patrika-puja',
  'buddha-avatar-jayanti',
  'sharad-purnima',
  'govatsa-dvadashi',
  'amla-navami',
  'vaikuntha-chaturdashi',
  'bhishma-panchaka',
  'chaturmasya-ends',
  'kalashtami',
  'champa-shashthi',
  'datta-jayanti',
  'ashtaka-shraddha',
  'ganesh-jayanti',
  'ratha-saptami',
  'bhishmashtami',
  'mesha-sankranti',
  'vrishabha-sankranti',
  'mithuna-sankranti',
  'karka-sankranti',
  'simha-sankranti',
  'kanya-sankranti',
  'tula-sankranti',
  'vrishchika-sankranti',
  'dhanu-sankranti',
  'kumbha-sankranti',
  'meena-sankranti',
  'chandra-grahan',
  'surya-grahan',
  'unmilani-mahadvadashi',
  'vanjuli-mahadvadashi',
  'trisprisha-mahadvadashi',
  'pakshavardhini-mahadvadashi',
  'jaya-mahadvadashi',
  'vijaya-mahadvadashi',
  'jayanti-mahadvadashi',
  'papanashini-mahadvadashi'
]);

do $$
begin
  if exists (
    select 1 from public.observance_occurrences o
    join public.observance_definitions d on d.id = o.definition_id
    join book_occasion_slugs s on s.slug = d.slug
  ) then
    raise exception 'Some book occasions have occurrences: deactivate those definitions instead of deleting them';
  end if;
end $$;

delete from public.observance_definitions d using book_occasion_slugs s where d.slug = s.slug;

update public.observance_definitions
set description = 'Celebration of the birth of Lord Hanuman — Chaitra Purnima in most of India'
where slug = 'hanuman-jayanti'
  and description = 'Celebration of the birth of Lord Hanuman — Chaitra Purnima in most of India. Some texts (Ananda Ramayana) place the birth on Chaitra Ekadashi.';

commit;
