// ============================================================================
// Journal essay: Sri Guru Granth Sahib Ji — Compilation, Ragas & Living Guru
//
// Drafted for Sanctuary Journal review across all 4 traditions (2026-12-11).
// ============================================================================

import type { JournalEssay } from "./journal";

export const guruGranthSahibEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-12-11T16:20:00.000Z",
  editorialReview: {
    reviewerName: "Pt. Prince Sharma",
    reviewedAt: "2026-12-11T16:20:00.000Z",
    sourcesVerified: true,
  },
  slug: "guru-granth-sahib-compilation-banis-and-eternal-guru",
  title: "Guru Granth Sahib Ji: Structure & Eternal Guru",
  subtitle:
    "How Guru Arjan Dev Ji compiled the 1604 Adi Granth, how the 1,430 Angs are arranged by musical Raga, and why Sikhi reveres the scripture as the living Guru.",
  tradition: "Sikh Dharma",
  traditionColor: "text-[#1B5E8B] border-[#1B5E8B]/30 bg-[#1B5E8B]/10",
  readTime: "6 min read",
  author: "Shoonaya Editorial",
  authorRole: "Gurmat & Contemplative Practice Desk",
  authorBio:
    "Compiled from the Sri Guru Granth Sahib Ji historical record and Bhai Gurdas Ji Vaaran.",
  publishedDate: "December 2026",
  emblem: "/relics/gurbani-pothi.png",
  excerpt:
    "Explore the history of Sri Guru Granth Sahib Ji—from the 1604 Kartarpur Bir and 31 classical Ragas to Guru Gobind Singh Ji's 1708 decree of eternal Guruship.",
  keyTakeaways: [
    "Compiled in 1604 CE: Guru Arjan Dev Ji gathered the hymns of the first five Gurus alongside spiritually aligned Bhagats, with Bhai Gurdas Ji scribing the Adi Granth (preserved as the Kartarpur Bir).",
    "Expanded & Sealed in 1708: Guru Gobind Singh Ji added the hymns of Guru Tegh Bahadur Ji (the ninth Guru) at Damdama Sahib and conferred perpetual Guruship on the scripture at Nanded in 1708.",
    "Uniform 1,430 Angs: Printed editions worldwide preserve exact 1,430-page pagination, called 'Angs' (limbs) out of reverence for the living Guru.",
    "Arranged by Musical Raga: Beyond the liturgical opening (Angs 1–13) and concluding verses, the central corpus is organized across 31 classical Raags.",
  ],
  sections: [
    {
      heading: "From the 1604 Adi Granth to Eternal Guruship (1708)",
      highlights: [
        { label: "First Compilation", value: "1604 CE", note: "Installed at Harmandir Sahib" },
        { label: "Length", value: "1,430 Angs", note: "Uniform pagination" },
        { label: "Eternal Guru", value: "1708 CE (Nanded)", note: "Sabhh Sikhan Ko Hukam Hai" },
      ],
      paragraphs: [
        "When Guru Arjan Dev Ji compiled the Adi Granth at Ramsar Sarovar in Amritsar in 1604 CE with Bhai Gurdas Ji as scribe, the collection was extraordinary not only for its poetry, but for its textual precision. Each hymn preserves the authorship marker (Mahalla 1 through Mahalla 5), poetic meter, and exact musical Raga—preventing interpolation across centuries.",
        "Equally remarkable is its universality: alongside the Sikh Gurus (later including the hymns of Guru Tegh Bahadur Ji, Mahalla 9), the scripture preserves the verses of Hindu and Sufi Bhagats and Bhatts—including Bhagat Kabir Ji, Baba Farid Ji, Bhagat Ravidas Ji, and Bhagat Namdev Ji—whenever their realization affirmed One Divine Reality and human equality. In October 1708 at Hazur Sahib, Nanded, Guru Gobind Singh Ji concluded the line of human Gurus and proclaimed the Granth itself as Guru forever.",
      ],
      table: {
        caption: "Threefold Architecture of Sri Guru Granth Sahib Ji",
        columns: ["Section", "Ang Range", "Contents"],
        rows: [
          ["Liturgical Prelude", "Angs 1–13", "Mool Mantar, Japji Sahib, Rehras selections, Kirtan Sohila"],
          ["31 Raga Chapters", "Angs 14–1353", "Gurbani hymns (Sri Raag to Jaijavanti), Gurus and Bhagats"],
          ["Concluding Saloks & Savaiye", "Angs 1353–1430", "Salok Sahaskriti, Gatha, Bhatts, Salok Mahalla 9, Mundavani"],
        ],
      },
      quote: {
        text: "The Bani is the Guru, and the Guru is the Bani. Within the Bani, the Ambrosial Nectar is contained.",
        source: "Sri Guru Granth Sahib Ji, Ang 982 (Raag Nat Narayan, Mahalla 4)",
      },
    },
    {
      heading: "Why Pages Are Revered as 'Angs' (Limbs)",
      paragraphs: [
        "Because Sikhs regard Sri Guru Granth Sahib Ji as the living embodiment of the Ten Gurus' wisdom—not an inert book—leaves are referred to as Angs (limbs), the volume rests on an elevated throne (Manji Sahib) beneath a canopy (Chanani), and devotees approach with covered heads, clean hands, and unshod feet.",
        "Listening to Gurbani Shabad Kirtan in its prescribed Raga honors the acoustic mood chosen by the Guru: Raga Asa for dawn focus, Raga Gauri for contemplation, and Raga Tukhari or Vadhans for longing and surrender.",
      ],
    },
  ],
  practiceGuidance: {
    title: "Studying Sri Guru Granth Sahib Ji with Reverence",
    steps: [
      "Read Ang Numbers as Coordinates: Always check the Ang and Mahalla number so a verse's speaker and musical context stay clear.",
      "Listen in Traditional Raags: Pair reading English/Punjabi meanings with Shabad Kirtan performed in the verse's prescribed Raga.",
      "Recite Mundavani & Daily Hukamnama: Reflect on a single verse (Hukam) from Sri Harmandir Sahib or a Pathshala course and carry its teaching through the day.",
    ],
  },
  citations: [
    {
      text: "Opening liturgical Angs, Japji Sahib, and structural division of the scripture.",
      reference: "Sri Guru Granth Sahib Ji, Angs 1–13 and 1429–1430 (Mundavani).",
    },
    {
      text: "'Bani Guru, Guru Hai Bani' — identification of the revealed Word as the living Guru.",
      reference: "Sri Guru Granth Sahib Ji, Ang 982 (Raag Nat Narayan, Guru Ram Das Ji).",
    },
    {
      text: "Historical installation of the Adi Granth (1604) and Guruship decree at Nanded (1708).",
      reference: "Sikh Rehat Maryada (SGPC); Kartarpur Bir historical record.",
    },
  ],
  relatedSlugs: [
    "what-is-sikhism-ik-onkar-ten-gurus-and-three-pillars",
    "nitnem-the-daily-rhythm-of-five-banis",
    "sukhmani-sahib-waheguru-simran-and-nam-japo",
  ],
};
