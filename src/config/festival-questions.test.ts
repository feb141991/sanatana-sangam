import { describe, expect, it } from 'vitest';
import { FESTIVAL_QUESTIONS, answerFestivalQuestion, festivalQuestionsFor } from '@/config/festival-questions';
import { isFestivalPublishable, lookupFestivalData, type FestivalContent } from '@/lib/festival-data';
import { extractFestivalGeo } from '@/lib/seo/geo-extractors';

describe('specific festival questions', () => {
  it('every question belongs to a published festival and is answered by its reviewed text', () => {
    const unanswered: string[] = [];
    for (const [key, questions] of Object.entries(FESTIVAL_QUESTIONS)) {
      const festival = lookupFestivalData(key);
      expect(festival && isFestivalPublishable(festival), key).toBe(true);
      for (const question of questions) {
        if (!answerFestivalQuestion(festival!, question)) unanswered.push(`${key}: ${question.question}`);
      }
    }
    expect(unanswered).toEqual([]);
  });

  it('appear first on the festival page, and a generic question with the same answer is dropped', () => {
    const festival = lookupFestivalData('nirjala-ekadashi')!;
    const qa = extractFestivalGeo(festival).qa;
    expect(qa.slice(0, 4).map((item) => item.question)).toEqual(FESTIVAL_QUESTIONS['nirjala-ekadashi'].map((q) => q.question));
    expect(qa[0].answer).toBe('Do not drink water or consume any grain, fruit, or liquid until Dwadashi sunrise.');
    expect(qa.map((item) => item.question)).not.toContain('What is the significance of Nirjala Ekadashi?');
    expect(new Set(qa.map((item) => item.answer)).size).toBe(qa.length);
  });

  it('show nothing when the field they point at is not reviewed', () => {
    const festival = lookupFestivalData('nirjala-ekadashi')!;
    const unreviewed: FestivalContent = { ...festival, donts: { ...festival.donts!, status: 'pending_source' } };
    expect(festivalQuestionsFor(unreviewed).map((item) => item.question)).not.toContain('Can you drink water on Nirjala Ekadashi?');
    expect(festivalQuestionsFor(unreviewed)).toHaveLength(3);
  });
});
