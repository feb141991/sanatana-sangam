import { beforeAll, describe, expect, it } from 'vitest';
import { buildHinduCalendar, type HinduCalendarDay } from '../hindu-calendar';
import { SERIES_DEFINITIONS } from '../observance-series';
import { CANONICAL_RULES, isHinduObservance } from '../rules';

type Place = Parameters<typeof buildHinduCalendar>[1];

/** The same checks for every place and year. One per test file, so the slow calculations run side by side. */
export function checkHinduCalendar(name: string, year: 2027 | 2028, place?: Place) {
  describe(`the Hindu calendar ${year} at ${name}`, () => {
    let days: HinduCalendarDay[];
    beforeAll(() => { days = buildHinduCalendar(year, place); }, 120_000); // a year takes about ten seconds, more on a busy machine
    const dates = (slug: string) => days.filter(day => day.slug === slug).map(day => day.date);

    it('holds Hindu and shared names only', () => {
      const others = CANONICAL_RULES.filter(rule => rule.tradition !== 'hindu' && rule.tradition !== 'all').map(r => r.slug);
      expect(others.length).toBeGreaterThan(30);
      expect(others.filter(isHinduObservance)).toEqual([]);
      expect(days.filter(day => others.includes(day.slug))).toEqual([]);
      expect(dates('diwali')).toHaveLength(1);
      expect(dates('guru-purnima')).toHaveLength(1);
    });

    it('includes the days inside Navratri, with Dussehra', () => {
      for (const slug of ['navratri-day-1-shailaputri', 'durga-ashtami', 'maha-navami', 'dussehra']) {
        expect(dates(slug), slug).toHaveLength(1);
      }
    });

    it('lists an Ekadashi once a day, under its own name', () => {
      const named = new Set(days.filter(day => day.slug.endsWith('-ekadashi')).map(day => day.date));
      expect(named.size).toBeGreaterThan(20);
      expect(dates('ekadashi').filter(date => named.has(date))).toEqual([]);
    });

    it('lists one day for everyone, or the Smarta day as the main one and the Vaishnava day beside it', () => {
      const labels = new Map<string, string[]>();
      for (const day of days.filter(day => ['smarta', 'vaishnava', 'vaishnava_vidhava'].includes(day.variant_key))) {
        labels.set(day.slug, [...(labels.get(day.slug) ?? []), `${day.variant_key.slice(0, 6)}${day.is_primary_variant ? ' main' : ''}`]);
      }
      expect(labels.size).toBeGreaterThan(2);
      for (const [slug, pair] of labels) {
        const several = pair.length / 2; // Nirjala and others come once a year; a generic fast may come more often
        expect(pair, slug).toEqual(Array.from({ length: several }, () => ['smarta main', 'vaishn']).flat());
        const [first, second] = dates(slug);
        expect(Date.parse(second) - Date.parse(first), slug).toBe(86_400_000);
      }
      expect(days.every(day => day.spiritual_tradition === null)).toBe(true);
    });

    it('uses the date the founder set', () => {
      const [slug, date] = { 2027: ['rangwali-holi', '2027-03-22'], 2028: ['govardhan-puja', '2028-10-18'] }[year];
      expect(dates(slug)).toEqual([date]);
    });

    it('has every Pitru Paksha shraddha once, in order, closed by Mahalaya', () => {
      const fortnight = SERIES_DEFINITIONS.find(series => series.definitionKey === 'pitru-paksha')!.children.map(child => dates(child.slug));
      expect(fortnight).toHaveLength(15);
      expect(fortnight.every(found => found.length === 1)).toBe(true);
      expect(fortnight.flat()).toEqual(fortnight.flat().sort());
    });

    it('never holds the same name, day and reading twice, and is in date order', () => {
      const keys = days.map(day => `${day.date}|${day.slug}|${day.variant_key}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toEqual([...keys].sort());
      expect(days.every(day => day.date.startsWith(`${year}-`))).toBe(true);
    });
  });
}
