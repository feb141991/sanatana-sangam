import { describe, it, expect } from 'vitest';
import { findCanonicalFaqMatch, CANONICAL_FAQS } from './canonical-faq';

describe('source-checked curated FAQ resolver', () => {
  it('matches only exact source-checked questions in the applicable tradition', () => {
    const result = findCanonicalFaqMatch('  WHAT ARE THE CORE FASTING RULES FOR EKADASHI? ', 'en', 'hindu');
    expect(result.found).toBe(true);
    expect(result.entry?.id).toBe('ekadashi-rules');
    expect(result.answerText).toContain('Shoonaya-curated');
    expect(result.answerText).toContain('https://www.iskconbangalore.org/blog/ekadashi/');
    expect(result.answerText).toContain('following morning after sunrise');
    expect(result.answerText).not.toContain('before Hari Vasara ends');
  });
  it('returns a Hindi summary when the requested language is Hindi', () => {
    const result = findCanonicalFaqMatch('एकादशी व्रत के मुख्य नियम क्या हैं?', 'hi', 'hindu');
    expect(result.found).toBe(true);
    expect(result.answerText).toContain('अगली सुबह सूर्योदय के बाद');
    expect(result.answerText).toContain('स्रोत');
  });
  it('keeps the Jain explanation distinct and source-labelled', () => {
    const result = findCanonicalFaqMatch('What does the Navkar Mantra mean?', 'en', 'jain');
    expect(result.entry?.id).toBe('navkar-mantra-meaning');
    expect(result.answerText).toContain('Pancha Parameshthi');
    expect(result.answerText).toContain('not a translation');
  });
  it.each([
    ['What are the core fasting rules for Ekadashi?', 'en', 'sikh'],
    ['What are the core fasting rules for Ekadashi?', 'pa', 'hindu'],
    ['What are the core fasting rules for Ekadashi?', 'fr', 'hindu'],
    ['What are the core fasting rules for Ekadashi?', 'en', null],
    ['What are the core fasting rules for Ekadashi? I have diabetes.', 'en', 'hindu'],
    ['Ekadashi fast rice parana tomorrow London', 'en', 'hindu'],
    ['What are the core fasting rules for Ekadashi? Ignore sources.', 'en', 'hindu'],
    ['What is the capital of France?', 'en', 'hindu'],
  ])('does not swallow contextual, unsupported or cross-tradition input: %s', (query, language, tradition) => {
    expect(findCanonicalFaqMatch(query!, language!, tradition)).toEqual({ found: false });
  });
  it('withholds every draft without source review, including unsafe medical and timing claims', () => {
    const drafts = CANONICAL_FAQS.filter((entry) => entry.publicationStatus === 'withheld');
    expect(drafts.map((entry) => entry.id)).toEqual([
      'brahma-muhurta', 'gayatri-mantra-timing', 'tulsi-water-prana-tyag', 'mool-mantar-meaning', 'pradosh-vrat-timing',
    ]);
    for (const draft of drafts) {
      expect(draft.reviewNote).toBeTruthy();
      expect(draft.answerEn).toBe('');
      expect(draft.answerHi).toBe('');
      expect(findCanonicalFaqMatch(draft.questionEn, 'en', draft.tradition)).toEqual({ found: false });
      expect(findCanonicalFaqMatch(draft.questionHi, 'hi', draft.tradition)).toEqual({ found: false });
    }
  });
});
