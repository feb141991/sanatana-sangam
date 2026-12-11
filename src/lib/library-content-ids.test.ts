import { describe, expect, it } from 'vitest';
import { ALL_LIBRARY_ENTRIES, getLibraryEntryById } from '@/lib/library-content';

describe('library entry ids', () => {
  it('are unique, so every verse page can be opened', () => {
    const seen = new Set<string>();
    const duplicates = ALL_LIBRARY_ENTRIES.map((entry) => entry.id).filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
    expect(duplicates).toEqual([]);
  });

  it('keeps the Heart Sutra and Metta Sutta essence cards apart from verse 1', () => {
    expect(getLibraryEntryById('heart-sutra-mantra')?.original).toMatch(/^Gate gate/);
    expect(getLibraryEntryById('heart-sutra-1')?.title).toMatch(/Verse 1/);
    expect(getLibraryEntryById('metta-essence')?.original).toMatch(/^Sabbe sattā/);
    expect(getLibraryEntryById('metta-1')?.title).toMatch(/Verse 1/);
  });
});
