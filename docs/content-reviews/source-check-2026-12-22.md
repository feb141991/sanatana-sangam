# Source check, 22 December 2026: the date rules that were still switched off

Asked by Pt. Prince Sharma in chat on 2026-12-22: list what is unpublished, sort it by the books and texts where that
was not already done, and add it to the rules. One reader, scanned page text (OCR). Not pandit reviewed, not council
ratified. Books named in `source-check-2026-12-16.md` are not listed again here.

## The six rules that were switched off

| Rule | Checked against | What the text gives | Result |
|---|---|---|---|
| Mokshada Ekadashi | Narada Purana 1.120; Padma Purana Uttara Khanda ch. 40 (16 December) | The observance, on Margashirsha bright Ekadashi | **Switched on.** Day rule as for the other named Ekadashis (Dharmasindhu; Hari Bhakti Vilasa for Vaishnavas) |
| Padmini, Parama Ekadashi | Padma Purana ch. 63 and 64; Hari Bhakti Vilasa, Nirnayasindhu, Dharmasindhu (16 December) | Two added-month Ekadashis, named **Kamala** and **Kamada** there; no Padmini or Parama | Held for one naming decision. Both days already show as "Ekadashi" |
| Vaikuntha Ekadashi (Dhanurmasa) | Padma volume, Nirnayasindhu, Dharmasindhu (16 December) | Nothing | Held. Needs a temple or Agama source |
| Pavarana | Vinaya Texts, tr. Rhys Davids and Oldenberg, Sacred Books of the East 13 (public domain; archive.org `sacredbookseast13mulluoft`): Mahavagga III.2, IV.3 | The rains retreat is entered the day after the Asalha full moon (or a month later) and lasts three months; the Pavarana day is the 14th or 15th of the half month | Held. The text agrees with the rule's full moon of Ashwin, but not with one civil date: Sri Lanka and other countries reckon it on different days. Needs a choice of Buddhist calendar |
| Kathina | Same volume, Patimokkha, note on the "robe time" from the Vibhanga | The robe time is the last month of the rains (longer if the cloth is laid out); no single day | Held. It is a season, not a date |

## Mokshada: what changed

* `rules.json`: the Smarta rule is `included` with `book_rule` and a Vaishnava variant; it links to its own festival
  guide (`/festivals/mokshada-ekadashi`), which carries the card approved on 15 December.
* `vrat-data.ts`: "Mokshada Ekadashi" is no longer a nickname for Vaikunta Ekadashi (it opened the wrong page).
* Migration `20261222090000_register_mokshada_ekadashi_definition.sql` and its rollback. **Applied to production on 23 December** (founder approved).
* Computed at Ujjain: 20 Dec 2026 (past), 9 Dec 2027, 27 Nov 2028 (Vaishnava 28 Nov), 16 Dec 2029, 5 Dec 2030.
  The same day as Gita Jayanti in the year pinned by the test (2027).

## Before a Mokshada date is shown

1. Done 23 December: `20261222090000` applied (one row added to `observance_definitions`; no existing row changes, no table change, no
   function, no policy; rollback refuses once dates exist).
2. Ship an app update carrying the new card snapshot **and** the same nickname change in `lib/vrat-data.ts`. The app
   published on 21 December has neither, and would open the Vaikunta page for this slug.
3. Dates: the migration published nothing and sent no reminder. Once the rule is released, the daily job writes the
   dates and they are visible without a review step.

The next date is 9 December 2027.
