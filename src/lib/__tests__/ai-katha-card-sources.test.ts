import { describe, expect, it } from 'vitest';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import stories from '../../../python/ai_pipeline/corpus/manifests/katha_chapter_2.json';

// 2026-12-29: six Ekadashi stories the AI answers from named other books than the Ekadashi's card, and in places
// told a story the credited chapter does not have. Each of the six names only the books, and cites only the
// chapters, that its card credits. (docs/content-reviews/card-approval-2026-12-28.md)

const CARD_FOR_STORY: Record<string, string> = {
  '2.1': 'mokshada-ekadashi',
  '2.2': 'devutthana-ekadashi',
  '2.3': 'devshayani-ekadashi',
  '2.4': 'kamika-ekadashi',
  '2.5': 'mohini-ekadashi',
  '2.6': 'vijaya-ekadashi',
};

const BOOKS = /\b(Padma|Narada|Bhavishya|Bhavishyottara|Brahmanda|Skanda|Varaha|Brahma|Brahma ?[Vv]aivarta|Vamana)\s+Pur[aā][nṇ]a/g;

type SourceRef = { sourceName?: string; pageOrSection?: string };

function creditedBy(slug: string): { books: Set<string>; locators: string } {
  const card = (festivalContent.festivals as unknown as Array<Record<string, unknown>>)
    .find((item) => item.definitionKey === slug);
  const refs = (card?.significance as { sourceRefs?: SourceRef[] } | undefined)?.sourceRefs ?? [];
  return {
    books: new Set(refs.flatMap((ref) => [...(ref.sourceName ?? '').matchAll(BOOKS)].map((match) => match[1]))),
    locators: refs.map((ref) => ref.pageOrSection ?? '').join(' | '),
  };
}

describe('the Ekadashi stories the AI answers from', () => {
  for (const [ref, slug] of Object.entries(CARD_FOR_STORY)) {
    it(`${ref} names and cites only what the ${slug} card credits`, () => {
      const story = stories.content.find((entry) => entry.ref === ref);
      const credited = creditedBy(slug);
      expect(credited.books.size).toBeGreaterThan(0);

      const named = [...`${story?.canonical_reference} ${story?.curated_lesson}`.matchAll(BOOKS)].map((match) => match[1]);
      expect(named.filter((book) => !credited.books.has(book))).toEqual([]);

      const chapters = story?.canonical_reference.match(/\d+/g) ?? [];
      expect(chapters.length).toBeGreaterThan(0);
      expect(chapters.filter((chapter) => !new RegExp(`(?<!\\d)${chapter}(?!\\d)`).test(credited.locators))).toEqual([]);
    });
  }
});
