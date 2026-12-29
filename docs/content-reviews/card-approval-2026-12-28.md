# Ekadashi cards corrected against their sources: approval, 28 December 2026

**Status:** approved in chat by the founder. Placed in `festival-content.json` on 2026-12-28. Not released, not merged,
not pushed.

**Reviewer:** the founder, in chat on 28 December 2026. Two checks had been given to them, each with proposed English and
Hindi sentences: the Purana named on 14 Ekadashi cards, and the stories on the other 14. The question put was whether to
put the proposed sentences from both checks into the card data and commit without pushing. The answer was
"Apply both checks". One reviewer; no other council member has seen the texts.

**What this is not:** it is not a native Hindi review, and no pandit has read the pages. An AI assistant read the sources:
mostly Sanskrit Wikisource copies of the Padma Purana, Uttara Khanda; the Narada Purana, Purva Bhaga, adhyaya 120; and,
for Vaikunta, a government tourism page about the Tirumala temple. The approval covers the wording.

**Exact list, field by field:** `packages/dharma-rules/src/festivals/__tests__/approval-2026-12-28.json` (25 cards,
33 fields), checked by `festival-content.test.ts`.

## What changed

- **Purana named.** 14 cards credited a chapter of the Padma Purana while their text named another Purana. They now name
  the Padma Purana, and story details that the chapter contradicts or does not give were corrected or dropped:
  utpanna, saphala, pausha-putrada, vijaya, amalaki, papmochani, kamada, apara, kamika, shravana-putrada, aja, indira,
  rama, and varuthini (Hindi only).
- **Stories on the other cards:** devutthana, ekadashi, jaya, mohini, nirjala, parivartini, shattila, vaikunta and
  yogini; the Chaturmasa ritual line on devshayani; one don't on padmini.
- **Credits:** chapter labels corrected on vijaya, nirjala, parivartini, papankusha and devutthana. The Devutthana ritual
  list no longer carries a chapter credit (it holds the Tulsi wedding, which the chapter does not give). The Narada
  Purana is added to Parivartini's description.

## Where the text differs from the proposed sentences

- Facts already on a card were kept and reworded so the paragraph joins up: Kamada (she kept the fast and gave its merit
  to her husband), Shravana Putrada (the sage told why the king was childless), Saphala (the night was the Ekadashi and
  the fast was unintended), Utpanna Hindi (Mura comes to strike), Nirjala (Bhima's digestive fire, which the check found
  correct).
- Vaikunta keeps the day, Margashirsha Shukla Ekadashi. That is the calendar's own rule; the tourism page was not read
  for the date.
- Nirjala's tagline, Hindi ritual and Hindi don't no longer say "a drop": the chapter allows water for rinsing the mouth
  and for achamana.
- Amalaki's tagline no longer says that Lakshmi abides in the tree, or "eternally". Vaikunta's Hindi tagline no longer
  names Srirangam.
- Papmochani is spelt in Hindi as the card's name spells it.

## Published stories

Four fields are marked `replacesStory`: the Ekadashi, Aja and Parivartini descriptions and the Parivartini tagline. The
stories published for those three observances still carry the older text, on the general Ekadashi story a health claim
among it. The mark stops the app's festival page showing that copy over the card, once a build or update carrying this
text is out. The story rows in the database were not changed, and their other parts (rituals, verse) still show.

**Not covered by the mark:** Home's story cards print the published story as it is, without the card gate. Aja and
Parivartini will show their older story there on their days. The general Ekadashi story, with the health claim, reaches
Home only where no named Ekadashi shares the date: in the occurrence table on 28 December 2026 that is one day ahead,
27 November 2028, reference Ujjain calendar. Changing the story rows, or gating them on the server, would cover it.

## Story pages and source notes, 29 December 2026

The Home gap above was closed on 28 December: the server now keeps replaced or withheld card text off Home's story
cards.

The founder approved new text for the Prabodhini, Devshayani and Kamika story pages (`src/lib/katha-library.ts`), in
English and Hindi, written from Padma Purana, Uttara Khanda 61, 53 and 54 read in Sanskrit on Wikisource. It was not
checked against a printed edition, and no pandit or native Hindi reader has read it. Only chapter 53 tells a tale
(Vamana and Bali). Left out: the second sin named beside brahmin-slaying in 54.28, the householder rule in 53.36, and
Tulsi Vivah, which is custom and not in chapter 61.

The source notes of two cards no longer name a king: chapter 53 (Devshayani) never mentions Mandhata, and chapter 50
(Apara) tells no story of any king.

Seen and not changed: the Apara story shown on the website's Home (`src/lib/festival-stories.ts`) tells the tale of a
King Mahadhwaja and credits the Padma Purana, whose chapter 50 does not have it. The other Ekadashi stories in that
file, and the Mokshada, Mohini and Vijaya story pages, were not compared with their chapters.

## Not covered

- The ritual lists on most Ekadashi cards are still credited to chapters that do not give all of their items.
- Taglines and lists on the 14 cards of the first check were not read against the source, except the lines named above.
- The verses were not part of either check.
- Parivartini's Hindi name still says Vamana Jayanti, and which side the Lord is turned to differs between accounts.
  Both need a pandit.
- Jagannath Rath Yatra names the Skanda Purana as quoted in Nirnayasindhu, and its source record credits it that way
  (read for the 15 December approval; the scan was not re-read). No text change.
