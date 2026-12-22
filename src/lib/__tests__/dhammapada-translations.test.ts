import { describe, expect, it } from 'vitest';

import { ALL_LIBRARY_ENTRIES } from '@/lib/library-content';
import { findJournalEssay } from '@/config/journal';
import { getFestivalStory } from '@/lib/festival-stories';
import { DHARM_VEERS } from '@/lib/dharm-veer';
import { translationCreditFor } from '@/lib/marketing/social/morning/verse-sources';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';

/**
 * English Dhammapada wording that followed Acharya Buddharakkhita's translation ((c) 1985 Buddhist
 * Publication Society, free distribution only) was replaced on 2026-12-22 with F. Max Muller's
 * public-domain one (Project Gutenberg ebook 2017). The strings below are Muller's, copied from that file.
 * Buddharakkhita's words are deliberately not reproduced here. See
 * docs/content-reviews/dhammapada-translations-2026-12-22.md.
 */
const MULLER: Record<number, string> = {
  "1": "All that we are is the result of what we have thought: it is founded on our thoughts, it is made up of our thoughts. If a man speaks or acts with an evil thought, pain follows him, as the wheel follows the foot of the ox that draws the carriage.",
  "2": "All that we are is the result of what we have thought: it is founded on our thoughts, it is made up of our thoughts. If a man speaks or acts with a pure thought, happiness follows him, like a shadow that never leaves him.",
  "5": "For hatred does not cease by hatred at any time: hatred ceases by love, this is an old rule.",
  "21": "Earnestness is the path of immortality (Nirvana), thoughtlessness the path of death. Those who are in earnest do not die, those who are thoughtless are as if dead already.",
  "127": "Not in the sky, not in the midst of the sea, not if we enter into the clefts of the mountains, is there known a spot in the whole world where a man might be freed from an evil deed.",
  "160": "Self is the lord of self, who else could be the lord? With self well subdued, a man finds a lord such as few can find.",
  "183": "Not to commit any sin, to do good, and to purify one's mind, that is the teaching of (all) the Awakened.",
  "273": "The best of ways is the eightfold; the best of truths the four words; the best of virtues passionlessness; the best of men he who has eyes to see.",
  "277": "‘All created things perish,’ he who knows and sees this becomes passive in pain; this is the way to purity.",
  "278": "‘All created things are grief and pain,’ he who knows and sees this becomes passive in pain; this is the way that leads to purity.",
  "279": "‘All forms are unreal,’ he who knows and sees this becomes passive in pain; this is the way that leads to purity."
};

/** Every library entry whose English quotes the verse(s) listed here. */
const QUOTED: Array<{ id: string; verses: number[] }> = [
  { id: 'dhp-1-1', verses: [1] },
  { id: 'dhp-1-2', verses: [2] },
  { id: 'dhp-1-5', verses: [5] },
  { id: 'dhp-14-7', verses: [183] },
  { id: 'dham-5', verses: [5] },
  { id: 'dham-21', verses: [21] },
  { id: 'dham-183', verses: [183] },
  { id: 'dham-273', verses: [273] },
  { id: 'dham-277', verses: [277, 278, 279] },
];

/** Shoonaya's own paraphrases, compared on 2026-12-22 and not close to any published translation. */
const COMPARED_PARAPHRASES = new Set(['dham-1-1', 'dham-1-2', 'dham-103']);

describe('Dhammapada English', () => {
  it.each(QUOTED)('library entry $id quotes Muller verbatim and names them', ({ id, verses }) => {
    const entries = ALL_LIBRARY_ENTRIES.filter((e) => e.id === id);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      for (const verse of verses) expect(entry.meaning).toContain(MULLER[verse]);
      expect(entry.attribution).toContain('F. Max Müller');
    }
  });

  it('every other Dhammapada entry with English names a translator or is a compared paraphrase', () => {
    const unaccounted = ALL_LIBRARY_ENTRIES.filter(
      (e) =>
        /dhammapada/i.test(e.source) &&
        !e.meaning.startsWith('Authentic Pali verse') &&
        !COMPARED_PARAPHRASES.has(e.id) &&
        !(e.attribution ?? '').includes('F. Max Müller'),
    ).map((e) => e.id);
    expect(unaccounted).toEqual([]);
  });

  it('the essay, the festival story and the festival card use Muller', () => {
    const essay = findJournalEssay('metta-in-age-of-reaction');
    const quotes = (essay?.sections ?? []).flatMap((s) => (s.quote ? [s.quote] : []));
    const verse5 = quotes.find((q) => q.source.startsWith('Dhammapada, Verse 5'));
    expect(verse5?.text).toBe(MULLER[5]);
    expect(verse5?.source).toContain('F. Max Müller');

    const vassa = getFestivalStory('Vassa begins (Rains Retreat)');
    expect(vassa?.shloka?.translation).toBe(MULLER[21]);
    expect(vassa?.shloka?.source).toContain('F. Max Müller');

    const card = festivalContent.festivals.find((f) =>
      (f.mantra?.sanskrit ?? '').includes('सब्बपापस्स'),
    );
    expect(card?.mantra?.translation.value.en).toBe(MULLER[183]);
  });

  it('the Dharm Veer stories that quoted a verse use Muller', () => {
    const hero = (id: string) => DHARM_VEERS.find((h) => h.id === id);
    expect(hero('buddha')?.quote?.attribution).toContain(MULLER[160]);
    expect(hero('buddha')?.quote?.attribution).toContain('F. Max Müller');
    expect(hero('moggallana')?.quote?.text).toBe(MULLER[127]);
    expect(hero('moggallana')?.quote?.attribution).toContain('F. Max Müller');
    expect(hero('naminatha')?.teaching).toBe(MULLER[5]);
  });

  it('a morning post credits Muller, and gives no credit to an unnamed Dhammapada translation', () => {
    const entry = (attribution: string) => ({ id: 'dhp-1-1', tags: ['dhammapada'], attribution }) as never;
    expect(translationCreditFor(entry('The Buddha; F. Max Müller translation (1881)'))).toBe(
      'Translation: F. Max Müller (public domain)',
    );
    expect(translationCreditFor(entry('The Buddha (Pali Canon)'))).toBeNull();
  });
});
