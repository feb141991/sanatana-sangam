import { describe, expect, it } from 'vitest';
import { calculatePanchang } from '@/lib/panchang';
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

// The expected days were found by scanning sunrises day by day, apart from the code under test.
describe('the Vikram Samvat year turns on Chaitra Shukla Pratipada', () => {
  const ujjain = { lat: 23.1765, lon: 75.7885, tz: IST, offset: '+05:30' };
  const london = { lat: 51.5074, lon: -0.1278, tz: 'Europe/London', offset: '+01:00' };
  const auckland = { lat: -36.8485, lon: 174.7633, tz: 'Pacific/Auckland', offset: '+12:00' };

  /** The year the city pages, the embed, the text version and "Panchang today" print. */
  function samvat(civilDate: string, place = ujjain, clock = '12:00'): number {
    const instant = new Date(`${civilDate}T${clock}:00${place.offset}`);
    return calculatePanchang(instant, place.lat, place.lon, place.tz).samvatYear;
  }

  it.each([
    ['2027-01-05', 2083],
    ['2027-04-06', 2083],
    ['2027-04-07', 2084],
    ['2028-03-26', 2084],
    ['2028-03-27', 2085],
    ['2030-04-02', 2086],
    ['2030-04-03', 2087],
  ])('%s is %i', (date, year) => {
    expect(samvat(date)).toBe(year);
  });

  it('takes the earlier day when no sunrise holds the Pratipada (2026)', () => {
    expect(samvat('2026-03-18')).toBe(2082);
    expect(samvat('2026-03-19')).toBe(2083);
  });

  it('turns in the added Chaitra of 2029, a month before the regular one', () => {
    expect(samvat('2029-03-15')).toBe(2085);
    expect(samvat('2029-03-16')).toBe(2086);
    expect(samvat('2029-04-14')).toBe(2086);
  });

  it('turns on the day at the place, not at the moment of the new moon', () => {
    // 2028: the new moon is past, but that day's sunrise was still in the old month.
    expect(samvat('2028-03-26', ujjain, '20:00')).toBe(2084);
    expect(samvat('2028-03-26', london)).toBe(2085);
    expect(samvat('2027-04-07', auckland)).toBe(2083);
    expect(samvat('2027-04-08', auckland)).toBe(2084);
    expect(samvat('2027-04-07', ujjain, '00:30')).toBe(2084);
  });

  it('does not turn again at the Gujarati new year in Kartika', () => {
    expect(samvat('2026-11-09')).toBe(2083);
    expect(samvat('2026-11-10')).toBe(2083);
  });
});
