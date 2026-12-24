import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FestivalCityPage from '@/app/(marketing)/festivals/[slug]/[city]/page';
import { GET } from '@/app/api/content-negotiation/route';
import { computeFestivalCityFacts } from '@/lib/seo/festival-city-facts';

const published = vi.hoisted(() => ({ date: null as string | null, unreadable: false }));

// Stands in for the published calendar; the facts themselves are computed by the real code.
vi.mock('@/lib/seo/festival-city-facts', async (load) => {
  const real = await load<typeof import('@/lib/seo/festival-city-facts')>();
  const read = () => {
    if (published.unreadable) throw new Error('Published festival dates are unavailable.');
    return published.date;
  };
  return {
    ...real,
    getUpcomingFestivals: async (slugs: readonly string[]) => {
      const date = read();
      return Object.fromEntries(slugs.map((slug) => [slug, { year: 2027, date }]));
    },
    getFestivalCityFacts: async (_slug: string, city: string, year: number) =>
      real.computeFestivalCityFacts(city, year, read()),
  };
});

const factsFor = (date: string | null) => computeFestivalCityFacts('london', 2027, date)!;

async function textVersion() {
  const response = await GET(new NextRequest(
    'https://www.shoonaya.com/api/content-negotiation?path=/festivals/diwali/london',
  ));
  const body = await response.text();
  // The journal links below the facts have their own wording and dates.
  return { response, facts: body.split('## Related')[0] };
}

describe('the text version of a festival city page says what the page says', () => {
  beforeEach(() => {
    // Today is months from the festival, so today's times cannot pass for the festival's.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-24T09:00:00Z'));
    published.date = '2027-10-29';
    published.unreadable = false;
  });
  afterEach(() => vi.useRealTimers());

  it('gives the published date and that day’s sunrise, sunset, tithi, nakshatra and month', async () => {
    const onTheDay = factsFor('2027-10-29');
    const today = factsFor(null).panchang;
    expect(onTheDay.panchang.sunrise).not.toBe(today.sunrise);

    const { facts } = await textVersion();
    const page = renderToStaticMarkup(
      await FestivalCityPage({ params: Promise.resolve({ slug: 'diwali', city: 'london' }) }),
    );

    for (const value of [
      '2027-10-29',
      onTheDay.panchang.sunrise,
      onTheDay.panchang.sunset,
      `${onTheDay.panchang.paksha} ${onTheDay.panchang.tithi}`,
      onTheDay.panchang.nakshatra,
      onTheDay.lunarMonth!.text,
    ]) {
      expect(facts).toContain(value);
      expect(page).toContain(value);
    }
    expect(facts).not.toContain(today.sunrise);
    expect(facts).not.toContain('Brahma Muhurta');
  });

  it('gives no times when no date is published', async () => {
    published.date = null;
    const today = factsFor(null).panchang;

    const { response, facts } = await textVersion();

    expect(response.status).toBe(200);
    expect(facts).toContain('Shoonaya has not published a date for Diwali in 2027');
    expect(facts).toContain('/panchang/london');
    expect(facts).not.toContain(today.sunrise);
    expect(facts).not.toContain(today.sunset);
    expect(facts).not.toMatch(/Sunrise|Tithi|Nakshatra/i);
  });

  it('says it could not read the calendar, not that there is no date, and is not cached', async () => {
    published.unreadable = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { response, facts } = await textVersion();

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(facts).toContain('could not be read');
    expect(facts).not.toContain('has not published');
    expect(facts).not.toMatch(/Sunrise|\d{2}:\d{2}/i);
  });
});
