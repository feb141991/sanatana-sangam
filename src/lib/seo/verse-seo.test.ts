import { describe, expect, it } from 'vitest';
import { ALL_LIBRARY_ENTRIES } from '@/lib/library-content';
import sitemap from '@/app/sitemap';
import { getSitemapVerseIds, hasNamedPublicDomainTranslation, verseHeading } from './verse-seo';

describe('verseHeading', () => {
  it('does not repeat a source the title already names', () => {
    expect(verseHeading({ title: 'Bhagavad Gita 2.47', source: 'Bhagavad Gita 2.47' })).toBe('Bhagavad Gita 2.47');
    expect(verseHeading({ title: 'Srimad Bhagavatam 1.1.1 — The Absolute Truth', source: 'Srimad Bhagavatam 1.1.1' }))
      .toBe('Srimad Bhagavatam 1.1.1 — The Absolute Truth');
    expect(verseHeading({ title: 'Gita 2.47', source: 'Bhagavad Gita 2.47' })).toBe('Bhagavad Gita 2.47');
    expect(verseHeading({ title: 'Gayatri Mantra', source: 'Rigveda 3.62.10' })).toBe('Gayatri Mantra — Rigveda 3.62.10');
  });

  it('no verse page title says the same thing twice', () => {
    for (const entry of ALL_LIBRARY_ENTRIES) {
      const [first, second] = verseHeading(entry).split(' — ');
      if (second !== undefined) expect(second, entry.id).not.toBe(first);
    }
  });
});

describe('verse pages in the sitemap', () => {
  it('lists only verses whose English names a public-domain translator, each once', () => {
    const ids = getSitemapVerseIds();
    expect(new Set(ids).size).toBe(ids.length);
    const byId = new Map(ALL_LIBRARY_ENTRIES.map((e) => [e.id, e]));
    for (const id of ids) expect(hasNamedPublicDomainTranslation(byId.get(id)!), id).toBe(true);
    // 2026-12-11: Besant Gita 701, Growse Ramcharitmanas 60, Hume Upanishads 13, Griffith/Müller Vedas 35.
    // 2026-12-22: plus 9 Dhammapada verses whose English is now Müller's and names him.
    expect(ids.length).toBe(818);
  });

  it('leaves out verses with no recorded translator', () => {
    expect(hasNamedPublicDomainTranslation({ attribution: 'Sukadeva Goswami' })).toBe(false);
    expect(hasNamedPublicDomainTranslation({ attribution: 'Rigveda Khilani (Sri Suktam); Public Domain Translation' })).toBe(false);
    expect(hasNamedPublicDomainTranslation({ attribution: undefined })).toBe(false);
  });

  it('the sitemap carries those verse pages and no others', async () => {
    const urls = (await sitemap()).map((r) => r.url).filter((u) => u.includes('/pathshala/verse/'));
    expect(urls.length).toBe(getSitemapVerseIds().length);
    expect(urls).toContain('https://www.shoonaya.com/pathshala/verse/gita-2-47');
  });
});
