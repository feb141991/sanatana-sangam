import { describe, expect, it } from 'vitest';
import { getAllJournalEssays } from '@/config/journal';
import { journalDocumentTitle } from '@/lib/seo/geo-extractors';
import { JOURNAL_SEARCH_TITLES } from './journal-search-titles';

describe('journal search titles', () => {
  const essays = getAllJournalEssays();

  it('every published essay has a search title of 60 characters or fewer', () => {
    // 2026-12-10: 42 of 80 essays had titles search engines cut off, up to 107 characters.
    for (const essay of essays) {
      expect(journalDocumentTitle(essay.title, essay.slug).length, essay.slug).toBeLessThanOrEqual(60);
    }
  });

  it('only names published essays, and only shortens them', () => {
    const bySlug = new Map(essays.map((e) => [e.slug, e]));
    for (const [slug, searchTitle] of Object.entries(JOURNAL_SEARCH_TITLES)) {
      const essay = bySlug.get(slug);
      expect(essay, `${slug} is not a published essay`).toBeDefined();
      expect(searchTitle.length, slug).toBeLessThan(essay!.title.length);
    }
  });

  it('keeps the brand suffix when the short title leaves room for it', () => {
    expect(journalDocumentTitle('x', 'karwa-chauth-moonrise-astronomy-and-global-cities'))
      .toBe('Karwa Chauth Moonrise Around the World | Shoonaya');
  });
});
