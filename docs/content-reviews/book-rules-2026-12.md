# Day rules taken from the books (2026-12-15)

Founder instruction, 2026-12-15: where the books and the app disagree, follow the books.

Status: in code on branch `calendar/onam-vivah-shani-ahoi`, not committed, not released, no database row changed.
These are readings by an AI assistant. They have not been checked by a pandit or against a printed panchang.

A rule in `rules.json` with a `book_rule` field takes its date from
`packages/dharma-rules/src/conditions/book-days.ts`. Dharmasindhu is the source, except Vaishnava Ekadashi
(Hari Bhakti Vilasa). Where sources differ, Dharmasindhu is followed and the difference is written here.

## The rules

| Observance | `book_rule.id` | What decides the day |
|---|---|---|
| Chaitra and Sharad Navratri start | `navratri_start` | Pratipada holding at least a muhurta after sunrise, else the day before |
| Ram Navami | `ram_navami` | Navami at midday; on both days or neither, the later. A Smarta Ekadashi clash moves it earlier (provisional). Corrected 21 December, see `source-check-2026-12-21.md` |
| Ganesh and Vinayaka Chaturthi | `vinayaka` | Chaturthi at midday |
| Bhai Dooj | `bhai_dooj` | Dvitiya in the afternoon |
| Janmashtami (Smarta) | `janmashtami_smarta` | Ashtami at midnight, with Rohini |
| Maha Navami | `maha_navami` | The day Navami begins, if it begins three muhurtas before sunset |
| Vijaya Dashami | `vijaya_dashami` | Dashami in the afternoon, with Shravana |
| Dhanteras | `evening_tithi` | The evening with Trayodashi. Two evenings or none: the later (**no book rule**) |
| Naraka Chaturdashi | `naraka_chaturdashi` | Chaturdashi at the pre-dawn moonrise, with the book's fallbacks |
| Diwali | `lakshmi_puja` | Amavasya in the evening, with the book's exceptions |
| Kartik Purnima, Purnima and Amavasya vrat | `full_day_else_later` | The day the tithi covers from sunrise to sunset, else the later |
| Vasant Panchami | `vasant_panchami` | Panchami in the first half of the day |
| Holika Dahan | `holika_dahan` | Purnima in the evening clear of Bhadra; a later day only with three and a half watches of Purnima |
| Spring day after Holi | `spring_pratipada` | Pratipada at sunrise |
| Maha Shivaratri | `shivaratri` | Chaturdashi at midnight |
| Radha Ashtami | `later_sunrise` | The later day for a bright-fortnight Ashtami |
| Chhath | `saptami_shashthi` | Shashthi joined with Saptami |
| Pradosh | `pradosh` | Trayodashi at nightfall |
| Sarva Pitru Amavasya | `sarva_pitru` | Amavasya in the afternoon |
| Makar Sankranti | `makar_sankranti` | An entry after sunset is kept the next day |
| Ekadashi (Smarta), Gita Jayanti | `ekadashi_smarta` | Dharmasindhu's eight cases |
| Ekadashi (Vaishnava) | `ekadashi_vaishnava`, `ekadashi_vaishnava_distinct` | Hari Bhakti Vilasa: Dashami four ghatis before sunrise pierces the day |

`ekadashi_vaishnava_distinct` adds a second, Vaishnava row only where that day differs from the Smarta day.

## Where sources differ, or the books are silent

- **Radha Ashtami.** Dharmasindhu's general rule gives the later day. The Narada Purana (1.117.41-44) puts the
  worship at midday, which is the day the app used before. Dharmasindhu is followed.
- **Pradosh.** The book does not say how much more the earlier day must hold. The earlier day is taken only if it
  holds more of the window at all. Those dates are marked provisional in the code.
- **Dhanteras.** No rule for Trayodashi on two evenings or none.
- **Smarta Ekadashi, viddha cases.** The book's example has Dashami about two ghatis after sunrise. Some dates have
  Dashami far longer after sunrise; the book states no upper bound. Those are marked provisional.
- **Gita Jayanti.** No book names the day; custom puts it on Mokshada Ekadashi, here the Smarta day.

## Not changed

- **Govardhan Puja**: on hold by the founder.
- **Lohri** and the **Jain Kartik Purnima**: days of other traditions that hang off a Hindu festival. They keep
  their earlier dates (`parent_reading: calculated`, and an explicit evening rule on the Jain row). Jain Diwali and
  the Buddhist Sangha day still follow the Hindu Diwali.
- **Guru Purnima, Nag Panchami, Vat Savitri, Rath Yatra, Gupt Navratri**: the app takes these dates from outside
  the engine (`externally_curated`). Computing them is a separate decision.
- **Vivah Panchami, Onam, Shani Jayanti, Ahoi Ashtami**: coded before this change.

## Ujjain 2027-2036, compared with what the app calculated before

25 festivals and vrats had at least one different or missing date: 104 dates moved and 50 were added. Vaishnava
Ekadashi is also listed as a second day 42 times, and Vaikuntha Ekadashi moves once (2028).

Published rows read on 2026-12-15 (production, not changed):

- 13 rows matched the app and now differ from the book. 9 of them are Ekadashi rows that are still the Vaishnava
  day and need the Smarta day beside them. The other 4: Dhanteras 2028, Holika Dahan 2027, Makar Sankranti 2027
  and 2031.
- 33 rows already differed from both the app and the book, 27 of them Pradosh (a day late). One is Sankashti
  Chaturthi, published as 27 December 2026; the existing moonrise rule gives 26 December.
- Guru Purnima 2028 is published as 5 August, unchecked. That is Shravana Purnima (Raksha Bandhan). Ashadha
  Purnima is 6 July.

## Tests

Expectations that asserted the old dates were changed to the book dates: Maha Navami 2026 (20 to 19 October), the
2026 Purnima vrat dates, Dhanteras 2028, the August 2028 Ekadashi (Smarta 16, Vaishnava 17, replacing the
2026-11-26 ruling) and the rule counts (23 Vaishnava variant rules added). On city pages, a Navratri that starts on
the Amavasya day shows the previous lunar month where the city's noon is before the new moon.

`harness/harness.test.ts` was not run: it reads fixtures from Supabase with the service-role key.

## Before release

- Reminder crons do not filter by tradition. Publishing Vaishnava Ekadashi rows would notify everyone on both days.
- Stored rows are unchanged until the calendar is materialised and reviewed again.
- `date_assignment` on the changed rules still records the earlier founder approval, which this replaces.
