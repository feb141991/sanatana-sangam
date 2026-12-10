import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GeoArticleJsonLd } from '@/components/seo/JsonLd';
import { getAllJournalEssays } from '@/config/journal';
import {
  extractJournalGeo,
  JOURNAL_TITLE_BRAND_SUFFIX,
  JOURNAL_TITLE_MAX_LENGTH,
  journalDocumentTitle,
} from '@/lib/seo/geo-extractors';

type Node = Record<string, unknown>;

function articleFor(slug: string): Node {
  const essay = getAllJournalEssays().find((e) => e.slug === slug)!;
  const url = `https://www.shoonaya.com/journal/${essay.slug}`;
  const markup = renderToStaticMarkup(createElement(GeoArticleJsonLd, { geo: extractJournalGeo(essay), url }));
  const json = markup.match(/>([\s\S]*)<\/script>/)?.[1];
  const graph = (JSON.parse(json!) as { '@graph': Node[] })['@graph'];
  return graph.find((node) => node['@type'] === 'Article')!;
}

describe('journal essay <title>', () => {
  it('keeps the brand suffix only while the whole title fits in a search result', () => {
    expect(journalDocumentTitle('Abhijit Muhurta')).toBe(`Abhijit Muhurta${JOURNAL_TITLE_BRAND_SUFFIX}`);
    const long = 'The Sacred Science of Brahma Muhurta: Astronomical Precision and Awakening';
    expect(journalDocumentTitle(long)).toBe(long);
  });

  it('never makes a published essay title longer than the limit by adding a suffix', () => {
    const essays = getAllJournalEssays();
    expect(essays.length).toBeGreaterThan(0);
    for (const essay of essays) {
      const title = journalDocumentTitle(essay.title);
      expect(title === essay.title || title.length <= JOURNAL_TITLE_MAX_LENGTH).toBe(true);
      expect(title).not.toContain('The Sanctuary Journal');
    }
  });
});

describe('journal essay Article structured data', () => {
  it('names an author, an image and the page for every published essay', () => {
    for (const essay of getAllJournalEssays()) {
      const article = articleFor(essay.slug);
      expect(article.mainEntityOfPage).toBe(`https://www.shoonaya.com/journal/${essay.slug}`);
      expect(article.image).toBe(
        `https://www.shoonaya.com/api/og/wisdom?type=journal&slug=${encodeURIComponent(essay.slug)}`,
      );
      expect((article.author as Node).name).toBe(essay.author);
    }
  });

  it('describes an editorial desk as an Organization, never a Person', () => {
    const desk = getAllJournalEssays().find((e) => e.author === 'Shoonaya Editorial');
    expect(desk).toBeDefined();
    expect(articleFor(desk!.slug).author).toEqual({
      '@type': 'Organization',
      name: 'Shoonaya Editorial',
      parentOrganization: { '@id': 'https://www.shoonaya.com/#organization' },
    });
  });

  it('describes a named writer as a Person', () => {
    const essay = { ...getAllJournalEssays()[0], author: 'Pt. Prince Sharma' };
    expect(extractJournalGeo(essay).author).toEqual({ type: 'Person', name: 'Pt. Prince Sharma' });
  });
});
