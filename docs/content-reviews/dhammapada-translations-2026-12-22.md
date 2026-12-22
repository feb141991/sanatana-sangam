# Dhammapada English: Whose Translation It Is

**Prepared:** 2026-12-22, by Claude (Sonnet 5.6), on a task from the founder's session.
**Status:** wording replaced in code. Not yet reviewed by the founder, not pushed, not seen on a device or in a browser.

## Why

The Pali of the Dhammapada is in the public domain. A modern English translation of it is not. Some English shown by
Shoonaya followed Acharya Buddharakkhita's translation ((c) 1985 Buddhist Publication Society; its licence on
accesstoinsight.org allows free distribution only). Where it did, the English is now F. Max Müller's, copied verbatim
from *The Dhammapada*, Sacred Books of the East vol. 10 (1881), Project Gutenberg ebook 2017
(https://www.gutenberg.org/ebooks/2017), and the translator is named. No translation was written for this change.

## How the texts were compared

All 423 verses were fetched in three translations: Buddharakkhita (accesstoinsight.org), Müller (Gutenberg 2017) and
Bhikkhu Sujato (SuttaCentral, CC0). The Dhammapada English found in the repository, by verse reference and by a
five-word phrase search of all tracked files, was compared word by word with each. "Ratio" is Python's `difflib.SequenceMatcher` over words (1.00 is identical); "run" is the longest stretch of identical words.
Two independent translations (Müller against Buddharakkhita, all verses) have a median ratio of 0.33, 0.74 at the
99th percentile and 0.82 at most; their runs are 3 at the median and 10 at the 99th percentile.

A text was replaced when it was clearly closer to Buddharakkhita than to the other two and either the ratio was at
least 0.75 or the run at least 8 words. Two calls go beyond that rule: the `naminatha` teaching (0.67, run 10) and
`dham-277` (ratio 0.48 over four sentences, but the first two were one verse of Buddharakkhita's almost whole).

## What was replaced, scored as it was before

| Place | Buddharakkhita: ratio / run | Müller: ratio / run | Sujato: ratio / run |
| --- | --- | --- | --- |
| library `dhp-1-1` | 0.99 / 30 | 0.39 / 8 | 0.27 / 2 |
| library `dhp-1-2` | 1.00 / 32 | 0.29 / 4 | 0.29 / 2 |
| library `dhp-1-5` | 0.83 / 10 | 0.41 / 3 | 0.35 / 3 |
| library `dhp-14-7` (verse 183) | 0.83 / 7 | 0.60 / 6 | 0.62 / 7 |
| library `dham-21` | 0.90 / 15 | 0.48 / 3 | 0.64 / 6 |
| library `dham-5` | 0.88 / 12 | 0.39 / 3 | 0.29 / 3 |
| library `dham-183` (first) | 0.97 / 11 | 0.59 / 4 | 0.65 / 4 |
| library `dham-273` | 0.80 / 9 | 0.45 / 6 | 0.62 / 7 |
| library `dham-183` (second) | 0.82 / 7 | 0.63 / 6 | 0.70 / 8 |
| library `dham-277` (verses 277-279) | 0.48 / 15 | 0.20 / 3 | 0.29 / 6 |
| essay `metta-in-age-of-reaction`, verse 5 | 0.83 / 10 | 0.41 / 3 | 0.35 / 3 |
| festival story for Vassa, verse 21 | 0.86 / 15 | 0.44 / 3 | 0.72 / 6 |
| festival card mantra, verse 183 (withheld) | 0.88 / 6 | 0.65 / 6 | 0.71 / 4 |
| Dharm Veer `buddha`, verse 160 | 0.81 / 15 | 0.38 / 3 | 0.41 / 2 |
| Dharm Veer `moggallana`, verse 127 | 0.77 / 9 | 0.26 / 3 | 0.46 / 3 |
| Dharm Veer `naminatha` teaching, verse 5 | 0.67 / 10 | 0.32 / 2 | 0.26 / 2 |

`dham-183` (second) is a common popular rendering and sits nearly as close to Sujato; replacing it was a cautious call.
The `naminatha` change is also in `scripts/dharm-veer-365/`. The snapshot was edited directly:
`assemble_final_365.py` could not run (a temporary input it needs is gone, and it writes into the main checkouts).

## Where people see it

- Library entries: the website's Pathshala verse, browse and reader pages, `/api/pathshala/entry/[id]` and
  `/api/discover/mood`. Verse pages enter the sitemap only with a named public-domain translator, so 9 more do (809 to 818).
  The `dhp-*` entries also feed the morning social posts, whose credit line said "Classical (public domain)" and now
  names Müller, or nothing.
- The essay: the website journal. The festival story: the website Home page only.
- Dharm Veer: website and Native through the API, from the bundled snapshot while the database holds fewer than 365 rows.
  A single story page reads a database row first where one exists; this change wrote nothing to the database.
- The festival card's mantra is `pending_source` and is not shown. Its status was not changed.

## Compared and left as they are

- `dham-1-1`, `dham-1-2`, `dham-103`: Shoonaya's own paraphrases, not close to any of the three.
- Festival story, verses 153-154: a blend of Buddharakkhita's and Sujato's phrases (0.64, run 6). The card for the
  same verses is withheld (0.38).
- The Angulimala story's moral opens with a six-word phrase of verse 5.
- Festival stories for verses 183 and 18 (0.59, 0.39) and Visakha Migaramata's verse 53 (0.67, run 3).
- `src/lib/sacred-texts/buddhist.ts` (daily verse, 365 verses) is Sujato verbatim.

## Still to do

- Hindi and Punjabi text that sits beside replaced English and may have been made from the old wording: `naminatha`
  `teachingLocal` and `teachingPa`, `moggallana` `quoteLocal`, the card mantra's `hi`. Not changed.
- The AI chat's Dhammapada file and the Native repository were not part of this change.
- 419 of the 423 `dhp-*` library entries are still placeholders with no translation.
