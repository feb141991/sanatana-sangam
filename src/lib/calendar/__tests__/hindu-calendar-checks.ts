import { beforeAll, describe, expect, it } from 'vitest';
import { buildHinduCalendar, isHinduObservance, type HinduCalendarDay } from '../hindu-calendar';
import { CANONICAL_RULES } from '../rules';

type Place = Parameters<typeof buildHinduCalendar>[1];

/** The same checks for every place. One place per test file, so the slow calculations run side by side. */
export function checkHinduCalendar(name: string, place?: Place) {
  describe(`the Hindu calendar at ${name}`, () => {
    let days: HinduCalendarDay[];
    beforeAll(() => { days = buildHinduCalendar(2027, place); });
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

    it('keeps both readings of Janmashtami, the Smarta one as the main one', () => {
      const readings = days.filter(day => day.slug === 'krishna-janmashtami');
      expect(readings.map(day => [day.variant_key, day.is_primary_variant])).toEqual([['smarta', true], ['vaishnava', false]]);
    });

    it('never holds the same name, day and reading twice, and is in date order', () => {
      const keys = days.map(day => `${day.date}|${day.slug}|${day.variant_key}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toEqual([...keys].sort());
      expect(days.every(day => day.date.startsWith('2027-'))).toBe(true);
    });
  });
}
