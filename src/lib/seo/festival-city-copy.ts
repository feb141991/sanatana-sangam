import {
  type FestivalContent,
  isFestivalPublishable,
  lookupFestivalData,
  resolveFestivalText,
} from '@/lib/festival-data';
import { formatFestivalDate } from '@/lib/seo/festival-city-faq';

/**
 * Every sentence on a festival city page (/festivals/<slug>/<city>) other than its questions, built only from what the
 * page shows: the published Ujjain reference date and the city's own sunrise, sunset and time zone.
 *
 * Replaces a model-written introduction, timing note and "Classical Shastric Foundations" section (`marketing-rag.ts`).
 * Their fallback text, which the live pages showed, claimed location-specific dates, real-time planetary positions for
 * the reader's coordinates and an unsourced Surya Siddhanta and Dharmasindhu origin (AGENTS.md sections 2 and 3).
 * Nothing here claims a local date for the city. Wording approved by the founder on 2026-12-15.
 */
export interface FestivalCityCopyInput {
  festivalName: string;
  cityName: string;
  year: number;
  /** Published Ujjain reference date, YYYY-MM-DD, or null when none is published. */
  festivalDate: string | null;
  timezone: string;
}

export interface FestivalCityCopy {
  metaTitle: string;
  metaDescription: string;
  jsonLdDescription: string;
  heroBadge: string;
  h1: string;
  heroLine: string;
  ctaLabel: string;
  overview: string[];
  timingNote: string;
  sunriseLabel: string;
  sunsetLabel: string;
  appLine: string;
}

function hasDate(festivalDate: string | null): festivalDate is string {
  return Boolean(festivalDate && /^\d{4}-\d{2}-\d{2}$/.test(festivalDate));
}

export function buildFestivalCityCopy(input: FestivalCityCopyInput): FestivalCityCopy {
  const { festivalName, cityName, year, festivalDate, timezone } = input;
  const dated = hasDate(festivalDate);
  const date = dated ? formatFestivalDate(festivalDate) : null;

  const overview = date
    ? [
        `Shoonaya's published date for ${festivalName} ${year} is ${date}, worked out for the Ujjain reference location.`,
        `This page shows sunrise and sunset in ${cityName} on that date, in local time (${timezone}). `
          + `Shoonaya does not yet publish a separate date for ${cityName}, so check with a local temple or community `
          + 'calendar before you plan around it.',
      ]
    : [
        `Shoonaya has not published a date for ${festivalName} in ${year}, so this page does not give one, `
          + 'and it does not substitute a date from another calendar.',
        `The sunrise and sunset shown are for ${cityName} today, in local time (${timezone}).`,
      ];

  // A year with nothing published must not be described as having a date.
  const undated = `Shoonaya has not published a date for ${festivalName} in ${year}.`;
  const undatedSummary = `${undated} Sunrise and sunset in ${cityName} today.`;

  return {
    metaTitle: dated
      ? `${festivalName} ${year} in ${cityName}: Date & Sunrise | Shoonaya`
      : `${festivalName} ${year} in ${cityName} | Shoonaya`,
    metaDescription: dated
      ? `${festivalName} ${year}: Shoonaya's published date (Ujjain reference) with local sunrise and sunset in ${cityName}.`
      : undatedSummary,
    jsonLdDescription: dated
      ? `Shoonaya's published date for ${festivalName} ${year} (Ujjain reference) with local sunrise and sunset in ${cityName}.`
      : undatedSummary,
    heroBadge: dated ? `Ujjain reference date · ${cityName} sunrise` : `${cityName} sunrise`,
    h1: `${festivalName} ${year} in ${cityName}`,
    heroLine: dated
      ? `Shoonaya's published date for ${festivalName}, with sunrise and sunset in ${cityName}.`
      : undated,
    ctaLabel: 'Get the Shoonaya app',
    overview,
    timingNote: dated
      ? 'A tithi begins and ends at the same moment everywhere on Earth, but each place counts its day from its own sunrise, '
        + `so the tithi current at sunrise in ${cityName} can fall on a different calendar date than in India. `
        + `Shoonaya shows the Ujjain reference date with ${cityName}'s own sunrise and sunset; it does not yet work out a `
        + `separate date for ${cityName}.`
      : `No reference date is published for ${festivalName} in ${year}. The page does not substitute a generic Indian date.`,
    sunriseLabel: dated ? 'Local sunrise' : 'Local sunrise today',
    sunsetLabel: dated ? 'Local sunset' : 'Local sunset today',
    appLine: 'Festival reminders, the daily Panchang and a Brahma Muhurta wake-up reminder in the Shoonaya app.',
  };
}

export interface FestivalCityAbout {
  significance: string;
  href: string;
}

/** The festival's reviewed significance, verbatim, or null when it has not cleared editorial review. */
export function festivalCityAbout(slug: string): FestivalCityAbout | null {
  const festival = lookupFestivalData(slug);
  return festival ? festivalCityAboutFrom(festival) : null;
}

/** Only a festival that is published (significance and rituals both reviewed) gets a section and a link to its guide. */
export function festivalCityAboutFrom(festival: FestivalContent): FestivalCityAbout | null {
  if (!isFestivalPublishable(festival)) return null;
  const significance = resolveFestivalText(festival.significance);
  return significance ? { significance, href: `/festival/${festival.definitionKey}` } : null;
}
