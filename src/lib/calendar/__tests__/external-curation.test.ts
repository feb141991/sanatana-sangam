import { describe, expect, it } from 'vitest';
import { isPublishable } from '../engine';
import { CANONICAL_RULES } from '../rules';
import { EXTERNALLY_CURATED_SLUGS, allExternallyCuratedReadiness, UJJAIN_REFERENCE } from '../external-curation';

const NOW_COMPUTED = [
  'vat-savitri-amavasya', 'vat-savitri-purnima', 'nag-panchami', 'guru-purnima',
  'gupt-navratri-ashadha-begins', 'gupt-navratri-magha-begins', 'jagannath-rath-yatra',
];

describe('externally curated annual observances', () => {
  it('has nothing left to be entered by hand', () => {
    expect([...EXTERNALLY_CURATED_SLUGS]).toEqual([]);
    expect(allExternallyCuratedReadiness()).toEqual([]);
    expect(UJJAIN_REFERENCE).toMatchObject({
      calendar_profile: 'legacy-ujjain',
      variant_key: 'legacy-default',
      computed_timezone: 'Asia/Kolkata',
    });
  });

  it('computes the former hand-entered observances from a book day rule', () => {
    for (const slug of NOW_COMPUTED) {
      const rule = CANONICAL_RULES.find((candidate) => candidate.slug === slug);
      expect(rule?.book_rule, slug).toBeDefined();
      expect(rule?.derivability, slug).toBeUndefined();
      expect(isPublishable(rule!), slug).toBe(true);
    }
  });
});
