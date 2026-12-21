import { describe, expect, it } from 'vitest';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { FESTIVAL_STORIES } from '../festival-stories';

// Checked against the BaniDB database on 2026-12-22 (docs/content-reviews/mantra-check-2026-12-22.md).
// The first of the two lines that were printed for Lohri. It is not in Gurbani in this form, so it may not
// come back on a card or a story, for any festival, from an old draft or a copy.
const WITHDRAWN = 'ਸਭੇ ਜੀਅ ਸਮਾਲਿ ਨਿਰੰਜਨੁ';

const story = (slug: string) => {
  const found = FESTIVAL_STORIES.find((entry) => entry.slug === slug);
  if (!found) throw new Error(`no story for ${slug}`);
  return found;
};

describe('Sikh lines and credits corrected on 2026-12-22', () => {
  it('keeps the withdrawn lines off every card and story', () => {
    expect(JSON.stringify(festivalContent)).not.toContain(WITHDRAWN);
    expect(JSON.stringify(FESTIVAL_STORIES)).not.toContain(WITHDRAWN);
  });

  it('credits the Bandhi Chhor line to the stanza it is in', () => {
    expect(story('Bandhi Chhor Divas').shloka?.source).toBe('Bhai Gurdas Ji Vaaran (Vaar 26, Pauri 20)');
  });

  it('does not credit the Har Krishan line to Bhai Gurdas, who died before that Guru was born', () => {
    const entry = story('Guru Har Krishan Gurpurab');
    expect(entry.shloka?.source).toContain('Var Sri Bhagauti');
    expect([entry.shloka?.source, ...entry.rituals].join(' ')).not.toContain('Bhai Gurdas');
  });
});
