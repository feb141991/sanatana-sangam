import { describe, expect, it } from 'vitest';
import { fastingScienceEssay } from '../../config/journal-fasting-science';

/**
 * The fasting essay said that a water fast (Jalahar) detoxifies, flushes the lymph and cleanses cells, that water on a
 * fruit-fast day flushes metabolic toxins, and that "the Shastras" set out three tiers of fasting. None of it had a
 * source. Removed 2026-12-22. The Langhana section's claims are a separate review and are not covered here.
 */
const CLAIM = /detox|toxin|lymphatic|cellular cleans|flush|Shastras (distinguish|categori)/i;

describe('the fasting essay does not promise that a fast cleanses the body', () => {
  it('in the tiers of fasting, wherever they are described', () => {
    const tiers = [
      ...fastingScienceEssay.keyTakeaways.filter((t) => t.includes('Jalahar')),
      ...fastingScienceEssay.sections.filter((s) => s.heading.includes('Tiers')).flatMap((s) => s.paragraphs),
      ...fastingScienceEssay.practiceGuidance!.steps,
    ];
    expect(tiers.length).toBeGreaterThanOrEqual(10);
    expect(tiers.filter((t) => CLAIM.test(t))).toEqual([]);
  });
});
