/**
 * Shown in place of an English translation that was removed because it came from a copyrighted translation
 * (2026-12-11: the Srimad Bhagavatam English matched the Bhaktivedanta Book Trust translation). The Sanskrit and
 * transliteration stay. Replace an entry's note with a sourced public-domain or licensed translation, with its
 * translator in `attribution`, and the entry leaves every exclusion below.
 */
export const WITHHELD_TRANSLATION_NOTE =
  'English translation withheld while a public-domain or licensed translation is sourced.';

export function hasWithheldTranslation(entry: { meaning: string }): boolean {
  return entry.meaning === WITHHELD_TRANSLATION_NOTE;
}
