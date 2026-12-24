-- Takes the nine Chaitra Navratri names out again. Their saved dates go with them (the foreign key cascades), and the
-- calendar then lists only "Chaitra Navratri begins", as before. A date a person fixed is lost with its name: check first.
begin;
delete from public.observance_definitions where slug like 'chaitra-navratri-day-%';
commit;
