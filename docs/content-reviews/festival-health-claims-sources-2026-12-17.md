# Festival story health claims: what the books say (2026-12-17)

Scope: health and "science" claims in `src/lib/festival-stories.ts`, the Ekadashi AI prompt in `src/lib/seo/related-wisdom.ts`,
and the Padma Purana credit for the grain belief. Wording approved by the founder on 2026-12-21. No Ayurveda or council reviewer has read it.

Texts were read on Sanskrit Wikisource (`sa.wikisource.org`) and as scanned page text (OCR) on archive.org. Verse numbers
are those of the edition read. English renderings are ours.

| Story | Passage read | What it says | Change |
|---|---|---|---|
| Ekadashi (grains) | Padma Purana, Kriya Khanda 22.45–50 (पद्मपुराणम्/खण्डः ७/अध्यायः २२): स्थातव्यमन्नमाश्रित्य भवता पापपूरुषः (46); संसारे यानि पापानि तान्येवैकादशीदिने । अन्नमाश्रित्य तिष्ठंति श्रीमन्नारायणाज्ञया (50) | Vishnu tells Papa-Purusha to shelter in food on Ekadashi | Confirmed; exact passage added. It is in the Kriya Khanda, not the Uttara Khanda |
| Ekadashi (verse) | Agni Purana 187.2; first line also Varaha Purana 211.49 | "One should not eat on Ekadashi, in either fortnight…" | Old credit, Padma Purana Uttara Khanda 65.12, is wrong in this edition: not in chapter 65. A search found its second line nowhere on Wikisource. Verse and credit replaced. Wikisource prints एकदश्यां; given here as एकादश्यां, as in the Varaha |
| Gudi Padwa | Dharmasindhu, Pariccheda 2, Vatsararambha (archive.org `ksu.d617.dharmasindhu0000unse`, also `in.ernet.dli.2015.383127`): प्रतिगृहं ध्वजारोपणं निंबपत्राशनं वत्सरादिफलश्रवणम् (OCR, read across both scans) | Flag at each house, eating neem leaves, hearing the year's forecast | Medical claims replaced by this |
| Naraka Chaturdashi | Skanda Purana, Vaishnava Khanda, Kartika Masa Mahatmya 9.29–32: तैले लक्ष्मीर्जले गंगा दीपावल्याश्चतुर्दशीम् | Oil bath in the last watch of the night; Lakshmi in oil, Ganga in water; the bather does not see Yama's world | "Toxins" and "vitality" replaced by this |
| Devshayani Ekadashi | Padma Purana, Uttara Khanda 53.33–34: श्रावणे वर्जयेच्छाकं दधि भाद्रपदे तथा… | The four foods given up | Food list confirmed; digestion claim removed |
| Amalaki Ekadashi | Sushruta Samhita, Sutrasthana 46.143–144; Charaka Samhita, Sutrasthana 27.147 | Calms all doshas and is ranked above other fruits; every taste except salt | Kept with sources; longevity and immunity removed |
| Shattila Ekadashi | Padma Purana, Uttara Khanda 42.21–22; Charaka Samhita, Sutrasthana 27.30 | The six uses; sesame is oily, warming, good for skin, hair and strength, calms vata (and raises kapha and pitta) | Kept with sources; digestion and lethargy claims removed |
| Varuthini Ekadashi | Sushruta Samhita, Sutrasthana 6.10–11 | Vaishakha and Jyeshtha are summer; the sun dries the body and **vata** builds up | Contradicted the story, which said pitta. Corrected |
| Yogini Ekadashi | Padma Purana, Uttara Khanda 52.28–32 | Hemamali keeps the vow on Markandeya's advice and his skin disease leaves him | "Cleanses the bloodstream" replaced by the story, marked as not medical advice |
| Kamika, Saphala, Amavasya, Chhath | none found for the claims | | Claims removed |

## Seen and not changed

- The withheld Gudi Padwa guide (`festival-content.json`, `pending_source`) says "digestive and spiritual balance". It is not shown to anyone.
- `journal-fasting-science.ts` says water and herbal infusions are for "detoxification".
- The Ekadashi review record gives Padma Purana chapters two higher than the Wikisource edition it links (Shattila 44 there, 42 here; Devshayani 55, 53 here; Yogini 54, 52 here).
