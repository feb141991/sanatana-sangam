# Festival story verse credits: Hindu, Jain, Buddhist and four remaining Sikh (2026-12-22)

Checked `src/lib/festival-stories.ts`: the 86 Hindu, Jain and Buddhist verses (two are marked for all traditions) and the four Sikh credits left from `mantra-check-2026-12-22.md`. **Nothing in the stories was changed.** This is a source check by an AI assistant, not a pandit’s or council’s review.

## Totals

| Finding | Hindu, Jain, Buddhist | Four Sikh |
|---|---|---|
| Words not found in the book or chapter credited | 35 | 0 |
| A real verse, but from somewhere else | 5 | 0 |
| The printed words differ from the source | 8 | 0 |
| The verse is right, part of the credit is not | 9 | 1 |
| Could not be checked properly | 11 | 1 |
| Credit and words match | 18 | 2 |

Only this website file was checked. Its one reader found in the code is the retired web app’s signed-in home page (`HomeDashboard.tsx`, `CalendarSection.tsx`).

## How it was checked, and the limits

- Sanskrit and Hindi books: Sanskrit Wikisource, normally one edition per book. Another edition or recension may word or number a verse differently.
- For the Ekadashi verses, every chapter from Padma Uttara Khanda 34 to 68 was searched, not only the cited number. Many cited chapter numbers run two higher than that copy, so a number alone was not counted against a credit.
- Pali: SuttaCentral. Gurmukhi: BaniDB. Dasavaikalika: GRETIL. Rehat Maryada: SikhiWiki and sikhs.org copies of the SGPC code.
- Sites that refused automated reading (Kavita Kosh, sanskritdocuments.org) were left alone.
- “Not found” means not found in what was opened. It does not prove a verse exists nowhere.

## One card the app shows carries the same verse as row 78

`devshayani-ekadashi` in `festival-content.json` is marked `council_reviewed_editorial` and prints the row 78 verse, credited to Padma Purana, Uttara Khanda, adhyaya 55. The verse is not in chapter 55 (or 53) of the copy read. Its first line is in Uttara Khanda 64 and Bhavishya Uttara 70; the second line was not found as printed. Not changed. All 25 approved card verses were checked afterwards: `card-verse-check-2026-12-22.md`.

26 cards held as `pending_source` also share a line with rows above; the app already hides their verses.

## The older “verified” list

`festival-stories-critical-apparatus-concordance.md` records all 99 as verified against critical editions and ratified on 2026-10-31. These results show that record cannot be relied on. For eight rows (75, 77–83) it prints a different verse from the one the story carries.

## Words not found in the book or chapter credited (35)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 11 | Ganesh Chaturthi | Gaṇeśa Purāṇa, Upāsanā Khaṇḍa 1.1 | Not in Ganesha Purana, Upasana Khanda ch. 1. |
| 15 | Karva Chauth | Bhaviṣyottara Purāṇa, Karaka Caturthī Vrata 32.14 | Not in Bhavishya Uttara ch. 31 or 32. |
| 42 | Kathina | Vinaya Piṭaka, Mahāvagga 7.1.1 (Kaṭhinakkhandhaka, PTS 1.254) | Not in Mahavagga ch. 7 (the Kathina chapter). |
| 50 | Ugadi | Suśruta Saṃhitā, Cikitsā Sthāna 28.14 / Smṛti Muktāphala, Āhnika Kāṇḍa 12.4 | Not in Sushruta Chikitsa ch. 26–30. Smriti Muktaphala not opened. |
| 54 | Dhanteras | Śrīmad Bhāgavatam 8.8.34 / Caraka Saṃhitā, Sūtra Sthāna 1.1 | Not in Bhagavata 8.8. Caraka not opened. |
| 55 | Naraka Chaturdashi | Śrīmad Bhāgavatam 10.59.18–20 / Harivaṃśa Purāṇa 2.63.14 | Not in Bhagavata 10.59 or Harivamsha Vishnu Parva 63. |
| 56 | Govardhan Puja | Śrīmad Bhāgavatam 10.25.13 / Garga Saṃhitā, Girirāja Khaṇḍa 2.2.1 | Not in Bhagavata 10.25 or Garga Samhita, Giriraja Khanda 1–3. |
| 61 | Vaikunta Ekadashi | Padma Purāṇa, Uttara Khaṇḍa 35.18 | Not in Padma Uttara Khanda 35 or elsewhere in 34–68. |
| 63 | Chintpurni Mata Navratri | Devī Bhāgavata Purāṇa 7.38.15 / Chhinnamastā Dhyāna 1 | Not in Devi Bhagavata 7.38. |
| 64 | Akshaya Tritiya (Hindu) | Bhaviṣya Purāṇa, Uttara Parva 21.8 | Not in Bhavishya Uttara ch. 21, 30 or 31. |
| 65 | Kartik Purnima (Hindu) | Śiva Purāṇa, Rudra Saṃhitā 10.45 | Not in chapter 10 of any part of the Shiva Purana Rudra Samhita. |
| 66 | Vat Savitri Vrat | Mahābhārata, Vana Parva 297.63 | Not in the Savitri chapters of the Aranyaka Parva (277–283) or 297–299. |
| 67 | Hartalika Teej | Bhaviṣya Purāṇa, Uttara Parva 24.16 | Not in Bhavishya Uttara ch. 20 or 24. |
| 71 | Amavasya Vrat | Viṣṇu Purāṇa 3.14.8 | Not in Vishnu Purana 3.14. |
| 73 | Shravan Somvar | Śiva Purāṇa, Vidyeśvara Saṃhitā 16.32 | Not in Shiva Purana, Vidyeshvara Samhita 16. |
| 75 | Ekadashi | Padma Purāṇa, Uttara Khaṇḍa 65.12 | First half is close to a line in Padma Uttara Khanda 51; second half not found. Not in ch. 65. |
| 76 | Vinayaka Chaturthi | Gaṇeśa Purāṇa, Upāsanā Khaṇḍa 1.1 | Same verse and credit as 11. |
| 77 | Nirjala Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Nirjalā Ekādaśī Māhātmya 47.15 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 80 | Parivartini Ekadashi | Bhaviṣyottara Purāṇa, Pārśva Ekādaśī Māhātmya 29.8 | Not in Bhavishya Uttara ch. 29 or 70. |
| 82 | Yogini Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Yoginī Ekādaśī Māhātmya 52.14 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 83 | Utpanna Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Utpannā Ekādaśī Māhātmya 38.11 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 84 | Saphala Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Saphalā Ekādaśī Māhātmya 42.10 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 85 | Pausha Putrada Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Putradā Ekādaśī Māhātmya 43.14 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 88 | Vijaya Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Vijayā Ekādaśī Māhātmya 46.20 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 89 | Papmochani Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Pāpamocanī Ekādaśī Māhātmya 48.15 | Only a similar first half (ch. 46); not the printed words. |
| 90 | Kamada Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Kāmadā Ekādaśī Māhātmya 49.12 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 91 | Varuthini Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Varūthinī Ekādaśī Māhātmya 50.11 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 92 | Mohini Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Mohinī Ekādaśī Māhātmya 51.14 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 93 | Apara Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Aparā Ekādaśī Māhātmya 52.12 | Only a similar first half (ch. 50); not the printed words. |
| 94 | Kamika Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Kāmikā Ekādaśī Māhātmya 56.16 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 95 | Shravana Putrada Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Śrāvaṇa-Putradā Ekādaśī Māhātmya 57.15 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 96 | Aja Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Ajā Ekādaśī Māhātmya 58.14 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 97 | Indira Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Indirā Ekādaśī Māhātmya 60.18 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 98 | Papankusha Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Pāpāṅkuśā Ekādaśī Māhātmya 61.12 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |
| 99 | Rama Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Ramā Ekādaśī Māhātmya 62.15 | Not in any Padma Purana Ekadashi chapter (Uttara Khanda 34–68). |

## A real verse, but from somewhere else (5)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 4 | Holi | Kabīr Granthāvalī, Pad 164 / Bījak, Śabda 42 | Listed as Mirabai’s (Bharatkosh). Nothing found linking it to Kabir; neither Kabir book opened. |
| 10 | Krishna Janmashtami | Śrī Kṛṣṇa Caturviṃśati Stotram 26 | This is Bhagavata Purana 10.73.16, word for word. |
| 58 | Chhath Puja | Ṛgveda Saṃhitā 1.115.1 (Sūrya Sūkta 1) | Not Rigveda 1.115.1 (that hymn begins “citraṃ devānām”). It is a Surya meditation verse. |
| 72 | Sankashti Chaturthi | Gaṇeśa Purāṇa, Saṅkaṣṭanāśana Stotra 1 | The hymn’s own heading gives Narada Purana, not Ganesha Purana. |
| 79 | Devutthana Ekadashi | Skanda Purāṇa, Hari-Prabodhini Kathā 12.24 | This is the Venkatesha Suprabhatam verse; no Skanda source found. |

## The printed words differ from the source (8)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 37 | Asalha Puja | Saṃyutta Nikāya 56.11 (Dhammacakkappavattana Sutta 1, PTS 5.420) | The text reads “ete kho”, the story “ete te”; one letter of “ñāṇakaraṇī” is also wrong. |
| 41 | Pavarana (End of Vassa) | Vinaya Piṭaka, Mahāvagga 4.1.14 (Pavāraṇakkhandhaka, PTS 1.159) | One word misspelt (“āyassanto” for “āyasmanto”). Credit is right. |
| 44 | Losar (Tibetan New Year) | Kāraṇḍavyūha Sūtra 1.4 (ed. P.L. Vaidya, Buddhist Sanskrit Texts No. 17, p. 297) | A Tibetan New Year greeting and a blessing are joined to the mantra; only the mantra can come from the sutra. |
| 52 | Jagannath Rath Yatra | Śrī Jagannāthāṣṭakam 1 (Adi Shankaracharya, Sri Vani Vilas ed.) | The third line is not in the hymn. Verse 1 has “ramā-śambhu-brahmā…” there. |
| 59 | Onam | Śrīmad Bhāgavatam 8.22.2 | The last word is changed: the Bhagavata reads “nijam”, the story has “alpakam”. |
| 78 | Devshayani Ekadashi | Bhaviṣyottara Purāṇa, Hariśayana Vrata 28.19 | First line is in Bhavishya Uttara ch. 70; the second line differs there. Fixed the same day: now Padma Uttara 64.15. |
| 86 | Shattila Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Ṣaṭtilā Ekādaśī Māhātmya 44.18 | First half is Padma Uttara Khanda 42.21; the second half differs. |
| 87 | Jaya Ekadashi | Padma Purāṇa, Uttara Khaṇḍa, Jayā Ekādaśī Māhātmya 45.16 | First half is Padma Uttara Khanda 43.4; the second half is not there. |

## The verse is right, part of the credit is not (10)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 2 | Vasant Panchami | Brahmavaivarta Purāṇa, Prakṛti Khaṇḍa 4.34 / Sarasvatī Stotram 1 | Found in Saraswati stotra collections; not in Brahmavaivarta, Prakriti Khanda 4. |
| 12 | Navratri begins | Devi Mahatmyam (Durga Saptashati) 5.12 | Verse number is wrong: it is not 5.12 (in the usual count, 5.32–34). |
| 17 | Baisakhi | Sikh Rehat Maryada, Section 1 (Bhai Chaupa Singh Rehatnama 1) | The greeting is not in Section 1 of the Rehat Maryada (that is the definition of a Sikh). It is in Sections 3 and 4. |
| 29 | Samvatsari (Paryushana ends) | Āvaśyaka Sūtra, Kṣamāpanā Sūtra 4.8 / Daśavaikālika Sūtra 6.9 | Matches the Pratikraman verse; it is not in the Dasavaikalika. |
| 43 | Ullambana (Ancestor Day) | Dhammapada 18 (Yamakavagga) / Tirokuḍḍa Sutta, Khuddakapāṭha 7.1 | Dhammapada 18 matches; the Tirokudda Sutta does not contain it. |
| 45 | Sangha Day (Loy Krathong) | Aṅguttara Nikāya 9.10 / Saṃyutta Nikāya 11.3 (PTS 1.219) | SN 11.3 matches; AN 9.10 does not contain it. |
| 51 | Narasimha Jayanti | Nṛsiṃha Pūrva Tāpanīya Upaniṣad 1.6 / Śrīmad Bhāgavatam 7.8.18 | The mantra is taught in the Nrisimha Purva Tapaniya Upanishad; it is not in Bhagavata 7.8. |
| 53 | Nag Panchami | Bhaviṣya Purāṇa, Uttara Parva 35.10 / Navanāga Stotra 1 | Matches the Navanaga Stotra; not in Bhavishya Uttara 35. |
| 62 | Anant Chaturdashi | Bhaviṣya Purāṇa, Uttara Parva 31.12 | Found in Bhavishya Uttara ch. 94, not 31 (editions may number differently). Second line varies. |
| 68 | Mahalaya Amavasya | Mārkaṇḍeya Purāṇa 96.42 | Found in Markandeya Purana 32.38, not 96.42 (editions may number differently). |

## Could not be checked properly (12)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 8 | Guru Purnima | Skanda Purāṇa, Guru Gītā 2.32 | Words are in the Guru Gita; its verse number varies between versions. |
| 13 | Dussehra | Vinaya Patrikā 45 (Goswāmī Tulasīdāsa) | Commonly given as Vinaya Patrika 45; no edition opened. |
| 26 | Sahibzade Shaheedi Diwas | Sri Gur Sobha 14.41 (Kavi Senapati, 1711 CE) / Prachin Panth Prakash 42.18 | Couplet not found online; neither Sri Gur Sobha nor Prachin Panth Prakash opened. |
| 28 | Paryushana Parva begins | Uttarādhyayana Sūtra 1.15 (ed. Charpentier / Ladnun edition) | Lines not found anywhere searched; Uttaradhyayana 1 not opened. |
| 30 | Akshaya Tritiya (Jain) | Āvaśyaka Sūtra, Cattāri Maṅgala Sūtra 1 / Uttarādhyayana Sūtra 20.1 | The well-known formula, but no copy of the Avashyaka opened. |
| 32 | Jain New Year (Pratipada) | Gautama Gaṇadhara Stotra 1 (Āvaśyaka Niryukti 24) | Lines not found anywhere searched. |
| 33 | Jain Diwali (Mahavira Nirvana) | Kalpa Sūtra 123 (Nirvāṇa Kalyāṇaka, ed. Jacobi p. 65) | Lines not found anywhere searched; Kalpa Sutra not opened. |
| 34 | Kartik Purnima (Jain) | Śatruñjaya Mahātīrtha Māhātmya 1.1 / Śatruñjaya Stotra 3 | Lines not found anywhere searched. |
| 57 | Bhai Dooj | Skanda Purāṇa, Kārtika Māsa Māhātmya 36.12 / Padma Purāṇa, Uttara Khaṇḍa 21.14 | A real Yama offering mantra (quoted in the Shabdakalpadruma); not in Padma Uttara 21. Skanda not opened. |
| 69 | Pradosh Vrat | Skanda Purāṇa, Śaṅkara Saṃhitā 34.22 | Shankara Samhita not available; not found elsewhere. |
| 70 | Purnima Vrat | Skanda Purāṇa, Revā Khaṇḍa 1.12 | Cited chapter not available online; not found elsewhere. |
| 81 | Amalaki Ekadashi | Brahmāṇḍa Purāṇa, Āmalakī Vrata Kathā 41.16 | Brahmanda Purana text not opened; not in the Padma Amalaki chapter. |

## Credit and words match (20)

| # | Festival | Credit printed now | Finding |
|---|---|---|---|
| 1 | Makar Sankranti | Rigveda 1.115.1 |  |
| 3 | Maha Shivaratri | Pañcākṣarī mantra; compare Śrī Rudram, Taittirīya Saṃhitā 4.5.8 (namaḥ śivāya ca śivatarāya ca) |  |
| 5 | Ram Navami | Śrī Rāma Rakṣā Stotra 27 |  |
| 6 | Hanuman Jayanti | Rāmarakṣā Stotra 33 (Budhakaushika Ṛṣi) |  |
| 7 | Shani Jayanti | Navagraha Stotra, Śani Stotram 7 (Vyāsa) |  |
| 9 | Raksha Bandhan | Bhaviṣya Purāṇa, Uttara Parva 137.20 | One word differs in the copy read (“abhibadhnāmi”). |
| 14 | Diwali | Devī Māhātmya 4.5 (Mārkaṇḍeya Purāṇa) |  |
| 16 | Gita Jayanti | Bhagavad Gita 2.47 |  |
| 22 | Guru Gobind Singh Gurpurab | Chandi Charitar Ukti Bilas, Sri Dasam Granth 231 | 231 is the stanza number. |
| 25 | Guru Tegh Bahadur Martyrdom | Bachittar Natak, Sri Dasam Granth 5.14 |  |
| 27 | Mahavir Jayanti | Ṣaṭkhaṇḍāgama 1.1 (Dhavalā Ṭīkā 1.1.1) / Hāthīgumphā Inscription Line 1 | Shatkhandagama credit fits; the inscription credit was not checked. |
| 31 | Das Lakshana Dharma begins | Tattvārtha Sūtra 9.6 (ed. Pandit Sukhlalji, Bharatiya Jnanpith) |  |
| 35 | Vesak / Buddha Purnima | Khuddakapāṭha 1.1–3 (Pali Text Society, ed. Helmer Smith) |  |
| 36 | Magha Puja | Dhammapada 183 (Buddhavagga) / Dīgha Nikāya 14.3.28 (PTS 2.49) |  |
| 38 | Bodhi Day | Dhammapada 153–154 (Jarāvagga, PTS ed.) |  |
| 39 | Parinirvana Day | Dīgha Nikāya 16.6.7 (Mahāparinibbāna Sutta, PTS 2.156) |  |
| 40 | Vassa begins (Rains Retreat) | Dhammapada 21 (Appamādavagga, PTS ed.) |  |
| 49 | Gudi Padwa | Brahma Purāṇa, quoted in Caturvarga-cintāmaṇi, Vratakhaṇḍa 1.15 / Smṛti Kaustubha 1.4 | Found as a Brahma Purana quotation in Viramitrodaya; the two digests named were not opened. |
| 60 | Vivah Panchami | Vālmīki Rāmāyaṇa, Bāla Kāṇḍa 73.26–27 |  |
| 74 | Mangala Gauri Vrat | Devī Māhātmya 11.10 (Nārāyaṇī Stuti) |  |
