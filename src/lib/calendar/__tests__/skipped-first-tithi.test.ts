/**
 * skipped-first-tithi.test.ts
 *
 * When a month's FIRST tithi (Shukla Pratipada) is skipped at sunrise, the festival that depends on it
 * is observed on the day the tithi falls on: the day whose sunrise tithi is still Amavasya.
 *
 * Origin (2026-11-17): Ujjain 2028, sunrise on 18 Oct is Amavasya (until 08:26) and on 19 Oct is Dwitiya,
 * so Govardhan Puja's Pratipada is at no sunrise. Drik Panchang observes it on 18 Oct; the engine took the
 * following day, 19 Oct. Sharad Navratri 2027 had the same shape (Amavasya until 08:06 on 30 Sep,
 * Dwitiya at sunrise on 1 Oct), which put Day 1 and Day 2 on one date. The "previous day" policy already
 * existed, but the handlers judged the MONTH on the day before the skip, which is the old month's
 * Amavasya, so a Kartika or Ashwin rule never matched and returned no date.
 *
 * The cases run the real rule definitions through the real handlers on hand-built days, so they need no
 * astronomy and fail if the helper, the handlers, or the rule's policy field is removed.
 */
import { describe, expect, it } from 'vitest';
import {
  LunarTithiHandler,
  LunarTithiSpanHandler,
  skippedTithiMonthDay,
  toCorrectedRule,
} from '../engine';
import { CANONICAL_RULES } from '../rules';

type Day = { dateStr: string; panchang: { tithiIndex: number; masaName: string } };

const rule = (slug: string) => {
  const found = (CANONICAL_RULES as any[]).find((r) => r.slug === slug);
  if (!found) throw new Error(`rule ${slug} not found`);
  return found;
};
/** Consecutive civil days from `start`; each entry is [tithiIndex, masaName] at that day's sunrise. */
const makeDays = (start: string, entries: Array<[number, string]>): Day[] =>
  entries.map(([tithiIndex, masaName], i) => {
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return { dateStr: d.toISOString().slice(0, 10), panchang: { tithiIndex, masaName } };
  });
/** The corrected rule without sub-observances, so the span handler needs no astronomy. */
const spanRule = (slug: string, overrides: Record<string, unknown> = {}) =>
  ({ ...toCorrectedRule(rule(slug)), sub_observances: undefined, ...overrides }) as any;

// Ujjain 2027 shape: Pratipada (1) is skipped between Amavasya (30, still Bhadrapada) and Dwitiya (2, Ashwin).
const SHARAD_2027: Array<[number, string]> = [
  [28, 'Bhadrapada'], [29, 'Bhadrapada'], [30, 'Bhadrapada'],                 // 28, 29, 30 Sep
  [2, 'Ashwin'], [3, 'Ashwin'], [4, 'Ashwin'], [5, 'Ashwin'], [6, 'Ashwin'],   // 1 - 5 Oct
  [7, 'Ashwin'], [8, 'Ashwin'], [8, 'Ashwin'], [9, 'Ashwin'], [10, 'Ashwin'],  // 6 - 10 Oct (Ashtami spans two sunrises)
];
// Ujjain 2028 shape for Kartika Pratipada (1) and Dwitiya (2): Amavasya (Ashwin) then Dwitiya (Kartika).
const KARTIKA_2028: Array<[number, string]> = [
  [29, 'Ashwin'], [30, 'Ashwin'], [2, 'Kartika'], [3, 'Kartika'],              // 17, 18, 19, 20 Oct (17 is Chaturdashi)
];

describe('skippedTithiMonthDay', () => {
  it('judges the first tithi of a month on the day after the skip, every other tithi on the policy day', () => {
    expect(skippedTithiMonthDay(1, 'after', 'before')).toBe('after');
    expect(skippedTithiMonthDay(2, 'after', 'before')).toBe('before');
    expect(skippedTithiMonthDay(11, 'after', 'before')).toBe('before');
    expect(skippedTithiMonthDay(30, 'after', 'before')).toBe('before');
  });
});

describe('Govardhan Puja and Bhai Dooj (single-tithi handler)', () => {
  it('observes a skipped Pratipada on the day it falls on, in the rule\'s own month', () => {
    const days = makeDays('2028-10-17', KARTIKA_2028);
    expect(LunarTithiHandler.evaluate(toCorrectedRule(rule('govardhan-puja')), days)).toEqual(['2028-10-18']);
  });

  it('would have returned NO date with the month judged on the day before (the original defect)', () => {
    const days = makeDays('2028-10-17', KARTIKA_2028);
    // the same rule with the policy removed falls back to the following day, which is the day Drik does not use
    const withoutPolicy = { ...toCorrectedRule(rule('govardhan-puja')), skipped_tithi_policy: undefined };
    expect(LunarTithiHandler.evaluate(withoutPolicy as any, days)).toEqual(['2028-10-19']);
  });

  it('leaves a year where Pratipada is at sunrise untouched', () => {
    // 2027: Amavasya (Ashwin), Pratipada (Kartika) at sunrise on 30 Oct
    const days = makeDays('2027-10-29', [[30, 'Ashwin'], [1, 'Kartika'], [2, 'Kartika']]);
    expect(LunarTithiHandler.evaluate(toCorrectedRule(rule('govardhan-puja')), days)).toEqual(['2027-10-30']);
  });

  it('observes a skipped Dwitiya (Bhai Dooj) on the day before, both days in Kartika', () => {
    // 2039 shape: Pratipada at sunrise, then Tritiya: Dwitiya is skipped
    const days = makeDays('2039-11-16', [[30, 'Ashwin'], [1, 'Kartika'], [3, 'Kartika']]);
    expect(LunarTithiHandler.evaluate(toCorrectedRule(rule('bhai-dooj')), days)).toEqual(['2039-11-17']);
  });

  it('carries the policy on both rules and records it in their date assignment', () => {
    for (const slug of ['govardhan-puja', 'bhai-dooj']) {
      const r = rule(slug);
      expect(r.corrected_skipped_tithi_policy, slug).toBe('previous_day');
      expect(r.date_assignment.skipped_tithi, slug).toBe('previous_day');
    }
  });
});

describe('Sharad and Chaitra Navratri (span handler)', () => {
  const loc = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };

  it('starts a skipped-Pratipada year on the day Pratipada falls on, and Day 2 on the next day', () => {
    const days = makeDays('2027-09-28', SHARAD_2027);
    const span = LunarTithiSpanHandler.resolveSpan(spanRule('navratri-begins'), days as any, loc);
    expect(span.tithiDates.get(1)).toBe('2027-09-30');
    expect(span.tithiDates.get(2)).toBe('2027-10-01');
    expect(span.startDate).toBe('2027-09-30');
    // later tithis keep their sunrise day, including the one that spans two sunrises (first day)
    expect(span.tithiDates.get(8)).toBe('2027-10-07');
    expect(span.tithiDates.get(9)).toBe('2027-10-09');
    expect(span.tithiDates.get(10)).toBe('2027-10-10');
    expect(span.diagnostics.find((d) => d.tithi === 1)).toMatchObject({ type: 'kshaya', dateStr: '2027-09-30' });
  });

  it('would put Day 1 and Day 2 on the same date without the policy (the original defect)', () => {
    const days = makeDays('2027-09-28', SHARAD_2027);
    const span = LunarTithiSpanHandler.resolveSpan(spanRule('navratri-begins', { skipped_tithi_policy: undefined }), days as any, loc);
    expect(span.tithiDates.get(1)).toBe('2027-10-01');
    expect(span.tithiDates.get(2)).toBe('2027-10-01');
  });

  it('applies the policy to the first tithi only: a skipped later tithi keeps the following-day default', () => {
    // Chaturthi (4) is skipped between Tritiya (3) and Panchami (5)
    const entries: Array<[number, string]> = [[30, 'Bhadrapada'], [1, 'Ashwin'], [2, 'Ashwin'], [3, 'Ashwin'], [5, 'Ashwin'], [6, 'Ashwin']];
    const days = makeDays('2030-09-27', entries);
    const span = LunarTithiSpanHandler.resolveSpan(spanRule('navratri-begins'), days as any, loc);
    expect(span.tithiDates.get(1)).toBe('2030-09-28');
    expect(span.tithiDates.get(4)).toBe('2030-10-01'); // the day of Panchami, as before; previous_day would give 30 Sep
  });

  it('leaves a year where Pratipada is at sunrise untouched', () => {
    const days = makeDays('2028-09-18', [[30, 'Bhadrapada'], [1, 'Ashwin'], [2, 'Ashwin'], [3, 'Ashwin']]);
    const span = LunarTithiSpanHandler.resolveSpan(spanRule('navratri-begins'), days as any, loc);
    expect(span.tithiDates.get(1)).toBe('2028-09-19');
    expect(span.tithiDates.get(2)).toBe('2028-09-20');
  });

  it('starts Chaitra Navratri on the day before in a skipped year, in Chaitra', () => {
    // Ujjain 2026: Amavasya (Phalguna) until 06:53 on 19 Mar, Dwitiya (Chaitra) at sunrise on 20 Mar
    const days = makeDays('2026-03-18', [[29, 'Phalguna'], [30, 'Phalguna'], [2, 'Chaitra'], [3, 'Chaitra']]);
    const span = LunarTithiSpanHandler.resolveSpan(spanRule('chaitra-navratri-begins'), days as any, loc);
    expect(span.tithiDates.get(1)).toBe('2026-03-19');
    expect(span.tithiDates.get(2)).toBe('2026-03-20');
  });

  it('carries the policy on all four span rules', () => {
    for (const slug of ['navratri-begins', 'chaitra-navratri-begins', 'gupt-navratri-ashadha-begins', 'gupt-navratri-magha-begins']) {
      expect(rule(slug).corrected_skipped_tithi_policy, slug).toBe('previous_day');
    }
  });
});

describe('rules that set the policy are the ones this change names', () => {
  it('only the six rules named here and the two Ekadashi rules that already used it set previous_day', () => {
    const withPolicy = (CANONICAL_RULES as any[])
      .filter((r) => r.corrected_skipped_tithi_policy === 'previous_day' || r.skipped_tithi_policy === 'previous_day')
      .map((r) => r.slug);
    expect([...new Set(withPolicy)].sort()).toEqual([
      'bhai-dooj',
      'chaitra-navratri-begins',
      'devutthana-ekadashi',
      'govardhan-puja',
      'gupt-navratri-ashadha-begins',
      'gupt-navratri-magha-begins',
      'navratri-begins',
      'yogini-ekadashi',
    ]);
  });
});
