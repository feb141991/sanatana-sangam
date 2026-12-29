import { describe, expect, it } from 'vitest';
import { ownReading, type ReadingMethods } from '../own-reading';

const row = (slug: string, date: string, variant_key: string | null, place = 23.1765) =>
  ({ observance_definitions: { slug }, date, variant_key, computed_latitude: place, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' });

const smarta: ReadingMethods = { ekadashiMethod: 'smarta', janmashtamiMethod: 'smarta_nishita' };
const vaishnava: ReadingMethods = { ekadashiMethod: 'vaishnava_suddha', janmashtamiMethod: 'vaishnava_rohini' };
const days = (rows: ReturnType<typeof row>[], methods?: ReadingMethods, options?: { onlyIfSure?: boolean }) =>
  ownReading(rows, methods, options).rows.map(r => r.date);

describe('ownReading', () => {
  // Pausha Putrada Ekadashi, January 2027 at Ujjain.
  const putrada = [row('putrada-ekadashi', '2027-01-18', 'smarta'), row('putrada-ekadashi', '2027-01-19', 'vaishnava_vidhava')];

  it('gives each person their own day, and everybody else the Smarta one', () => {
    expect(days(putrada, smarta)).toEqual(['2027-01-18']);
    expect(days(putrada, vaishnava)).toEqual(['2027-01-19']);
    expect(days(putrada)).toEqual(['2027-01-18']);
    expect(days(putrada, { ekadashiMethod: 'unknown', janmashtamiMethod: 'unknown' })).toEqual(['2027-01-18']);
  });

  it('knows that another day exists', () => {
    const { rows, otherDays } = ownReading(putrada, vaishnava);
    expect(otherDays.get(rows[0])).toEqual([putrada[0]]);
  });

  it('gives a Vaishnava the common day where there is no separate one', () => {
    const common = [row('mokshada-ekadashi', '2027-12-09', 'standard')];
    expect(days(common, vaishnava)).toEqual(['2027-12-09']);
    expect(ownReading(common, vaishnava).otherDays.size).toBe(0);
  });

  it('goes by the Janmashtami method for Janmashtami, in the new and the old labels', () => {
    for (const label of ['vaishnava', 'gaudiya_iskcon']) {
      const janmashtami = [row('krishna-janmashtami', '2027-08-24', 'smarta'), row('krishna-janmashtami', '2027-08-25', label)];
      expect(days(janmashtami, { ekadashiMethod: 'smarta', janmashtamiMethod: 'vaishnava_rohini' })).toEqual(['2027-08-25']);
      expect(days(janmashtami, { ekadashiMethod: 'vaishnava_suddha', janmashtamiMethod: 'smarta_nishita' })).toEqual(['2027-08-24']);
    }
  });

  it('keeps the places apart, and the same fast in another month', () => {
    const elsewhere = row('putrada-ekadashi', '2027-01-18', 'standard', 51.5);
    const august = row('putrada-ekadashi', '2027-08-13', 'standard');
    expect(ownReading([...putrada, elsewhere, august], vaishnava).rows).toEqual([putrada[1], elsewhere, august]);
  });

  it('reminds a Vaishnava of nothing when only the Smarta day is approved, but still shows it', () => {
    expect(days([putrada[0]], vaishnava)).toEqual(['2027-01-18']);
    expect(days([putrada[0]], vaishnava, { onlyIfSure: true })).toEqual([]);
    expect(days([putrada[0]], smarta, { onlyIfSure: true })).toEqual(['2027-01-18']);
    expect(days([putrada[1]], smarta, { onlyIfSure: true })).toEqual([]);
  });
});
