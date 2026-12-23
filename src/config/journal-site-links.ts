// Links between journal essays and the public pages they explain: festival
// dates by city, vrat guides, Ekadashi pages, the Panchang and Kumbh 2027.
// Every target here must be a page the sitemap lists; journal-site-links.test.ts
// checks that, so a renamed or removed page fails the test instead of linking
// to a 404.

export type JournalSiteLink = { label: string; href: string };

type EssaySiteTargets = {
  /** Festival slugs with /festivals/<slug>/<city> pages. */
  festivals?: string[];
  /** Vrat ids with /vrat/<id> pages. */
  vrats?: string[];
  /** Festival slugs with /festival/<slug> pages. */
  festivalPages?: string[];
  /** Other public pages. */
  pages?: JournalSiteLink[];
};

export const FESTIVAL_LINK_CITIES = [
  { slug: "london", name: "London" },
  { slug: "new-york", name: "New York" },
  { slug: "san-francisco", name: "San Francisco" },
  { slug: "toronto", name: "Toronto" },
  { slug: "sydney", name: "Sydney" },
  { slug: "singapore", name: "Singapore" },
  { slug: "dubai", name: "Dubai" },
  { slug: "delhi", name: "Delhi" },
  { slug: "mumbai", name: "Mumbai" },
  { slug: "bengaluru", name: "Bengaluru" },
] as const;

export const FESTIVAL_NAMES: Record<string, string> = {
  diwali: "Diwali",
  dhanteras: "Dhanteras",
  "maha-shivaratri": "Maha Shivaratri",
  "krishna-janmashtami": "Krishna Janmashtami",
  "ganesh-chaturthi": "Ganesh Chaturthi",
  "karva-chauth": "Karva Chauth",
  "chhath-puja": "Chhath Puja",
  "hanuman-jayanti": "Hanuman Jayanti",
  "makar-sankranti": "Makar Sankranti",
  "navratri-begins": "Sharad Navratri",
  "chaitra-navratri-begins": "Chaitra Navratri",
  "gita-jayanti": "Gita Jayanti",
  "nirjala-ekadashi": "Nirjala Ekadashi",
  "vaikunta-ekadashi": "Vaikunta Ekadashi",
  baisakhi: "Vaisakhi",
  "guru-nanak-gurpurab": "Guru Nanak Gurpurab",
  "bandhi-chhor-divas": "Bandhi Chhor Divas",
  "vesak-buddha-purnima": "Vesak (Buddha Purnima)",
  "asalha-puja": "Asalha Puja",
  "mahavir-jayanti": "Mahavir Jayanti",
};

const VRAT_NAMES: Record<string, string> = {
  ekadashi: "Ekadashi vrat guide",
  pradosh: "Pradosh vrat guide",
  shivaratri: "Shivaratri vrat guide",
  chaturthi: "Chaturthi vrat guide",
  "sankashti-chaturthi": "Sankashti Chaturthi vrat guide",
  amavasya: "Amavasya guide",
  purnima: "Purnima guide",
  puranmashi: "Puranmashi Sikh observance guide",
  uposatha: "Uposatha Buddhist observance guide",
};

const PANCHANG: JournalSiteLink = { label: "Today's Panchang", href: "/panchang/today" };
const HINDU_TRADITION: JournalSiteLink = { label: "Hindu Tradition Overview", href: "/traditions/hindu" };
const SIKH_TRADITION: JournalSiteLink = { label: "Sikh Path Overview", href: "/traditions/sikh" };
const JAIN_TRADITION: JournalSiteLink = { label: "Jain Path Overview", href: "/traditions/jain" };
const BUDDHIST_TRADITION: JournalSiteLink = { label: "Buddhist Path Overview", href: "/traditions/buddhist" };
const BHAKTI_LIBRARY: JournalSiteLink = { label: "Bhakti Stotram & Katha Library", href: "/bhakti" };
const PATHSHALA: JournalSiteLink = { label: "Pathshala Scripture Courses", href: "/pathshala" };

const ESSAY_SITE_TARGETS: Record<string, EssaySiteTargets> = {
  "the-complete-ekadashi-parana-guide-shastric-rules-and-timing": {
    festivals: ["nirjala-ekadashi", "vaikunta-ekadashi"],
    vrats: ["ekadashi"],
    festivalPages: ["ekadashi"],
  },
  "dietary-purity-and-the-science-of-fasting-ayurvedic-autophagy": { vrats: ["ekadashi"] },
  "tulsi-seva-shastric-rules-for-watering-and-plucking": { vrats: ["ekadashi"] },
  "karwa-chauth-moonrise-astronomy-and-global-cities": { festivals: ["karva-chauth"] },
  "makar-sankranti-astronomy-punya-kaal-and-uttarayana": { festivals: ["makar-sankranti"] },
  "maha-shivratri-nishita-kaal-and-four-pahar-puja": {
    festivals: ["maha-shivaratri"],
    vrats: ["shivaratri"],
  },
  "pradosh-vrat-twilight-window-and-shani-pradosham": { vrats: ["pradosh"] },
  "navratri-ghatasthapana-muhurta-and-nine-devi-forms": {
    festivals: ["navratri-begins", "chaitra-navratri-begins"],
  },
  "diwali-lakshmi-puja-sthira-lagna-and-dhanteras-astronomy": { festivals: ["diwali", "dhanteras"] },
  "sri-krishna-janmashtami-ashtami-vs-rohini-nakshatra": { festivals: ["krishna-janmashtami"] },
  "ganesh-chaturthi-madhyahna-sthapana-and-chandra-darshan-dosha": {
    festivals: ["ganesh-chaturthi"],
    vrats: ["chaturthi"],
  },
  "hanuman-chalisa-meaning-meter-and-astrological-protection": { festivals: ["hanuman-jayanti"] },
  "amavasya-vs-purnima-navigating-lunar-polarities-and-consciousness": {
    vrats: ["amavasya", "purnima"],
  },
  "pitru-paksha-and-mahalaya-ancestral-tarpan-science": { vrats: ["amavasya"], pages: [PANCHANG] },
  "rhythm-of-sacred-time-panchang": { pages: [PANCHANG] },
  "the-global-tithi-discrepancy-astronomy-and-timezones": { pages: [PANCHANG] },
  "rahu-kaal-and-choghadiya-astronomy-and-muhurta-science": { pages: [PANCHANG] },
  "the-sacred-science-of-brahma-muhurta-astronomy-and-awakening": { pages: [PANCHANG] },
  "sandhyavandanam-cosmic-science-of-trisandhya-and-solar-meditation": { pages: [PANCHANG] },
  "2027-hindu-sikh-jain-festival-calendar-verified-dates": {
    festivals: ["holi", "ganesh-chaturthi", "karva-chauth", "guru-purnima"],
    pages: [PANCHANG],
  },
  "diwali-2027-dates-dhanteras-lakshmi-puja-bhai-dooj": { festivals: ["diwali", "dhanteras", "bandhi-chhor-divas"] },
  "ekadashi-dates-2027-complete-calendar-and-parana": { festivals: ["nirjala-ekadashi"], vrats: ["ekadashi"] },
  "purnima-and-amavasya-dates-2027-lunar-calendar": { vrats: ["purnima", "amavasya"] },
  "pradosh-vrat-dates-2027-shani-and-som-pradosham": { vrats: ["pradosh"] },
  "navratri-2027-dates-chaitra-and-sharad-sadhana": { festivals: ["navratri-begins", "chaitra-navratri-begins"] },
  "maha-shivaratri-2027-date-nishita-kaal-kumbh-snan": { festivals: ["maha-shivaratri"], vrats: ["shivaratri"] },
  "chaturmasya-2027-devshayani-to-devutthana-guide": { vrats: ["ekadashi"] },
  "sikh-gurpurab-and-khalsa-calendar-2027": {
    festivals: ["guru-nanak-gurpurab", "baisakhi", "bandhi-chhor-divas"],
    pages: [SIKH_TRADITION],
  },
  "jain-sacred-calendar-2027-mahavir-jayanti-paryushana": {
    festivals: ["mahavir-jayanti"],
    pages: [JAIN_TRADITION],
  },
  "kumbh-2027-haridwar-nashik-official-dates": {
    pages: [{ label: "Kumbh 2027 countdown and bathing days", href: "/kumbh-2027" }],
  },
  "hindu-gods-trimurti-and-thirty-three-devatas": {
    pages: [HINDU_TRADITION, BHAKTI_LIBRARY],
  },
  "what-is-hinduism-dharma-karma-samsara-moksha": {
    pages: [HINDU_TRADITION, PATHSHALA],
  },
  "durga-mata-saptashati-path-and-32-names": {
    festivals: ["navratri-begins", "chaitra-navratri-begins"],
    pages: [BHAKTI_LIBRARY],
  },
  "hanuman-ji-twelve-names-and-chiranjeevi-tradition": {
    festivals: ["hanuman-jayanti"],
    pages: [BHAKTI_LIBRARY],
  },
  "what-is-rashi-vedic-moon-sign-and-nakshatra": {
    pages: [
      { label: "Daily Rashiphala", href: "/rashiphala" },
      { label: "Janma Kundali Birth Chart", href: "/kundali" },
      PANCHANG,
    ],
  },
  "lord-vishnu-and-maa-lakshmi-tradition-and-names": {
    festivals: ["vaikunta-ekadashi"],
    vrats: ["ekadashi", "purnima"],
  },
  "lord-shiva-meaning-iconography-and-108-names": {
    festivals: ["maha-shivaratri"],
    vrats: ["shivaratri", "pradosh"],
  },
  "shri-krishna-bhagavata-leela-and-gita-teaching": {
    festivals: ["krishna-janmashtami", "gita-jayanti"],
    pages: [PATHSHALA],
  },
  "sri-suktam-in-rigveda-meaning-and-verses": {
    festivals: ["dhanteras"],
    pages: [BHAKTI_LIBRARY],
  },
  "lord-ganesha-prathama-pujya-and-atharvashirsha": {
    festivals: ["ganesh-chaturthi"],
    vrats: ["chaturthi", "sankashti-chaturthi"],
  },
  "navadurga-nine-forms-shailaputri-to-maha-navami": {
    festivals: ["navratri-begins", "chaitra-navratri-begins"],
    pages: [HINDU_TRADITION],
  },
  "lord-jagannath-puri-daru-brahma-and-rath-yatra": {
    vrats: ["ekadashi"],
    pages: [{ label: "Tirtha Sacred Places Map", href: "/tirtha-map" }],
  },
  "vishwakarma-puja-kanya-sankranti-and-vedic-hymn": {
    pages: [PANCHANG, HINDU_TRADITION],
  },
  "purattasi-saturdays-and-santoshi-mata-tradition": {
    vrats: ["ekadashi", "purnima"],
    pages: [PANCHANG],
  },
  "what-is-sikhism-ik-onkar-ten-gurus-and-three-pillars": {
    festivals: ["guru-nanak-gurpurab"],
    vrats: ["puranmashi"],
    pages: [SIKH_TRADITION, PATHSHALA],
  },
  "guru-granth-sahib-compilation-banis-and-eternal-guru": {
    festivals: ["guru-nanak-gurpurab"],
    pages: [SIKH_TRADITION, { label: "Sri Guru Granth Sahib Pathshala", href: "/pathshala/guru-granth-intro" }],
  },
  "vaisakhi-khalsa-panth-and-five-kakaars": {
    festivals: ["baisakhi"],
    pages: [
      SIKH_TRADITION,
      { label: "Sri Guru Gobind Singh Ji Gurpurab", href: "/festival/guru-gobind-singh-gurpurab" },
    ],
  },
  "sukhmani-sahib-waheguru-simran-and-nam-japo": {
    vrats: ["puranmashi"],
    pages: [SIKH_TRADITION, { label: "Sukhmani Sahib in Pathshala", href: "/pathshala/sukhmani-sahib-peace" }],
  },
  "what-is-jainism-tirthankaras-ratnatraya-and-moksha": {
    festivals: ["mahavir-jayanti"],
    pages: [JAIN_TRADITION, PATHSHALA],
  },
  "paryushana-and-das-lakshan-parva-samvatsari": {
    pages: [
      JAIN_TRADITION,
      { label: "Paryushana Parva observance guide", href: "/festival/paryushana-parva-begins" },
      { label: "Samvatsari forgiveness guide", href: "/festival/samvatsari-paryushana-ends" },
    ],
  },
  "five-mahavratas-and-seven-tattvas-jain-philosophy": {
    festivals: ["mahavir-jayanti"],
    pages: [JAIN_TRADITION, { label: "Tattvartha Sutra in Pathshala", href: "/pathshala/tattvartha-sutra-essence" }],
  },
  "bhaktamara-stotra-and-jain-derasar-tradition": {
    pages: [JAIN_TRADITION, { label: "Bhaktamara Stotra in Pathshala", href: "/pathshala/bhaktamara-stotra-devotion" }],
  },
  "what-is-buddhism-three-jewels-buddha-dhamma-sangha": {
    festivals: ["vesak-buddha-purnima"],
    vrats: ["uposatha"],
    pages: [BUDDHIST_TRADITION, PATHSHALA],
  },
  "four-noble-truths-dhammacakkappavattana-sutta": {
    festivals: ["asalha-puja"],
    pages: [BUDDHIST_TRADITION, { label: "Four Noble Truths in Pathshala", href: "/pathshala/four-noble-truths" }],
  },
  "noble-eightfold-path-sila-samadhi-panna": {
    pages: [BUDDHIST_TRADITION, { label: "Noble Eightfold Path in Pathshala", href: "/pathshala/eightfold-path-practice" }],
  },
  "uposatha-vesak-and-buddhist-lunar-observances": {
    festivals: ["vesak-buddha-purnima", "asalha-puja"],
    vrats: ["uposatha"],
    pages: [BUDDHIST_TRADITION],
  },
  "chhath-puja-austere-tapasya-and-solar-biophysics": {
    festivals: ["chhath-puja"],
    pages: [PANCHANG, HINDU_TRADITION],
  },
  "surya-arghya-the-sacred-science-of-offering-water-to-the-sun": {
    festivals: ["chhath-puja"],
    pages: [PANCHANG, HINDU_TRADITION],
  },
};

export type JournalFestivalGroup = { festival: string; name: string; links: JournalSiteLink[] };

export type JournalSiteLinks = {
  festivalDates: JournalFestivalGroup[];
  guides: JournalSiteLink[];
};

export function getJournalSiteLinks(essaySlug: string): JournalSiteLinks {
  const targets = ESSAY_SITE_TARGETS[essaySlug] ?? {};
  const festivalDates = (targets.festivals ?? []).map((festival) => ({
    festival,
    name: FESTIVAL_NAMES[festival] ?? festival,
    links: FESTIVAL_LINK_CITIES.map((city) => ({
      label: city.name,
      href: `/festivals/${festival}/${city.slug}`,
    })),
  }));
  const guides: JournalSiteLink[] = [
    ...(targets.vrats ?? []).map((id) => ({ label: VRAT_NAMES[id] ?? id, href: `/vrat/${id}` })),
    ...(targets.festivalPages ?? []).map((slug) => ({
      label: `${FESTIVAL_NAMES[slug] ?? "Ekadashi"} dates and parana`,
      href: `/festival/${slug}`,
    })),
    ...(targets.pages ?? []),
  ];
  return { festivalDates, guides };
}

/** Essay slugs that explain a festival with /festivals/<slug>/<city> pages. */
export function getEssaySlugsForFestival(festivalSlug: string): string[] {
  return Object.entries(ESSAY_SITE_TARGETS)
    .filter(([, targets]) => targets.festivals?.includes(festivalSlug))
    .map(([slug]) => slug);
}

/** Every essay slug this file links from, for the test. */
export function linkedEssaySlugs(): string[] {
  return Object.keys(ESSAY_SITE_TARGETS);
}
