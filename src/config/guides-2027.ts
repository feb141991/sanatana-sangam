// The 2027 date guides in the Journal, listed where people look for dates: the festivals pages and
// the homepage. Which festival each guide explains is recorded once, in journal-site-links.ts.
// public/landing.html repeats these links as static HTML; guides-2027.test.ts keeps the two equal.
import { getEssaySlugsForFestival } from "./journal-site-links";

export type Guide2027 = { slug: string; label: string };

export const GUIDES_2027: readonly Guide2027[] = [
  { slug: "2027-hindu-sikh-jain-festival-calendar-verified-dates", label: "2027 festival calendar: Hindu, Sikh and Jain dates" },
  { slug: "diwali-2027-dates-dhanteras-lakshmi-puja-bhai-dooj", label: "Diwali 2027: Dhanteras, Lakshmi Puja and Bhai Dooj" },
  { slug: "ekadashi-dates-2027-complete-calendar-and-parana", label: "Ekadashi 2027: dates and parana" },
  { slug: "purnima-and-amavasya-dates-2027-lunar-calendar", label: "Purnima and Amavasya 2027" },
  { slug: "pradosh-vrat-dates-2027-shani-and-som-pradosham", label: "Pradosh Vrat 2027" },
  { slug: "navratri-2027-dates-chaitra-and-sharad-sadhana", label: "Navratri 2027: Chaitra and Sharad" },
  { slug: "maha-shivaratri-2027-date-nishita-kaal-kumbh-snan", label: "Maha Shivaratri 2027" },
  { slug: "chaturmasya-2027-devshayani-to-devutthana-guide", label: "Chaturmasya 2027" },
  { slug: "sikh-gurpurab-and-khalsa-calendar-2027", label: "Sikh calendar 2027: Gurpurabs and Vaisakhi" },
  { slug: "jain-sacred-calendar-2027-mahavir-jayanti-paryushana", label: "Jain calendar 2027: Mahavir Jayanti and Paryushana" },
];

/** The guides that explain one festival; all of them when none is specific to it. */
export function guidesForFestival(festivalSlug: string): readonly Guide2027[] {
  const explaining = new Set(getEssaySlugsForFestival(festivalSlug));
  const own = GUIDES_2027.filter((guide) => explaining.has(guide.slug));
  return own.length ? own : GUIDES_2027;
}
