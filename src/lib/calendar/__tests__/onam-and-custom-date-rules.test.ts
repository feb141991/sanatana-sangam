import { describe, expect, it } from 'vitest';
import { getSunriseForDateStr, computeAstronomy } from '@sangam/panchang-engine';
import { calculateObservancesForYearCorrected } from '../engine';
import { calculateOccurrencesWithEvaluator, EVALUATOR_RULES } from '../materialize';
import { formatOccurrencesToResults } from '../observance-formatter';

// 2026-12-13. Onam was tested against a LUNAR month, so it came a month early in 8 of the 10 years 2027-2036
// (16 August 2027 for 12 September). It is the Thiruvonam star in the Malayalam SOLAR month Chingam.
// The same change added engine rules for Vivah Panchami, Shani Jayanti and Ahoi Ashtami.
const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const dates = (rows: Array<{ slug: string; date: string }>, slug: string) =>
  rows.filter(row => row.slug === slug).map(row => row.date);

describe('Onam and the custom-date rules', () => {
  it('puts Onam in Chingam, including the awkward years', () => {
    const expected: Record<number, string> = {
      2027: '2027-09-12', // the lunar rule gave 16 August
      2031: '2031-08-30', // the star holds at no sunrise: the day it runs in
      2032: '2032-09-16', // twice in Chingam: the later
    };
    for (const [year, date] of Object.entries(expected)) {
      expect(dates(calculateObservancesForYearCorrected(Number(year), UJJAIN), 'onam')).toEqual([date]);
      const sun = computeAstronomy(getSunriseForDateStr(date, UJJAIN).sunrise!).sunSidereal;
      expect(Math.floor(sun / 30)).toBe(4); // Simha
    }
  }, 120000);

  it('dates Vivah Panchami at sunrise and Shani Jayanti on the later new-moon day', () => {
    const rows = calculateObservancesForYearCorrected(2027, UJJAIN);
    expect(dates(rows, 'vivah-panchami')).toEqual(['2027-12-03']);
    expect(dates(rows, 'shani-jayanti')).toEqual(['2027-06-04']);
  }, 120000);

  it('dates Ahoi Ashtami by the moonrise of its night, with the star-breaking day beside it', () => {
    const ahoi = (year: number) => calculateOccurrencesWithEvaluator(year, UJJAIN).resolved
      .filter(row => row.slug === 'ahoi-ashtami')
      .map(row => ({
        date: row.date,
        other: row.reasons?.find(reason => reason.code === 'alternative_date')?.details?.date ?? null,
      }));
    // 2031: Ashtami holds at both moonrises, so the later night. 2032: moonrise 25, evening rule 26.
    expect(ahoi(2031)).toEqual([{ date: '2031-11-07', other: null }]);
    expect(ahoi(2032)).toEqual([{ date: '2032-10-25', other: '2032-10-26' }]);
  }, 360000);

  it('keeps one Ahoi rule variant: a second row would read as a dispute and blank the date', () => {
    const rule = EVALUATOR_RULES.find(candidate => candidate.slug === 'ahoi-ashtami');
    expect(rule?.variants).toHaveLength(1);

    const [result] = formatOccurrencesToResults([{
      id: 'ahoi-2032', date: '2032-10-25', year: 2032, calendar_profile: 'legacy-ujjain', variant_key: 'standard',
      publication_status: 'published', review_status: 'reviewed', verification_status: 'verified', audit_status: 'passed',
      computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
      reasons: [{ code: 'alternative_date', text: 'If your family ends the fast on seeing the stars',
        details: { date: '2032-10-26', label: 'Family custom' } }],
      observance_definitions: { slug: 'ahoi-ashtami', display_name: 'Ahoi Ashtami', kind: 'vrat', tradition: 'hindu', active: true },
    }], [], 'hindu', 'legacy-ujjain', null, '2032-10-01', '2032-10-31');

    expect(result.status).toBe('resolved');
    expect(result.civilDate).toBe('2032-10-25');
    expect(result.reasons).toEqual([]);
    expect(result.alternatives).toEqual([expect.objectContaining({
      civilDate: '2032-10-26',
      note: 'If your family ends the fast on seeing the stars',
      profile: { calendar: 'legacy-ujjain', tradition: 'Family custom' },
    })]);
  });
});
