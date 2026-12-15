# Occasions dated from the books (2026-12-15)

Founder instruction, 2026-12-15: find the book rules for the observances that were entered by hand or switched off, add
them, add the occasions the books date that the app did not, and take the two suggestions on Hanuman Jayanti and Akshaya
Tritiya.

**Status:** in code on branch `calendar/onam-vivah-shani-ahoi`, not committed, not released. The definitions migration
`supabase/migrations/20261215090000_register_book_occasion_definitions.sql` is written and **not applied**, so none of the
new names reaches the database. No card, mantra or story text was written. New rows would be created unverified, so no
reminder goes out for them.

These are an AI assistant's readings of the texts. **A pandit has not checked them, and they have not been compared with a
printed panchang.** Dates are for Ujjain.

## Hand-entered or switched off before, and the two points

| Observance | What decides the day | Source and passage | 2027 | 2028 | 2029 |
|---|---|---|---|---|---|
| Guru Purnima | The Purnima that reaches the third muhurta after sunrise, else the Chaturdashi-joined day. | Dharmasindhu, Ashadha Purnima (Vyasa puja) with the full-moon section | 07-18 | 07-06 | 07-25 |
| Nag Panchami | The sunrise day with three muhurtas of Panchami, with the cases for a shorter one. | Dharmasindhu, Shravana Shukla Panchami | 08-06 | 07-26 | 08-14 |
| Vat Savitri Purnima | The Chaturdashi-joined day if Purnima has over three muhurtas before sunset, else the later. | Dharmasindhu, Jyeshtha Purnima, Vata Savitri vrata | 06-18 | 06-06 | 06-25 |
| Vat Savitri Vrat | The new-moon form (Jyeshtha by the Purnimanta count), by the same rule as the Purnima form. | Dharmasindhu, Vata Savitri vrata; Nirnayasindhu says the Purnima ruling also covers Amavasya | 06-04 | 05-23 | 06-11 |
| Jagannath Rath Yatra | Ashadha Shukla Dvitiya with Pushya, else the tithi alone. | Dharmasindhu, Ashadha Shukla Dvitiya, Ratha utsava | 07-05 | 06-24 | 07-13 |
| Ashadha Gupt Navratri begins | First day by the same sunrise rule as the other Navratris. | Devi Bhagavata Purana, Navaratra in the four months (3.24.21) | 07-04 | 06-23 | 07-12 |
| Magha Gupt Navratri begins | First day by the same sunrise rule as the other Navratris. | Devi Bhagavata Purana, Navaratra in the four months (3.24.21) | 02-07 | 01-27 | 01-15 |
| Mahalaya Amavasya | switched on at the founder's request; the day rule is the book's aparahna rule. | Dharmasindhu, Mahalaya: the aparahna rule for Amavasya shraddha | 09-29 | 09-18 | 10-07 |
| Hanuman Jayanti | founder accepted keeping Chaitra Purnima, the later sunrise day when two have it. Ananda Ramayana (Sara Kanda 13.162-163) gives Ekadashi for the birth; it is added to the description as a note, not as the date. The note reaches the app only when the migration above is applied. | Dharmasindhu, Full-moon section: the later day, for the Chaitra Purnima of Hanuman Jayanti | 04-20 | 04-09 | 04-28 |
| Akshaya Tritiya | the festival day is the Tritiya in the first half of the day; on two such days the later if it holds over three muhurtas, else the earlier. The passage's second test concerns only the shraddha time. Founder accepted this reading. | Dharmasindhu, Vaishakha, Akshaya Tritiya (first half of the day) | 05-09 | 04-27 | 05-16 |

## Added (74 entries)

| Observance | What decides the day | Source and passage | 2027 | 2028 | 2029 |
|---|---|---|---|---|---|
| Matsya Jayanti | Tritiya in the afternoon; on two days the earlier, on neither the later. | Dharmasindhu, Dashavatara jayantis | 04-09 | 03-28 | 04-16 |
| Damanotsava | The day the Ekadashi fast is broken. | Dharmasindhu, Chaitra, damana offering | 04-18 | 04-06 | 04-25 |
| Ananga Trayodashi | The earlier day under the purva-viddha test, else the later. | Dharmasindhu, Chaitra Shukla Trayodashi | 04-18 | 04-07 | 04-26 |
| Parashurama Jayanti | Tritiya in the first quarter of the night; on two or neither the later. | Dharmasindhu, Vaishakha, Parashurama Jayanti | 05-08 | 04-27 | 05-16 |
| Kurma Jayanti | Purnima in the last fifth of the day; on two days the earlier, on neither the later. | Dharmasindhu, Dashavatara jayantis | 05-19 | 05-08 | 05-27 |
| Ganga Dashahara | The forenoon holding more of the listed yogas. | Dharmasindhu, Jyeshtha, Dashahara | 06-13 | 06-02 | 06-21 |
| Rambha Tritiya | The earlier day under the purva-viddha test, else the later. | Dharmasindhu, Jyeshtha, Rambha vrata | 06-07 | 05-26 | 06-14 |
| Vishnu Pavitraropana | The day the Ekadashi fast is broken. | Dharmasindhu, Shravana, Pavitraropana | 08-13 | 08-02 | 08-21 |
| Shiva Pavitraropana | The first day that has Chaturdashi in daytime. | Dharmasindhu, Shravana, Pavitraropana | 08-15 | 08-03 | 08-22 |
| Rigveda Upakarma | The Shravana-star day, with the text's fallback; dropped on an eclipse or Sankranti day. | Dharmasindhu, Upakarma of the Rigvedis | 08-16 | 08-05 | 08-22 |
| Yajurveda Upakarma | Purnima by the text's cases for Yajurvedis other than Taittiriya; dropped on an eclipse or Sankranti day. | Dharmasindhu, Upakarma of the Yajurvedis | none | 08-05 | 08-23 |
| Kalki Jayanti | Shashthi in the last fifth of the day; on two days the earlier, on neither the later. | Dharmasindhu, Dashavatara jayantis | 08-07 | 07-26 | 08-14 |
| Varaha Jayanti | Tritiya in the afternoon; on two days the earlier, on neither the later. | Dharmasindhu, Dashavatara jayantis | 09-03 | 08-22 | 09-10 |
| Rishi Panchami | Panchami at midday; on two or neither the earlier. | Dharmasindhu, Bhadrapada, Rishi Panchami | 09-04 | 08-24 | 09-12 |
| Surya Shashthi | Only a day with Shashthi joined to Saptami; otherwise none. | Dharmasindhu, Bhadrapada Shukla Shashthi | 09-06 | none | none |
| Shravana Dvadashi | Dvadashi with Shravana, or the Ekadashi with the star; with neither, no day. | Dharmasindhu, Bhadrapada, Shravana Dvadashi vrata | 09-12 | none | 09-18 |
| Vamana Jayanti | Midday Dvadashi with Shravana; without the star the day is marked provisional. | Dharmasindhu, Bhadrapada, Vamana Jayanti | 09-12 | 08-31 | 09-19 |
| Kapila Shashthi | Only when all of them meet. | Dharmasindhu, Kapila Shashthi | none | none | none |
| Pratipada Shraddha (Pitru Paksha begins) | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-16 | 09-04 | 09-23 |
| Dvitiya Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-17 | 09-05 | 09-24 |
| Tritiya Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-18 | 09-06 | 09-25 |
| Chaturthi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-19 | 09-07 | 09-26 |
| Panchami Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-20 | 09-09 | 09-27 |
| Shashthi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-21 | 09-10 | 09-28 |
| Saptami Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-22 | 09-11 | 09-29 |
| Ashtami Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-23 | 09-12 | 09-30 |
| Navami Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-24 | 09-13 | 10-02 |
| Dashami Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-25 | 09-14 | 10-03 |
| Ekadashi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-26 | 09-14 | 10-03 |
| Dvadashi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-27 | 09-15 | 10-04 |
| Trayodashi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-28 | 09-16 | 10-05 |
| Chaturdashi Shraddha | The afternoon rule of the new-moon shraddha. | Dharmasindhu, Mahalaya paksha, the aparahna rule | 09-28 | 09-17 | 10-06 |
| Dauhitra Shraddha | The afternoon rule. | Dharmasindhu, Ashwin Shukla Pratipada | 09-30 | 09-19 | 10-08 |
| Lalita Panchami | Panchami in the afternoon; on two days the earlier. | Dharmasindhu, Ashwin, Lalita vrata | 10-04 | 09-22 | 10-11 |
| Saraswati Avahan | First quarter of Mula over three muhurtas of a day, else the following day that still has Mula. | Dharmasindhu, Navaratra, Saraswati puja | 10-06 | 09-25 | 10-13 |
| Saraswati Puja | The day holding most of Purvashadha in daytime. | Dharmasindhu, Navaratra, Saraswati puja | 10-07 | 09-26 | 10-14 |
| Saraswati Balidan | The day holding most of Uttarashadha in daytime. | Dharmasindhu, Navaratra, Saraswati puja | 10-08 | 09-27 | 10-15 |
| Saraswati Visarjan | The first quarter of Shravana; some years have none. | Dharmasindhu, Navaratra, Saraswati puja | 10-09 | 09-28 | 10-15 |
| Patrika Puja | Saptami for over a muhurta of daytime, else the earlier day. | Dharmasindhu, Navaratra, Patrika puja | 10-06 | 09-24 | 10-13 |
| Buddha Avatar Jayanti (Ashwin) | Dashami in the last fifth of the day; on two days the earlier, on neither the later. | Dharmasindhu, Dashavatara jayantis | 10-09 | 09-27 | 10-16 |
| Sharad Purnima (Kojagara) | Purnima at midnight; on two or neither the later. The text reports another opinion for some years. | Dharmasindhu, Ashwin, Kojagara vrata | 10-14 | 10-02 | 10-21 |
| Vasu Baras (Govatsa Dvadashi) | Dvadashi in the evening; on two days the earlier, on neither the later. | Dharmasindhu, Govatsa Dvadashi | 10-26 | 10-15 | 11-03 |
| Amla Navami | Navami in the first half of the day; on two the earlier (text silent). | Dharmasindhu, Kartika Shukla Navami | 11-07 | 10-26 | 11-14 |
| Vaikuntha Chaturdashi | Chaturdashi before dawn; on two days the later, on neither the earlier. | Dharmasindhu, Kartika, Vaikuntha Chaturdashi | 11-13 | 11-01 | 11-20 |
| Bhishma Panchaka begins | The Prabodhini Ekadashi, or four days before Purnima. | Dharmasindhu, Kartika, Bhishma Panchaka | 11-10 | 10-28 | 11-16 |
| Chaturmasya ends | Purnima over the whole day, else the later. | Dharmasindhu, Chaturmasya vrata samapti | 11-14 | 11-02 | 11-21 |
| Kalabhairava Jayanti (Kalashtami) | Ashtami in the evening. The text gives midday (Sindhu) and evening (Kaustubha) and leans to evening where they clash. | Dharmasindhu, Kartika Krishna Ashtami | 11-20 | 11-09 | 11-28 |
| Champa Shashthi | The day with more of the listed yogas, else the later. | Dharmasindhu, Margashirsha, Champa Shashthi | 12-04 | 11-21 | 12-11 |
| Datta Jayanti | Purnima in the evening; on two days the earlier, on neither the later. | Dharmasindhu, Margashirsha, Datta Jayanti | 12-13 | 12-01 | 12-20 |
| Ashtaka Shraddha | The afternoon rule, in the book's month count (amanta Pausha). | Dharmasindhu, Ashtaka shraddha | 01-29 | 01-18 | 01-07 |
| Ganesh Jayanti (Magha) | Chaturthi in the evening; on two days the earlier, on neither the later. | Dharmasindhu, Magha, Dhundhiraja Chaturthi | 02-10 | 01-30 | 01-18 |
| Ratha Saptami | Saptami before dawn; on two or neither the earlier. | Dharmasindhu, Magha, Ratha Saptami | 02-13 | 02-03 | 01-22 |
| Bhishmashtami | Ashtami at midday; on two the earlier (text silent). | Dharmasindhu, Magha, Bhishmashtami | 02-14 | 02-03 | 01-22 |
| Mesha Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 04-14 | 04-13 | 04-14 |
| Vrishabha Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 05-15 | 05-14 | 05-14 |
| Mithuna Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 06-15 | 06-15 | 06-15 |
| Karka Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 07-17 | 07-16 | 07-16 |
| Simha Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 08-17 | 08-16 | 08-17 |
| Kanya Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 09-17 | 09-16 | 09-17 |
| Tula Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 10-18 | 10-17 | 10-17 |
| Vrishchika Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 11-17 | 11-16 | 11-16 |
| Dhanu Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 12-16 | 12-15 | 12-16 |
| Kumbha Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 02-13 | 02-13 | 02-12 |
| Meena Sankranti | By day, that day; at night, by the text's night rules. | Dharmasindhu, Sankranti punya kala | 03-15 | 03-14 | 03-14 |
| Chandra Grahan (lunar eclipse) | Only an eclipse the eye can see from the place. | Dharmasindhu, Grahana | none | 07-06, 12-31 | 12-21 |
| Surya Grahan (solar eclipse) | Only an eclipse the eye can see from the place. | Dharmasindhu, Grahana | 08-02 | none | none |
| Unmilani Mahadvadashi (Vaishnava) | Ekadashi at two sunrises and Dvadashi not: the fast is the second. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | 03-04 | none | 10-18 |
| Vanjuli Mahadvadashi (Vaishnava) | Dvadashi at two sunrises and Ekadashi not: the fast is the first. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | none | 02-21, 10-29 | none |
| Trisprisha Mahadvadashi (Vaishnava) | Ekadashi, Dvadashi and Trayodashi in one day. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | 01-19 | 02-07, 11-13 | 04-25, 12-02 |
| Pakshavardhini Mahadvadashi (Vaishnava) | Purnima or Amavasya at two sunrises: the fast is that fortnight's Dvadashi. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | 06-15 | 11-28 | none |
| Jaya Mahadvadashi (Vaishnava) | Shukla Dvadashi with Punarvasu at sunrise. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | 02-18 | none | none |
| Vijaya Mahadvadashi (Vaishnava) | Shukla Dvadashi with Shravana at sunrise. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | 09-12 | none | 09-19 |
| Jayanti Mahadvadashi (Vaishnava) | Shukla Dvadashi with Rohini at sunrise. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | none | 01-09 | none |
| Papanashini Mahadvadashi (Vaishnava) | Shukla Dvadashi with Pushya at sunrise. | Hari Bhakti Vilasa, Mahadvadashi (the eight) | none | 03-08 | 02-26 |

## Not added, and why

| What | Why |
|---|---|
| Bali Pratipada, Margapali | Its day is tied to Govardhan Puja, which the founder has on hold |
| Ghatasthapana time | A time of day on the first Navratri day, not an occasion of its own |
| Samaveda, Atharvaveda and other branches' Upakarma | Needs the person's Veda and branch |
| Agrayana | A rite for people who keep the Vedic fires |
| Days blocked by Jupiter or Venus being set, Simhastha | Needs planet calculations that are not built |
| Gopashtami, Dola utsava, Tripura lamp-giving and the other vows the books give without a day rule | The text gives the rite or only the tithi, not how to choose the day |

## Things to check

- **Eclipses** are those visible from Ujjain. Someone elsewhere would be shown the wrong set.
- **Guru Purnima 2030** is the 15th of July because Purnima reaches the third muhurta; no sunrise holds three full ones.
- **Rath Yatra 2030 and 2035** have two qualifying days; the earlier is used and the text does not say.
- **Ganesh Jayanti 2030** (5 February) rests on seven minutes of Chaturthi in the evening.
- **Sankranti in the middle of the night** (for example Dhanu 2036) has two half days; only the first is shown.
- **The four star Mahadvadashis** are shown only when the star and Dvadashi are both there at sunrise, the strictest reading.
- **Upakarma** shows no date when the text rules the day out (Yajur 2027); the replacement depends on the branch.
- **Kalabhairava:** the text gives a midday and an evening reading and leans to the evening. They differ in 2027, 2028,
  2029 and 2032.
- **Pitru Paksha:** the app's existing banner and reminder name the tithi at sunrise (`src/lib/pitru-paksha.ts`), while the
  book chooses the shraddha day by the afternoon. In 2026 the two differ by a day from Panchami onward. The banner and the
  existing "Pitru Paksha Day 1 to 13" series were not changed.

## Database rows and website (checked 15 December 2026)

- **14 rows for 2027–2028 are stored but hidden** (marked withheld on 8 September because the rules were switched off).
  Switching the rules on does not show them. **5 of them hold a different date from the book**: Vat Savitri Purnima 2027
  (20 May, book 18 June) and 2028, Vat Savitri Vrat 2028, Gupt Navratri (Ashadha) 2027, Sarva Pitru Amavasya 2027.
- **One stored row is published and wrong:** Guru Purnima on 5 August 2028 (book: 6 July). The old code hides it; the new
  code would show it.
- `book-occasions-2026-12-release.sql` corrects all 6 and shows the 15 rows. **Not applied.** A read-only check matched
  exactly 15 rows. Running it is your approval of those dates, so reminders can follow. There is a rollback file.
- **The website's Guru Purnima city pages will now show a date**, because the rule is computed again.
- **New dates show before anyone approves them.** When the calendar is regenerated after release, the engine stores new
  dates as published but unverified. Reminders do not go out for them, but they appear on the calendar. This is how the
  engine already treats other festivals. Decide before the release whether the new entries should instead wait hidden.

