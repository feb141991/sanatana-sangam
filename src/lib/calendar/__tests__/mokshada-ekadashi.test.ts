import { describe, expect, it } from 'vitest';
import { getVratData, lookupVratData, resolveVratSlug } from '@/lib/vrat-data';
import { calculateObservancesForYear } from '../engine';
import { CANONICAL_RULES } from '../rules';

describe('Mokshada Ekadashi', () => {
  it('has one Smarta rule and one Vaishnava rule, both switched on', () => {
    const rules = CANONICAL_RULES.filter((r) => r.slug === 'mokshada-ekadashi');
    expect(rules.map((r) => [r.variant_key ?? 'smarta', r.book_rule?.id, r.launch_status])).toEqual([
      ['smarta', 'ekadashi_smarta', 'included'],
      ['vaishnava_vidhava', 'ekadashi_vaishnava_distinct', 'included'],
    ]);
  });

  it('takes the Gita Jayanti day, and shows a Vaishnava day only where Hari Bhakti Vilasa differs', () => {
    const days = (year: number) => {
      const all = calculateObservancesForYear(year);
      const of = (slug: string, variant = 'legacy-default') =>
        all.filter((o) => o.ruleKey === `${slug}::${variant}`).map((o) => o.date);
      return {
        smarta: of('mokshada-ekadashi'),
        vaishnava: of('mokshada-ekadashi', 'vaishnava_vidhava'),
        gita: of('gita-jayanti'),
        total: all.filter((o) => o.slug === 'mokshada-ekadashi').length,
      };
    };
    // Same day for both traditions: one row, no Vaishnava duplicate.
    expect(days(2027)).toEqual({ smarta: ['2027-12-09'], vaishnava: [], gita: ['2027-12-09'], total: 1 });
    // The two readings part company: one row each.
    expect(days(2028)).toEqual({ smarta: ['2028-11-27'], vaishnava: ['2028-11-28'], gita: ['2028-11-27'], total: 2 });
  }, 360000);

  it('does not open the Vaikunta Ekadashi page', () => {
    expect(resolveVratSlug('Mokshada Ekadashi')).toBeNull();
    expect(lookupVratData('mokshada-ekadashi')).toBeNull();
    expect(getVratData('mokshada-ekadashi')?.name ?? '').not.toContain('Vaikunta');
    expect(resolveVratSlug('Vaikuntha Ekadashi')).toBe('vaikunta-ekadashi');
  });

  it('links to its own festival guide, which has the approved card', () => {
    for (const rule of CANONICAL_RULES.filter((r) => r.slug === 'mokshada-ekadashi')) {
      expect([rule.route_kind, rule.route_slug]).toEqual(['festival', 'mokshada-ekadashi']);
    }
  });
});
