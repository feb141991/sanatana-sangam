import { ALL_LIBRARY_ENTRIES, type LibraryEntry } from '@/lib/library-content';

/**
 * Search title for a Pathshala verse page. Most entries repeat their source in the title
 * ("Bhagavad Gita 2.47" from "Bhagavad Gita 2.47", or "Srimad Bhagavatam 1.1.1 — The Absolute Truth"
 * from "Srimad Bhagavatam 1.1.1"), which produced titles like "Bhagavad Gita 2.47 — Bhagavad Gita 2.47".
 * Name the source only when the title does not already contain it.
 */
export function verseHeading(entry: Pick<LibraryEntry, 'title' | 'source'>): string {
  const title = entry.title.trim();
  const source = entry.source.trim();
  if (!source || title.includes(source)) return title;
  if (source.includes(title)) return source;
  return `${title} — ${source}`;
}

/**
 * Translators whose English is in the public domain and is named in an entry's attribution.
 * A verse page is offered to search engines through the sitemap only when its English
 * translation is traceable to one of these. Most entries name only the original author, so
 * where their English came from is not recorded (AGENTS.md section 3); those pages stay
 * reachable by links but are not promoted.
 */
export const SITEMAP_VERSE_TRANSLATORS = [
  'Annie Besant',
  'Frederic Salmon Growse',
  'Robert Ernest Hume',
  'Ralph T. H. Griffith',
  'F. Max Müller',
] as const;

export function hasNamedPublicDomainTranslation(entry: Pick<LibraryEntry, 'attribution'>): boolean {
  const attribution = entry.attribution ?? '';
  return SITEMAP_VERSE_TRANSLATORS.some((name) => attribution.includes(name));
}

/** Verse ids for the sitemap: named public-domain translation only, each id once. */
export function getSitemapVerseIds(entries: readonly LibraryEntry[] = ALL_LIBRARY_ENTRIES): string[] {
  const ids = new Set<string>();
  for (const entry of entries) {
    if (hasNamedPublicDomainTranslation(entry)) ids.add(entry.id);
  }
  return [...ids];
}
