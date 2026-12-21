import { describe, expect, it } from 'vitest';
import { fastingScienceEssay } from '../../config/journal-fasting-science';

/**
 * The fasting essay promised that a fast detoxifies, flushes the lymph, cleanses cells, burns visceral fat, triggers
 * autophagy and burns away toxins, and credited "the Shastras" with three tiers of fasting. None of it had a source.
 * Removed 2026-12-22. Langhana is now stated from the Charaka Samhita (Sutra Sthana 22) and the "supreme medicine"
 * saying from the Mitakshara, where it names fever and diarrhoea only. The slug keeps its old wording so links still work.
 */
const CLAIM = /detox|toxin|lymphatic|cellular|visceral|autophag|sludge|flush|Shastras (distinguish|categori)/i;

describe('the fasting essay does not promise that a fast cleanses the body', () => {
  it('anywhere a reader sees it', () => {
    const { slug: _slug, ...shown } = fastingScienceEssay;
    const text = JSON.stringify(shown);
    expect(text.length).toBeGreaterThan(5000);
    expect(text.match(new RegExp(CLAIM, 'gi')) ?? []).toEqual([]);
  });

  it('states the supreme-medicine saying with the illnesses and the passage it comes from', () => {
    const refs = fastingScienceEssay.citations.map((c) => c.reference);
    expect(refs).toContain('Vijnaneshvara, Mitakshara on Yajnavalkya Smriti 3.219 (Prayashchitta Adhyaya).');
    expect(refs).toContain('Charaka Samhita, Sutra Sthana, Chapter 22 (Langhanabrimhaniya Adhyaya).');
    const langhana = fastingScienceEssay.sections.find((s) => s.heading.startsWith('Langhana'))!.paragraphs.join(' ');
    expect(langhana).toContain('in fever and in diarrhoea, fasting is the supreme medicine');
    expect(langhana).toContain('(22.36–37)');
  });
});
