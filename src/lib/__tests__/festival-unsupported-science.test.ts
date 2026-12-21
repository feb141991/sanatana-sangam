import { describe, expect, it } from 'vitest';
import content from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { FESTIVAL_STORIES } from '../festival-stories';

/**
 * Festival text is sourced to scripture, so it may not add claims that the Moon's pull acts on the body, that "science"
 * endorses a fast, or that a fast detoxifies. Found 2026-12-15 in the reviewed Ekadashi guide and story; "papal sins"
 * (papal means "of the Pope") was a mistranslation in the Vaikunta Ekadashi list.
 */
const UNSUPPORTED = /gravitation|electromagnetic|bio-?rhythm|scientific and ayurvedic|papal|detoxif|डिटॉक्स/i;

describe('festival text makes no unsupported science claims', () => {
  it('in any festival guide, in English or Hindi', () => {
    const hits = content.festivals.filter((f) => UNSUPPORTED.test(JSON.stringify(f))).map((f) => f.definitionKey);
    expect(hits).toEqual([]);
  });

  it('in the Ekadashi story', () => {
    const stories = Object.values(FESTIVAL_STORIES).filter((story) => story.slug === 'Ekadashi');
    expect(stories).toHaveLength(1);
    expect(JSON.stringify(stories[0])).not.toMatch(UNSUPPORTED);
  });
});
