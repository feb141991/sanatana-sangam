import { beforeAll, describe, expect, it } from 'vitest';
import type { RuleCondition } from '@sangam/dharma-rules';
import { calculateOccurrencesWithEvaluator, selectEvaluatorMatch } from '../materialize';

// Founder decisions 2026-11-26 (not council ratified):
// - Dhanteras: when Ashwin Krishna Trayodashi touches neither day's pradosha, the day it is at sunrise (Day 2).
// - Vaishnava (Gaudiya/ISKCON) Janmashtami: Ashtami at sunrise decides; Rohini only breaks a two-sunrise tie.
const day = (date: string, diagnostics: string[] = []) => ({ date, reasoning: [], diagnostics });
const PRIMARY_FAIL = { qualified: false as const, reasoning: [], diagnostics: [] };
const FALLBACK: RuleCondition[] = [{ type: 'tithi_presence', tithi: 13, period: 'sunrise', mode: 'at' }];
const PREFERENCE: RuleCondition[] = [{ type: 'nakshatra_presence', nakshatra: 'rohini', period: 'sunrise', mode: 'touches' }];
const evaluateOn = (hitDates: string[], extra: string[] = []) =>
  (_c: RuleCondition[], date: string) => (hitDates.includes(date) ? { qualified: true as const, reasoning: [], diagnostics: extra } : PRIMARY_FAIL);
const WINDOW = ['2028-10-14', '2028-10-15', '2028-10-16', '2028-10-17'];

describe('selectEvaluatorMatch', () => {
  it('keeps a single primary day and ignores the fallback', () => {
    expect(selectEvaluatorMatch({ qualified: [day('2026-11-06')], vrddhiDates: [], fallbackConditions: FALLBACK, windowDates: WINDOW, evaluate: evaluateOn(['2028-10-16']) }))
      .toEqual(day('2026-11-06'));
  });

  it('uses the fallback only when no day passes the primary rule, and marks it', () => {
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: [], fallbackConditions: FALLBACK, windowDates: WINDOW, evaluate: evaluateOn(['2028-10-16']) }))
      .toEqual(day('2028-10-16', ['fallback_conditions']));
  });

  it('never chooses between two fallback days, or a vrddhi fallback day', () => {
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: [], fallbackConditions: FALLBACK, windowDates: WINDOW, evaluate: evaluateOn(['2028-10-15', '2028-10-16']) })).toBeNull();
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: [], fallbackConditions: FALLBACK, windowDates: WINDOW, evaluate: evaluateOn(['2028-10-16'], ['vrddhi_tithi']) })).toBeNull();
  });

  it('leaves a no-date year unresolved when the rule has no fallback', () => {
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: [], windowDates: WINDOW, evaluate: evaluateOn(['2028-10-16']) })).toBeNull();
  });

  it('breaks a two-sunrise tie only when exactly one candidate meets the preference', () => {
    const vrddhi = [day('2030-08-21', ['vrddhi_tithi']), day('2030-08-22', ['vrddhi_tithi'])];
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: vrddhi, vrddhiPreference: PREFERENCE, windowDates: [], evaluate: evaluateOn(['2030-08-22']) }))
      .toEqual(day('2030-08-22', ['vrddhi_tithi', 'vrddhi_preference']));
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: vrddhi, vrddhiPreference: PREFERENCE, windowDates: [], evaluate: evaluateOn([]) })).toBeNull();
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: vrddhi, vrddhiPreference: PREFERENCE, windowDates: [], evaluate: evaluateOn(['2030-08-21', '2030-08-22']) })).toBeNull();
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: vrddhi, windowDates: [], evaluate: evaluateOn(['2030-08-22']) })).toBeNull();
  });

  it('does not use the fallback to settle a vrddhi year', () => {
    const vrddhi = [day('2028-10-15', ['vrddhi_tithi']), day('2028-10-16', ['vrddhi_tithi'])];
    expect(selectEvaluatorMatch({ qualified: [], vrddhiDates: vrddhi, fallbackConditions: FALLBACK, windowDates: WINDOW, evaluate: evaluateOn(['2028-10-16']) })).toBeNull();
  });
});

describe('2028 at Ujjain on the production evaluator path', () => {
  let rows: ReturnType<typeof calculateOccurrencesWithEvaluator>;
  beforeAll(() => { rows = calculateOccurrencesWithEvaluator(2028); }, 600_000);

  // Since 2026-12-15 the founder's ruling is that the books decide: Vasant Panchami, Dhanteras, Ekadashi and (second
  // pass, same day) Hartalika Teej take their day from Dharmasindhu (book_day). Sankashti still uses the 2026-11-26/27 ruling.
  // Hartalika 2028: Tritiya runs 08:44 on 22 Aug to 05:10 on 23 Aug, before that sunrise, so the later day holds none and
  // the text takes the earlier. The date is the one the 2026-11-26 kshaya ruling gave; only the evaluator's own
  // 'kshaya_previous_day' tag is gone, because the book rule no longer goes through that fallback.
  it('2028: Vasant Panchami 31 Jan, Hartalika Teej 22 Aug, Sankashti 8 Aug, Smarta and Vaishnava Ekadashi', () => {
    const on = (slug: string) => rows.resolved.filter(r => r.slug === slug);
    expect(on('vasant-panchami').map(r => r.date)).toEqual(['2028-01-31']);
    expect(on('hartalika-teej').map(r => r.date)).toEqual(['2028-08-22']);
    expect(on('hartalika-teej')[0].diagnostics).not.toContain('kshaya_previous_day');
    expect(on('sankashti-chaturthi').map(r => r.date)).toContain('2028-08-08');
    expect(on('sankashti-chaturthi').map(r => r.date)).not.toContain('2028-08-09');
    // Dashami touches dawn on 16 August: Smartas keep that day, Vaishnavas the next (Hari Bhakti Vilasa).
    for (const slug of ['ekadashi', 'aja-ekadashi']) {
      const august = on(slug).filter(r => r.date === '2028-08-16' || r.date === '2028-08-17');
      expect(august.map(r => [r.date, r.variant_key === 'vaishnava_vidhava']).sort()).toEqual([
        ['2028-08-16', false], ['2028-08-17', true],
      ]);
    }
    expect(rows.unresolved.filter(u => ['vasant-panchami', 'hartalika-teej', 'sankashti-chaturthi', 'ekadashi'].includes(u.slug))).toEqual([]);
  });

  it('Dhanteras is 15 Oct, the evening Trayodashi (Dharmasindhu)', () => {
    const dhanteras = rows.resolved.filter(r => r.slug === 'dhanteras');
    expect(dhanteras.map(r => r.date)).toEqual(['2028-10-15']);
    expect(rows.unresolved.some(u => u.slug === 'dhanteras')).toBe(false);
  });

  it('Vaishnava Janmashtami is 13 Aug (Ashtami at sunrise); Smarta is unchanged', () => {
    const janmashtami = rows.resolved.filter(r => r.slug === 'krishna-janmashtami');
    expect(janmashtami.find(r => r.variant_key === 'vaishnava')?.date).toBe('2028-08-13');
    expect(janmashtami.find(r => r.variant_key === 'smarta')?.date).toBe('2028-08-13');
    expect(rows.unresolved.some(u => u.slug === 'krishna-janmashtami')).toBe(false);
  });
});
