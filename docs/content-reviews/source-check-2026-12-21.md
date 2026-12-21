# Source check, 21 December 2026: Rama Navami

Why: the pull request's calendar test showed Rama Navami 2026 as 27 March where the approved almanac date is 26 March.

Book read: Dharmasindhu, Sanskrit, archive.org `ksu.d617.dharmasindhu0000unse`, Rama Navami nirnaya (second
pariccheda, Chaitra). OCR text, read by one person through a tool; no pandit has checked it.

## What the passage says

1. The fast is kept on the Navami that covers midday.
2. If only the earlier day has Navami at midday, that day is taken.
3. If midday has it on both days, or on neither, the later day, because a day joined with Ashtami is refused. A later
   day that covers only part of midday is taken over an earlier day that covers all of it.
4. It then reports another view ("some say"): take the later day even with three muhurtas after sunrise, with an
   exception for Smartas when their Ekadashi fast would fall on the day the Navami fast is broken.

## What the code did and does now

The rule in the pull request had taken the reported view (three muhurtas after sunrise). It now follows 1 to 3.
The Ekadashi exception from the reported view is kept, marked provisional every time: the main rule says nothing on
that clash. At Ujjain it decides 2029 (22 April, whose midday also has Navami).

At Ujjain the corrected rule gives 26 March 2026, 15 April 2027, 3 April 2028 and 1 April 2031, which are the dates
already saved in the tests or published. Against the live engine, 2027 to 2036, it moves two years: 23 April 2029 to
22 April, and 18 April 2032 to 19 April.

## Open: the approved Rama Navami card

One "Don't" line says not to take the Ashtami-joined Navami when the next day has Navami for three muhurtas. That is
the reported view, and it contradicts the date shown in 2028 (3 April). The card was approved on 15 December and has
not been changed. A new wording needs the approver.

## The calendar test's expected dates

Changed to the book's dates, on Pt. Prince Sharma's instruction of 21 December. Passages checked against the same
scan: Akshaya Tritiya, the Chaitra new year, Chaitra and Sharad Navratri, Vijaya Dashami, Holika, Vyasa Puja (for Guru
Purnima) and Janmashtami (the Rohini case that decides 2027). Makar Sankranti follows the rule already recorded.

| Observance | Before | Now |
|---|---|---|
| Akshaya Tritiya 2026 | 20 April | 19 April |
| Chaitra Navratri and Gudi Padwa 2026 | 20 March | 19 March |
| Holi (Holika Dahan) 2026 | 3 March | 2 March |
| Makar Sankranti 2027 | 14 January | 15 January |
| Holi (Holika Dahan) 2027 | 22 March | 21 March |
| Janmashtami 2027 | 24 August | 25 August |
| Guru Purnima 2026, 2027, 2028 | no date | 29 July, 18 July, 6 July |
| Dussehra 2028 | 27 September | 28 September |

- 186 saved snapshots updated (date and capture details only).
- 10 approved dates changed in the live database (`golden_fixtures`: Akshaya Tritiya 2026, Holi 2027, Makar Sankranti
  2027), by `golden-dates-2026-12-21.sql`, dry run first. Undo with `golden-dates-2026-12-21-rollback.sql`. Each row
  keeps the earlier date and almanac citation in `review_notes`; its source is now the book, tier 2, marked as read
  from OCR and not checked by a pandit.
- The Rashtriya Panchang prints the earlier date for those ten. That difference is deliberate and recorded, not an error
  in the almanac.
- Until the pull request is merged, the calendar test on the live code fails on these ten rows.

## Noted, not changed

In the Janmashtami passage, the case "Ashtami at midnight only on the earlier day, Rohini away from midnight on both
days" reads as the later day; `janmashtamiSmarta` takes the earlier. It decides none of the dates above. Needs a
separate reading before any change.
