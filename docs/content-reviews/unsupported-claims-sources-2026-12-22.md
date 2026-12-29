# Unsupported claims on the website: sources read and changes (2026-12-22)

Wording: awaiting founder approval. No council, Ayurveda or medical reviewer has read it.
Guard: `src/lib/__tests__/journal-unsupported-claims.test.ts`.

## 1. Citations that could not be found

Looked up by title and by journal, volume and year on Crossref. Each was removed or replaced with a real paper.

| Essay | Citation removed | Replaced with |
|---|---|---|
| Temple | Journal of Architectural Heritage & Agamic Studies 14, 2021 | nothing |
| Temple | International Journal of Contemplative Neuroscience, 2024 | nothing |
| Seva | Journal of Sikh Studies & Inter-Religious Understanding 28, 2022 | nothing |
| Seva | "Altruism… Default Mode Network Down-Regulation", Frontiers 2023 | nothing |
| Aparigraha | "Cognitive Load and Digital Hoarding…", 2023 | Sweeten, Sillence, Neave 2018 (abstract not read; cited for the subject only) |
| Panchang | "Circadian Rhythmicity, Lunar Phases…", Current Biology 23(15) (a real issue, but not a paper in it) | Manu Smriti 4.92; Ashtanga Hridaya Su 2.1 |
| Metta | "Neural Plasticity and Compassion Training…", PNAS 2021 | Weng et al. 2013 (abstract read) |
| Japa | "Deactivation of the Default Mode Network During Mantra Meditation", 2015 | Berkovich-Ohana et al. 2015 (abstract read) |
| Japa | "The Sacred Geometry of 108…", IJHS 52(3) 2017 | nothing |
| Anekantavada | "Epistemic Humility and Cognitive Polarization…", 2022 | nothing |
| Gyan Chaupar | "Play and Serious Playfulness…", JAAR 58, 2018 | nothing |
| Gyan Chaupar | Topsfield, "Gyan Chaupar: The Game of Knowledge…" | Topsfield, Artibus Asiae 1985 and 2006 |
| Brahma Muhurta | "Journal of Pineal Research" (no paper) | Clow et al. 2010 |
| Sandhyavandanam | "International Journal of Yoga; Frontiers…" (no paper) | Manu Smriti 2.85 |
| Tulsi | "Journal of Ayurveda and Integrative Medicine; Pharmacognosy Reviews" (no paper) | Cohen 2014; Jamshidi and Cohen 2017 |

## 2. Health and brain claims

Removed or restated in the temple, seva, aparigraha, Panchang, metta, japa, Brahma Muhurta, Sandhyavandanam, Hanuman
Chalisa, Pradosh, Tulsi, Amavasya/Purnima, fasting, mantra-japa-mala, home mandir and Pitru Paksha essays. What the
studies now cited say:

- Berkovich-Ohana 2015: 23 people without meditation practice silently repeated one word; activity fell mainly in the
  default mode network. Not a test of japa.
- Bernardi 2001: 23 healthy adults; prayer or mantra at six breaths a minute strengthened cardiovascular rhythms and
  baroreflex sensitivity. The Chalisa was not tested.
- Clow 2010: cortisol rises in a burst after waking. Nothing about the hour before dawn.
- Weng 2013: short compassion training increased altruistic giving.
- Jamshidi and Cohen 2017: 24 studies of Tulsi in people; further studies needed.
- Cajochen 2013 found a lunar effect on sleep; Cordi 2014 did not.

## 3. Rules credited to a text

| Line | Passage read | Change |
|---|---|---|
| Three kinds of food | Gita 17.8–10, with Shankara, Shridhara and Nilakantha | Says what the verses say; Besant's translation for the quote |
| Sandhya neglected | Garuda Purana, Achara 50.21–22 | Replaces "Apastamba and Manu declare… single mother of all Vedic practices" |
| Sandhya's fruit; hours | Manu 4.94, 2.101–103; Dharmasindhu 3 (Ahnika) | Named |
| Three kinds of japa | Manu 2.85: ten, a hundred, a thousand times ritual sacrifice | Replaces "100,000 times" and the Yogatattva Upanishad |
| Meru bead | Brihatkalottara: meru na langhayet mantri, langhanad dosha-bhag bhavet (read in a digest of Agamic passages) | Replaces "Merum langhayennaiva" |
| Moon on Ganesh Chaturthi; clay image; 21 durva | Dharmasindhu 2 | Named. Bhagavata 10.56 (Wikisource) has no moon or bowl of milk: now called popular tradition |
| Ghatasthapana | Dharmasindhu 2: first ten ghatikas; else Abhijit, not the afternoon; Chitra, Vaidhriti and the first 16 nadis avoided where possible | Replaces a "strict prohibition" and two quotations. Devi Bhagavata 3.26 has no such rule: no Vaidhriti, no Abhijit, no ban on night or afternoon |
| Gupt Navratris | Devi Bhagavata 3.26 names Chaitra and Ashvina only | "Living tradition" |
| Parana | Dharmasindhu 1: overstepping Dwadashi is a mahadosha; Harivasara avoided; Trayodashi if no Dwadashi is left; late Dwadashi, first three muhurtas | Replaces "merit is forfeited" |
| Yamadeepdaan | Skanda, quoted in Nirnayasindhu 2 | Named; four wicks, mustard oil and South called home custom |
| Pitru Paksha | Dharmasindhu 3; Manu 3.280 | Named |
| Jayanti Ashtami | Agni Purana 183.2: sins of seven births | Replaces "three hundred past lifetimes", Bhavishya Purana |
| Tulsi | Dharmasindhu (days, night, twilight); Shabdakalpadruma (the scent) | Replaces the Skanda Purana credit |
| Full and new moon fasting | Charaka, Sutra Sthana searched: no mention of either day | Credit removed |
| Rahu Kaal worship | No Agama passage found | Called temple custom |

## 4. Small leftovers

Two festival stories (Saraswati Puja, a Jain fast), the link to the fasting essay, the mood tool, the marketing sample
line, Kundali text (health predictions removed for all nine planets; four remedies no longer credited to BPHS 3.11 and
Phaladeepika 26.10, which were not checked), and Yogini Ekadashi (`vrat-data.ts` and `festival-content.json`). The Yogini
story is in Padma Purana, Uttara Khanda 52, not the Brahmavaivarta Purana.

## 5. Padma Purana chapter numbers

Every Ekadashi chapter in `ekadashi-series-2026-v1.md` and `festival-content.json` was two too high against the chapter
endings on Sanskrit Wikisource. All 24 are corrected (Utpanna 38 … Prabodhini 61). The general Ekadashi entry is now 37–38.
Shravana Putrada (55) is identified by its content, because its closing line is cut off there.

## 6. Pull quotes, story verses, Kundali line, "Sources verified" (second change, same day)

All 118 pull quotes were listed: 19 are removed, 33 replaced, re-credited or re-spelled, 66 unchanged. English lines from
Sanskrit without a named translator are Shoonaya's own renderings. Texts: Sanskrit Wikisource, BaniDB, SuttaCentral,
Burgess's Surya Siddhanta and a scan of the Nirnayasindhu. Another edition may number verses differently.

Chapter opened, and it is about something else or lacks the words: Mayamata 18; Matsya 205 (gift of a cow); Linga 1.85 (the
five-syllable mantra); Garuda, Preta 10; Ganesha, Upasana 13; Brihat Samhita 56 (adhesives); Manu 3.232; Shiva, Vidyeshvara 9
(names Shivaratri, but not Phalguna or midnight). Muhurta Chintamani has no "Subhashita Prakarana" and no line found on Rahu's
eighth of the day. Three quotations credited to Burgess were not his words.

Removed because the passage was not found or the book could not be opened, which does not prove no such line exists:
Pravachanasara 2.1, Jnaneshwari 6, Skanda, Brahma Khanda 7, Hari Bhakti Vilasa 13 and 15, Brihat Samhita "Samvatsara Sutra",
five credited to the Nirnayasindhu (its scan is hard to search) and the Bhaktamara opening.

Replaced with: SGGS 62, 262, 263, 286, 1102 (Sant Singh Khalsa); Surya Siddhanta 1.10, 1.11-12, 1.28, 14.12 (Burgess);
Skanda, Brahmottara 6.5; Shiva, Vidyeshvara 9.10 and 25.2; Muhurta Chintamani, Vivaha 54 and Sankranti 5-6; Manu 3.235;
Padma, Uttara 105.9; Brihat Samhita, Vastu Vidya (52.116 in the copy read); Mahanarayana 15; Vishnu Smriti 20.47;
Vivekachudamani 452; Vishnu Purana 1.22.2; Tattvartha 7; Shukla Yajurveda 16.41; AN 3.70 (Sujato); Brihatkalottara.

Ekadashi stories: following the story-credit check (commit 47fecaf), 22 of 25 no longer print a verse. In 19 the verse was not
in the book credited, in 2 (Devshayani, Jaya) only half was found, and in 1 (Amalaki) the book was not opened. Devutthana is
re-credited to the Venkatesha Suprabhatam, verse 2. Shattila now has the book's own words (Padma, Uttara 42.21-22).

Kundali: the line credited to BPHS 3.11 was not found; BPHS 3.12 is printed instead. The Phaladeepika 26.10 line was not
found and is removed.

"Sources verified" is no longer sent to AI agents. The internal `sourcesVerified` flag is still true on every essay: it is the
switch that lets an essay be published, not a finding.

## Seen and not changed on 2026-12-22 (all three were taken up on 2026-12-23, section 7)

- Rules in the essays' prose, and citations under them, credited to the Nirnayasindhu, Hari Bhakti Vilasa and others without
  the passage being read (for example Karwa Chauth under cloud).
- Some unchanged quotes from well-known translations that were not compared word for word.
- Verses in the non-Ekadashi festival stories that the story-credit check could not find.

## 7. Second pass, 2026-12-23: rules, quotations and story verses

Status: proposed, not reviewed by a pandit, or by a Sikh, Jain or Buddhist reader. Translations marked "Shoonaya's
translation" are ours.

**Rules credited to digests.** Read in the Dharmasindhu (Kashinatha Upadhyaya; a rough machine scan, so spellings were
restored by hand): Parana within Dwadashi, after Harivasara, and on Trayodashi when no Dwadashi is left (Pariccheda 1);
Pradosha as three muhurtas after sunset, later day when both or neither evening has Trayodashi (1); Sankashta Chaturthi at
moonrise (1); Siddhivinayaka at midday, earlier day when both or neither has it (2); Janmashtami and Shivaratri at Nishita,
the eighth muhurta of the night (2); the Chaturmasya vow (2); Ardhodaya, one new moon named Pausha or Magha (2); when Tulsi
is not picked (3). The Nirnaya Sindhu and Hari Bhakti Vilasa 7, 8, 12, 13, 15 and 17 were not read, so rules are no longer
credited to them. Not found anywhere: a rule for a clouded moon on Karwa Chauth, a 96-minute Pradosha, or a passage about
devotees living abroad.

**Quotations.** Compared word for word: Sujato (MN 44, MN 118, SN 56.11, Metta Sutta), Bühler (Manu 2.101), Müller
(Dhammapada 183), Griffith, Besant (Gita 17.8). Six of these had been reworded and now carry the translator's words.
Not compared, because the scan would not open: Jacobi, Acaranga I.4.1.1 (`mahavir-ahimsa`).

**Quotations put back.** Of the 19 places emptied on 2026-12-22, 12 now carry a passage that was opened: Maitreya Upanishad
2.1, Tattvartha Sutra 1.6, Gita 6.45, Surya Siddhanta 14.13, Dharmasindhu 1 (twice) and 2, Bhagavata 10.3.8, Narada Purana
1.113.47, Ishana Samhita as quoted in the Shabdakalpadruma, Manu 3.278, Skanda Purana 2.4.9.74. The other seven stay empty:
Rahu Kaal (two) and Bhaktamara because nothing was found, Makar Sankranti because the essay was replaced, and Brahma Muhurta,
Home Mandir and the second Tithi place because the essay already prints the passage that would fit, or none was found.

**Story verses.** 20 Ekadashi stories carry a verse from their own chapter of the Padma Purana. Fifteen other stories got a
verse that was found; the rest had their credit or wording corrected. Seven carry none: Lohri, Sahibzade Shaheedi Diwas,
Paryushana begins, Jain New Year, Jain Diwali, Kartik Purnima (Jain), Vaikunta Ekadashi. The Jagannath Ashtakam's third line
is left out and marked, because the printed line was not in the hymn and no source for the right one would open.

## 8. Items left open by section 7, taken up later on 2026-12-23

Status: proposed, not reviewed. This section replaces what section 7 says about these four points.

- **Jacobi, Acaranga I.4.1.1** (`mahavir-ahimsa`): compared word for word with Sacred Books of the East 22, page 36
  (archive.org, `gainasutras01jacouoft`). The essay's wording matches. Nothing was changed.
- **Jagannathashtakam 1**: read in a 1910 collection of Shankaracharya's hymns, part 2 (Sanskrit Wikisource). The third line
  is रमाशम्भुब्रह्मामरपतिगणेशार्चितपदो. The first line ends in सङ्गीतकवरो there, not सङ्गीततरलो, so that word was changed
  too. The transcription drops some vowel and nasal marks (it prints रमाशभु and गणशार्चित); we put them back.
- **Four stories got a verse.** Sahibzade Shaheedi Diwas: Zafarnama 78 (BaniDB, Dasam Granth, Ang 1393). Paryushana begins:
  Kalpa Sutra, Rules for Yatis 59. Jain Diwali: Kalpa Sutra 128. Both are in Jacobi's English (SBE 22), with the Prakrit from
  his 1879 edition, which we put into Devanagari from a rough scan. Jain New Year: Uttaradhyayana 10.1 (GRETIL text), also put
  into Devanagari.
- **Three stories stay without one, on purpose.** Lohri is a folk festival and no scripture we read names it. Vaikunta
  Ekadashi: the Padma Purana's chapter for this day (Uttara Khanda 39) is about Mokshada Ekadashi and does not mention the
  Vaikuntha gate; it needs a temple or Agama source. Kartik Purnima (Jain): Acaranga II.3.1 lets monks travel again after the
  rains, but it does not name this day, and the Prakrit text we could open holds only Book I.
- **Expert review**: not done. Lists for each reader are in `docs/content-reviews/expert-review-2026-12-23/`.
- **Seen in the Dharmasindhu and not changed**: if the Sun enters Makara within three ghatikas (72 minutes) after sunset, the
  book gives that same day, not the next. Our Makar Sankranti rule gives the next day for any entry after sunset. In the
  engine's times for India this first matters in 2046.
