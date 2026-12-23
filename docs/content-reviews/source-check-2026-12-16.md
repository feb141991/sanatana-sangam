# Source check, 16 December 2026: the held cards, Pitru Paksha and Navratri text

Requested by Pt. Prince Sharma in chat on 2026-12-16 ("go find books for these, review and update the content").
This is a source check made by one reviewer's request. No other council member has seen it. It changes no card text and
approves nothing: no content file in either repository was edited because of it. It records what was opened, what the
book says, and what is still held, so the next decision can be made against the page and not against memory.

Books are opened as scanned page text (OCR) on archive.org. OCR of Devanagari is noisy: a zero count is a finding about
the scan, not proof that the book is silent. Verse and chapter numbers are those of the edition named.

## Books opened

| Short name | Edition | Where | Used for |
|---|---|---|---|
| Padma Purana, Uttara Khanda (Sanskrit) | vol. 6 part 4, Guru Mandal, Calcutta 1959 (eGangotri scan) | archive.org `pHhl_padma-purana-vol-6-part-4-uttara-khanda-poorva-ardha-bhag-by-vyasa-published-by-` | the Ekadashi chapters |
| Nirnayasindhu (Kamalakara Bhatta), Sanskrit | Dharmasindhu-family digest | archive.org `in.ernet.dli.2015.405839`, `dli-nirnayasindhu-1990030083639`, `ksu.d628.nirnayasindhu0000kama` | Shraddha, Gita/Shani Jayanti search |
| Dharmasindhu, Sanskrit | scans | archive.org `in.ernet.dli.2015.383127`, `ksu.d617.dharmasindhu0000unse` | Shraddha times, Ekadashi, name search |
| Hari Bhakti Vilasa, Hindi | vol. 1 and 2 | archive.org `hbv_vol1`, `hbv_vol2` | Ekadashi name search |
| Srimad Devi Bhagavatam, English | tr. Swami Vijnanananda (public domain) | archive.org `SrimadDeviBhagavatamEnglish`, Book 3 chapters 26 and 27 | Navaratra vow |
| Laws of Manu, English | tr. G. Buhler, Sacred Books of the East 25 (public domain) | archive.org `lawsofmanu00manuuoft` | Shraddha rules |

Not opened (blocked by the site's bot check, and not worked around): sacred-texts.com, wisdomlib.org.
Sanskrit Wikisource was used on 15 December for the Narada Purana and gave a rate-limit error today; it holds only parts of the Puranas.

## The held cards

| Card | What the books say | Result |
|---|---|---|
| Mokshada Ekadashi (text 39, approved 15 Dec, not placed) | Padma Purana Uttara Khanda ch. 40 of this edition (Margashirsha bright Ekadashi, Mokshada): King Vaikhanasa of Champaka sees his ancestors in hell; the sage Parvata tells him to keep this Ekadashi and give its merit to his father; the text says no Ekadashi is greater and compares it to a wish-fulfilling jewel (cintamani). This agrees with the Narada Purana passage the approved text rests on. The approved text's "ten generations before and after" is from the Narada Purana, not from this chapter. | Sourced twice. **Placed on 16 December** (see "Mokshada placed"). |
| Padmini and Parama Ekadashi | This Padma Purana volume has two chapters on the Ekadashis of the added month (ch. 63 and 64) and it calls them **Kamala** and **Kamada**. It has no Padmini (0 hits) and no Parama Ekadashi. The only "Padma" Ekadashi in it is the Bhadrapada bright one (Parivartini). Hari Bhakti Vilasa, Nirnayasindhu and Dharmasindhu scans: no Padmini. Websites attribute Padmini and Parama to the Padma, Skanda or Bhavishyottara Puranas but none gave a verse; not used. | Names **not** found in a book read. Stay held. Decision for the reviewer: keep the names Padmini/Parama and find a Skanda or Bhavishyottara text, or name the cards from the Padma Purana (Kamala, Kamada) and say so. Note "Kamada" is also the Chaitra bright Ekadashi, which the app already has. |
| Vaikuntha Ekadashi (Dhanurmasa) | Not in the Padma volume, Nirnayasindhu or Dharmasindhu scans (0 hits). The Srirangam Pagal Pathu and Ra Pathu festival is described in news reports only; no temple text or Agama source was opened. | Held. Needs a temple or Agama source. |
| Gita Jayanti | No text read connects the Gita with Mokshada Ekadashi. The Padma Purana chapter 40 does not mention the Gita; the Nirnayasindhu and Dharmasindhu scans have no Gita Jayanti. One scholarly essay (found by search, not opened as a primary text) argues the tradition and the Mahabharata's own dating do not agree. | Held. |
| Shani Jayanti | No Shani Jayanti in Nirnayasindhu or Dharmasindhu scans (0 hits). The Dharmasindhu Shani vrat page used in the 15 December draft is the only text. | Held. |
| Onam | Not in the books read. A Sangam-era Tamil poem (Maduraikkanci) is reported to mention a Tiruvonam festival of Maayon at Madurai, which is not the Kerala Onam of Mahabali; the poem itself was not opened. | Held. Needs a Kerala source and a person who reads Tamil or Malayalam. |
| Ganeshotsav days 2 to 10 | No text read gives a rite for these days; the texts give the Chaturthi worship only. | Held. |
| Guru Ravidas Jayanti, Das Lakshana Dharma, Jain New Year | Not searched: they have no ritual line in the approved texts. | Held, as on 15 December. |

### Mokshada placed (16 December, on the founder's "Yes, place it")
* A new card `mokshada-ekadashi` is in `festival-content.json` with exactly the approved text 39: name (the rule's English name), tagline, significance, four ritual lines and one puja item ("Flowers"), each marked reviewed with the Narada Purana 1.120 sources and `card-approval-2026-12-15.md` as the review record, Hindi pending. Do's and Don'ts are empty and withheld; there is no mantra. Nothing from the Padma Purana was added to the card: it corroborates the Ekadashi but not the "ten generations" claim.
* Guard tests changed: it left the deferred-without-content list; it joined the 15 December approved batch (79 cards); the card count is 127; the Ekadashi-series review reference no longer applies to it; and the list of cards allowed to have no mantra and no Do's/Don'ts names it (Ahoi Ashtami is the precedent). Each change was proven red by undoing it (card back on the deferred list, its significance withheld, a draft Do added).
* Not done: the rule `mokshada-ekadashi` is still `launch_status: deferred`, so no date exists for it in the calendar. The card is publishable, so the website will build a guide page for it without a date. Two older cards (Pavarana, Kathina) are already in that state. Switching the rule on is a separate decision with its own date review.
* Native: the snapshot is not regenerated. Parity between this file and the Native snapshot already failed before this change (80 differences against the main Native checkout, which lacks the 15 December sync). Regenerate the Native snapshot after this branch lands, then run the Native card tests.
* `src/lib/calendar/lunar-month-label.test.ts` fails on the committed code (it flags `src/app/(main)/panchang/[city]/page.tsx` reading `masaName`). It is not caused by this change and was not touched.

## Pitru Paksha and Navratri hand-written text

The pages have no festival card, so a reviewed line has nowhere to go: the series data holds significance and rituals only,
and Do's, Don'ts, puja items and a mantra live on cards. Showing any of this again needs a decision on where it lives
(a card for each of the 14 Pitru Paksha pages and 21 Navratri pages, or lists added to the series data and the screen).
The line-by-line comparison is in the private sheet `hand-written-text-withheld-2026-12.md` (not for the public repository).
In short:

* **Pitru Paksha mantra** (`देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च । नमः स्वाहायै स्वधायै नित्यमेव नमो नमः`): the verse is printed in the
  Nirnayasindhu's Shraddha chapter (OCR, on the page numbered 322 in the scan), followed by a line saying that, said at the
  beginning, middle and end, the ancestors come near and demons flee (the OCR of the word for how many times is broken). The
  OCR is too broken to name the Purana it is quoted from.
* **Time**: Dharmasindhu (3rd chapter, Shraddha) gives the afternoon, with Kutapa (8th muhurta) and Rauhina (9th) as the chief time;
  Nirnayasindhu quotes "begin at Kutapa, do not pass Rauhina". Manu 3.255 lists the afternoon, kusha grass and sesame as the
  wealth of every Shraddha.
* **Sesame, barley, rice, water, fruit** as the offering: Manu 3.267. **Silver vessels**: Manu 3.202 (even water offered to the ancestors with faith in
  vessels of silver or adorned with silver brings endless bliss). **Garlic, leeks and onions** unfit for the twice-born: Manu 5.5 (a general rule, not a
  Shraddha rule). **Facing south** when giving the pinda: one Nirnayasindhu line (a different chapter; not confirmed for tarpan).
* **Not found in any text read**: iron vessels forbidden; masoor dal forbidden at Shraddha (Dharmasindhu forbids it in
  Kartika and on Ekadashi, which is a different rule); no Shraddha at dawn, dusk or night; Panchabali as worded; white clothes;
  cutting hair or nails; the Hindi and Punjabi wording.
* **Navratri**, Devi Bhagavatam 3.26 to 3.27: nine nights in spring and autumn; the food the day before (habishyanna, one meal)
  or a fast; a platform and a pot with five shoots, or an image; worship three times a day; Chandi and Bhagavata readings;
  sleeping on the ground; worship of girls aged two to ten under named forms, one girl, or one more each day, or nine;
  special worship on the eighth day; for those who cannot keep nine days, the seventh, eighth and ninth. **Not found**:
  Akhand Jyot, hair and nail rule, no onion or garlic, daytime sleep, barley sowing, Kalash not to be moved. The same
  chapters also teach animal sacrifice, fresh fish on the eighth day, and choosing girls by class and by bodily condition.
  Those are what the book says and are not carried into the app.
* The nine Navadurga dhyana verses and their translations (`lib/navratri-content.ts`) were checked on 8 October only against a
  website (brhat.in). No printed text was opened for them today.

## Items no book can settle

* **Published stories** (31 published; 30 approved by the shared admin login with no named reviewer or source): whether an approval by that login counts is a governance decision. The app already refuses a story's copy of anything the card withholds; what remains is the story's own text. Options for the reviewer: leave as is; unpublish all 30 until each is read; unpublish only those whose text makes a claim a card withholds. Nothing was changed in the database.
* **Chhath region**: the series text is approved for Bihar, Jharkhand, Eastern Uttar Pradesh and Nepal Terai. A profile has no region of that kind, so a page cannot know which seeker is in those places. A book cannot decide this. It needs a region a person states, or a statement that the text applies everywhere.
* **Card names**: each kept its existing English name marked reviewed; several carry glosses the sources do not give. Still the reviewer's to confirm or shorten.

## How Pitru Paksha is calculated and reminded today (read from code and production on 16 December)
* **The window.** `src/lib/pitru-paksha.ts` takes each civil day at local sunrise and counts it in the window when the amanta month is Bhadrapada (not added), the fortnight is dark and the sunrise tithi is 16 or later. "Day N" is the position in that window; the window has 14 or 15 days. Run at Ujjain: 2026 has 14 days (27 September to 10 October); 2027 has 15 (16 to 30 September, Dwitiya at two sunrises); 2028 has 15 (4 to 18 September, Pratipada at two sunrises).
* **Skipped tithis.** A tithi that touches no sunrise has no "Day N": Ashtami in 2026, Shashthi in 2027, Chaturdashi in 2028. A shraddha for that tithi has to be done on a day, and the books give the day whose afternoon holds the tithi.
* **The book rule.** The per-tithi rules added on 15 December (`pratipada-shraddha` to `chaturdashi-shraddha`, fourteen of them, plus `dauhitra-shraddha` and `ashtaka-shraddha`) and the Mahalaya Amavasya rule use the afternoon (aparahna) rule from Dharmasindhu. Their own notes say "my reading of the text; not checked by a pandit, not council ratified, no card text". The release file already moves Sarva Pitru Amavasya 2027 from 30 September (the sunrise window's Mahalaya) to 29 September.
* **Production.** Published and approved for 2026 only: Day 1 to 13 (27 September to 9 October) and Mahalaya (10 October), by a 2026-specific approval. 2027 and 2028 have only an unpublished Mahalaya Amavasya row (30 September 2027, 18 September 2028) and no Day 1 to 13 rows. None of the per-tithi shraddha definitions exist in production (they come with migration `20261215090000`, not applied).
* **Reminders.** (1) `/api/cron/pitru-paksha-reminder` runs daily; for each Hindu or unset-tradition user who wants festival reminders, at their local 8 AM, it classifies their civil day with the sunrise window at their own location (Ujjain if none), and writes one notification and push per day keyed `pitru-paksha:<date>`. It computes live: it does not read the occurrence table. It stands down when the `observance_series` candidate pipeline is switched on; which mode production runs is an environment setting I could not read. (2) The candidate producer (`series-candidate-producer.ts`) sends at 07:00 local only for published, reviewed, verified Day 1 to 13 and Mahalaya rows, so with no 2027 rows it would send none next year. (3) Kutumb death-anniversary reminders (consent default off) resolve a family's death tithi with `native-kul-tithi.ts`, which takes the first sunrise whose tithi matches and returns no date when no sunrise has it. By that code, a family whose tithi is skipped that year gets no date. This was read from the code and the engine output above, not run against a real family record.
* **Decided (founder, 16 December, in chat: "Yes, afternoon rule").** The afternoon book rule is the app's rule for the Pitru Paksha shraddha day and its reminder. The "Day N" journey count stays on the sunrise window. Still open: whether Day 1 to 13 rows are generated for 2027 and 2028. Kutumb's date was taken up separately (see the Kutumb section below).

### What the afternoon rule gives (engine, Ujjain, read-only run on 16 December)
* The fifteen shraddha rules (the 14 tithis plus Amavasya) give exactly one date a year for every year from 2026 to 2060: 525 dates. 523 follow the plain rule of the text (the tithi has the afternoon on one day, or has the longer share of two). Two are tie cases: 2028 Ekadashi (equal shares, 14 September, marked provisional) and 2042 Pratipada (no afternoon holds it, the engine takes the later day, 30 September).
* The code's tie-breaks are my reading from 15 December, not a founder ruling: whole afternoon on both days gives the later day, no afternoon gives the later day. My reading of the Dharmasindhu says the earlier day in both cases, and Madhava says earlier or later by whether the next tithi shrinks or grows. The first case does not occur in 2026 to 2060; the second occurs once (2042). Not changed; the pandit should rule on it.
* 2026 at Ujjain, afternoon rule against the sunrise count: Pratipada 27 Sep, Dwitiya 28, Tritiya 29, Chaturthi 30 Sep and Panchami also 30 Sep (sunrise count: 1 Oct), Shashthi 1 Oct (2 Oct), Saptami 2 Oct (3 Oct), Ashtami 3 Oct (no sunrise has Ashtami), Navami 4, Dashami 5, Ekadashi 6, Dwadashi 7, Trayodashi 8, Chaturdashi 9, Amavasya 10 Oct. 2027: Chaturdashi 28 Sep, Amavasya 29 Sep (sunrise count 30 Sep). 2028: Ekadashi 14 Sep. I did not read whether the published 2026 Day 5 to 7 pages name a tithi.
* The reasons the engine wrote for these rules said "the afternoon has Amavasya" on every tithi (the shared function writes that word). They would have been shown to people. Fixed in `book-occasions.ts`; guard `shraddha-afternoon.test.ts` (proven red with the fix reverted and with the afternoon window swapped for a morning one).
* Chaturdashi: the Dharmasindhu gives the Mahalaya Chaturdashi shraddha only to people killed by a weapon; others who died on Chaturdashi do theirs on Dvadashi or Amavasya. The rule `chaturdashi-shraddha` dates the tithi only. Any text written for it must say this. Not decided.

### What changed in code for the decision (backend, committed `392231d`, not pushed)
* `src/lib/pitru-paksha-shraddha.ts` (new): `getMahalayaShraddhaDate` asks the calendar engine's own `mahalaya-amavasya` rule; `withAfternoonMahalaya` moves the Mahalaya mark to that day on the last two days of the window and leaves the day number and window length alone. If the engine gives no single date, no day is announced as Mahalaya.
* The reminder cron uses it. At Ujjain in 2027 the reminder now says Mahalaya Amavasya on 29 September (Day 14 of 15) and "Pitru Paksha, Day 15" on 30 September; before, it said Mahalaya on 30 September.
* `getPitruPakshaBannerCopy` no longer has the line that named the sunrise tithi ("Pitru Paksha, Panchami"), which would have named the wrong tithi on some days. `PitruPakshaDay` gained `sunriseTithiName`.
* Tests: `pitru-paksha-shraddha.test.ts` (new, 6), two new cases in the cron test, `shraddha-afternoon.test.ts` (4). Six breaks, each proven red (the Mahalaya mark undone, the old copy line restored, the afternoon window swapped for a morning one, the reason text reverted, and two edge cases of the last-two-days check). Rules-package tests: 190 pass (the only failing file there needs Supabase credentials). Backend type check: 4 errors, all in unrelated React files that I did not touch. One test fails in the backend on committed code (`lunar-month-label`).
* Timing on this machine: the first engine call of a process takes about 1.4 seconds for the year, later places and calls take under 1 millisecond. Not measured in production.

### Not changed, and why
* The web Home banner (`HomeDashboard.tsx`, the retired web frontend) still marks the window's last sunrise day as Mahalaya. Not touched because the web frontend is retired. The Native app has no Pitru banner of its own and nothing in it changed.
* The Kutumb death-anniversary resolver was changed as its own piece of work: see the Kutumb section below (prepared, not applied).
* The per-tithi rules stay `proposed`, `read_by_human: false`. "Yes, afternoon rule" is the direction; it is not a check of the text, which needs pages 300 to 301 of the Dharmasindhu and the pandit.
* If the series candidate path owns delivery in production (its mode is an environment setting I could not read), the cron stands down and the day comes from published rows. Production's 2027 Mahalaya row says 30 September until the release file moves it to 29 September.

## Kutumb death-anniversary dates (16 December: change prepared, nothing applied)
* **What production does.** A family saves a death anniversary as month, fortnight, tithi, month system and adhika flag. `resolveNextKulTithiDates` (`src/lib/native-kul-tithi.ts`) takes the first civil day whose sunrise has that tithi in that month, up to 400 days, both when the event is saved and for every yearly reminder. The database allows only `kul_events.tithi_resolution = 'sunrise'` (migration `20261003140809`), installed apps reject any other value, and the app says the date is calculated at sunrise.
* **What the books say.** The section on the death-day rite gives the annual shraddha of a father and others as the three-ancestor (Parvana) form, decided by the afternoon (aparahna) presence of the tithi, and the Parvana day rule says it covers the annual, the monthly and the single Mahalaya. Midday (madhyahna) is the rule of the one-person (Ekoddishta) form only, which applies in particular cases. The death tithi itself is the tithi running at the moment of death. Ties: one day holds it, that day; both, neither or equal, the earlier; unequal shares, the larger. Read from OCR of the Dharmasindhu, third paricheda, not checked by a pandit. An earlier version of this note, and the first build of this change, took midday for the yearly rite; that was wrong and was replaced the same day.
* **How far the sunrise rule is from this** (engine run, Ujjain, amanta, all 360 month-and-tithi pairs, from 16 December 2026): same day 230; sunrise one day later 113; sunrise only the following year 3; no sunrise date at all 14. Never earlier than the afternoon day. From other start dates: 1 June 2027: 227 / 115 / 3 / 14, and 1 pair whose afternoon date falls a year later than its sunrise date; 1 January 2027: 231 / 111 / 2 / 15 / 1; 1 January 2028: 224 / 120 / 3 / 12 / 1. These replace the earlier 2-minute sampling figures.
* **A tithi that no sunrise has cannot be saved today.** From 16 December 2026 the 14 are Chaitra Shukla 14, Vaishakha Shukla 5, Vaishakha Krishna 14, Jyeshtha Shukla 7, Ashadha Shukla 1, Ashadha Krishna 11, Shravana Shukla 3, Shravana Krishna 14, Bhadrapada Krishna 6 (a Pitru Paksha tithi), Ashwin Shukla 1, Ashwin Krishna 10, Kartika Krishna 2, Magha Shukla 15, Phalguna Shukla 10. The refusal message blames the family calendar reference. The afternoon rule dates all 360.
* **Check of the new rule.** A separately written version (its own day list, windows and tie tests, tithi edges found to one second) agreed on all 360 pairs at Ujjain, London, New York, Auckland and Anchorage, amanta and purnimanta: 0 differences, 0 missing; and again at Ujjain, London and Auckland from six start dates, late December included. It shares the engine's astronomy. No printed almanac was compared.
* **Built (backend committed `24a248d` and `f26a290`; app on branch `claude/affectionate-maxwell-a08360`; nothing pushed).** Engine: `packages/dharma-rules/src/conditions/annual-shraddha.ts` (`nextAnnualShraddhaDate`), `placeFor` exported. Backend: a death anniversary is resolved and saved as `'afternoon'`, every other date stays `'sunrise'`; the family snapshot and the reminders resolve each row by its stored label (the reminder cron now reads it); an undatable date gets a message that names the cause. A row already saved as `'sunrise'` stays on sunrise until it is edited and saved again. App: accepts `'sunrise'` and `'afternoon'`, shows on each lunar date which rule found it, and no longer promises sunrise in the form. Migration `20261216090000_kul_events_allow_afternoon_tithi_resolution.sql` and its rollback: tried on a local Postgres 15, not on a Supabase branch. Guards: 19 deliberate breaks in the backend and 6 in the app each turned a test red.
* **Cost.** The first lookup a server instance makes builds a year of tithis: about 1.6 to 1.7 s for a family with three death dates, against 0.3 to 0.5 s by sunrise; after that about 2 ms. Measured on a development Mac, not on the server.
* **Production, read-only, 16 December:** 0 tithi events and 0 death anniversaries saved (6 families, 39 profiles, 38 with family remembrance reminders on). No saved date would move and no backfill is needed; re-run the count before the deploy.
* **Open, for the pandit.** Madhava differs from the Dharmasindhu when both afternoons hold the tithi fully or equally. The Pitru Paksha rules (`sarvaPitru`) take the later day in two tie cases, so a Kutumb date and a Pitru Paksha date for the same tithi can differ then (for example 2042 Pratipada). The Kutumb rule marks the Madhava cases (both afternoons whole, or equal parts) `provisional`; the app does not show the mark, and none of the 360 pairs at Ujjain from 16 December 2026 is such a case.
* **Not verified or not built.** No pandit check, no device, no production run, the app update is not published, the migration is not applied. The one-person (midday) form and a per-family choice are not built. Birthdays, puja and other non-death dates still follow sunrise, so one on a tithi no sunrise carries is still refused (now saying so). A non-death date in an adhika month that does not come within 400 days is still refused. The "Lunar tithi" form itself does not say the tithi meant is the one running at the moment of death (the helper below does).
* **Death in an added month (read and built 16 December).** Dharmasindhu, third paricheda, on the first annual rite in an added month (OCR, not pandit-checked): the later yearly rites are in the regular month and nothing is done in the added one; for a death in an added month, in a year when that same month is added again, the rite is in the added month. Built in `annual-shraddha.ts`, so such a death anniversary is never refused. A separately written version agreed for all 360 month and tithi pairs, both month systems, from six starting dates at Ujjain. **Not built:** the first anniversary with an added month in between, which the book counts differently. In the purnimanta system the engine names the dark half of an added month with the following month's name (the dark half of Adhika Jyeshtha reads "Adhika Ashadha"); this is existing engine behaviour, not changed, and is for the pandit.
* **Death-tithi helper (founder approved Step 1 on 16 December; built, not applied).** From the date of death, an exact time or part of the day, and the place's time zone, it offers the tithi or tithis running then, for the family to confirm. Backend: `src/lib/kul-death-tithi.ts` and `POST /api/native/kul/death-tithi` (guardian only, nothing stored or logged, no database change). App: "Don't know the tithi? Work it out" on the death anniversary form (`KulTithiFromDeathSheet`). An exact time within 30 minutes of a tithi change offers both. The app does not send the name or city with the request; the city search it uses for the time zone sends the typed place name alone to `/api/jyotish/geocode` when the built-in list has too few matches. Not seen on a device.

## What changed because of this check
Card data: one new card, Mokshada Ekadashi (see above), with its guard tests. Nothing else in app data, rules or the database. These notes and the private sheet were written. The Pitru Paksha and Kutumb code changes above are separate work, uncommitted.

## Added 20 December: a family's Pitru Paksha day

The three open points of `docs/KUTUMB_DEATH_TITHI_PLAN.md` (death on Purnima, death by weapon on another tithi, reach of
the married-woman Navami rite) were read and the feature built: `pitru-paksha-family-day-2026-12-17.md`. Still proposed,
not pandit-read.

## Added 22 December: the six open points of the family's day

Settled from the Dharmasindhu and the Nirnayasindhu (Sanskrit 1901 print and the Hindi edition), from OCR, not checked
by a pandit: the table in `pitru-paksha-family-day-2026-12-17.md`. No date changed. The app's notes were corrected
where they gave the book a preference it does not state.

