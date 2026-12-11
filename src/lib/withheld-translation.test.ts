import { describe, expect, it } from 'vitest';
import { ALL_LIBRARY_ENTRIES } from '@/lib/library-content';
import { BHAGAVATAM_CANTO_1_CH_1 } from '@/lib/data/bhagavatam-canto-1-ch-1';
import { BHAGAVATAM_CANTO_1_CH_2 } from '@/lib/data/bhagavatam-canto-1-ch-2';
import { BHAGAVATAM_CANTO_1_CH_3 } from '@/lib/data/bhagavatam-canto-1-ch-3';
import { getDharmaReferences } from '@/lib/dharma-sources';
import { WITHHELD_TRANSLATION_NOTE, hasWithheldTranslation } from '@/lib/withheld-translation';

// 2026-12-11: the Bhagavatam English came from the Bhaktivedanta Book Trust translation (copyrighted) and was removed.
describe('withheld Bhagavatam translation', () => {
  const bhagavatam = ALL_LIBRARY_ENTRIES.filter((entry) => entry.category === 'bhagavatam');

  it('shows no English on any Bhagavatam verse until a sourced translation replaces it', () => {
    expect(bhagavatam.length).toBeGreaterThanOrEqual(50);
    const withEnglish = bhagavatam.filter((entry) => !hasWithheldTranslation(entry) && !entry.attribution?.match(/translat/i));
    expect(withEnglish.map((entry) => entry.id)).toEqual([]);
    for (const chapter of [BHAGAVATAM_CANTO_1_CH_1, BHAGAVATAM_CANTO_1_CH_2, BHAGAVATAM_CANTO_1_CH_3]) {
      expect((chapter.verses ?? []).length).toBeGreaterThan(0);
      expect((chapter.verses ?? []).every((verse) => verse.meaning === WITHHELD_TRANSLATION_NOTE)).toBe(true);
    }
  });

  it('keeps the original Sanskrit and transliteration', () => {
    for (const entry of bhagavatam) {
      expect(entry.original.length, entry.id).toBeGreaterThan(10);
      expect(entry.transliteration.length, entry.id).toBeGreaterThan(10);
    }
  });

  it('never offers a withheld verse as an AI reference', () => {
    const refs = getDharmaReferences('Srimad Bhagavatam Krishna devotion bhakti', 'hindu', 20);
    expect(refs.some((ref) => ref.id.startsWith('bhag-'))).toBe(false);
  });
});
