import { describe, expect, it } from 'vitest';
import { getGeneratedFallback, FALLBACK_YEARS } from './festival-fallback.generated';
import { CANONICAL_RULES } from './calendar/rules';

describe('backup festival list', () => {
  // 2026-12-24: the builder looked up top-level rules only, so every observance that sits under
  // another (the Navratri days, Durga Ashtami, Maha Navami, Dussehra) was missing from the list.
  it('holds every switched-on observance that sits under another, in every year', () => {
    const subSlugs = CANONICAL_RULES.filter(rule => rule.launch_status === 'included')
      .flatMap(rule => rule.sub_observances ?? [])
      .filter(sub => sub.launch_status !== 'deferred')
      .map(sub => sub.slug);
    expect(subSlugs).toContain('dussehra');

    for (const year of FALLBACK_YEARS) {
      const listed = new Set(getGeneratedFallback(year).map(entry => entry.slug));
      expect(subSlugs.filter(slug => !listed.has(slug))).toEqual([]);
    }
  });
});
