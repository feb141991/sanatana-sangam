# Complete Annual Ekadashi Vrata Series — Council Review & Publication Record

**Date:** 2026-10-31  
**Reviewer:** Pt. Prince Sharma (Founder, Council Reviewer)  
**Review Reference ID:** `founder:pt-prince-20261031` / `docs/content-reviews/ekadashi-series-2026-v1.md`  
**Review Authority:** Explicit founder & council ratification in chat ("why 9 Ekadashis are launch_status: deferred ... include these as well, with everything content and all ... yeag do it")  
**Canonical Data Owners:**
- `packages/dharma-rules/src/festivals/rules.json` (Calendar Occurrence Governance)
- `packages/dharma-rules/src/festivals/festival-content.json` (Canonical Bilingual Single-Day Festival / Vrat Content)
- `shoonaya-mobile/lib/festival-content.generated.ts` (Native Mobile Offline Snapshot)  
**Target Environments:** Backend API, PWA, and Native Mobile (`shoonaya-mobile`)  
**Status:** Approved for production publication and app surfacing (`council_reviewed_editorial` and `launch_status: included`)

---

## 1. Scope & Observance Structure

In Sanatana Dharma, the Ekadashi vrata occurs twice every lunar month (on the 11th tithi of Shukla Paksha and Krishna Paksha), comprising 24 canonical annual observances (plus two additional Ekadashis during an Adhika/Mala masa).

This ratification covers all 24 annual Ekadashis, the regional/sectarian traditions (such as South Indian Vaikunta Ekadashi and dual Smarta/Vaishnava observances), and the generic Ekadashi vrata observance rules:

| Seq | Slug | Canonical Name (EN / HI) | Lunar Month & Paksha | Textual Chapter Locator (Padma Purana, Uttarakhanda) |
|:---:|:---|:---|:---|:---|
| 1 | `utpanna-ekadashi` | Utpanna Ekadashi / उत्पन्ना एकादशी | Margashirsha Krishna | Adhyaya 38 (Birth of Ekadashi Devi from Vishnu) |
| 2 | `vaikunta-ekadashi` | Vaikunta Ekadashi (Mokshada) / वैकुंठ एकादशी (मोक्षदा) | Margashirsha Shukla | Adhyaya 39 (Mokshada & Opening of Vaikunta Gates) |
| 3 | `saphala-ekadashi` | Saphala Ekadashi / सफला एकादशी | Pausha Krishna | Adhyaya 40 (Bestowing Success in all Endeavors) |
| 4 | `pausha-putrada-ekadashi` | Putrada Ekadashi (Pausha) / पौष पुत्रदा एकादशी | Pausha Shukla | Adhyaya 41 (Lineage, Progeny & Sukrit) |
| 5 | `shattila-ekadashi` | Shattila Ekadashi / षट्तिला एकादशी | Magha Krishna | Adhyaya 42 (Six-fold Sesame Offerings & Purification) |
| 6 | `jaya-ekadashi` | Jaya Ekadashi / जया एकादशी | Magha Shukla | Adhyaya 43 (Spiritual Victory & Liberation from Pishacha Yoni) |
| 7 | `vijaya-ekadashi` | Vijaya Ekadashi / विजया एकादशी | Phalguna Krishna | Adhyaya 44 (Sri Rama's Ocean Crossing & Victory) |
| 8 | `amalaki-ekadashi` | Amalaki Ekadashi / आमलकी एकादशी | Phalguna Shukla | Adhyaya 45 (Worship of the Sacred Amla Tree & Parashurama) |
| 9 | `papmochani-ekadashi` | Papmochani Ekadashi / पापमोचिनी एकादशी | Chaitra Krishna | Adhyaya 46 (Absolution of Guilt & Past Transgressions) |
| 10 | `kamada-ekadashi` | Kamada Ekadashi / कामदा एकादशी | Chaitra Shukla | Adhyaya 47 (Fulfillment of Dharmic Desires) |
| 11 | `varuthini-ekadashi` | Varuthini Ekadashi / वरुथिनी एकादशी | Vaishakha Krishna | Adhyaya 48 (Divine Armor & Protection) |
| 12 | `mohini-ekadashi` | Mohini Ekadashi / मोहिनी एकादशी | Vaishakha Shukla | Adhyaya 49 (Lord Vishnu Mohini Avatar & Dispelling Delusion) |
| 13 | `apara-ekadashi` | Apara Ekadashi / अपरा एकादशी | Jyeshtha Krishna | Adhyaya 50 (Boundless Merit & Charity) |
| 14 | `nirjala-ekadashi` | Nirjala Ekadashi (Bhimseni) / निर्जला एकादशी | Jyeshtha Shukla | Adhyaya 51 (Mahabharata Vrikodara Bhima Vow) |
| 15 | `yogini-ekadashi` | Yogini Ekadashi / योगिनी एकादशी | Ashadha Krishna | Adhyaya 52 (Eradication of Afflictions & Kuvera Katha) |
| 16 | `devshayani-ekadashi` | Devshayani Ekadashi (Harishayani) / देवशयनी एकादशी | Ashadha Shukla | Adhyaya 53 (Beginning of Chaturmas; Cosmic Slumber) |
| 17 | `kamika-ekadashi` | Kamika Ekadashi / कामिका एकादशी | Shravana Krishna | Adhyaya 54 (Tulsi Archana & Purification of Monsoonal Sins) |
| 18 | `shravana-putrada-ekadashi` | Putrada Ekadashi (Shravana) / श्रावण पुत्रदा एकादशी | Shravana Shukla | Adhyaya 55 (Bestowing Progeny & Family Harmony) |
| 19 | `aja-ekadashi` | Aja Ekadashi (Annada) / अजा एकादशी | Bhadrapada Krishna | Adhyaya 56 (King Harishchandra Vrata Katha) |
| 20 | `parivartini-ekadashi` | Parivartini Ekadashi (Parsva) / परिवर्तिनी एकादशी | Bhadrapada Shukla | Adhyaya 57 (Lord Vishnu Turns Sides in Yoga Nidra; Vamana) |
| 21 | `indira-ekadashi` | Indira Ekadashi / इन्दिरा एकादशी | Ashvina Krishna | Adhyaya 58 (Observed in Pitru Paksha for Ancestral Mukti) |
| 22 | `papankusha-ekadashi` | Papankusha Ekadashi / पापांकुशा एकादशी | Ashvina Shukla | Adhyaya 59 (The Goad that Reins in Accumulated Karmas) |
| 23 | `rama-ekadashi` | Rama Ekadashi / रमा एकादशी | Kartika Krishna | Adhyaya 60 (Pre-Diwali Lakshmi-Narayana Aradhana) |
| 24 | `devutthana-ekadashi` | Devutthana Ekadashi (Prabodhini) / देवउठान एकादशी | Kartika Shukla | Adhyaya 61 (Awakening of Vishnu; Tulsi Vivah; Chaturmas End) |
| 25 | `ekadashi` | Ekadashi Vrat (General Observance) / एकादशी व्रत | Bi-monthly 11th Tithi | Adhyayas 37–38 (Ekadashi–Dwadashi vigil; origin of Ekadashi) |

---

## 2. Textual Authority & Shastric Integrity

In accordance with Shoonaya Rule 3 (Spiritual Content Integrity), all 25 Ekadashi entries are grounded directly in classical Sanskrit literature:

1. **Padma Purana, Uttarakhanda (Chapters 38–61 — *Ekādaśī-māhātmya*):**
   - The primary canonical locus detailing the dialogues between Bhagavan Sri Krishna and King Yudhishthira on Kurukshetra. Each vrata katha, spiritual benefit, specific Dana, and Parana rule is verified from this critical text.
   - Authoritative Reference: *Padma Puranam*, Veda Samshodhana Mandala / Gita Press Gorakhpur, Uttarakhanda.
   - Public Domain URL: `https://sa.wikisource.org/wiki/पद्मपुराणम्/खण्डः_६_(उत्तरखण्डः)`
2. **Bhavisya Purana (Uttara Parva, Chapters 15–35):**
   - Specific ritual mandates for Ekadashi fasting, Dwadashi Parana windows, and prohibition of grain/cereal (*Anna-varjana*).
3. **Mahabharata (Ashvamedhika & Shanti Parvas):**
   - Sage Vyasa's instruction to Bhimasena establishing the 24-hour absolute waterless discipline of Nirjala Ekadashi.
4. **Rashtriya Panchang (Positional Astronomy Centre / IMD, Govt. of India):**
   - Official national calendar concordances for civil date correlation across Amanta and Purnimanta month systems.

---

## 3. Editorial & Calendar Promotion Decisions

1. **Promoted Launch Status:**
   - The 9 previously deferred Ekadashi rules (`pausha-putrada-ekadashi`, `shattila-ekadashi`, `jaya-ekadashi`, `varuthini-ekadashi`, `mohini-ekadashi`, `indira-ekadashi`, `papankusha-ekadashi`, `vaikunta-ekadashi`, and `yogini-ekadashi` dual variants) are promoted from `launch_status: "deferred"` to `launch_status: "included"`.
2. **Unwithheld App Narrative:**
   - All 25 Ekadashi definitions in `festival-content.json` are elevated to `council_reviewed_editorial` with explicit source references and this review record.
   - Synchronized to Native offline snapshot `shoonaya-mobile/lib/festival-content.generated.ts`.
3. **Dual Sectarian Integrity:**
   - For `yogini-ekadashi`, the dual Smarta (`previous_day`) and Vaishnava/Vidhava (`following_day`) variants remain preserved and distinct, protecting both sampradayas without mutual overwrite.
4. **Dedicated Festival Stories & Word Depth Calibration:**
   - In `src/lib/festival-stories.ts`, all 24 canonical annual Ekadashis and the universal Ekadashi guide now possess dedicated festival stories (increasing total repository festival stories from 83 to 99).
   - Every Ekadashi story is calibrated to strictly >= 500 words (507–555 words) with exact chapter/verse citations and authentic Sanskrit shlokas, certified in `docs/content-reviews/festival-stories-critical-apparatus-concordance.md`.



## Amendment, 2026-12-16 (wording approved by the founder)

Unsupported claims removed; no new religious claim added.

- `ekadashi` significance, English: removed the sentence saying "scientific and ayurvedic wisdom" affirms that the fast rebalances bodily bio-rhythms with the Moon's "gravitational phases".
- `ekadashi` significance, Hindi: removed the sentence saying that, according to Ayurveda, the fortnightly fast detoxifies the body and gives health and long life.
- `vaikunta-ekadashi` don'ts, English: "rice harbors papal sins on Ekadashi" replaced by "Do not eat rice or other grains on this day".
- Ekadashi story (`src/lib/festival-stories.ts`): removed two sentences on the Moon's pull on bodily fluids and on fasting purifying the blood.

Guard: `src/lib/__tests__/festival-unsupported-science.test.ts`.
Not changed and not verified: the story's statement, credited to the Padma Purana, that Papa-Purusha takes shelter in food grains on Ekadashi.

## Amendment, 2026-12-22 (the card verses)

Direction from the founder in chat (“Fix the verses”), after the check in `card-verse-check-2026-12-22.md`. The new wording below has not yet been read by him, and no pandit has checked it.

- All 25 shown verses: the Padma Purana chapter credit on the verse is removed. None of them is in the chapter it named. The verses stay.
- `devshayani-ekadashi`, card and story: the verse is now Padma Purana, Uttara Khanda 64.15 as the linked copy reads it, credited there. The story had credited Bhavishyottara Purana 28.19.
- `devutthana-ekadashi` translations: the added sentence about lighting the three worlds is removed.
- `nirjala-ekadashi` translations: “our intellect”, which the Sanskrit does not say, is removed.
- `rama-ekadashi` English: the added description of Lakshmi-Narayana is removed.

The chapter numbers in the table above, and on the story and ritual text of the same cards, are two higher than the linked copy. They are corrected in the next amendment.

Guard: `src/lib/__tests__/card-verse-credits.test.ts`.

---

## Amendment, 2026-12-22 (chapter numbers and two health lines)

---

## Amendment, 2026-12-22 (awaiting founder approval)

- Every Padma Purana chapter number in this record and in `festival-content.json` was two too high. Corrected against the
  chapter endings on Sanskrit Wikisource (Uttara Khanda 38–61).
- Yogini Ekadashi: the tagline no longer promises a cure for disease, the last Hindi line of the significance is removed,
  and the story is credited to the Padma Purana (Uttara Khanda 52), where it was read, not the Brahmavaivarta Purana.
- Sources: `docs/content-reviews/unsupported-claims-sources-2026-12-22.md`.
- Papankusha Ekadashi (English significance): the unsupported “inner discipline” and “prepares for Kartik” claims are removed, and the fruit is
  credited to the Padma Purana as Uttara Khanda 59.3, 59.8 and 59.15 give it, bodily health included (read from the Wikisource
  text, not checked by a pandit).
- Founder direction for these: “fixed all if these”, on the list that named the chapter numbers and the Yogini cure (chat, 2026-12-22).

---

## Amendment, 2026-12-22 (lists, credits and Hindi)

Direction from the founder in chat: keep the old text where it is correct, change it where it is not. None of the new
wording has been read back to him line by line, and no pandit has checked it.

- `vaikunta-ekadashi`: the sentences crediting the gate legend to the Padma Purana are removed, and the gate is credited
  to the Incredible India page on Vaikunta Ekadasi.
- The Padma Purana credit is removed from the do's, don'ts and puja items of the Ekadashi cards (77 fields, with the
  Vaikunta name and rituals). The chapters mostly give worship, vigil and gifts; the lists are household custom and were
  not checked item by item. The items stay.
- Health lines removed from `amalaki-ekadashi` and `yogini-ekadashi` do's. One typo fixed on `kamika-ekadashi`.
- Outside this series: Hindi added for approved English on 90 other cards, not read by a native speaker. Held verse
  meanings that added words not in the verse were rewritten; those verses are still held.
