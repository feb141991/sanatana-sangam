import type { GeoQA } from '@/lib/seo/geo-model';

/**
 * Questions on a festival city page (/festivals/<slug>/<city>), answered only from the facts the page itself shows:
 * the published Ujjain reference date, and the city's own sunrise, time zone and coordinates for that date.
 *
 * Nothing here is written by a model, and nothing claims a local date for the city: Shoonaya publishes only the
 * Ujjain reference date for these festivals (AGENTS.md section 2). Wording approved by the founder on 2026-12-15.
 * Replaces model-written questions that claimed refraction-corrected local timings and location-accurate reminders.
 */
export interface FestivalCityFaqInput {
  festivalName: string;
  cityName: string;
  year: number;
  /** Published Ujjain reference date, YYYY-MM-DD, or null when none is published. */
  festivalDate: string | null;
  sunrise: string;
  timezone: string;
  coordinates: string;
}

export function formatFestivalDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

export function buildFestivalCityFaq(input: FestivalCityFaqInput): GeoQA[] {
  const { festivalName, cityName, year, festivalDate, sunrise, timezone, coordinates } = input;
  const faq: GeoQA[] = [];

  if (festivalDate && /^\d{4}-\d{2}-\d{2}$/.test(festivalDate)) {
    const date = formatFestivalDate(festivalDate);
    faq.push({
      question: `When is ${festivalName} ${year} in ${cityName}?`,
      answer: `Shoonaya's published date for ${festivalName} ${year} is ${date}, worked out for the Ujjain reference location. `
        + `Shoonaya does not yet publish a separate date for ${cityName}, and the local date can differ.`,
    });
    faq.push({
      question: `What time is sunrise in ${cityName} on ${date}?`,
      answer: `${sunrise} local time (${timezone}), calculated for ${cityName} at ${coordinates}.`,
    });
  }

  faq.push({
    question: `Why can the date of ${festivalName} in ${cityName} differ from India?`,
    answer: 'A tithi begins and ends at the same moment everywhere on Earth, but each place counts its day from its own sunrise. '
      + `In ${cityName}'s time zone, the tithi that is current at sunrise can fall on a different calendar date than in India.`,
  });

  return faq;
}

export function festivalCityFaqJsonLd(faq: GeoQA[]): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  }).replace(/</g, '\\u003c');
}
