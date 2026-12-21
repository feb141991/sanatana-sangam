import { describe, expect, it } from 'vitest';
import { bookDays } from '../book-days.js';

// Rama Navami at Ujjain under Dharmasindhu's midday rule. A reading of OCR text, not checked by a pandit.
const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const day = (year: number) => bookDays({ id: 'ram_navami', month: 'Chaitra', tithis: [9] }, year, UJJAIN);

describe('Rama Navami follows midday', () => {
  it('takes the Ashtami-joined day when only its midday has Navami, however long Navami lasts next morning', () => {
    // 2026: Navami begins about 11:50 on 26 March and runs past three muhurtas after sunrise on the 27th.
    expect(day(2026)).toEqual([{ date: '2026-03-26', note: 'Navami at midday' }]);
    expect(day(2028).map(d => d.date)).toEqual(['2028-04-03']);
  });

  it('takes the later day when midday has Navami on both', () => {
    expect(day(2032)).toEqual([{ date: '2032-04-19', note: 'midday has Navami on both days: the later' }]);
  });

  it('keeps the earlier day, marked provisional, when the Smarta Ekadashi would fall on the parana day', () => {
    expect(day(2029)).toEqual([expect.objectContaining({ date: '2029-04-22', provisional: true })]);
  });
});
