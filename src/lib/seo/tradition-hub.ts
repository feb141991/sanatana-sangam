import { getAllJournalEssays, type JournalEssay } from "@/config/journal";
import { findMarketingTradition, type MarketingTradition } from "@/config/marketing";
import { SEED_PATHS, type PathshalaPath } from "@/lib/pathshala-paths";

export type TraditionSlug = "hindu" | "sikh" | "buddhist" | "jain";

export type TraditionLink = {
  label: string;
  href: string;
  description: string;
};

const TRADITION_TOKENS: Record<string, string[]> = {
  "Sanatan Dharma": ["sanatan", "hindu", "universal dharma"],
  "Sikh Panth": ["sikh"],
  "Jain Dharma": ["jain"],
  "Buddhist Dharma": ["buddhist"],
};

const SLUG_TO_FILTER: Record<TraditionSlug, string> = {
  hindu: "Sanatan Dharma",
  sikh: "Sikh Panth",
  buddhist: "Buddhist Dharma",
  jain: "Jain Dharma",
};

const TRADITION_OBSERVANCES: Record<TraditionSlug, TraditionLink[]> = {
  hindu: [
    {
      label: "Daily Vedic Panchang",
      href: "/panchang",
      description: "Tithi, Nakshatra, Yoga, Karana, Brahma Muhurta, and Rahu Kaal by city.",
    },
    {
      label: "Ekadashi Vrat Guide",
      href: "/vrat/ekadashi",
      description: "Phalahar & Nirjala Ekadashi discipline, Harivasara rules, and Parana timing.",
    },
    {
      label: "Global Festival Horizon Matrix",
      href: "/festivals",
      description: "Astronomical sunrise and sunset context across 61 countries.",
    },
  ],
  sikh: [
    {
      label: "Puranmashi in Sikh Tradition",
      href: "/vrat/puranmashi",
      description: "Full moon Sangat remembrance, Gurbani Kirtan, and Langar seva context.",
    },
    {
      label: "Sri Guru Gobind Singh Ji Gurpurab",
      href: "/festival/guru-gobind-singh-gurpurab",
      description: "Prakash Purab observance guide rooted in Sikh tradition.",
    },
    {
      label: "Sri Guru Ram Das Ji Gurpurab",
      href: "/festival/guru-ram-das-gurpurab",
      description: "Observance context honoring the fourth Guru and founder of Amritsar.",
    },
  ],
  buddhist: [
    {
      label: "Uposatha Observance Guide",
      href: "/vrat/uposatha",
      description: "Eight Precepts (Atthasila), Ekbhukta discipline, and lunar observance rhythm.",
    },
    {
      label: "Purnima Sacred Calendar Context",
      href: "/vrat/purnima",
      description: "Full moon contemplative practice and lunar observance context.",
    },
  ],
  jain: [
    {
      label: "Paryushana Parva Guide",
      href: "/festival/paryushana-parva-begins",
      description: "Eight-day reflection, Pratikramana, and austere forgiveness discipline.",
    },
    {
      label: "Samvatsari & Kshamavani",
      href: "/festival/samvatsari-paryushana-ends",
      description: "Universal forgiveness (Micchami Dukkadam) and concluding reflection guide.",
    },
    {
      label: "Kartik Purnima (Jain)",
      href: "/festival/kartik-purnima-jain",
      description: "Sacred observance marking Chaturmas conclusion and pilgrimage renewal.",
    },
  ],
};

/**
 * Matches an essay's tradition label against the journal filter tab or tradition slug.
 * Essay labels vary ("Sikh Panth", "Sikh Dharma", "Buddhist", "Jain Philosophy"), so
 * token matching keeps all essays belonging to a tradition visible under its tab.
 */
export function matchesTraditionFilter(essayTradition: string, filterLabel: string): boolean {
  if (filterLabel === "All") return true;
  const lower = essayTradition.toLowerCase();
  const tokens = TRADITION_TOKENS[filterLabel] ?? [filterLabel.toLowerCase()];
  return tokens.some((token) => lower.includes(token));
}

export type TraditionHubData = {
  tradition: MarketingTradition;
  paths: PathshalaPath[];
  essays: JournalEssay[];
  observances: TraditionLink[];
};

export function getTraditionHubData(slug: string): TraditionHubData | null {
  const tradition = findMarketingTradition(slug);
  if (!tradition) return null;

  const key = tradition.slug as TraditionSlug;
  const filterLabel = SLUG_TO_FILTER[key];
  const paths = SEED_PATHS.filter((p) => p.tradition === key);
  const essays = getAllJournalEssays().filter((essay) =>
    matchesTraditionFilter(essay.tradition, filterLabel)
  );
  const observances = TRADITION_OBSERVANCES[key] ?? [];

  return { tradition, paths, essays, observances };
}
