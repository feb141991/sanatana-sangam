import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { nextAnnualShraddhaDate } from '@sangam/dharma-rules';
import {
  bookPitruPakshaDay,
  observesPitruPaksha,
  readPitruPakshaChoices,
  resolveFamilyPitruPakshaDay,
  type SavedDeathTithi,
} from './kul-pitru-paksha';
import { getMahalayaShraddhaDate } from './pitru-paksha-shraddha';

const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };

const saved = (masa: number, paksha: 'shukla' | 'krishna', tithi: number, monthSystem: 'amanta' | 'purnimanta' = 'amanta'): SavedDeathTithi =>
  ({ masa, paksha, tithi, monthSystem });

describe('the day the book gives', () => {
  it('keeps the death tithi number for either fortnight', () => {
    expect(bookPitruPakshaDay(saved(1, 'shukla', 5))).toEqual({ day: 5, reason: 'same_tithi' });
    expect(bookPitruPakshaDay(saved(11, 'krishna', 8))).toEqual({ day: 8, reason: 'same_tithi' });
    expect(bookPitruPakshaDay(saved(3, 'shukla', 1))).toEqual({ day: 1, reason: 'same_tithi' });
  });

  it('moves Purnima, Chaturdashi and Amavasya to Sarva Pitru Amavasya and says why', () => {
    expect(bookPitruPakshaDay(saved(4, 'shukla', 15))).toEqual({ day: 15, reason: 'purnima' });
    expect(bookPitruPakshaDay(saved(4, 'krishna', 15))).toEqual({ day: 15, reason: 'amavasya' });
    expect(bookPitruPakshaDay(saved(4, 'shukla', 14))).toEqual({ day: 15, reason: 'chaturdashi' });
    expect(bookPitruPakshaDay(saved(4, 'krishna', 14))).toEqual({ day: 15, reason: 'chaturdashi' });
  });

  it('moves the Mahalaya to Amavasya when the yearly shraddha itself falls on that tithi in the fortnight', () => {
    // Bhadrapada dark fortnight: month 6 in the amanta count, month 7 (Ashvina) in the purnimanta count.
    expect(bookPitruPakshaDay(saved(6, 'krishna', 6))).toEqual({ day: 15, reason: 'annual_in_fortnight' });
    expect(bookPitruPakshaDay(saved(7, 'krishna', 6, 'purnimanta'))).toEqual({ day: 15, reason: 'annual_in_fortnight' });
    expect(bookPitruPakshaDay(saved(6, 'krishna', 6, 'purnimanta'))).toEqual({ day: 6, reason: 'same_tithi' });
    expect(bookPitruPakshaDay(saved(6, 'shukla', 6))).toEqual({ day: 6, reason: 'same_tithi' });
    // The purnimanta count wraps: Chaitra's dark fortnight is Phalguna's in the amanta count.
    expect(bookPitruPakshaDay(saved(1, 'krishna', 6, 'purnimanta'))).toEqual({ day: 6, reason: 'same_tithi' });
  });

  it('agrees with the engine about which purnimanta month is the fortnight', () => {
    const yearly = (masa: number) => nextAnnualShraddhaDate(
      { tithi: 15 + 6, masa, adhika: false, monthSystem: 'purnimanta' }, '2027-08-01', UJJAIN,
    )!.date;
    const fortnight = nextAnnualShraddhaDate(
      { tithi: 15 + 6, masa: 6, adhika: false, monthSystem: 'amanta' }, '2027-08-01', UJJAIN,
    )!.date;
    expect(yearly(7)).toBe(fortnight);
    expect(yearly(6)).not.toBe(fortnight);
  });
});

describe('the date of the day', () => {
  const on = (tithi: SavedDeathTithi, chosen: number | null, from: string) =>
    resolveFamilyPitruPakshaDay(tithi, chosen, from, UJJAIN);

  it('dates the day in the Pitru Paksha on or after today by the afternoon rule', () => {
    expect(on(saved(1, 'shukla', 6), null, '2027-09-01')).toMatchObject({
      date: '2027-09-21', day: 6, label: 'Shashthi of Pitru Paksha', reason: 'same_tithi', chosen_day: null, provisional: false,
    });
    // Once it has passed, the next year's.
    expect(on(saved(1, 'shukla', 6), null, '2027-09-22')!.date.slice(0, 4)).toBe('2028');
  });

  it('puts Sarva Pitru on the same date as the app Mahalaya Amavasya', () => {
    const family = on(saved(4, 'krishna', 15), null, '2027-09-01')!;
    expect(family.date).toBe('2027-09-29');
    expect(family.date).toBe(getMahalayaShraddhaDate(family.date, UJJAIN));
    expect(family.label).toBe('Sarva Pitru Amavasya');
  });

  it('can be Purnima, which is just before the fortnight', () => {
    const purnima = on(saved(1, 'shukla', 6), 0, '2027-09-01')!;
    expect(purnima).toMatchObject({ label: 'Bhadrapada Purnima', reason: 'family_choice', chosen_day: 0 });
    expect(purnima.date < on(saved(1, 'shukla', 6), 1, '2027-09-01')!.date).toBe(true);
    expect(purnima.date >= '2027-09-13' && purnima.date <= '2027-09-16').toBe(true);
  });

  it('follows the family choice and still says what the book gives', () => {
    expect(on(saved(1, 'shukla', 6), 9, '2027-09-01')).toMatchObject({
      day: 9, label: 'Navami of Pitru Paksha', reason: 'family_choice', chosen_day: 9, book_day: 6,
      book_label: 'Shashthi of Pitru Paksha', book_reason: 'same_tithi',
    });
  });

  it('ignores a stored value that is not a day', () => {
    for (const bad of [16, -1, 2.5, Number.NaN, undefined]) {
      expect(on(saved(1, 'shukla', 6), bad as number, '2027-09-01')).toMatchObject({ day: 6, chosen_day: null });
    }
  });

  it('marks a day the two authorities would split', () => {
    expect(on(saved(1, 'shukla', 11), null, '2028-09-01')).toMatchObject({ date: '2028-09-14', provisional: true });
  });
});

describe('who it is for', () => {
  it('is for a Hindu or unset profile only', () => {
    for (const tradition of [null, undefined, '', 'hindu']) expect(observesPitruPaksha(tradition)).toBe(true);
    for (const tradition of ['sikh', 'jain', 'buddhist', 'other']) expect(observesPitruPaksha(tradition)).toBe(false);
  });
});

describe('reading the families choices', () => {
  function client(results: Array<{ data: unknown; error: { code: string } | null }>) {
    const calls: string[] = [];
    let index = 0;
    const builder: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) => resolve(results[index++]),
    };
    for (const method of ['select', 'in', 'not', 'order', 'limit', 'gt']) {
      builder[method] = () => { calls.push(method); return builder; };
    }
    return { supabase: { from: () => builder } as unknown as SupabaseClient, calls };
  }

  it('returns the chosen days by event', async () => {
    const { supabase } = client([{ data: [{ id: 'event-1', pitru_paksha_day: 9 }], error: null }]);
    expect([...await readPitruPakshaChoices(supabase, ['kul-1'])]).toEqual([['event-1', 9]]);
  });

  it('holds no choice where the column does not exist yet', async () => {
    const { supabase } = client([{ data: null, error: { code: '42703' } }]);
    expect((await readPitruPakshaChoices(supabase, ['kul-1'])).size).toBe(0);
  });

  it('throws on any other failure, so it never passes for nothing chosen', async () => {
    const { supabase } = client([{ data: null, error: { code: '57014' } }]);
    await expect(readPitruPakshaChoices(supabase, ['kul-1'])).rejects.toThrow('57014');
  });

  it('pages past the first batch of rows', async () => {
    const page = Array.from({ length: 500 }, (_, i) => ({ id: `event-${i}`, pitru_paksha_day: 1 }));
    const { supabase, calls } = client([{ data: page, error: null }, { data: [{ id: 'event-z', pitru_paksha_day: 2 }], error: null }]);
    expect((await readPitruPakshaChoices(supabase, ['kul-1'])).size).toBe(501);
    expect(calls).toContain('gt');
  });
});
