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
| Married women (Avidhava Navami) | A rite on Navami for women who died before their husbands (or were cremated with them): mother, stepmother, wife, and women of the father's or mother's family without a son of their own, such as a sister, daughter or aunt. Not done for them after the husband has died. The text does not say plainly that it replaces the Mahalaya on the death tithi. |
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

## What the book does not settle (for the pandit)

1. Dvadashi or Amavasya, where both are allowed (Purnima, Chaturdashi). The app takes Amavasya.
2. Which tithi is the "other tithi" when the yearly shraddha takes the death tithi. The app takes Amavasya.
3. Whether the Navami rite for a married woman replaces the Mahalaya on the death tithi or is done as well.
4. A death in a bright fortnight: the text speaks of the death tithi without naming a fortnight. Matching by number is
   the usual practice and is what the app does.
5. Many families keep a "Purnima Shraddha" on Bhadrapada Purnima for a death on Purnima. That differs from the reading
   above. Such a family can choose Purnima.
6. Ties, where the afternoon has the tithi on two days alike: the Dharmasindhu's default is the earlier day; Madhava
   differs. The app takes the earlier and says on screen that families differ.

## Checked

* Engine, 2027 to 2046, Ujjain, London and New York, all sixteen days: every day resolved (960 of 960); the family's
  Amavasya date equals the app's Mahalaya Amavasya in all 60 year and city pairs; 2 of 960 are two-day ties
  (Ujjain, Ekadashi, 14 September 2028; New York, Navami, 28 September 2040).
* Not run on a phone, not run against production, no reminder sent.
