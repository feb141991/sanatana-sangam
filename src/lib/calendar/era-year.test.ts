import { describe, expect, it } from 'vitest';
import { CalendarFactory } from '@/lib/strategies/CalendarFactory';
import { nanakshahiYear, viraNirvanaYear } from './era-year';
import { SGPC_EDITIONS } from './sgpc-edition-registry';

const IST = 'Asia/Kolkata';
const UJJAIN = [23.1765, 75.7885] as const;

/** The year the page shows: what a tradition's strategy returns for noon at Ujjain on a civil date. */
function shown(type: string, civilDate: string): number {
  const noon = new Date(`${civilDate}T12:00:00+05:30`);
  return CalendarFactory.getStrategy(type).calculate(noon, ...UJJAIN, IST).samvatYear;
}

const dayAfter = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

describe('the Nanakshahi year turns on 1 Chet', () => {
  it.each([
    ['2025-03-14', 557],
    ['2026-03-13', 557],
    ['2026-03-14', 558],
    ['2026-12-31', 558],
    ['2027-01-01', 558],
    ['2027-01-05', 558],
    ['2027-03-13', 558],
    ['2027-03-14', 559],
    ['2028-02-29', 559],
  ])('%s is %i', (date, year) => {
    expect(shown('nanakshahi', date)).toBe(year);
  });

  // No printed calendar covers these days, so the page shows no year rather than a calculated one.
  it.each(['2025-03-13', '2028-03-01', '2028-03-14', '2031-06-01'])('%s has no year', (date) => {
    expect(shown('nanakshahi', date)).toBe(0);
  });

  it('takes the date where the viewer is: one instant, two years', () => {
    const instant = new Date('2027-03-13T20:00:00Z'); // 14 March in India, 13 March in New York
    const at = (tz: string) => CalendarFactory.getStrategy('nanakshahi').calculate(instant, ...UJJAIN, tz).samvatYear;
    expect(at(IST)).toBe(559);
    expect(at('America/New_York')).toBe(558);
  });

  // Loading a new SGPC edition makes this fail until its new year is added to era-year.ts.
  it('agrees with every loaded SGPC edition and the day after it ends', () => {
    expect(SGPC_EDITIONS.length).toBeGreaterThan(0);
    for (const edition of SGPC_EDITIONS) {
      expect([edition.from, nanakshahiYear(edition.from)]).toEqual([edition.from, edition.edition]);
      expect([edition.to, nanakshahiYear(edition.to)]).toEqual([edition.to, edition.edition]);
      expect(nanakshahiYear(dayBefore(edition.from))).toBe(edition.edition - 1);
      expect(nanakshahiYear(dayAfter(edition.to))).toBe(edition.edition + 1);
    }
  });
});

describe('the Vira Nirvana year turns at Kartika Shukla 1', () => {
  it.each([
    ['2026-01-01', 2552],
    ['2026-10-01', 2552],
    ['2026-12-31', 2553],
    ['2027-01-05', 2553],
    // Diwali fell in October 2028, so late November is already Margashirsha.
    ['2028-11-25', 2555],
  ])('%s is %i', (date, year) => {
    expect(shown('jain', date)).toBe(year);
  });

  // The first day of each year: the day the calendar engine gives the Govardhan Puja window (Jain New Year follows
  // it). In 2026 the amavasya still runs at sunrise on 9 November, so the year turns on the 10th, not the 9th.
  it.each([
    ['2025-10-22', 2552],
    ['2026-11-10', 2553],
    ['2027-10-30', 2554],
    ['2028-10-19', 2555],
  ])('a new year starts on %s (%i), not the day before', (date, year) => {
    expect(viraNirvanaYear(dayBefore(date))).toBe(year - 1);
    expect(viraNirvanaYear(date)).toBe(year);
    expect(shown('jain', dayBefore(date))).toBe(year - 1);
    expect(shown('jain', date)).toBe(year);
  });
});

describe('the Buddhist page shows no year until a reckoning is chosen', () => {
  it.each(['2026-01-01', '2026-05-31', '2027-01-05'])('%s has no year', (date) => {
    expect(shown('buddhist_lunar', date)).toBe(0);
  });
});
