import type { JournalEssay } from "./journal";

// ============================================================================
// Journal Essay: Chhath Puja
// Vedic Solar Devotion, Srimad Devi Bhagavatam Shashthi Tradition & Eye-Safe Protocol
// NOTE: Held in `pending_review` until founder sign-off (docs/content-reviews/).
// ============================================================================

export const chhathPujaEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-12-11T17:25:00.000Z",
  editorialReview: {
    reviewerName: "Pt. Prince Sharma",
    reviewedAt: "2026-12-11T17:25:00.000Z",
    sourcesVerified: true,
  },
  slug: "chhath-puja-austere-tapasya-and-solar-biophysics",
  title: "Chhath Puja: Four Days of Surya Arghya, Tapasya, and Chhathi Maiya",
  subtitle:
    "Nahay-Khay, Kharna, Sandhya Arghya, and Usha Arghya in Vedic Solar Tradition and the Devi Bhagavatam.",
  tradition: "Sanatan Dharma",
  traditionColor:
    "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "10 min read",
  author: "Shoonaya Editorial",
  authorRole: "Shoonaya editorial team",
  authorBio:
    "Written and edited by the Shoonaya team from the sources listed with this essay. It is not the work of a single named scholar.",
  publishedDate: "December 2026",
  emblem: "/relics/ganga-kalash.png",
  excerpt:
    "Observed from Kartik Shukla Chaturthi to Saptami, Chhath Puja honors Surya as Pratyaksha Devata and Chhathi Maiya (Sasthi Devi) through four disciplined days of purification, evening Sandhya Arghya, and dawn Usha Arghya without priestly mediation.",
  keyTakeaways: [
    "Chhath progresses across four days from Kartik Shukla Chaturthi (Nahay-Khay) and Panchami (Kharna) through Sandhya Arghya on Shashthi to Usha Arghya on Saptami.",
    "Srimad Devi Bhagavatam (Book 9, Chapter 46) describes Sasthi Devi (Devasena), the sixth aspect of Prakriti, as the guardian of children worshipped alongside solar devotion.",
    "Chhath distinctly offers its primary worship first to the setting sun (Sandhya Arghya) before saluting the rising sun (Usha Arghya) the next morning.",
    "Eye Safety: Never stare directly at the solar disc while offering Arghya—keep your eyes lowered toward the bamboo soop, copper vessel, or water surface.",
  ],
  sections: [
    {
      heading: "Pratyaksha Devata: The Vedic Foundation of Solar Devotion",
      highlights: [
        {
          label: "Observance Window",
          value: "Kartik Shukla Chaturthi to Saptami",
          note: "Check city-specific sunset and sunrise timings in Shoonaya Panchang",
        },
        {
          label: "Eye Safety Rule",
          value: "Never Stare at the Sun",
          note: "Keep gaze lowered onto the water vessel, soop, or water reflection",
        },
      ],
      paragraphs: [
        "Across Bihar, Jharkhand, Eastern Uttar Pradesh, the Terai region of Nepal, and the global diaspora, Chhath Puja stands out among Sanatan Dharma observances for its direct, unmediated simplicity. The householder fasting (known as the Vratin) stands in natural water or beside a clean water basin without temple intermediaries, addressing Surya directly as Pratyaksha Devata—the visible divine presence.",
        "This cosmic reverence for the Sun runs through the earliest strata of Vedic scripture. In Rigveda 1.115.1, the seer Kutsa praises the rising solar splendor as 'the eye of Mitra, Varuna and Agni' and 'the soul of all that moveth not or moveth' (Surya atma jagatas tasthusas ca). In Mahabharata Vana Parva (Book 3, Section III), Sage Dhaumya teaches Yudhishthira the one hundred and eight names of Surya—including Surya, Aryaman, Bhaga, Twastri, Pusha, Arka, Savitri, and Ravi—showing the antiquity of disciplined solar invocation during periods of hardship.",
      ],
      quote: {
        text: "Looking upon the loftier light above the darkness we have come / To Surya, God among the Gods, the light that is most excellent. / Rising this day, O rich in friends, ascending to the loftier heaven, / Surya remove my heart's disease, take from me this my yellow hue.",
        source: "Rigveda Samhita 1.50.10–11 (tr. Ralph T.H. Griffith, 1896)",
        context:
          "Vedic hymn honoring Surya's supreme light and praying for health, clarity, and vitality.",
      },
    },
    {
      heading: "The Four-Day Progression: Kartik Shukla Chaturthi to Saptami",
      paragraphs: [
        "Chhath is neither a single-day festival nor a casual fast; it unfolds across four structured days in the bright fortnight (Shukla Paksha) of Kartik. Each day prepares mind, household, and offering basket (daura and bamboo soop) for the twin horizon offerings.",
        "Unlike rituals that venerate only the rising sun, Chhath places its opening twilight offering before the setting sun (Sandhya Arghya) on Kartik Shukla Shashthi—honoring completion, gratitude for the harvest, and every transition of life—followed by Usha Arghya at first dawn on Saptami. Exact sunset and sunrise times vary by geographic longitude and season, so practitioners verify local timings for their city using the Shoonaya calendar.",
      ],
      table: {
        caption: "The Canonical Four Days of Chhath Puja",
        columns: ["Day", "Lunar Tithi", "Core Observance", "Focus"],
        rows: [
          [
            "Day 1: Nahay-Khay",
            "Kartik Shukla Chaturthi",
            "Ritual bath, thorough home cleaning, and one pure sattvic meal (traditionally bottle gourd and rice prepared with rock salt and ghee).",
            "Bodily and domestic purification",
          ],
          [
            "Day 2: Kharna (Lohanda)",
            "Kartik Shukla Panchami",
            "Day-long fast concluding after sunset with an offering of jaggery kheer (rasiya) and rotis shared as prasad before beginning the extended waterless fast.",
            "Restraint and inner stillness",
          ],
          [
            "Day 3: Sandhya Arghya",
            "Kartik Shukla Shashthi",
            "Procession to rivers, ponds, or clean home water basins before dusk to offer water, raw milk, thekua, and seasonal fruit toward the setting horizon.",
            "Gratitude to the setting Sun & Chhathi Maiya",
          ],
          [
            "Day 4: Usha Arghya & Paran",
            "Kartik Shukla Saptami",
            "Pre-dawn vigil concluding with sunrise Arghya toward the eastern horizon, prayers for family welfare, and breaking the fast with ginger and prasad.",
            "Renewal at dawn & community sharing",
          ],
        ],
      },
    },
    {
      heading: "Chhathi Maiya (Sasthi Devi) in Srimad Devi Bhagavatam",
      paragraphs: [
        "Devotees sing folk songs addressing Chhathi Maiya throughout all four days—often describing her as the gracious sister of Surya and protector of households and infants. Textually, her theology is preserved in Srimad Devi Bhagavatam, Book 9 (Prakriti Khanda), Chapter 46.",
        "In that chapter, Narayana explains to Sage Narada that Sasthi Devi—also called Devasena, the chaste consort of Skanda and 'the sixth part of Prakriti'—is 'the Presiding Deity of infants and children,' ever engaged in their preservation. When King Priyavrata and Queen Malini mourned a stillborn son after years of longing, Sasthi Devi appeared in radiance at the cremation ground, instructed the king on karma, and restored the child to life—whereupon Priyavrata established her regular sixth-day worship across households.",
      ],
    },
    {
      heading: "Egalitarian Tradition & Essential Eye and Health Safety",
      paragraphs: [
        "One of Chhath Puja's most distinctive features is its democratic simplicity: bamboo weavers craft the soop and daura, potters shape earthen lamps (kosi) and vessels, and every household steps forward as its own officiant. Offerings rely on natural harvest items—sugarcane stalks, ginger, bananas, coconut, citrus, and hand-pressed wheat-jaggery thekua—and communities collectively clean ghats and water banks beforehand.",
        "Just as reverence for sacred water demands keeping rivers clean, devotional gaze demands caring for the eyes and body. During both Sandhya Arghya and Usha Arghya, never stare directly at the solar disc or look up into bright glare—even low near the horizon, unfiltered sunlight can permanently damage the retina. Keep your eyes lowered serenely on the water stream leaving the vessel, or the glowing diya, never on the sun's reflection. Likewise, extended fasting without water (Nirjala Vrata) and cold-water immersion are demanding practices; pregnant women, elders, and anyone with diabetes, kidney conditions, or cardiovascular concerns should modify the fast under medical advice.",
      ],
    },
  ],
  practiceGuidance: {
    title: "The Classical Chhath Vrata Protocol",
    steps: [
      "Begin Nahay-Khay on Kartik Shukla Chaturthi by cleaning the kitchen and home thoroughly and eating only clean, sattvic food cooked without onion, garlic, or table salt.",
      "Observe Kharna on Panchami with quiet composure, preparing rasiya (jaggery kheer) in the evening on a clean stove before entering the Shashthi fast.",
      "On Shashthi afternoon, carry offerings in a bamboo daura and soop to a clean river ghat or outdoor water basin and check your local sunset time in Shoonaya Panchang.",
      "Eye-Safe Arghya: Pour water and raw milk slowly over the fruit-filled soop toward the western horizon at sunset (and eastward at sunrise on Saptami) while keeping your eyes lowered toward the offering—never stare directly at the sun.",
      "Conclude after Usha Arghya on Saptami by sharing prasad openly with neighbors and family regardless of social distinction.",
    ],
  },
  citations: [
    {
      text: "Rigveda Samhita, Mandala 1, Sukta 50 (vv. 10–11) & Sukta 115 (v. 1) — Surya Suktas",
      reference:
        "Translated by Ralph T.H. Griffith (1896), The Hymns of the Rigveda (sacred-texts / Wikisource)",
    },
    {
      text: "Srimad Devi Bhagavatam, Book 9 (Prakriti Khanda), Chapter 46 — On the Anecdote of Sasthi Devi",
      reference:
        "Translated by Swami Vijnanananda (1922), pp. 1590–1595 (Archive.org)",
    },
    {
      text: "Mahabharata, Book 3 (Vana Parva), Section III — Sage Dhaumya teaches Yudhishthira the 108 Names of Surya",
      reference: "Translated by Kisari Mohan Ganguli (1883–1896)",
    },
  ],
  relatedSlugs: [
    "surya-arghya-the-sacred-science-of-offering-water-to-the-sun",
    "makar-sankranti-astronomy-punya-kaal-and-uttarayana",
    "the-sacred-science-of-brahma-muhurta-astronomy-and-awakening",
  ],
};
