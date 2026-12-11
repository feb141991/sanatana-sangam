// ============================================================================
// Journal essay: What Is Rashi? — Sidereal Moon Sign & Nakshatra Guide
//
// Approved & published for Sanctuary Journal (2026-12-11).
// ============================================================================

import type { JournalEssay } from "./journal";

export const whatIsRashiEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-12-11T13:35:00.000Z",
  editorialReview: {
    reviewerName: "Pt. Prince Sharma",
    reviewedAt: "2026-12-11T13:35:00.000Z",
    sourcesVerified: true,
  },
  slug: "what-is-rashi-vedic-moon-sign-and-nakshatra",
  title: "What Is Rashi? Moon Sign & Nakshatra Guide",
  subtitle:
    "How the 12 sidereal zodiac signs (Mesha to Meena) in Brihat Parashara Hora Shastra differ from Sun signs and map onto the 27 Nakshatras.",
  tradition: "Sanatan Dharma",
  traditionColor:
    "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "5 min read",
  author: "Shoonaya Editorial",
  authorRole: "Jyotisha & Astrometry Desk",
  authorBio:
    "Documenting classical Jyotisha principles using sidereal Lahiri (Chitra Paksha) ephemeris calculations.",
  publishedDate: "December 2026",
  emblem: "/relics/chakra.png",
  excerpt:
    "What is Rashi in Vedic astrology? Learn how your sidereal Moon sign (Chandra Rashi), planetary rulers, and the 27 Nakshatras relate.",
  keyTakeaways: [
    "In Jyotisha (Vedic astrology), 'Rashi' denotes one of the 12 equal 30-degree divisions of the 360-degree sidereal (Nirayana) ecliptic, starting at Mesha (Aries).",
    "While popular horoscopes focus on the Sun sign, daily Rashiphala and temple Sankalpa traditionally prioritize Chandra Rashi—the Rashi occupied by the Moon at birth.",
    "Because 27 Nakshatras span 13°20′ each and 12 Rashis span 30° each, every Rashi contains exactly 2.25 Nakshatras (9 Nakshatra Padas).",
    "Shoonaya computes Chandra Rashi and transits (Gochar) using the Lahiri (Chitra Paksha) ayanamsha referenced to your exact birth date, time, and birthplace.",
  ],
  sections: [
    {
      heading: "What Is Rashi? Chandra Rashi vs. Sun Sign",
      highlights: [
        { label: "Zodiac Divisions", value: "12 Rashis", note: "30° sidereal arc each" },
        { label: "Nakshatra Ratio", value: "9 Padas / Rashi", note: "2.25 Nakshatras per sign" },
        { label: "Primary Reference", value: "Chandra Rashi", note: "Moon sign at birth" },
      ],
      paragraphs: [
        "The Sanskrit word 'Rashi' means a group, heap, or geometric segment. In Siddhantic astronomy and Brihat Parashara Hora Shastra (Chapter 4, Rashi Swaroopa), the 360-degree celestial belt is divided into twelve 30-degree sectors—Mesha through Meena—anchored to the fixed stars (Nirayana) via ayanamsha rather than the seasonal equinoxes used in Western tropical astrology.",
        "When people ask for their Rashi in Indian tradition, they usually mean their Chandra Rashi (Janma Rashi)—the sidereal sign where the Moon stood at birth—because the Moon moves swiftly (roughly 13 degrees per day) and governs Manas (mind, mood, and inner perception). Your Lagna (Ascendant) reflects the eastern horizon at the minute of birth.",
      ],
      quote: {
        text: "Sixty vikalas (seconds) make a kala (a minute), and sixty minutes constitute an amsha (a degree). A rashi (a sign) consists of thirty degrees, and just twelve rashis (signs) make a bhagana.",
        source: "Surya Siddhanta, Chapter 1, Verse 28 (trans. Ebenezer Burgess)",
        context:
          "Classical Siddhantic definition of the twelve 30-degree divisions of the zodiac.",
      },
    },
    {
      heading: "All 12 Rashis, Rulers & Elements",
      paragraphs: [
        "Each Rashi carries a Sanskrit name, ruling Graha (planet), and traditional Mahabhuta element (Fire, Earth, Air, or Water). Filter by element below to compare all twelve sidereal Rashis used in Shoonaya's Panchang and Rashiphala tools.",
      ],
      table: {
        caption: "Classical 12 Rashis in Brihat Parashara Hora Shastra with rulers and elements",
        columns: ["#", "Sanskrit / English", "Ruling Graha", "Element", "Sidereal Arc"],
        filterColumnIndex: 3,
        rows: [
          ["1", "Mesha (Aries)", "Mangal (Mars)", "Agni (Fire)", "0° – 30°"],
          ["2", "Vrishabha (Taurus)", "Shukra (Venus)", "Prithvi (Earth)", "30° – 60°"],
          ["3", "Mithuna (Gemini)", "Budha (Mercury)", "Vayu (Air)", "60° – 90°"],
          ["4", "Karka (Cancer)", "Chandra (Moon)", "Jala (Water)", "90° – 120°"],
          ["5", "Simha (Leo)", "Surya (Sun)", "Agni (Fire)", "120° – 150°"],
          ["6", "Kanya (Virgo)", "Budha (Mercury)", "Prithvi (Earth)", "150° – 180°"],
          ["7", "Tula (Libra)", "Shukra (Venus)", "Vayu (Air)", "180° – 210°"],
          ["8", "Vrishchika (Scorpio)", "Mangal (Mars)", "Jala (Water)", "210° – 240°"],
          ["9", "Dhanu (Sagittarius)", "Guru (Jupiter)", "Agni (Fire)", "240° – 270°"],
          ["10", "Makara (Capricorn)", "Shani (Saturn)", "Prithvi (Earth)", "270° – 300°"],
          ["11", "Kumbha (Aquarius)", "Shani (Saturn)", "Vayu (Air)", "300° – 330°"],
          ["12", "Meena (Pisces)", "Guru (Jupiter)", "Jala (Water)", "330° – 360°"],
        ],
      },
    },
  ],
  practiceGuidance: {
    title: "Using Rashi & Rashiphala Responsibly",
    steps: [
      "Compute your Chandra Rashi using your exact date, time, and city of birth—do not rely solely on Western Sun-sign dates, which shift by roughly 23–24 degrees under Lahiri ayanamsha.",
      "Read daily Gochar (transit) notes as prompts for mindfulness, patience, and Dharma rather than rigid or fatalistic predictions.",
      "Never use generalized Rashi summaries to delay medical care, financial due diligence, or personal responsibility.",
      "For weddings, relocations, or major family milestones, consult a qualified teacher or elder alongside your family's tradition.",
    ],
  },
  citations: [
    {
      text: "Brihat Parashara Hora Shastra, Chapter 4 (Rashi Swaroopa — Descriptions of the Signs)",
      reference: "Maharishi Parashara, foundational text of Parashari Jyotisha.",
    },
    {
      text: "Surya Siddhanta (Ecliptic Divisions & Sidereal Measure)",
      reference: "Translated by Rev. Ebenezer Burgess & William Dwight Whitney, Chapter 1 & Chapter 8.",
    },
    {
      text: "Shoonaya Sidereal Rashi Registry & Rashiphala Engine",
      reference: "Verified Lahiri (Chitra Paksha) model (`src/lib/jyotish/rashiphal-data.ts`).",
    },
  ],
  relatedSlugs: [
    "nakshatras-the-27-lunar-mansions-in-daily-life",
    "panchanga-tithi-vara-nakshatra-yoga-karana-explained",
    "rahu-kaal-and-choghadiya-astronomy-and-muhurta-science",
  ],
};
