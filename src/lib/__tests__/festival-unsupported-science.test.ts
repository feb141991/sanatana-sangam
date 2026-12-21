import { describe, expect, it } from 'vitest';
import content from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { FESTIVAL_STORIES } from '../festival-stories';

/**
 * Festival text is sourced to scripture, so it may not add claims that the Moon's pull acts on the body, that "science"
 * endorses a fast, or that a fast detoxifies. Found 2026-12-15 in the reviewed Ekadashi guide and story; "papal sins"
 * (papal means "of the Pope") was a mistranslation in the Vaikunta Ekadashi list.
 */
const UNSUPPORTED = /gravitation|electromagnetic|bio-?rhythm|scientific and ayurvedic|papal|detoxif|डिटॉक्स/i;
/** Health promises found in the stories on 2026-12-17. What a book says goes in with its passage: see
 * docs/content-reviews/festival-health-claims-sources-2026-12-17.md. */
const HEALTH = /bloodstream|purifies the blood|immun(e|ity)|toxins|cellular|digestive (tract|system|imbalance)|bio-energetic|winter physiology|\bMedically\b/i;

describe('festival text makes no unsupported science claims', () => {
  it('in any festival guide, in English or Hindi', () => {
    const hits = content.festivals.filter((f) => UNSUPPORTED.test(JSON.stringify(f))).map((f) => f.definitionKey);
    expect(hits).toEqual([]);
  });

  it('in any festival story', () => {
    const hits = FESTIVAL_STORIES.filter((story) => UNSUPPORTED.test(JSON.stringify(story)) || HEALTH.test(JSON.stringify(story)));
    expect(hits.map((story) => story.slug)).toEqual([]);
  });

  it('states Ayurveda and the grain rule only with the passage it was read in', () => {
    const text = (slug: string) => FESTIVAL_STORIES.find((story) => story.slug === slug)?.significance ?? '';
    expect(text('Ekadashi')).toContain('Padma Purana (Kriya Khanda 22.45–50)');
    expect(text('Amalaki Ekadashi')).toContain('Sushruta Samhita (Sutrasthana 46.143–144)');
    expect(text('Shattila Ekadashi')).toContain('Charaka Samhita (Sutrasthana 27.30)');
    // The Sushruta Samhita has summer build up vata, not pitta.
    expect(text('Varuthini Ekadashi')).toContain('Sushruta Samhita (Sutrasthana 6.10–11)');
    expect(text('Varuthini Ekadashi')).not.toMatch(/pitta/i);
  });

  it('credits the Ekadashi verse to the text that holds it', () => {
    const shloka = FESTIVAL_STORIES.find((story) => story.slug === 'Ekadashi')?.shloka;
    expect(shloka?.source).toBe('Agni Purāṇa 187.2');
    expect(shloka?.text).toContain('तत्र सन्निहितो हरिः');
  });
});
