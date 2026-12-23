import { describe, expect, it } from 'vitest';
import { getPitruPakshaBannerCopy, getPitruPakshaDay } from '../pitru-paksha';
import { getMahalayaShraddhaDate, withAfternoonMahalaya } from '../pitru-paksha-shraddha';

// Founder decision 2026-12-16: the Amavasya shraddha day follows the book's afternoon rule (Dharmasindhu); the day
// count of the window (sunrise) is unchanged. Ujjain, the app's reference place.
const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const day = (date: string) => {
  const info = getPitruPakshaDay(date, UJJAIN);
  return info ? withAfternoonMahalaya(info, UJJAIN) : null;
};

describe('the Mahalaya mark follows the afternoon rule, the count follows sunrise', () => {
  it('2026: the afternoon day and the window end agree on 10 October', () => {
    expect(getMahalayaShraddhaDate('2026-10-01', UJJAIN)).toBe('2026-10-10');
    expect(day('2026-10-10')).toMatchObject({ day: 14, totalDays: 14, isMahalaya: true, tithiName: 'Mahalaya Amavasya' });
    expect(day('2026-10-09')).toMatchObject({ day: 13, isMahalaya: false });
  });

  it('2027: Mahalaya is 29 September (Day 14); 30 September is Day 15 of 15 and not Mahalaya', () => {
    expect(getMahalayaShraddhaDate('2027-09-20', UJJAIN)).toBe('2027-09-29');
    expect(day('2027-09-29')).toMatchObject({ day: 14, totalDays: 15, isMahalaya: true, tithiName: 'Mahalaya Amavasya' });
    const last = day('2027-09-30')!;
    expect(last).toMatchObject({ day: 15, totalDays: 15, isMahalaya: false });
    expect(last.tithiName).toBe(last.sunriseTithiName);
    expect(last.tithiName).not.toBe('Mahalaya Amavasya');
  });

  it('exactly one day of the window is Mahalaya, in every year 2026 to 2040, and it is the book day', () => {
    for (let year = 2026; year <= 2040; year += 1) {
      const book = getMahalayaShraddhaDate(`${year}-09-15`, UJJAIN);
      expect(book, `${year} has a book date`).not.toBeNull();
      const marked: string[] = [];
      for (let k = -2; k <= 3; k += 1) {
        const d = new Date(Date.parse(`${book}T00:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);
        if (day(d)?.isMahalaya) marked.push(d);
      }
      expect(marked, `${year}`).toEqual([book]);
      expect(day(book!), `${year} book day is inside the window`).not.toBeNull();
    }
  });

  it('never changes the day number or the window length', () => {
    for (const date of ['2026-09-27', '2026-09-30', '2027-09-16', '2027-09-29', '2027-09-30', '2028-09-18']) {
      const before = getPitruPakshaDay(date, UJJAIN)!;
      const after = withAfternoonMahalaya(before, UJJAIN);
      expect({ day: after.day, totalDays: after.totalDays, date: after.date }).toEqual({ day: before.day, totalDays: before.totalDays, date: before.date });
    }
  });
});

describe('the banner and reminder text never name a tithi', () => {
  const TITHIS = /Pratipada|Dwitiya|Tritiya|Chaturthi|Panchami|Shashthi|Saptami|Ashtami|Navami|Dashami|Ekadashi|Dwadashi|Trayodashi|Chaturdashi|Purnima/;

  it('names a count, not a sunrise tithi, on every day of 2026, 2027 and 2028', () => {
    let checked = 0;
    for (const [from, to] of [['2026-09-27', '2026-10-10'], ['2027-09-16', '2027-09-30'], ['2028-09-04', '2028-09-18']]) {
      for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
        const info = day(new Date(t).toISOString().slice(0, 10))!;
        const copy = getPitruPakshaBannerCopy(info);
        expect(`${copy.title} ${copy.subtitle}`, info.date).not.toMatch(TITHIS);
        checked += 1;
      }
    }
    expect(checked).toBe(14 + 15 + 15);
  });
});
