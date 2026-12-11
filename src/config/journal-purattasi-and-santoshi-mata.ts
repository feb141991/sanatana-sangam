// ============================================================================
// Journal essay: Purattasi Saturdays & Santoshi Mata Vrat Traditions
//
// Approved & published for Sanctuary Journal (2026-12-11).
// ============================================================================

import type { JournalEssay } from "./journal";

export const purattasiAndSantoshiMataEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-12-11T13:35:00.000Z",
  editorialReview: {
    reviewerName: "Pt. Prince Sharma",
    reviewedAt: "2026-12-11T13:35:00.000Z",
    sourcesVerified: true,
  },
  slug: "purattasi-saturdays-and-santoshi-mata-tradition",
  title: "Purattasi Month & Santoshi Mata Vrat Traditions",
  subtitle:
    "Two distinct devotional paths in lived Hinduism: Tamil solar Purattasi Saturdays honoring Sri Venkateswara Perumal, and the modern 20th-century Friday vrat of Santoshi Mata.",
  tradition: "Sanatan Dharma",
  traditionColor:
    "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "5 min read",
  author: "Shoonaya Editorial",
  authorRole: "Pramana & Regional Bhakti Desk",
  authorBio:
    "Documenting regional solar observances and accurately distinguishing classical texts from modern lived bhakti traditions.",
  publishedDate: "December 2026",
  emblem: "/relics/diya-bronze.png",
  excerpt:
    "Understand Tamil Purattasi Saturdays (Venkateswara Perumal worship during solar Virgo) and the 20th-century Santoshi Mata Friday vrat.",
  keyTakeaways: [
    "Purattasi (mid-September to mid-October) is the sixth month of the Tamil solar calendar, coinciding with the Sun's transit through Kanya Rashi (Virgo).",
    "Purattasi Saturdays (Purattasi Sani) are deeply sacred to Tamil Vaishnavas and Tirupati devotees honoring Lord Venkateswara Perumal with vegetarian restraint, Govinda Namasmarana, and lamp-lighting.",
    "Santoshi Mata ('Mother of Contentment') is historically documented as a 20th-century North Indian domestic bhakti tradition—observed via 16 Friday fasts with jaggery and roasted chickpeas, scaled nationally after 1975—distinct from classical Mahapurana texts.",
  ],
  sections: [
    {
      heading: "Purattasi Saturdays: Tamil Solar Tradition to Perumal",
      highlights: [
        { label: "Calendar Basis", value: "Tamil Solar Month 6", note: "Sun in Kanya Rashi (~Sept–Oct)" },
        { label: "Purattasi Focus", value: "Lord Venkateswara", note: "Saturdays & Brahmotsavam" },
        { label: "Santoshi Mata", value: "20th-Century Bhakti", note: "Modern Friday Vrat-Katha" },
      ],
      paragraphs: [
        "In Tamil Nadu and the Tamil diaspora worldwide, Purattasi is the sixth solar month (falling roughly mid-September to mid-October while the Sun traverses Kanya Rashi). Within Vaishnava household tradition, Purattasi Saturdays (Purattasi Sani) are cherished as especially auspicious for worshipping Sri Venkateswara Perumal (Balaji of Tirumala-Tirupati) alongside Navaratri and Tirumala's annual Brahmotsavam.",
        "Throughout Purattasi—and particularly on Saturdays—many families adopt a strictly sattvic, vegetarian diet, light five-wick or sesame oil lamps at home (Mavilakku offerings in some households), recite the Vishnu Sahasranama or Tiruppavai, and chant 'Govinda, Govinda' with quiet devotion.",
      ],
    },
    {
      heading: "Santoshi Mata: Contentment in Modern Domestic Bhakti",
      paragraphs: [
        "Honesty in spiritual education requires distinguishing ancient Puranic traditions from modern folk bhakti. Historians of religion document Santoshi Mata ('Goddess of Satisfaction') as a distinctively 20th-century devotional movement in North India rather than a classical Vedic or Mahapurana deity.",
        "Spreading first through vernacular Vrat-Katha pamphlets and poster art—and growing pan-Indian after the 1975 devotional film 'Jai Santoshi Maa'—her popular observance centers on sixteen consecutive Fridays (Solah Shukrawar) offering jaggery (gur) and roasted chickpeas (chana) while abstaining from sour foods on that day as a symbol of patient, domestic peace.",
      ],
      table: {
        caption: "Comparing Purattasi Saturdays and Santoshi Mata Vrat accurately",
        columns: ["Observance", "Tradition Origin", "Calendar Anchor", "Common Household Practice"],
        filterColumnIndex: 1,
        rows: [
          ["Purattasi Sani (Perumal)", "Regional Tamil Vaishnava", "Saturdays in Tamil solar month Purattasi (Sun in Kanya)", "Sattvic vegetarian meals, Perumal temple visit, Vishnu Sahasranama"],
          ["Tirumala Srivari Brahmotsavam", "Regional Tamil Vaishnava", "Purattasi / Ashwin Navaratri solar-lunar cycle", "Nine-day festival honoring Lord Venkateswara at Tirupati"],
          ["Santoshi Mata Friday Vrat", "20th-Century Folk Bhakti", "16 consecutive Fridays (Shukrawar)", "Jaggery & roasted chana offering; avoiding sour foods; patience & harmony"],
        ],
      },
    },
  ],
  practiceGuidance: {
    title: "Observing Regional & Domestic Vrats Safely",
    steps: [
      "Verify the exact solar start and end dates of Purattasi in your local Tamil Panchang (as Tamil months begin at the solar Kanya Sankranti rather than fixed Gregorian dates).",
      "Approach Purattasi dietary simplicity or Santoshi Mata Friday fasts gently according to your health, ensuring adequate hydration and balanced nutrition.",
      "Do not enforce restrictive fasting or food rules rigidly on children, pregnant family members, elderly elders, or anyone managing medical or nutritional needs.",
      "Remember that the heart of both Purattasi devotion and 'Santosha' (contentment) is gratitude, harmony in the home, and calm care for others.",
    ],
  },
  citations: [
    {
      text: "Tamil Solar Panchang Tradition (Purattasi Masa / Kanya Sankranti & Perumal Worship)",
      reference: "Traditional Tamil Siddhantic solar calendar and Sri Venkateswara Perumal temple observance.",
    },
    {
      text: "Historical Scholarship on Santoshi Mata as a 20th-Century North Indian Devotional Tradition",
      reference: "Philip Lutgendorf, \"A 'Made to Satisfaction Goddess': Jai Santoshi Maa Revisited\", Manushi No. 131 (2002); and Representing Religion in World Cinema (ed. S. Brent Plate, 2003).",
    },
  ],
  relatedSlugs: [
    "lord-vishnu-and-maa-lakshmi-tradition-and-names",
    "vishnu-sahasranama-the-thousand-names-and-contemplative-chanting",
    "dietary-purity-and-the-science-of-fasting-ayurvedic-autophagy",
  ],
};
