# A family's Pitru Paksha day, and its reminder

Written 20 December 2026. Feature approved for building by Pt. Prince Sharma on 17 December 2026 (plan:
`docs/KUTUMB_DEATH_TITHI_PLAN.md`, Steps 2 and 3). The approval is of the feature. The book pages have **not** been read
by a pandit: every reading below is `read_by_human: false`, from OCR, and the app says "confirm with your tradition".

## Source

Dharmasindhu, third paricheda, the part on the single (sakrit) Mahalaya and the rites of the dark fortnight of
Bhadrapada, about pages 69 to 76 of the print read. Two independent scans on archive.org (identifiers in
`source-check-2026-12-16.md`), read side by side. OCR of Devanagari is noisy.

## What it says

| Point | Reading, in plain English |
|---|---|
| Which day | The single Mahalaya is done on the death tithi, the day chosen by the afternoon (aparahna), like the new-moon rite. |
| Death on Purnima | Not on Purnima, because Purnima is not in the dark fortnight. One who died on Purnima or on Chaturdashi has the Mahalaya on Dvadashi, Amavasya or another such tithi. The scans appear to have dropped the word "not" in the first sentence; the reason given ("because it is not in the dark fortnight") and the conclusion are both clear. |
| Purnima's own rite | Bhadrapada Purnima has a separate shraddha (Praushthapadi) for the ancestors **above** the great-grandfather. It is not the rite for a person who died on Purnima. |
| Chaturdashi | Kept for a death by weapon, poison, fire, water and the like, **whatever tithi the death was on**: a one-person (Ekoddishta) rite on the fortnight's Chaturdashi, after which the family's Mahalaya is still done on another tithi. Deaths by rite-sanctioned fire or water are excepted; battle and fasting unto death are included. Anyone else who died on Chaturdashi: Dvadashi or Amavasya. |
| Married women (Avidhava Navami) | A rite on Navami for women who died before their husbands (or were cremated with them): mother, stepmother, wife, and women of the father's or mother's family without a son of their own, such as a sister, daughter or aunt. Not done for them after the husband has died. |
| Yearly shraddha inside the fortnight | Do the yearly shraddha on the death tithi and the single Mahalaya on **another** tithi. No tithi is named. Amavasya is among the days it says carry no prohibition. |
| Sannyasi | Dvadashi, by the afternoon. |
| First year after a parent's death | The Mahalaya is optional. |
| Added month | No Mahalaya in an added month. |

## How the app applies it

| Saved death tithi | Day shown and reminded |
|---|---|
| Any tithi 1 to 13, either fortnight | the same tithi of the dark fortnight |
| Purnima, Chaturdashi (either fortnight), Amavasya | Sarva Pitru Amavasya |
| The dark-fortnight tithi of Bhadrapada itself (Ashwina in the purnimanta count) | Amavasya, because the yearly shraddha takes the death tithi |

The app does not ask how or when in life a person died. The cases that depend on it are shown as a note, and a guardian
may choose any day of the fortnight, or Bhadrapada Purnima. A choice is stored per relative
(`kul_events.pitru_paksha_day`); no choice means the book's day.

Code: `src/lib/kul-pitru-paksha.ts`, the family snapshot, `PATCH /api/native/kul/events/pitru-day`, the family
remembrance reminder. The reminder uses the existing family remembrance preference only, is sent to a Hindu or unset
profile, and shares the one-per-day family reminder.

## The six open points, settled from the books (22 December 2026)

The founder asked for these to be settled from the text. Read again from the same Dharmasindhu scans, and from the
Nirnayasindhu: the Sanskrit print `in.ernet.dli.2015.405839` (1901, printed pages 116 to 125) and the Hindi edition
`NirnayaSindhuHindi` (Jwalaprasad Mishra, part 1, pages 213 to 239). OCR, no pandit check, still `proposed`.

| Point | What the books say | What the app does |
|---|---|---|
| Dvadashi or Amavasya (death on Purnima or Chaturdashi) | Dharmasindhu: "Dvadashi, Amavasya and such". Nirnayasindhu (p. 116): Amavasya, Bharani, Dvadashi and the middle of the fortnight carry no restriction of tithi or weekday. Neither ranks Dvadashi against Amavasya. | Amavasya by default (our choice between two permitted days, not the book's preference). The note names both; a guardian may choose Dvadashi. |
| The "other tithi" when the yearly shraddha takes the death tithi | Not named. Amavasya is among the unrestricted days. | Amavasya, and the note now says the book only says "another tithi". |
| Navami for a married woman: instead, or as well | Both books give her Navami as a rite of its own, also performed by a son whose father is alive. For that son it is the only one: the Nirnayasindhu (p. 118) keeps Kaundinya's rule that a man whose father is alive does not perform the fortnight's shraddha, unless the father has renounced or is outcast (it also offers that the rule covers only optional rites). Neither book says Navami is added to a rite on her own death tithi. | A note: "Navami instead, while he is living". The app does not know marital history, so the guardian chooses it. |
| A death in the bright fortnight | Nirnayasindhu (p. 116) quotes: whatever tithi of whatever month the death had, that tithi is honoured in the ancestors' fortnight. It adds that the source of the quotation needs checking. The Dharmasindhu's reason for moving only Purnima (it is outside the dark fortnight) reads the same way. | The same-named tithi. No change. |
| Purnima shraddha for a death on Purnima | Neither book. Bhadrapada Purnima's rite is for the ancestors above the great-grandfather; a death on Purnima takes a permitted day of the fortnight. | Default unchanged. The note now says who the Purnima day is for. |
| The tithi on two afternoons alike | Dharmasindhu, Parvana tithi, naming the single Mahalaya: the day with more of the tithi; equal, both or neither, the **earlier**. It then reports Madhava, who takes the later unless the next tithi shrinks. The first is the book's own rule. | The earlier (already so; `annual-shraddha.ts`, guarded). The note now says the book takes the earlier. |

No date changed: the engine already followed each reading. What changed is wording that said more than the book does.

## One thing the books do differently from the app (product question, not decided)

The book's single Mahalaya is **one** rite for all the ancestors, on a day chosen mainly by the father's death tithi,
and a son whose father is alive does not perform it. The app shows a day for each relative, which is what the founder
approved and what many families keep. Nothing was changed for this.

## Checked

* Engine, 2027 to 2046, Ujjain, London and New York, all sixteen days: every day resolved (960 of 960); the family's
  Amavasya date equals the app's Mahalaya Amavasya in all 60 year and city pairs; 2 of 960 are two-day ties
  (Ujjain, Ekadashi, 14 September 2028; New York, Navami, 28 September 2040).
* Not run on a phone, not run against production, no reminder sent.
