import { describe, expect, it } from 'vitest';
import { annualShraddhaDay, nextAnnualShraddhaDate, type TithiAnniversary } from '../annual-shraddha.js';
import type { Place, Tithi } from '../book-days.js';

// The yearly death anniversary, in its normal (Parvana) form, falls on the day whose afternoon (aparahna, the fourth
// fifth of the daytime) holds the tithi: one day, that day; both alike or neither, the earlier; unequal parts, the
// day with more. The reading is of Dharmasindhu, third paricheda; it has not been checked by a pandit.
// The dates below are what the engine gives at Ujjain, cross-checked once against a separately written sampled
// version of the same rule, and pinned so a change to them is seen. No printed almanac was compared.

const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const FROM = '2026-12-16';

const next = (masa: number, tithi: number, from = FROM, extra: Partial<TithiAnniversary> = {}) =>
  nextAnnualShraddhaDate({ masa, tithi, adhika: false, monthSystem: 'amanta', ...extra }, from, UJJAIN);

describe('the tie cases of the afternoon rule', () => {
  // A day with sunrise at 06:00 and sunset at 18:00 UTC, so the afternoon runs 13:12 to 15:36.
  const HOUR = 3_600_000;
  const at = (day: 1 | 2, clock: string) => Date.parse(`2027-03-0${day}T${clock}:00Z`);
  const sunrise = (d: string) => Date.parse(`${d}T06:00:00Z`);
  const tithi = (start: number, end: number): Tithi => ({ n: 6, start, end, month: '', adhika: false });
  const place = {
    day: (d: string, from: number, to: number) => [sunrise(d) + from * 12 * HOUR, sunrise(d) + to * 12 * HOUR],
    days: (t: Tithi) => ['2027-03-01', '2027-03-02'].filter((d) => t.start < sunrise(d) + 24 * HOUR && t.end > sunrise(d)),
  } as unknown as Place;
  const dayFor = (start: number, end: number) => annualShraddhaDay(tithi(start, end), place).date;

  it('takes the only day whose afternoon has the tithi', () => {
    expect(dayFor(at(1, '09:00'), at(2, '08:00'))).toBe('2027-03-01');
    expect(dayFor(at(1, '16:24'), at(2, '14:24'))).toBe('2027-03-02');
  });

  it('takes the earlier day when neither afternoon has it', () => {
    expect(dayFor(at(1, '16:24'), at(2, '12:24'))).toBe('2027-03-01');
  });

  it('takes the day with the larger part when both have some', () => {
    expect(dayFor(at(1, '14:24'), at(2, '15:24'))).toBe('2027-03-02');
    expect(dayFor(at(1, '13:24'), at(2, '14:24'))).toBe('2027-03-01');
    // Two minutes more on the later day is already more.
    expect(dayFor(at(1, '14:12'), at(2, '14:38'))).toBe('2027-03-02');
  });

  it('takes the earlier day on equal parts, within a minute, and when both afternoons are whole', () => {
    expect(dayFor(at(1, '14:12'), at(2, '14:36'))).toBe('2027-03-01');
    expect(dayFor(at(1, '14:12'), at(2, '14:36') + 30_000)).toBe('2027-03-01');
    expect(dayFor(at(1, '13:12'), at(2, '15:36'))).toBe('2027-03-01');
  });

  it('marks the two ties Madhava decides otherwise as provisional, and no others', () => {
    const provisional = (start: number, end: number) => annualShraddhaDay(tithi(start, end), place).provisional ?? false;
    expect(provisional(at(1, '13:12'), at(2, '15:36'))).toBe(true); // both afternoons whole
    expect(provisional(at(1, '14:12'), at(2, '14:36'))).toBe(true); // equal parts
    expect(provisional(at(1, '09:00'), at(2, '08:00'))).toBe(false); // one day
    expect(provisional(at(1, '16:24'), at(2, '12:24'))).toBe(false); // neither
    expect(provisional(at(1, '14:24'), at(2, '15:24'))).toBe(false); // unequal parts
  });

  it('does not count a tithi that is only there at midday', () => {
    // The first day has it from 09:00 to 13:00, before the afternoon; the second day has it in its afternoon.
    expect(dayFor(at(1, '09:00'), at(1, '13:00'))).toBe('2027-03-01');
    expect(dayFor(at(1, '12:00'), at(2, '14:00'))).toBe('2027-03-01');
    expect(dayFor(at(1, '16:00'), at(2, '14:00'))).toBe('2027-03-02');
  });
});

describe('the next day of a month and tithi by the afternoon rule', () => {
  it('dates the fourteen pairs that no sunrise carried from 16 December 2026, in both fortnights', () => {
    // [month, tithi 1..30, day]
    const cases: [number, number, string][] = [
      [1, 14, '2027-04-19'], [2, 5, '2027-05-10'], [2, 29, '2027-06-03'], [3, 7, '2027-06-10'],
      [4, 1, '2027-07-04'], [4, 26, '2027-07-29'], [5, 3, '2027-08-04'], [5, 29, '2027-08-30'],
      [6, 21, '2027-09-21'], [7, 1, '2027-09-30'], [7, 25, '2027-10-24'], [8, 17, '2027-11-15'],
      [11, 15, '2027-02-20'], [12, 10, '2027-03-17'],
    ];
    for (const [masa, n, day] of cases) expect(next(masa, n)?.date, `${masa}/${n}`).toBe(day);
  });

  it('is often a day before the day whose sunrise has the tithi', () => {
    // The sunrise rule gave 16 April, 27 April and 9 May 2027 for these.
    expect(next(1, 10)?.date).toBe('2027-04-15');
    expect(next(1, 21)?.date).toBe('2027-04-26');
    expect(next(2, 4)?.date).toBe('2027-05-09');
  });

  it('gives every month and tithi a day inside 400 days', () => {
    const missing: string[] = [];
    for (let masa = 1; masa <= 12; masa += 1) {
      for (let n = 1; n <= 30; n += 1) if (!next(masa, n)) missing.push(`${masa}/${n}`);
    }
    expect(missing).toEqual([]);
  });

  it('says which of the cases decided', () => {
    expect(next(1, 1)).toEqual({ date: '2027-04-07', note: 'the afternoon has the tithi' });
    expect(next(1, 23)).toEqual({ date: '2027-04-28', note: 'the earlier afternoon holds more of the tithi' });
    expect(next(1, 24)).toEqual({ date: '2027-04-30', note: 'the later afternoon holds more of the tithi' });
  });

  it('never keeps a regular month date in an added month', () => {
    // 2026 had an Adhika Jyeshtha (mid May to mid June) before the regular one.
    expect(next(3, 5, '2026-05-01')?.date).toBe('2026-06-19');
    expect(next(3, 20, '2026-05-01')?.date).toBe('2026-07-04');
  });

  const added = (tithi: number, from: string, extra: Partial<TithiAnniversary> = {}, masa = 3) =>
    next(masa, tithi, from, { adhika: true, ...extra })?.date;

  it('keeps a death in an added month in that month when the year has it again', () => {
    expect(added(5, '2026-05-01')).toBe('2026-05-20');
    expect(added(20, '2026-05-01')).toBe('2026-06-05');
  });

  it('does not use the regular month of a year whose added month has passed', () => {
    // The day after the 2026 added-month rite: the regular Jyeshtha of 19 June is not used; 2027 is next.
    expect(added(5, '2026-05-21')).toBe(next(3, 5, '2026-08-01')?.date);
    expect(added(5, '2026-05-21')?.slice(0, 4)).toBe('2027');
  });

  it('keeps it in the regular month in a year without the added one', () => {
    expect(added(5, FROM)).toBe(next(3, 5)?.date);
  });

  it('gives a death in any added month a day, even just after that month has passed', () => {
    const missing: string[] = [];
    for (const from of [FROM, '2026-05-21', '2026-06-06']) {
      for (let masa = 1; masa <= 12; masa += 1) {
        for (const tithi of [1, 5, 15, 20, 30]) if (!added(tithi, from, {}, masa)) missing.push(`${from} ${masa}/${tithi}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('returns to the added month the next time it is added, years later', () => {
    // Jyeshtha is added again in 2037.
    expect(added(5, '2037-03-01')).toBe('2037-05-19');
    expect(next(3, 5, '2037-03-01')?.date).toBe('2037-06-17');
  });

  it('pairs the added month with its own regular month in the purnimanta system too', () => {
    // The engine names the dark half of the added Jyeshtha "Adhika Ashadha"; its partner is the regular dark half
    // named Ashadha, which must not be used in 2026.
    const dark = { monthSystem: 'purnimanta' as const };
    expect(added(20, '2026-05-01', dark, 4)).toBe('2026-06-05');
    expect(added(20, '2026-06-06', dark, 4)?.slice(0, 4)).toBe('2027');
  });

  it('reads the month in the family month system', () => {
    // The dark fortnight of amanta Bhadrapada is purnimanta Ashwin; the bright fortnight has one name in both.
    expect(next(7, 21, FROM, { monthSystem: 'purnimanta' })?.date).toBe(next(6, 21)?.date);
    expect(next(6, 6, FROM, { monthSystem: 'purnimanta' })?.date).toBe(next(6, 6)?.date);
    expect(next(6, 21, FROM, { monthSystem: 'purnimanta' })?.date).not.toBe(next(6, 21)?.date);
  });

  it('finds the same day from late December as from earlier in the month, and across the new year', () => {
    expect(next(10, 15, '2026-12-01')?.date).toBe(next(10, 15, '2026-12-16')?.date);
    expect(next(6, 21, '2026-12-31')?.date).toBe('2027-09-21');
    expect(next(6, 21, '2027-01-01')?.date).toBe('2027-09-21');
  });

  it('keeps a day that is today and moves on the day after', () => {
    expect(next(6, 21, '2027-09-21')?.date).toBe('2027-09-21');
    expect(next(6, 21, '2027-09-22')?.date).toBe('2028-09-10');
  });
});
