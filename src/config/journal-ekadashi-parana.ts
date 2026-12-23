// ============================================================================
// Journal Essay: The Complete Ekadashi Parana Guide
// An In-depth Shastric, Astrometric, and Ritual Guide to Breaking the Ekadashi Fast
// ============================================================================

import type { JournalEssay } from "./journal";

export const ekadashiParanaEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-11-15T12:00:00.000Z",
  editorialReview: {
    reviewerName: "Shoonaya Editorial",
    reviewedAt: "2026-11-15T12:00:00.000Z",
    sourcesVerified: true,
  },
  slug: "the-complete-ekadashi-parana-guide-shastric-rules-and-timing",
  title: "The Complete Ekadashi Parana Guide: Exact Shastric Rules, Astronomical Windows, and Diaspora Timezones",
  subtitle: "Why Breaking the Fast is More Astronomically Rigorous Than the Fast Itself: Navigating Dwadashi, Harivasara, and Sunrise Across 40 Cities.",
  tradition: "Sanatan Dharma",
  traditionColor: "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "12 min read",
  author: "Shoonaya Editorial",
  authorRole: "Shoonaya editorial team",
  authorBio: "Written and edited by the Shoonaya team from the sources listed with this essay. It is not the work of a single named scholar.",
  publishedDate: "November 2026",
  emblem: "/relics/tulsi-leaf.png",
  excerpt: "Did you know that breaking your Ekadashi fast 10 minutes too early or during Harivasara goes against the rules of the vrat? We detail the exact astronomical rules of Parana and why diaspora calendars diverge.",
  keyTakeaways: [
    "Why the ending matters: The Dharmasindhu says the fast must be broken within Dwadashi, the twelfth tithi. It calls letting Dwadashi pass a great fault.",
    "The Three Golden Rules: (1) Parana must occur after local civil sunrise; (2) It must occur while Dwadashi tithi is still active; (3) It must strictly avoid Harivasara (the first 25% of Dwadashi tithi).",
    "The Harivasara Prohibition: The Dharmasindhu says that the first quarter of Dwadashi, called Harivasara, must pass before the fast is broken.",
    "The Dawn Dilemma (Kshaya and Vriddhi): The Dharmasindhu covers both cases. If no Dwadashi remains after sunrise, the fast is broken on Trayodashi. If Dwadashi runs past midday, many authorities say to break the fast within the first three muhurtas of the morning.",
    "Diaspora Calendar Divergence: Because tithis are astronomical angles relative to local horizon sunrise, the Ekadashi fasting day and Parana window in New York, London, or Sydney frequently fall on different civil dates than in India."
  ],
  sections: [
    {
      heading: "The Overlooked Climax: Why Parana Dictates the Vrat",
      paragraphs: [
        "In the spiritual life of a Vaishnava or devout Hindu, Ekadashi—the eleventh lunar day of each fortnight—is universally observed through fasting, prayer, and nocturnal wakefulness. Millions of devotees renounce grains, water, or cooked foods for twenty-four hours in devotion to Lord Vishnu.",
        "The rules for ending the fast are as careful as the rules for keeping it. The ending is called Parana. The Dharmasindhu, a digest of ritual rules by Kashinatha Upadhyaya, sets out when it may be done.",
        "Suppose someone keeps the strict Nirjala (waterless) fast. If they eat fifteen minutes before sunrise on Dwadashi, or ten minutes after Dwadashi ends, the rule has been broken. The Dharmasindhu calls letting Dwadashi pass a great fault (Mahadosha), and says the fast is to be broken within it. Parana is not merely an ordinary breakfast; it is a precision astronomical ritual."
      ]
    },
    {
      heading: "The Three Inviolable Shastric Rules of Parana",
      paragraphs: [
        "To break the fast correctly, the devotee must navigate the intersection of three distinct cosmic and terrestrial boundaries:",
        "1. Suryodaya (After Sunrise): Parana cannot occur during the darkness of the night preceding Dwadashi. It must occur strictly after the local astronomical sunrise has illuminated the Earth. Even if Dwadashi tithi is rapidly expiring at 5:30 AM, if the Sun has not breached the local horizon, one cannot eat.",
        "2. Dwadashi Vyapti (Within Dwadashi): The fast must be broken while the 12th lunar day (Dwadashi) is still reigning. If Dwadashi concludes and Trayodashi (the 13th tithi) begins, the Parana window has officially expired.",
        "3. Harivasara Varjanam (Avoiding Harivasara): Harivasara is the first quarter of Dwadashi. The Dharmasindhu says that when Dwadashi is long, this quarter should pass before the fast is broken."
      ],
      quote: {
        text: "Because letting Dwadashi pass is a great fault, the fast should be broken within Dwadashi.",
        source: "Dharmasindhu, Pariccheda 1",
        context: "Shoonaya's translation from the Sanskrit"
      },
    },
    {
      heading: "Navigating Irregular Astronomical Scenarios",
      paragraphs: [
        "The Moon does not move at a steady speed, so tithis do not fit neatly into 24-hour days. This produces unusual cases. The Dharmasindhu gives an answer for most of them:",
        "Scenario A: Dwadashi Ends Before Sunrise (Tithi Kshaya). If Dwadashi tithi terminates at 4:30 AM and sunrise is at 6:15 AM, Dwadashi is already gone when the sun rises. The Dharmasindhu says that when not even a moment of Dwadashi is left, the fast is broken on Trayodashi. In practice, wait for sunrise, do your morning prayers, and then eat.",
        "Scenario B: Dwadashi Extends Across Two Days (Tithi Vriddhi). If Dwadashi covers the whole of the next day, there is plenty of time. The fast should still be broken in the first three muhurtas of the morning, once Harivasara has passed. The Dharmasindhu gives this as the view of many authorities, and notes that some choose the afternoon.",
        "Scenario C: Harivasara Overlaps Sunrise. If Dwadashi begins late and its first quadrant (Harivasara) lasts until 8:45 AM, the devotee must wait until 8:46 AM to break the fast, even though sunrise occurred at 6:30 AM."
      ],
      quote: {
        text: "When Dwadashi is long, the fast should be broken after its first quarter, called Harivasara, has passed.",
        source: "Dharmasindhu, Pariccheda 1",
        context: "Shoonaya's translation from the Sanskrit"
      },
    },
    {
      heading: "Why Diaspora Ekadashi Dates Diverge from Indian Dates",
      paragraphs: [
        "One of the most persistent sources of anxiety for Hindu families living in North America, Europe, Africa, and Australasia is why their local temple calendars do not match their relatives' calendars in New Delhi, Varanasi, or Chennai.",
        "The reason lies in the intersection of local sunrise with the lunar elongation arc. A tithi is considered to govern an earthly day only if it is active at the exact moment of local sunrise (the Udaya Tithi principle). Furthermore, in the Vaishnava tradition, if Dashami (the 10th tithi) touches the dawn during Arunodaya (96 minutes before sunrise), that Ekadashi is deemed Viddha (contaminated) and the fast is pushed to the following day (Maha-Dwadashi).",
        "Because New York is 9.5 to 10.5 hours behind Indian Standard Time, and London is 4.5 to 5.5 hours behind, the exact astronomical instant when the Moon gains its 12-degree elongation relative to sunrise occurs at radically different points in the local day. A tithi that begins at 2:00 PM IST is 3:30 AM in New York; New York's sunrise catches that tithi from its inception, while India's sunrise of that same day missed it entirely.",
        "Following an Indian panchang in California or London is not merely inconvenient; it mathematically guarantees that you will observe Ekadashi on the wrong day and break your fast outside the canonical Parana window."
      ]
    },
    {
      heading: "Automating Your Parana Window With Shoonaya",
      paragraphs: [
        "Calculating when the first 25% of Dwadashi ends, factoring in local solar horizon depression, and computing exact civil minute windows for 40 global longitudes requires complex spherical trigonometry and ephemeris tables.",
        "The Shoonaya Sacred Calendar solves this completely. When you enable Ekadashi notifications in the Shoonaya App, our astronomical engine computes your local city's sunrise, tracks the exact minute Harivasara concludes, and sends you a gentle notification precisely when your canonical Parana window opens.",
        "You never have to guess, scan confusing paper almanacs, or risk breaking your sacred vrata at the incorrect cosmic hour."
      ]
    }
  ],
  practiceGuidance: {
    title: "The 5-Step Classical Parana Sequence",
    steps: [
      "Confirm your local Parana opening and closing times using your city coordinates in the Shoonaya App.",
      "Complete your morning snan (bath), apply your sampradaya tilaka, and perform morning deity worship and Gayatri or Mahamantra japa.",
      "Offer freshly prepared Sattvic food (Naivedyam) to Lord Vishnu or Sri Krishna, accompanied by fresh Tulsi leaves.",
      "Offer pranam to the deity, and if possible, feed a guest, a cow, or offer dakshina to a qualified teacher or charity.",
      "Break the fast by first taking Charanamrita (sanctified water from the Lord's lotus feet) with a sacred Tulsi leaf, followed by light Sattvic prasada such as fruit, boiled milk, or gentle rice-dal khichdi."
    ]
  },
  citations: [
    {
      text: "When to break the fast: within Dwadashi, after Harivasara, and what to do when no Dwadashi is left.",
      reference: "Kashinatha Upadhyaya, Dharmasindhu, Pariccheda 1 (Ekadashi and Parana)."
    },
    {
      text: "Spiritual fruits and cosmic mechanics of Ekadashi fasting and Dwadashi Parana.",
      reference: "Padma Purana, Uttara Khanda, Chapters on Ekadashi Mahatmya."
    },
    {
      text: "Positional astronomical determination of lunar-solar elongation and local civil sunrise.",
      reference: "Surya Siddhanta, Spashtadhikara (Calculation of True Planetary Longitudes)."
    }
  ],
  relatedSlugs: [
    "the-global-tithi-discrepancy-astronomy-and-timezones",
    "rhythm-of-sacred-time-panchang",
    "dietary-purity-and-the-science-of-fasting-ayurvedic-autophagy"
  ]
};

