/**
 * Saved sampradaya -> tradition_profiles row -> festival-date method (2026-12-08).
 * The rows below are production's tradition_profiles on 2026-12-08 plus the
 * `vaishnava` row added by migration 20261209100000.
 */
import { describe, expect, it } from 'vitest';
import {
  pickTraditionProfileRow,
  sampradayaDateMethod,
  traditionProfileLookupSlugs,
  type TraditionProfileMethodRow,
} from '../tradition-profile-lookup';

const rows: TraditionProfileMethodRow[] = [
  { slug: 'gaudiya_iskcon', ekadashi_method: 'vaishnava_suddha' },
  { slug: 'shaiva', ekadashi_method: 'smarta' },
  { slug: 'shakta', ekadashi_method: 'smarta' },
  { slug: 'smarta', ekadashi_method: 'smarta' },
  { slug: 'sri_vaishnava', ekadashi_method: 'vaishnava_suddha' },
  { slug: 'swaminarayan', ekadashi_method: 'vaishnava_suddha' },
  { slug: 'unspecified', ekadashi_method: 'smarta' },
  { slug: 'vaishnava', ekadashi_method: 'vaishnava_suddha' },
];

describe('traditionProfileLookupSlugs', () => {
  it("translates the app's 'iskcon' to gaudiya_iskcon", () => {
    expect(traditionProfileLookupSlugs('iskcon', true)).toEqual(['gaudiya_iskcon', 'unspecified']);
  });

  it('adds the unspecified fallback only when the caller allows it', () => {
    expect(traditionProfileLookupSlugs('khalsa', false)).toEqual(['khalsa']);
    expect(traditionProfileLookupSlugs(null, false)).toEqual([]);
    expect(traditionProfileLookupSlugs(null, true)).toEqual(['unspecified']);
    expect(traditionProfileLookupSlugs('  ', true)).toEqual(['unspecified']);
  });
});

describe('pickTraditionProfileRow', () => {
  it('prefers the first slug, whatever order the rows come back in', () => {
    const reversed = [...rows].reverse();
    expect(pickTraditionProfileRow(reversed, ['shaiva', 'unspecified'])?.slug).toBe('shaiva');
  });

  it('returns null for a failed read, so the caller never falls back to Smarta on an error', () => {
    expect(pickTraditionProfileRow(null, ['gaudiya_iskcon', 'unspecified'])).toBeNull();
  });
});

describe('sampradayaDateMethod (sent by /api/traditions)', () => {
  it.each([
    ['iskcon', 'vaishnava', false],
    ['vaishnava', 'vaishnava', false],
    ['swaminarayan', 'vaishnava', false],
    ['smarta', 'smarta', false],
    ['shaiva', 'smarta', false],
    ['shakta', 'smarta', false],
    ['arya_samaj', 'smarta', true],
    ['veerashaiva', 'smarta', true],
    ['advaita_vedanta', 'smarta', true],
    ['other', 'smarta', true],
  ] as const)("Hindu '%s' -> %s (fallback %s)", (key, method, fallback) => {
    expect(sampradayaDateMethod('hindu', key, rows)).toEqual({
      date_method: method,
      date_method_is_fallback: fallback,
    });
  });

  it('says nothing for a non-Hindu tradition or when the method table could not be read', () => {
    const none = { date_method: null, date_method_is_fallback: false };
    expect(sampradayaDateMethod('sikh', 'khalsa', rows)).toEqual(none);
    expect(sampradayaDateMethod('hindu', 'iskcon', null)).toEqual(none);
  });
});
