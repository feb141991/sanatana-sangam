// ============================================================================
// Journal Essay: Karwa Chauth Moonrise Across Global Cities
// An Astrometric and Shastric Analysis of Chandrodaya Vyapini and Diaspora Timezones
// ============================================================================

import type { JournalEssay } from "./journal";

export const karwaChauthEssay: JournalEssay = {
  publicationStatus: "published",
  publishedAt: "2026-11-15T12:00:00.000Z",
  editorialReview: {
    reviewerName: "Shoonaya Editorial",
    reviewedAt: "2026-11-15T12:00:00.000Z",
    sourcesVerified: true,
  },
  slug: "karwa-chauth-moonrise-astronomy-and-global-cities",
  title: "Karwa Chauth Moonrise Across Global Cities: The Astronomical & Shastric Breakdown",
  subtitle: "Why Lunar Horizon Transit, Chandrodaya Vyapini Tithi, and Longitude Create Multi-Hour Fasting Differences Across Continents.",
  tradition: "Sanatan Dharma",
  traditionColor: "text-[var(--brand-primary-strong)] border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)]",
  readTime: "11 min read",
  author: "Shoonaya Editorial",
  authorRole: "Shoonaya editorial team",
  authorBio: "Written and edited by the Shoonaya team from the sources listed with this essay. It is not the work of a single named scholar.",
  publishedDate: "November 2026",
  emblem: "/relics/clay-kalash.png",
  excerpt: "Why do women in New York or London wait hours longer or celebrate on a different date than in New Delhi? We break down the mathematical intersection of the 4th lunar tithi with local moonrise.",
  keyTakeaways: [
    "The Chandrodaya Vyapini Principle: Unlike most Hindu festivals governed by sunrise (Udaya Tithi), Karwa Chauth is strictly governed by Chandrodaya Vyapini—the presence of Krishna Paksha Chaturthi at the exact instant of moonrise.",
    "Topocentric Moonrise vs. Geocentric Tables: The Moon's proximity to Earth creates substantial parallax. Local elevation, horizon obstruction, and atmospheric refraction can alter visible moonrise by 10 to 18 minutes compared to flat-earth calculations.",
    "The Diaspora Timezone Divide: Because Chaturthi begins and terminates at an instantaneous universal cosmic time, the lunar rise in London or San Francisco may encounter a completely different tithi phase than sunrise in India.",
    "The Sargi Window: Pre-dawn nourishment must be concluded strictly prior to local Brahma Muhurta and astronomical dawn (Usha Kaal), not arbitrarily at 5:00 AM.",
    "When Clouds Hide the Moon: Many families wait until the calculated moonrise time for their city has passed, then offer Arghya toward the moon. We have not found this in a classical text. It is family custom."
  ],
  sections: [
    {
      heading: "The Annual Diaspora Scramble: Waiting for the Moon",
      paragraphs: [
        "Every autumn, on the fourth day of the waning moon in the month of Kartika (or Ashvina under Purnimanta reckoning), hundreds of thousands of Hindu women across North America, the United Kingdom, Canada, and Australia observe the rigorous, waterless (Nirjala) fast of Karwa Chauth for the longevity and well-being of their spouses.",
        "As dusk falls, a predictable social scramble begins: phone calls, family video chats, and local WhatsApp groups buzz with conflicting questions: 'Has anyone seen the moon in Edison?' 'What time is moonrise in Wembley?' 'Why did our relatives in New Delhi already break their fast six hours ago?'",
        "Many families mistakenly assume that because India is the ancestral homeland of Sanatan Dharma, one can simply look up the moonrise time in New Delhi and adjust for the time difference, or break the fast once relatives in Punjab or Uttar Pradesh have sighted the moon. In the Shastras, this is a severe astronomical misunderstanding."
      ]
    },
    {
      heading: "The Shastric Rule: Chandrodaya Vyapini vs. Udaya Tithi",
      paragraphs: [
        "Most Hindu festivals—such as Diwali, Ram Navami, and Dussehra—are determined by the Udaya Tithi rule: the tithi prevailing when the sun rises over the eastern horizon governs the entire religious day.",
        "Karwa Chauth is different. It goes by Chandrodaya Vyapini, the tithi present at moonrise. The Dharmasindhu gives this rule for the vow of Sankashta Chaturthi, which also falls on the fourth tithi of the dark half. The Narada Purana describes a vow of the karaka, or water pot, on the same day of Kartika, with Arghya offered at moonrise.",
        "If Chaturthi tithi touches the moonrise time on Day 1, but expires before moonrise on Day 2, the vrata is kept on Day 1, even if Tritiya tithi was active at sunrise. Conversely, if Chaturthi does not touch moonrise on Day 1, the fast shifts to Day 2. The Moon rises at a different moment in each part of the world. So the date of Karwa Chauth can differ between India, Europe and the Americas."
      ],
      quote: {
        text: "Then, when the moon rises at night, she should offer arghya in the proper way and eat sweet food, to complete the vow.",
        source: "Narada Purana, Part 1, Chapter 113, Verse 47",
        context: "On the karaka vow of Kartika. Shoonaya's translation from the Sanskrit"
      },
    },
    {
      heading: "Astronomical Dynamics: Parallax, Refraction, and Local Horizon",
      paragraphs: [
        "Calculating the exact moment when the Moon rises over the horizon is mathematically far more complex than calculating sunrise. The Sun is 150 million kilometers away, making its light rays virtually parallel across the Earth's diameter. The Moon, however, is merely 384,400 kilometers distant.",
        "This proximity produces significant lunar parallax: an observer in New York sees the moon shifted against the celestial background stars compared to an observer in Mumbai. Furthermore, astronomical algorithms must account for atmospheric refraction—the bending of light rays as they pass through dense tropospheric layers, which causes the celestial body to appear above the horizon when it is still geometrically below it.",
        "In northern latitudes such as the United Kingdom (51°N) or Canada (43°N–53°N), the moon's celestial path crosses the horizon at an oblique angle during autumn. This creates multi-hour variations in moonrise across cities separated by only a few hundred miles. Static print calendars printed in India cannot possibly account for these local topocentric realities."
      ]
    },
    {
      heading: "The Overcast Sky Protocol: How to Break Fast When Clouds Block the Moon",
      paragraphs: [
        "One of the greatest points of distress for diaspora devotees living in rainy or foggy climates (such as Seattle, Vancouver, or London) is what to do when heavy overcast skies make physical optical sighting impossible.",
        "Many families follow a practical custom for this. Once the computed moonrise time has passed, the Arghya is offered toward the moon's direction even if clouds hide it. Shoonaya has not yet found this custom stated in a classical text we could check, so treat it as family practice and follow your elders or family priest.",
        "If the computed astronomical moonrise time has passed, the devotee does not need to starve late into the night waiting for a cloud parting that may never arrive. In that custom, face the direction of the moon's celestial azimuth (the East-Southeast sky), visualize the radiant soma-mandala of Chandra Deva, recite the sacred Somamantra, offer water through the sieve (Chhalni) with the clay Karwa, and respectfully conclude the fast."
      ],
    },
    {
      heading: "Automating Your Karwa Chauth Sighting with Shoonaya",
      paragraphs: [
        "To eliminate the annual guesswork, distress, and conflicting messages, the Shoonaya Sacred Calendar integrates live topocentric lunar tracking.",
        "By reading your exact GPS latitude, longitude, and elevation, the Shoonaya App calculates the exact minute of moonrise for your city, verifies the Chandrodaya Vyapini tithi status, and sends a gentle notification when the sacred Arghya window opens.",
        "Whether you are in New Delhi, Toronto, London, or Dallas, you can observe your sacred vow with unshakeable astronomical confidence."
      ]
    }
  ],
  practiceGuidance: {
    title: "The 5-Step Classical Karwa Chauth Observance",
    steps: [
      "Sargi (Pre-Dawn Nourishment): Partake of your blessed Sargi meal prepared by elders strictly before local Brahma Muhurta commences (at least 90 minutes before local sunrise).",
      "Sankalp: At sunrise, take sacred water in your right palm, face the east, and take the solemn resolve (Sankalp) for your spouse's health, protection, and long life.",
      "Karwa Chauth Vrat Katha: In the late afternoon (Pradosh Kaal), gather in clean festive attire (traditionally red, maroon, or yellow; avoiding black or white) to read and listen to the Veeravati Vrat Katha and rotate the traditional thalis.",
      "Astronomical Moonrise Preparation: Prepare the Puja Thali containing the clay Karwa (filled with water, milk, or coins), a burning diya, kumkum, rice grains (akshat), sweets, and the sacred Chhalni (sieve).",
      "Chandrodaya Arghya & Fast Conclusion: At the verified local moonrise time, view the Moon through the sieve, offer three libations of water (Arghya) while reciting 'Om Somaya Namaha', view your spouse through the sieve, accept water and sweets from their hands, and touch the feet of family elders for blessings."
    ]
  },
  citations: [
    {
      text: "The dark-half fourth tithi taken at moonrise, and the karaka vow of Kartika.",
      reference: "Kashinatha Upadhyaya, Dharmasindhu, Pariccheda 1 (Sankashta Chaturthi); Narada Purana, Part 1, Chapter 113, Verses 43–49."
    },
    {
      text: "Topocentric lunar horizon transit algorithms, parallax correction, and atmospheric refraction geometry.",
      reference: "Surya Siddhanta, Spashtadhikara and Chandragrahana Adhikara."
    },
    {
      text: "Pauranic origins of Karwa Chauth, Queen Veeravati's tapasya, and the protection of marital dharma.",
      reference: "Skanda Purana, Nagarakhanda."
    }
  ],
  relatedSlugs: [
    "the-global-tithi-discrepancy-astronomy-and-timezones",
    "the-sacred-science-of-brahma-muhurta-astronomy-and-awakening",
    "rhythm-of-sacred-time-panchang"
  ]
};
