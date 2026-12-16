import { describe, expect, it } from 'vitest';
import rulesJson from '../../festivals/rules.json';
import { bookDays } from '../book-days.js';
import type { BookRule } from '../types.js';

// The shraddha of each tithi of the dark fortnight of Bhadrapada falls on the day whose afternoon (aparahna, the
// fourth fifth of the day) has that tithi, not the day whose sunrise has it. Founder decision 2026-12-16: this is the
// app's rule for the shraddha day. The reading is of Dharmasindhu, third paricheda, the passage on the tithi for the
// Parvana shraddha; it has not been checked by a pandit (the rules stay `proposed`).
// The dates below are what the engine gives at Ujjain, pinned so a change to them is seen, not verified against a
// printed almanac.

const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };

type Rule = { slug: string; book_rule?: BookRule };
const RULES = (rulesJson as Rule[]).filter(
  (r) => r.book_rule && r.book_rule.month === 'Bhadrapada' && (r.book_rule.id === 'shraddha' || r.slug === 'mahalaya-amavasya'),
);
const SLUGS = [
  'pratipada', 'dvitiya', 'tritiya', 'chaturthi', 'panchami', 'shashthi', 'saptami', 'ashtami',
  'navami', 'dashami', 'ekadashi', 'dvadashi', 'trayodashi', 'chaturdashi',
].map((n) => `${n}-shraddha`).concat('mahalaya-amavasya');

const datesFor = (year: number) =>
  Object.fromEntries(
    SLUGS.map((slug) => {
      const rule = RULES.find((r) => r.slug === slug)!;
      return [slug, bookDays(rule.book_rule!, year, UJJAIN)];
    }),
  );

describe('the afternoon rule of the Pitru Paksha shraddha', () => {
  it('has fifteen rules and each gives exactly one date a year', () => {
    expect(RULES.map((r) => r.slug).sort()).toEqual([...SLUGS].sort());
    for (const year of [2026, 2027, 2028, 2029, 2030]) {
      for (const [slug, days] of Object.entries(datesFor(year))) {
        expect(days.length, `${slug} ${year}`).toBe(1);
      }
    }
  });

  it('gives the 2026 days at Ujjain, including Ashtami which touches no sunrise, and two tithis on 30 September', () => {
    const d = datesFor(2026);
    const date = (slug: string) => d[slug][0].date;
    expect(SLUGS.map(date)).toEqual([
      '2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03',
      '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-10',
    ]);
  });

  it('puts the 2027 Amavasya shraddha on 29 September, a day before the sunrise count ends', () => {
    const d = datesFor(2027);
    expect(d['mahalaya-amavasya'][0].date).toBe('2027-09-29');
    expect(d['chaturdashi-shraddha'][0].date).toBe('2027-09-28');
  });

  it('names its own tithi in its reason, never Amavasya on another tithi', () => {
    for (const year of [2026, 2027, 2028]) {
      for (const [slug, days] of Object.entries(datesFor(year))) {
        const note = days[0].note;
        if (slug === 'mahalaya-amavasya') continue;
        expect(note, `${slug} ${year}`).not.toContain('Amavasya');
        if (note.startsWith('the afternoon has ')) {
          // The engine spells these two the way the Panchang does (Dwitiya, Dwadashi); the rule slugs use Dv.
          const word = slug.replace('-shraddha', '').replace(/^./, (c) => c.toUpperCase()).replace(/^Dv/, 'Dw');
          expect(note).toBe(`the afternoon has ${word}`);
        }
      }
    }
    expect(datesFor(2026)['mahalaya-amavasya'][0].note).toBe('the afternoon has Amavasya');
  });
});
