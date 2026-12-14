import type { FestivalContent } from '@/lib/festival-data';
import { isEditorialFieldDisplayable, resolveFestivalList, resolveFestivalText } from '@/lib/festival-data';
import type { GeoQA } from '@/lib/seo/geo-model';

/**
 * Specific questions people ask about a festival, answered only with that festival's reviewed text, word for word.
 *
 * Only the question is written here. The answer points at a reviewed field (and, for a list, which items), so a
 * question can never add a claim, a date or a ritual rule that the reviewed content does not already make
 * (AGENTS.md section 3). A field that is not reviewed yields no answer, and the question is not shown.
 * Wording approved by the founder on 2026-12-15.
 */
type TextField = 'tagline' | 'significance';
type ListField = 'rituals' | 'dos' | 'donts';

export interface FestivalQuestion {
  question: string;
  answer: { field: TextField } | { field: ListField; items: number[] };
}

export const FESTIVAL_QUESTIONS: Readonly<Record<string, readonly FestivalQuestion[]>> = {
  'nirjala-ekadashi': [
    { question: 'Can you drink water on Nirjala Ekadashi?', answer: { field: 'donts', items: [0] } },
    { question: 'How long is the Nirjala Ekadashi fast?', answer: { field: 'rituals', items: [0] } },
    { question: 'How is the Nirjala Ekadashi fast broken?', answer: { field: 'dos', items: [2] } },
    { question: 'Why is Nirjala Ekadashi called Bhimseni Ekadashi?', answer: { field: 'significance' } },
  ],
  ekadashi: [
    { question: 'What foods are avoided on Ekadashi?', answer: { field: 'donts', items: [0] } },
    { question: 'When is the Ekadashi fast broken?', answer: { field: 'rituals', items: [3] } },
  ],
  'vaikunta-ekadashi': [
    { question: 'What is the Vaikuntha Dvaram?', answer: { field: 'significance' } },
    { question: 'Is rice eaten on Vaikunta Ekadashi?', answer: { field: 'rituals', items: [1] } },
  ],
  'samvatsari-paryushana-ends': [
    { question: 'Do Jains fast on Samvatsari?', answer: { field: 'rituals', items: [0] } },
    { question: 'What do Jains say when asking forgiveness on Samvatsari?', answer: { field: 'rituals', items: [2, 3] } },
  ],
  'guru-ram-das-gurpurab': [
    { question: 'Where and when was Guru Ram Das born?', answer: { field: 'significance' } },
  ],
  baisakhi: [
    { question: 'What happened at Anandpur Sahib on Vaisakhi in 1699?', answer: { field: 'significance' } },
  ],
};

/** The reviewed answer to one question, or null when the field is not reviewed or an item is missing. */
export function answerFestivalQuestion(festival: FestivalContent, question: FestivalQuestion): string | null {
  const { answer } = question;
  if (!('items' in answer)) {
    const field = festival[answer.field];
    if (!isEditorialFieldDisplayable(field)) return null;
    return resolveFestivalText(field) || null;
  }
  const field = festival[answer.field];
  if (!field || !isEditorialFieldDisplayable(field)) return null;
  const list = resolveFestivalList(field);
  const picked = answer.items.map((index) => list[index]);
  if (picked.length === 0 || picked.some((item) => !item)) return null;
  return picked.map((item) => (/[.!?]$/.test(item) ? item : `${item}.`)).join(' ');
}

export function festivalQuestionsFor(festival: FestivalContent): GeoQA[] {
  return (FESTIVAL_QUESTIONS[festival.definitionKey] ?? [])
    .map((question) => ({ question: question.question, answer: answerFestivalQuestion(festival, question) }))
    .filter((qa): qa is GeoQA => qa.answer !== null);
}
