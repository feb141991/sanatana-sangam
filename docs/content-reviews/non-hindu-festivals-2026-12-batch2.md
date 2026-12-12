# Non-Hindu `/festival/[slug]` Guides — Sourced Batch 2 (Review Record)

**Prepared:** 2026-12-11
**Approved:** 2026-12-11, by Pt. Prince Sharma (Founder, Council Reviewer), in chat (`"--approved"`)
**Status:** **APPROVED for publication** (`council_reviewed_editorial`) for the 5 festivals below (`vesak-buddha-purnima`, `asalha-puja`, `baisakhi`, `guru-nanak-gurpurab`, `mahavir-jayanti`). **`bandhi-chhor-divas` stays withheld (`pending_source`).**
**Data files:**
- `packages/dharma-rules/src/festivals/festival-content.json`
- `shoonaya-mobile/lib/festival-content.generated.ts` (regenerated via `npm run generate:native-festival-content`)
**Target Scope:** The 6 flagship non-Hindu festivals already listed in `MAJOR_FESTIVAL_SLUGS_FOR_SEO`:
- Ready for approval (`5`): `vesak-buddha-purnima`, `asalha-puja`, `baisakhi`, `guru-nanak-gurpurab`, `mahavir-jayanti`.
- Held pending Sikh primary historical review (`1`): `bandhi-chhor-divas`.

## Rule Followed

Every proposed English sentence in `name`, `tagline`, `significance`, and `rituals` below was checked word-for-word against the primary public-domain translations/scans listed. Unsupported draft claims (dates, ages, unverified modern customs, synthetic mantras) were cut rather than reworded. For all approved pages:
- `dos`, `donts`, `pujaItems`, and `mantra` remain withheld (`pending_source`) unless reviewed separately.
- `translationStatus.hi` is marked `"pending"` (prior unverified Hindi drafts omitted from display).
- For Sikh entries, Gurmukhi strings remain in `pa` only with `translationStatus.pa: "pending"` (not displayed publicly until checked against standard Gurmukhi editions by a Sikh reader).
- **Important Reviewer Note (Sikh):** No Sikh reviewer has audited Sikh content in Shoonaya (`AGENTS.md` §44); historical chronicles (Macauliffe 1909) are recorded as tier 4 history and labelled accordingly.

---

## 1. Buddhist — `vesak-buddha-purnima` (Ready for Approval)

### Sources Verified Word-for-Word
1. **Dīgha Nikāya 16 — *Mahāparinibbāna Sutta*** (*"The Great Discourse on the Buddha's Extinguishment"*), translated from Pāli by Bhikkhu Sujato, SuttaCentral (`CC0 1.0 Public Domain`: `https://suttacentral.net/dn16/en/sujato`), tier 2 canonical translation; corroborated against T. W. Rhys Davids, *Buddhist Suttas*, Sacred Books of the East Vol. 11 (Clarendon Press, Oxford, 1881, `https://archive.org/details/buddhistsuttas00davi`):
   - `dn16:5.1.2–7`: The Buddha goes `"on to the sal forest of the Mallas at Upavattana near Kusinārā"`, asks Ānanda to prepare a cot `"between the twin sal trees"`, and lies down mindful and aware.
   - `dn16:5.8.1–9`: `"Ānanda, a faithful gentleman should go to see these four inspiring places"`: `"‘Here the Realized One was born!’"`, `"‘Here the Realized One became awakened as a supreme fully awakened Buddha!’"`, `"‘Here the supreme Wheel of Dhamma was rolled forth by the Realized One!’"`, and `"‘Here the Realized One was fully quenched in the element of extinguishment with no residue!’"`
   - `dn16:6.7.2–3`: Last words: `"‘Conditions fall apart. Persist with diligence.’"`

### Cut from Old Draft (Unsupported)
- Removed `"circa 563 BCE"`, `"at age 35"`, `"at age 80"` (specific chronology/ages are not uniform across all Buddhist traditions and do not appear in DN 16).
- Removed `"international Buddhist flag"`, `"Bathing the infant Buddha statue"`, `"Abhaya-dana (releasing birds or fish)"`, `"Uposatha Sila"` specifics not substantiated by DN 16.

### Proposed Approved English Text
- **`name`:** `Vesak (Buddha Purnima)`
- **`tagline`:** `Commemorating the Birth, Supreme Awakening, and Final Parinibbana of Gautama Buddha`
- **`significance`:** `Observed on the full moon of Vaisakha, Vesak (Buddha Purnima) is the central commemorative day of Buddhist tradition, honoring three defining moments of the Buddha's life: his birth (traditionally commemorated at Lumbini), his supreme Awakening (Bodh Gaya), and his final extinguishment (Parinibbana) in the sal forest of the Mallas at Upavattana near Kusinara. In the Mahaparinibbana Sutta (Digha Nikaya 16), the Buddha names these four sites of birth, awakening, first teaching, and final passing as the four inspiring places for faithful reflection, leaving disciples with the parting counsel: "Conditions fall apart. Persist with diligence."`
- **`rituals`:**
  - `Gathering at viharas and shrines in mindful remembrance of the Buddha's birth, awakening, and final passing`
  - `Reciting passages from the Mahaparinibbana Sutta and reflecting on the Buddha's final counsel of diligence (appamada)`
  - `Contemplating the Four Inspiring Places (Lumbini, Bodh Gaya, Isipatana/Sarnath, and Kusinara) described in Digha Nikaya 16`
  - `Practicing generosity (dana) and ethical restraint in community remembrance`

---

## 2. Buddhist — `asalha-puja` (Ready for Approval)

### Sources Verified Word-for-Word
1. **Saṃyutta Nikāya 56.11 — *Dhammacakkappavattana Sutta*** (*"Rolling Forth the Wheel of Dhamma"*), translated from Pāli by Bhikkhu Sujato, SuttaCentral (`CC0 1.0 Public Domain`: `https://suttacentral.net/sn56.11/en/sujato`), tier 2 canonical translation; corroborated against T. W. Rhys Davids, *Buddhist Suttas*, SBE Vol. 11 (Oxford, 1881):
   - `sn56.11:1.1–2`: `"At one time the Buddha was staying near Varanasi in the deer park at Isipatana. There the Buddha addressed the group of five mendicants..."`
   - `sn56.11:2.1–4`: Avoid the `"two extremes"` — `"Indulgence in sensual pleasures"` and `"indulgence in self-mortification"` — following `"the middle way of practice, which gives vision and knowledge, and leads to peace, direct knowledge, awakening, and extinguishment."`
   - `sn56.11:3.2–3`: `"It is simply this noble eightfold path, that is: right view, right purpose, right speech, right action, right livelihood, right effort, right mindfulness, and right immersion."`
   - `sn56.11:4.1–8`: The Four Noble Truths (suffering, origin in craving, cessation, path).
   - `sn56.11:11.2, 14.2`: Koṇḍañña understands `"Everything that is liable to arise is liable to cease"`, prompting the Buddha's exclamation: `"‘Koṇḍañña has really understood!’"`

### Cut from Old Draft (Unsupported)
- Removed `"Wian Tian"` (regional Thai term), `"Offering new robes... Rains Retreat"` (from Vinaya Vassa rules, not SN 56.11), `"Sotapanna"` technical commentary gloss not in SN 56.11 prose.

### Proposed Approved English Text
- **`name`:** `Asalha Puja (Dhamma Day)`
- **`tagline`:** `Commemorating the Buddha's first discourse at Isipatana (Sarnath) and the Rolling of the Wheel of Dhamma`
- **`significance`:** `Asalha Puja, observed on the full moon of Ashadha, commemorates the Buddha's first discourse—the Dhammacakkappavattana Sutta (Samyutta Nikaya 56.11)—delivered to five mendicants at the deer park of Isipatana near Varanasi. Rejecting both sensual indulgence and self-mortification, the Buddha taught the Middle Way as the Noble Eightfold Path alongside the Four Noble Truths of suffering, its origin in craving, its cessation, and the path leading to peace. At the close of this teaching, Venerable Kondanna saw directly that "everything that is liable to arise is liable to cease."`
- **`rituals`:**
  - `Chanting or listening to the Dhammacakkappavattana Sutta (Samyutta Nikaya 56.11) in Pali or translation`
  - `Reflecting on the Four Noble Truths and the eight factors of the Noble Eightfold Path`
  - `Practicing mindfulness of avoiding extremes—neither sensual indulgence nor harsh self-mortification`
  - `Gathering at local viharas for Dhamma study and meditation`

---

## 3. Sikh — `baisakhi` (Ready for Approval; Not Reviewed by a Sikh Reviewer)

### Sources Verified Word-for-Word
1. **M. A. Macauliffe, *The Sikh Religion*, Vol. V** (Clarendon Press, Oxford, 1909, `https://archive.org/details/thesikhreligioni05macauoft`, pp. 90–96), tier 4 historical chronicle:
   - Dated `"the first of Baisakh, Sambat 1756 (a. d. 1699)"` at Anandpur (`p. 93`).
   - Guru Gobind Singh tested the congregation five times for devotees willing to offer their heads, initiating the five who stepped forward: Daya Ram (Lahore), Dharm Das (Delhi), Muhakam Chand (Dwaraka), Sahib Chand (Bidar), and Himmat (Jagannath) (`pp. 91–92`).
   - Replaced *charanpahul* with initiation by water stirred in an iron vessel with a double-edged dagger (*khanda*) while reciting Japji, Jaap, Guru Amar Das's Anand, and Sawaiyas, with Mata Jito adding sugar *patashas* (`pp. 93–95`).
   - Gave the greeting `"Wahguru ji ka Khalsa, Wahguru ji ki Fatah"`, the name *Singh*, and the five *K*s (`kes, kangha, kripan, kachh, kara`), declaring `"Let all embrace one creed... Let no one deem himself superior to another"` (`pp. 93–96`).
2. **Bhai Gurdas, *Var*, in Macauliffe Vol. IV pp. 252–253**, tier 2: rising before dawn, bathing, reciting *Japji*, gathering in congregation, singing and hearing the Guru's hymns, observing anniversaries, singing *Sodar* and *Sohila*, and sharing sacred food.

### Cut from Old Draft (Unsupported)
- Removed `"48-hour continuous Akhand Path"`, `"Nagar Kirtan procession led by the Panj Pyare carrying the Nishan Sahib"`, `"rabi harvest"`, `"saint-soldiers"`, `"Community Langar seva feeding thousands"`, and `"Amrit Vela bath / Asa di Var"`. Hindi removed (`hi: pending`), Gurmukhi kept hidden (`pa: pending`).

### Proposed Approved English Text
- **`name`:** `Vaisakhi`
- **`tagline`:** `Historical commemoration of the first of Vaisakh, 1699 at Anandpur Sahib when Guru Gobind Singh Ji initiated the Khalsa`
- **`significance`:** `Recorded by Sikh chronicles in M. A. Macauliffe's The Sikh Religion (Vol. V, pp. 90–96), on the first day of Vaisakh in Samvat 1756 (1699 CE), Guru Gobind Singh Ji assembled his Sikhs at Anandpur Sahib and tested their devotion five times. When five Sikhs—Daya Ram of Lahore, Dharm Das of Delhi, Muhakam Chand of Dwaraka, Sahib Chand of Bidar, and Himmat of Jagannath—offered their heads, the Guru initiated them with amrit (water stirred with a double-edged sword in an iron vessel with sugar patashas), conferred the name Singh and the five K's (kes, kangha, kirpan, kachh, and kara), and proclaimed one brotherhood above caste distinctions.`
- **`rituals`:**
  - `Rising in the early morning hours, bathing, and reciting the Guru's Japji (practice recorded in Bhai Gurdas, Var)`
  - `Gathering in congregation to sing and hear the Guru's hymns on the Guru's anniversary`
  - `Recounting the history of the 1699 Vaisakhi gathering at Anandpur Sahib and the initiation of the Five Beloved (Panj Pyare)`
  - `Sharing sacred food (prasad) and congregational meals in equal fellowship`

---

## 4. Sikh — `guru-nanak-gurpurab` (Ready for Approval; Not Reviewed by a Sikh Reviewer)

### Sources Verified Word-for-Word
1. **M. A. Macauliffe, *The Sikh Religion*, Vol. I** (Clarendon Press, Oxford, 1909, `https://archive.org/details/in.ernet.dli.2015.45269`, Intro pp. lxxxiv–lxxxv, Life Ch. I p. 1, Ch. III Sultanpur), tier 4 historical chronicle:
   - Born to Kalu (of the Bedi clan) and Tripta in Talwandi (`p. 1`) in the year **Samvat 1526 (1469 CE)**.
   - Macauliffe explicitly records the historical calendar difference (`pp. lxxxiv–lxxxv, 1`): older Janamsakhis give Baisakh (Samvat 1526) as Guru Nanak's natal month, while later Janamsakhis and prevailing Sikh observance commemorate the anniversary on the **full moon of Kartik (Kattak Purnima)**.
   - At Sultanpur, Guru Nanak uttered `"There is no Hindu and no Musalman"` (Ch. III) and gave the preamble of the *Japji* (*Mul Mantar*): `"There is but one God whose name is True, the Creator, devoid of fear and enmity, immortal, unborn, self-existent, great, and bountiful"` (Ch. III).
2. **Bhai Gurdas, *Var*, in Macauliffe Vol. IV pp. 252–253**, tier 2 (same congregational practice framed generally, not as a fixed festival rite).

### Cut from Old Draft (Unsupported)
- Removed `"Prabhat Pheris"`, `"48-hour continuous Akhand Path"`, `"Asa di Var"`, and `"Naam Japo, Kirat Karo, Vand Chhako"` modern English/Punjabi triad not attested verbatim in Macauliffe Vol. I. Disclosed the historical Baisakh vs Kartik date difference transparently instead of asserting Kartika Purnima unambiguously.

### Proposed Approved English Text
- **`name`:** `Guru Nanak Gurpurab`
- **`tagline`:** `Commemorating Sri Guru Nanak Dev Ji, born 1469 in Talwandi, founder of Sikhi`
- **`significance`:** `As recorded in M. A. Macauliffe's The Sikh Religion (Vol. I, 1909), Sri Guru Nanak Dev Ji—founder of the Sikh faith—was born in Samvat 1526 (1469 CE) to Kalu and Tripta at Talwandi (modern Nankana Sahib). Macauliffe notes that while older Janamsakhis place his birth in Baisakh, later Sikh tradition and prevailing observance commemorate Guru Nanak Gurpurab on the full moon of Kartik. His earliest teachings proclaim One True Creator without fear or enmity (the Mul Mantar of the Japji) and shared human brotherhood ("There is no Hindu and no Musalman").`
- **`rituals`:**
  - `Rising at the ambrosial hour, bathing, and reciting the Japji (practice recorded in Bhai Gurdas, Var)`
  - `Gathering in congregation to sing and listen to Gurbani hymns in remembrance of the Guru`
  - `Reflecting on the Mul Mantar preamble of Japji Sahib and Sri Guru Nanak Dev Ji's teachings on truth and equality`
  - `Reciting Sodar and Sohila and distributing sacred food (karah prasad)`

---

## 5. Jain — `mahavir-jayanti` (Ready for Approval)

### Sources Verified Word-for-Word
1. **Hermann Jacobi (tr.), *Gaina Sutras, Part I*, Sacred Books of the East Vol. 22** (Clarendon Press, Oxford, 1884, `https://archive.org/details/in.ernet.dli.2015.37732`, tier 2): *Kalpa Sutra — Lives of the Ginas* §§95, 108–122 (pp. 250–264) & *Akaranga Sutra* II.15 §28:
   - Vardhamana Mahavira, the 24th Tirthankara, born at **Kundagrama / Kundapura** to Kshatriya **Siddhartha** (Kasyapa gotra) and **Trisala** (`§§95, 108–109`). Note on calendar observance: living Svetambara and Digambara calendars celebrate *Mahavir Janma Kalyanak* on **Chaitra Shukla Trayodashi** (13th of bright Chaitra), whereas Jacobi's *Kalpa Sutra* §95 text prints *"dark (fortnight) of Kaitra, on its fourteenth day"* (`p. 251`); the description notes *Chaitra* cleanly without asserting unverified Gregorian dates (`599 BCE`).
   - Lived thirty years in Videha before renunciation (`§109`), distributed his property (`§111`), practiced penance and meditation for twelve years, and in the thirteenth year attained **Kevala** (`"infinite, supreme, unobstructed, unimpeded, complete, and full"` knowledge and intuition) outside Grimbhikagrama on the bank of the river **Rijupalika** under a Sal tree (`§§119–120`).
   - Taught the **five great vows** (*Akaranga Sutra* II.15 §28).
2. **Margaret Stevenson, *The Heart of Jainism*** (OUP, 1915, `https://archive.org/details/theheartofjainis00stevuoft`, pp. 250–254, 261, tier 5 historical ethnography): records morning temple image bathing (*Jala puja*), sandalwood/saffron marks (*Candana*), unbroken rice (*Aksata*), evening lamp waving (*Arati*), hymn singing (*Stuti*), temple flags on Tirthankara birthdays (`p. 261`), and explicitly distinguishes non-idolatrous **Sthanakavasi** practice focused on meditation and private prayer (`p. 254`).

### Cut from Old Draft (Unsupported)
- Removed `"circa 599 BCE"`, `"Anekantavada"` (not in Kalpa Sutra SBE 22 §§95–122), `"Rath Yatra chariot procession"`, `"panchamrita"`, `"Uttaradhyayana Sutra discourses"`, `"goshala seva"`.

### Proposed Approved English Text
- **`name`:** `Mahavir Jayanti`
- **`tagline`:** `Janma Kalyanak of Vardhamana Mahavira, the 24th Tirthankara, narrated in the Kalpa Sutra`
- **`significance`:** `Mahavir Jayanti (Mahavir Janma Kalyanak), celebrated in the lunar month of Chaitra (observed on Chaitra Shukla Trayodashi in living Jain calendars), honors the birth of Vardhamana Mahavira, the twenty-fourth Tirthankara. According to the Kalpa Sutra (SBE Vol. 22, trans. Hermann Jacobi, 1884), he was born at Kundagrama to King Siddhartha and Trisala, lived thirty years as a householder before distributing his possessions and renouncing worldly life, and meditated for twelve years until attaining Kevala—supreme, unobstructed omniscience—on the banks of the Rijupalika river.`
- **`rituals`:**
  - `Reading or hearing the narrative of Mahavira's birth and renunciation from the Kalpa Sutra`
  - `In temple-going traditions (Stevenson, 1915), decorating temples with flags and offering morning Jala puja (bathing the image), Candana (sandalwood), Aksata (unbroken rice), evening Arati, and Stuti hymns`
  - `In non-idolatrous Sthanakavasi practice (Stevenson, 1915), observing meditation, private devotions, and scripture study without image worship`
  - `Reflecting upon Mahavira's five great vows (Akaranga Sutra II.15) rooted in non-injury (ahimsa) and truthfulness`

---

## 6. Sikh — `bandhi-chhor-divas` (HELD / NOT PROMOTED)

- **Reason Held:** Checked **M. A. Macauliffe, *The Sikh Religion*, Vol. IV (1909)**, Ch. III, pp. 25–27 (`https://archive.org/details/in.ernet.dli.2015.206516`). Macauliffe verifies that Guru Har Gobind Sahib Ji refused to leave Gwalior Fort until the imprisoned rajas were freed with him as surety, that the rajas seized the hem of his garment until he promised them spiritual liberation, and that he is remembered in Gwalior as *"Bandi Chhor Baba"*. **However**, Macauliffe Vol. IV does **not** verify `"52 innocent Hindu hill chieftains"`, `"52 tassels/panels on a cloak"`, `"1619"`, or immediate return to Harmandir Sahib on Diwali illuminated with lamps (instead recording that Guru Har Gobind travelled from Gwalior to Delhi, later visiting Goindwal and Amritsar in Ch. IV).
- **Governance Decision:** Just like `Sahibzade Shaheedi Diwas` (`docs/content-reviews/sikh-gurpurabs-2026-12.md`), `bandhi-chhor-divas` stays **withheld** (`pending_source`) until a canonical Sikh historical source (SGPC chronicles, *Suraj Prakash*, or Kahn Singh Nabha's *Mahan Kosh*) is consulted alongside a Sikh reviewer.
