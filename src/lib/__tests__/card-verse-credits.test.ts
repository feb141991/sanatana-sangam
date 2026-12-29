import { describe, expect, it } from 'vitest';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { FESTIVAL_STORIES } from '../festival-stories';

// docs/content-reviews/card-verse-check-2026-12-22.md: none of the 25 verses shown on the cards was in the
// Padma Purana chapter its card credited. A verse gets a credit again only after it has been read at that
// locator; add it here in the same change.
const CREDITED: Record<string, string> = {
  'devshayani-ekadashi': 'Padma Purana, Uttarakhanda | Adhyaya 64, verse 15',
  // The Ekadashi vow, read at this verse on 2026-12-22 (approved 2026-12-23).
  'mokshada-ekadashi': 'Padma Purana, Uttara Khanda | chapter 62, verse 33',
  'padmini-ekadashi': 'Padma Purana, Uttara Khanda | chapter 62, verse 33',
  'parama-ekadashi': 'Padma Purana, Uttara Khanda | chapter 62, verse 33',
};

// Padma Purana, Uttara Khanda 64.15, as the copy the card links to reads it.
const SLEEPING_VERSE = [
  'सुप्ते त्वयि जगन्नाथे जगत्सुप्तं भवेदिदम्।',
  'विबुद्धे त्वयि बुध्येत जगत्सर्वं चराचरम्॥',
];

type Verse = {
  sanskrit: string;
  translation: {
    status: string;
    value: { en: string; hi: string };
    sourceRefs: { sourceName: string; pageOrSection?: string }[];
  };
};

const cards = festivalContent.festivals as unknown as { definitionKey: string; mantra?: Verse }[];
const shown = cards.filter((card) => card.mantra && card.mantra.translation.status !== 'pending_source');
const verseOf = (key: string) => {
  const found = shown.find((card) => card.definitionKey === key)?.mantra;
  if (!found) throw new Error(`no shown verse for ${key}`);
  return found;
};

describe('the verses shown on the festival cards', () => {
  it('credits a book only for a verse that was read there', () => {
    expect(shown).toHaveLength(79);
    const credits = Object.fromEntries(
      shown
        .filter((card) => card.mantra!.translation.sourceRefs.length > 0)
        .map((card) => [
          card.definitionKey,
          card.mantra!.translation.sourceRefs.map((ref) => `${ref.sourceName} | ${ref.pageOrSection}`).join('; '),
        ]),
    );
    expect(credits).toEqual(CREDITED);
  });

  it('prints the sleeping verse of Devshayani as the book has it, on the card and in the story', () => {
    expect(verseOf('devshayani-ekadashi').sanskrit).toBe(SLEEPING_VERSE.join(' '));
    const story = FESTIVAL_STORIES.find((entry) => entry.slug === 'Devshayani Ekadashi');
    expect(story?.shloka?.text).toBe(SLEEPING_VERSE.join('\n'));
    expect(story?.shloka?.source).toBe('Padma Purāṇa, Uttara Khaṇḍa 64.15');
  });

  it('keeps the translations to what the Sanskrit says', () => {
    const added: [string, RegExp][] = [
      ['devutthana-ekadashi', /three worlds|प्रकाशित/],
      ['nirjala-ekadashi', /intellect|बुद्धि/],
      ['rama-ekadashi', /divine consciousness/],
    ];
    for (const [key, words] of added) {
      const { en, hi } = verseOf(key).translation.value;
      expect(`${en} ${hi}`, key).not.toMatch(words);
    }
  });
});
