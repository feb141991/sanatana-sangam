import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildFestivalCityFaq, festivalCityFaqJsonLd } from '@/lib/seo/festival-city-faq';

const input = {
  festivalName: 'Diwali', cityName: 'Toronto (GTA)', year: 2026, festivalDate: '2026-11-08',
  sunrise: '07:02 AM', timezone: 'America/Toronto', coordinates: '43.6532° N, 79.3832° W',
};

describe('festival city page questions', () => {
  it('answer from the page facts and never claim a local date for the city', () => {
    const faq = buildFestivalCityFaq(input);
    expect(faq.map((item) => item.question)).toEqual([
      'When is Diwali 2026 in Toronto (GTA)?',
      'What time is sunrise in Toronto (GTA) on Sunday, 8 November 2026?',
      'Why can the date of Diwali in Toronto (GTA) differ from India?',
    ]);
    expect(faq[0].answer).toContain('Sunday, 8 November 2026, worked out for the Ujjain reference location');
    expect(faq[0].answer).toContain('does not yet publish a separate date for Toronto (GTA)');
    expect(faq[1].answer).toBe('07:02 AM local time (America/Toronto), calculated for Toronto (GTA) at 43.6532° N, 79.3832° W.');
    expect(faq.map((item) => item.answer).join(' ')).not.toMatch(/refraction|notification|Drigganita/i);
  });

  it('ask nothing about a date or sunrise when no date is published', () => {
    expect(buildFestivalCityFaq({ ...input, festivalDate: null }).map((item) => item.question)).toEqual([
      'Why can the date of Diwali in Toronto (GTA) differ from India?',
    ]);
  });

  it('mark up exactly the questions shown', () => {
    const faq = buildFestivalCityFaq(input);
    const json = JSON.parse(festivalCityFaqJsonLd(faq));
    expect(json.mainEntity.map((q: { name: string }) => q.name)).toEqual(faq.map((item) => item.question));
  });

  it('are what the city page shows, not model-written questions', () => {
    const page = readFileSync('src/app/(marketing)/festivals/[slug]/[city]/page.tsx', 'utf8');
    expect(page).toContain('buildFestivalCityFaq(');
    expect(page).not.toContain('campaign.faqItems');
    expect(page).not.toContain('campaign.jsonLdFaqSchema');
  });
});
