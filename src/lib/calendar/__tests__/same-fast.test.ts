/**
 * A repeating fast is listed on its day unless that same fast is already there under its own name.
 * Origin 2026-12-22: the date writer dropped Purnima, Pradosh, Sankashti, the Mahadvadashis and a solar eclipse
 * whenever any named day shared the date. These read the calendar the generator gives.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { buildHinduCalendar, type HinduCalendarDay } from '../hindu-calendar';
import { isSameFastAlreadyListed } from '../same-fast';

describe('the 2027 calendar', () => {
  let calendar: HinduCalendarDay[];
  const datesOf = (slug: string) => calendar.filter(day => day.slug === slug).map(day => day.date);

  beforeAll(() => { calendar = buildHinduCalendar(2027); }, 300_000);

  it('keeps Purnima when the other day is another faith\'s or a named festival', () => {
    // Guru Ravidas Jayanti, Hanuman Jayanti, Buddha Purnima, Guru Purnima.
    expect(datesOf('purnima-vrat')).toEqual(expect.arrayContaining(['2027-02-20', '2027-04-20', '2027-05-20', '2027-07-18']));
  });

  it('keeps Pradosh, Sankashti and Amavasya beside a shraddha, a Sankranti or another festival', () => {
    expect(datesOf('pradosh-vrat')).toEqual(expect.arrayContaining(['2027-09-27', '2027-10-27'])); // Dvadashi shraddha, Dhanteras
    expect(datesOf('sankashti-chaturthi')).toEqual(expect.arrayContaining(['2027-09-19', '2027-10-18', '2027-12-16'])); // shraddha, Karva Chauth, Sankranti
    expect(datesOf('amavasya-vrat')).toEqual(expect.arrayContaining(['2027-06-04', '2027-09-30']));
    expect(datesOf('shravan-somvar')).toContain('2027-08-16'); // Rigveda Upakarma
  });

  it('keeps the Mahadvadashi that only unrelated days share', () => {
    expect(datesOf('vijaya-mahadvadashi')).toContain('2027-09-12'); // Onam, Vamana Jayanti, Ganeshotsav
  });

  it('does not list one fast twice', () => {
    // The named Ekadashi stands for the plain one, and covers a Mahadvadashi on its own day.
    const named = calendar.filter(day => day.slug.endsWith('-ekadashi'));
    expect(named.length).toBeGreaterThan(20);
    const plain = new Set(datesOf('ekadashi'));
    expect(named.filter(row => plain.has(row.date))).toEqual([]);
    for (const slug of ['trisprisha-mahadvadashi', 'unmilani-mahadvadashi', 'pakshavardhini-mahadvadashi']) {
      expect(datesOf(slug)).toEqual([]);
    }
    // Ganesh Jayanti (10 February) and Ganesh Chaturthi (4 September) are those months' Vinayaka Chaturthi.
    expect(datesOf('vinayaka-chaturthi')).not.toContain('2027-09-04');
    for (const row of calendar.filter(day => day.slug === 'ganesh-jayanti')) {
      expect(datesOf('vinayaka-chaturthi')).not.toContain(row.date);
    }
  });

});

describe('which named day is the same fast', () => {
  const vrat = (slug: string, date = '2027-05-05') => ({ slug, date, recurring: true });
  const named = (slug: string, date = '2027-05-05', variant_key = 'legacy-default') => ({ slug, date, variant_key });

  it('never lets a festival take the place of an eclipse, a Purnima or a Sankashti', () => {
    expect(isSameFastAlreadyListed(vrat('surya-grahan'), [named('shani-jayanti')])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('purnima-vrat'), [named('guru-purnima')])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('sankashti-chaturthi'), [named('karva-chauth')])).toBe(false);
  });

  it('keeps a Mahadvadashi when the Ekadashi on that day is not the one a Vaishnava keeps', () => {
    const smarta = named('jaya-ekadashi', '2027-05-05');
    const vaishnava = named('jaya-ekadashi', '2027-05-06', 'vaishnava_vidhava');
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi'), [smarta, vaishnava])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi', '2027-05-06'), [smarta, vaishnava])).toBe(true);
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi'), [smarta])).toBe(true);
  });
});
