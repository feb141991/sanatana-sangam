# The older rules, moved to the books (2026-12-15, second pass)

Founder instruction, 2026-12-15: where the books and the app disagree, follow the books; then, "start working on pending and older works from the plan".

Status: in code on branch `calendar/onam-vivah-shani-ahoi`, not committed, not released, no database row changed.
These are readings by an AI assistant of Dharmasindhu. They have not been checked by a pandit or against a printed panchang.

Eight rules were still on the app's older logic. Each now has a `book_rule` in `rules.json`, read by
`packages/dharma-rules/src/conditions/book-older-rules.ts` (Hartalika Teej reuses `later_sunrise`).
Tests: `packages/dharma-rules/src/conditions/__tests__/book-older-rules.test.ts`.

## The rules

| Observance | `book_rule.id` | What decides the day (Dharmasindhu) |
|---|---|---|
| Gudi Padwa, Ugadi | `sunrise_first` | Chaitra Pratipada at sunrise. At both sunrises, or at neither, the earlier day |
| Narasimha Jayanti | `sunset_second` | Vaishakha Chaturdashi at sunset. At both sunsets, or at neither, the later |
| Raksha Bandhan | `raksha_bandhan` | Bhadra-free Purnima holding more than three muhurtas from sunrise: that day. Under three muhurtas at sunrise: the day before |
| Hartalika Teej | `later_sunrise` | Bhadrapada bright Tritiya: the later day (no new code) |
| Anant Chaturdashi | `anant_chaturdashi` | Chaturdashi holding three muhurtas from sunrise; failing that two; under two the day before; at both sunrises the earlier |
| Durga Ashtami (Maha Ashtami) | `durga_ashtami` | The Ashtami at sunrise joined with Navami; Saptami-joined Ashtami is rejected, with the text's two exceptions |
| Karva Chauth | `moonrise_tithi` | Krishna Chaturthi at moonrise; at both moonrises the earlier, at neither the later (as for Sankashti) |

Sections read: Gudi Padwa and Ugadi (Chaitra Shukla Pratipada), Anant Chaturdashi, Raksha Bandhan, Karva Chauth and Maha Ashtami, all in Dharmasindhu on TransLiteral.
Narasimha Jayanti: Dharmasindhu, Vaishakha Shukla Chaturdashi (in the Vaishakha section after Parashurama Jayanti): Chaturdashi at the time of sunset; at both days or neither, the later. The old rule tested most of the late afternoon, not the moment of sunset.
Hartalika Teej: Dharmasindhu, Bhadrapada month: the later day, even if it holds under a muhurta of Tritiya; only if the later day holds none is the earlier taken. Sankashti Chaturthi already matched the book, so it is unchanged.

## What changes

Ujjain, 2026 to 2036, the whole engine run before and after: **one change.**

| Observance | Year | Before | After | Why |
|---|---|---|---|---|
| Gudi Padwa | 2026 | 20 March | 19 March | Pratipada begins after sunrise on the 19th and ends before sunrise on the 20th, so no sunrise holds it. The text takes the earlier day; the old rule took the day after |
| Ugadi | 2026 | 20 March | 19 March | Same |

Every other date at Ujjain for these eight, in all eleven years, is the same as before. No slug outside the eight moved.

Other places, 2026 to 2033, five places (Ujjain, Delhi, London, New York, Auckland), old rule against new:

* Narasimha Jayanti: four cases where the old rule gave no date now give one (London 2030, New York 2028 and 2029, Auckland 2032). Chaturdashi was at both sunsets or at neither (the old rule found no majority); the text takes the later day.
* Anant Chaturdashi: four cases where the old rule gave two dates now give one (London 2033, New York 2029, Auckland 2027 and 2028).
* Karva Chauth: where the old rule gave no date (London 2026, New York 2033) it now gives the later day; where it gave two (London 2029) it now gives the earlier. In Auckland the old rule gave the day before the new one in all eight years. For 2026 the Chaturthi begins at 08:37 on 29 October in Auckland, so the old date (28 October) was before the tithi began; the new date is 29 October. Only 2026 was checked this way.
* Raksha Bandhan: one change in 77 place-years. London 2027: the old rule counted a muhurta as a fixed 48 minutes, so 160 minutes after sunrise passed as three muhurtas and it gave 17 August. The text means a fifteenth of the daytime, about 60 minutes in an English summer, so 160 minutes is under three and the day before, 16 August, is taken. Ujjain and the other Indian places are unchanged.
* Hartalika Teej: no rule change, and the engine's Ujjain dates are the same in all eleven years. The old conditions, read directly, would give 23 August 2028 and 11 September 2029 (one day later) at Ujjain. In 2028 Tritiya begins at 08:44 on 22 August and ends at 05:10 on the 23rd, before that day's sunrise at 06:06, so the later day holds none and the text takes the earlier: 22 August, which is what the book rule and the engine give. 2029 was not checked the same way.

## Where the text is silent or I had to read it

* **Durga Ashtami** (`provisional`): the text says that when Ashtami fills the earlier day and holds only "a muhurta or so" on the next, the earlier day stands even though the later is Navami-joined. It gives no figure. Three muhurtas is used and the day is marked provisional. The text's praise of a Tuesday is not used.
* **Anant Chaturdashi, no sunrise holds Chaturdashi** (`provisional`): the text names no such case. The day Chaturdashi falls in is taken.
* **Raksha Bandhan**: where Purnima ends before the afternoon, the ritual is done in the Bhadra-free morning; the text names no other time. When the sunrise day fails, the day before is taken without checking its dusk for Bhadra, because the text names no further fallback. The old rule returned no date in that rare case.
* **Karva Chauth**: "as for Sankashti" is read as the rule the app already follows for Sankashti: both moonrises, the earlier; neither, the later.

## Not done

* No production row was changed. Published dates are separate: `published-dates-2026-12-correction.sql` and `published-dates-2026-12-sankashti.sql`.
* These rules are not checked by a pandit.
* The eight are already `included` in `rules.json`, so none changes whether a date is published; the new dates reach the calendar only when the materialiser next runs, and a changed date there keeps the engine's own review state (not approved).
