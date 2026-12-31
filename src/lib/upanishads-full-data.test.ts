import { describe, expect, it } from 'vitest';
import { UPANISHADS_FULL_DATA } from './upanishads-full-data';

// The Upanishad study texts are the OCR of Hume's 1921 translation (Internet Archive), so they carry scanning marks.
// A backslash standing alone before a space or a line break is never text: it is a clause mark the scan lost, and it
// showed on the reader as a stray "\". Removing the glyph asserts nothing about the book (no punctuation is put in its
// place). Origin: 2026-12-31, 14 of the 31 backslashes in the 13 texts; found while closing the doubled "\\n" in the
// daily verses (backend AGENTS.md, "A Verse's Line Breaks Are Real Line Breaks").
//
// The other 17 sit inside words or against signs ("\Vell-dressed" for "Well", "I\Iitra" for "Mitra", "fa\t>red" for
// "favoured"): a letter was misread. Which letter is a fact of the book's page, not a guess to make here (AGENTS.md
// section 3), so they stay and are counted. The ceiling only goes down: fix one against the page and lower it.
const REMAINING_OCR_BACKSLASHES = 17;

const LONE = /(?<!\\)\\(?=[ \n]|$)/g;
const ANY = /\\/g;

describe('Upanishad full texts carry no stray backslash marks', () => {
  it('has no backslash standing alone before a space or a line break', () => {
    const offenders = UPANISHADS_FULL_DATA.flatMap((text) =>
      Array.from(text.fullText.matchAll(LONE)).map((m) => `${text.id}@${m.index}`),
    );
    expect(offenders).toEqual([]);
  });

  it('keeps the count of backslashes inside words at or under the recorded ceiling', () => {
    const count = UPANISHADS_FULL_DATA.reduce((sum, text) => sum + (text.fullText.match(ANY)?.length ?? 0), 0);
    expect(count).toBeLessThanOrEqual(REMAINING_OCR_BACKSLASHES);
  });
});
