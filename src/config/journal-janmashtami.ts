// ============================================================================
// Journal Essay: Sri Krishna Janmashtami
// An In-depth Shastric, Astrometric, and Theological Study of the Two-Day Split
// ============================================================================

import type { JournalEssay } from "./journal";

export const janmashtamiEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-11-15T12:00:00.000Z",
  editorialReview: {
    reviewerName: "Shoonaya Editorial",
    reviewedAt: "2026-11-15T12:00:00.000Z",
    sourcesVerified: true,
  },
  slug: "sri-krishna-janmashtami-ashtami-vs-rohini-nakshatra",
  title: "Sri Krishna Janmashtami: Ashtami Tithi vs. Rohini Nakshatra & The Smarta-Vaishnava Split",
  subtitle: "Why the Appearance of the Supreme Lord Frequently Spans Two Consecutive Dates, the Midnight Nishita Kaal Alignment, and the Rare Glory of Jayanti Yoga.",
  tradition: "Sanatan Dharma",
  traditionColor: "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "12 min read",
  author: "Shoonaya Editorial",
  authorRole: "Shoonaya editorial team",
  authorBio: "Written and edited by the Shoonaya team from the sources listed with this essay. It is not the work of a single named scholar.",
  publishedDate: "November 2026",
  emblem: "/relics/krishna-flute.png",
  excerpt: "Why is Krishna Janmashtami celebrated on two different days almost every single year? We break down the mathematical divergence between Smarta midnight Ashtami and Vaishnava Rohini rules.",
  keyTakeaways: [
    "The Dual Calendar Reality: Janmashtami often falls on two days in a row, because two traditions use different rules. Smartas follow digests such as the Dharmasindhu. Vaishnavas follow the manuals of their own sampradaya.",
    "The Smarta Rule (Nishita Vyapini): Smartas celebrate on the night when the 8th lunar day (Krishna Ashtami) is active at the midnight hour (Nishita Kaal), regardless of whether Saptami tithi was present at that morning's sunrise.",
    "The Vaishnava Injunction (Saptami-Viddha Avoidance): Vaishnavas strictly reject any Ashtami that is contaminated (Viddha) by touching Saptami at sunrise or during pre-dawn Arunodaya. They defer the observance to the following day when Ashtami is pure (Shuddha) or aligned with Rohini Nakshatra.",
    "The Sacred Jayanti Yoga: When the eighth tithi, the asterism of Rohini, the midnight hour, and a Monday or Wednesday coincide, it forms the supreme cosmic configuration known as Jayanti Yoga, celebrated across all traditions simultaneously.",
    "Fasting & Parana Timing: The fast is traditionally maintained without grains until midnight. However, while Smartas break their fast immediately following midnight worship and moonrise, Gaudiya and Sri Vaishnavas continue the fast until the following morning's sunrise (Navami Parana)."
  ],
  sections: [
    {
      heading: "The Biennial Confusion: 'Which Day is Janmashtami?'",
      paragraphs: [
        "In the month of Bhadrapada (or Shravana under certain regional calendars), the advent of Lord Sri Krishna—the Supreme Personality of Godhead, the teacher of the Bhagavad Gita, and the heart of Vrindavan—is celebrated with unmatched joy across temples and homes worldwide.",
        "Yet almost every year, a familiar confusion dominates temple flyers and community announcements: 'ISKCON is celebrating on Thursday, but the local community temple is celebrating on Wednesday!' Devotees wonder: Is one temple miscalculating? Is there a dispute among priests?",
        "In reality, both dates are completely correct according to their respective canonical traditions. The divergence is not an error; it is an ancient, deliberate theological distinction between Smarta (traditional householder) rules and Vaishnava (initiated devotional order) rules."
      ]
    },
    {
      heading: "The Smarta Rule: Nishita Kaal and Midnight Ashtami",
      paragraphs: [
        "For the Smarta tradition, the main question is whether Ashtami is present at the hour of the Lord’s birth. The Dharmasindhu, a digest of ritual rules, works through each case.",
        "The Srimad Bhagavatam records that Sri Krishna took birth in the pitch darkness of the midnight hour inside the prison of Kamsa in Mathura, while the 8th tithi of the dark fortnight reigned and storm clouds thundered.",
        "So the Smarta rule looks at Nishita Kaal, the eighth muhurta of the night, around midnight. If Ashtami is present at Nishita only on Wednesday night, Janmashtami is Wednesday, even if the tithi was not there at Wednesday’s sunrise. If it is present on both nights, or on neither, the Dharmasindhu gives the later day. Rohini Nakshatra can change the answer in some cases."
      ],
      quote: {
        text: "At midnight, when darkness had risen and Janardana was being born, Vishnu, who dwells in every heart, appeared from the divine Devaki like the full moon in the east.",
        source: "Bhagavata Purana, Canto 10, Chapter 3, Verse 8",
        context: "Shoonaya's translation from the Sanskrit"
      },
    },
    {
      heading: "The Vaishnava Mandate: Shuddha Tithi and Rohini Nakshatra",
      paragraphs: [
        "The Vaishnava traditions, among them the Gaudiya, Sri Vaishnava, Madhva and Nimbarka, follow a stricter rule. The manual most often named for it is the Hari Bhakti Vilasa. We have not yet read its chapter on Janmashtami, so what follows is the rule as these communities keep it.",
        "In this rule the fast is not kept on a day that is 'Viddha', or pierced by the tithi before. If Saptami (the 7th tithi) is still present at sunrise, or in the 96 minutes of Arunodaya before it, the whole day counts as Saptami-Viddha Ashtami. The fast then moves to the next day.",
        "Vaishnavas also give great weight to Rohini Nakshatra (the stars around Aldebaran), Krishna's birth star. If Ashtami is tainted by Saptami on Day 1, Vaishnavas move the celebration to Day 2, often called Sri Krishna Jayanti. They choose the day that is pure (Shuddha) and has Rohini, even if most of that day is Navami."
      ],
    },
    {
      heading: "The Cosmic Miracle: The Rare Jayanti Yoga",
      paragraphs: [
        "In certain years, the celestial clock achieves an exquisite, rare alignment where the debates between Smartas and Vaishnavas vanish completely. This configuration is known in the Puranas as Jayanti Yoga.",
        "Jayanti Yoga occurs when four celestial factors align simultaneously:",
        "1. Krishna Paksha Ashtami tithi is actively reigning.\n2. Rohini Nakshatra is concurrently active.\n3. The alignment intersects the exact midnight hour (Nishita Kaal).\n4. The day falls on a Monday or a Wednesday (the traditional day of Krishna's birth).",
        "The Agni Purana (183.2) says that one who fasts on this Ashtami, joined with Rohini at midnight, is freed from the sins of seven births."
      ]
    },
    {
      heading: "Automating Your Janmashtami Observance with Shoonaya",
      paragraphs: [
        "Because determining whether your city's sunrise touches Saptami, computing the exact midnight Nishita Kaal for your longitude, and tracking the entrance of Rohini Nakshatra requires advanced ephemeris mathematics, devotees often feel bewildered by conflicting social media posts.",
        "The Shoonaya App resolves this permanently. In your profile settings, simply select your spiritual tradition (Smarta, Gaudiya/ISKCON, Sri Vaishnava, or General Hindu).",
        "The Shoonaya Sacred Calendar then displays your exact canonical date, midnight Nishita puja window, and sunrise/moonrise parana times calibrated specifically to your city's local horizon.",
        "Celebrate the birth of the butter-thief of Vrindavan with complete theological and astronomical clarity."
      ]
    }
  ],
  practiceGuidance: {
    title: "The Classical Janmashtami Sadhana Protocol",
    steps: [
      "Select Your Tradition in Shoonaya: Check whether your local temple follows Smarta midnight timing or Vaishnava Shuddha/Rohini timing in the Shoonaya App.",
      "The Day-Long Nirjala / Phalahar Fast: Abstain from all grains, beans, and heavy foods from sunrise through midnight, engaging the mind in reading the 10th Canto of Srimad Bhagavatam (Krishna's birth and Vrindavan pastimes).",
      "Panchamrita Abhisheka: At the onset of Nishita Kaal (around midnight), bathe the deity of Bal Gopal (baby Krishna) with five sacred substances: milk, curd, ghee, honey, and sugar water, accompanied by the blowing of the conch (Shankha) and bell ringing.",
      "Maha Aarti & Makhan Bhog: Offer freshly churned butter (Makhan) mixed with rock sugar (Mishri), Tulsi leaves, and seasonal fruits to the Lord, singing the blissful Mahamantra ('Hare Krishna Hare Krishna Krishna Krishna Hare Hare...').",
      "Parana: Smartas conclude the fast after midnight moonrise and puja with sanctified Charanamrita and light phalahar, while strict Vaishnavas maintain the fast until the following morning's sunrise after completing the Navami morning puja."
    ]
  },
  citations: [
    {
      text: "The Smarta calculation rules for Nishita Vyapini Ashtami and midnight birth worship.",
      reference: "Kashinatha Upadhyaya, Dharmasindhu, Pariccheda 2 (Janmashtami)."
    },
    {
      text: "The Vaishnava injunction against Saptami-Viddha Ashtami and the prioritization of Rohini Nakshatra.",
      reference: "Practice of the Vaishnava sampradayas. The Hari Bhakti Vilasa is the manual usually named; its Janmashtami chapter has not yet been read for this essay."
    },
    {
      text: "The scriptural narrative of Sri Krishna's divine advent in the prison house of Mathura.",
      reference: "Srimad Bhagavatam, Canto 10, Chapter 3 (Birth of Lord Krishna)."
    },
    {
      text: "The definition and supreme spiritual merits of Jayanti Yoga.",
      reference: "Bhavishya Purana, Uttara Parva; Agni Purana, Chapter 183."
    }
  ],
  relatedSlugs: [
    "the-global-tithi-discrepancy-astronomy-and-timezones",
    "the-complete-ekadashi-parana-guide-shastric-rules-and-timing",
    "alchemy-of-the-name-japa"
  ]
};
