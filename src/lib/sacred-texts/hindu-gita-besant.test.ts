import { describe, expect, it } from 'vitest';
import { GITA_FULL_DATA } from '@/lib/gita-full-data';
import { HINDU_SHLOKAS } from '@/lib/sacred-texts/hindu';

// 2026-12-13: 57 of these verses carried A. C. Bhaktivedanta Swami Prabhupada's copyrighted English (Bhaktivedanta
// Book Trust). Every Gita verse here must carry Annie Besant's public-domain text, the same as the library.
const besant = new Map<string, string>(GITA_FULL_DATA.map((verse) => [verse.source, verse.meaning.replace(/\s*\(\d+\)\s*$/, '')]));

describe('daily Gita verses', () => {
  const gita = HINDU_SHLOKAS.filter((entry) => /^Bhagavad Gita \d+\.\d+$/.test(entry.source));

  it('use Besant\'s public-domain English for every verse', () => {
    expect(gita.length).toBeGreaterThan(200);
    const other = gita.filter((entry) => entry.meaning !== besant.get(entry.source)).map((entry) => `${entry.id} ${entry.source}`);
    expect(other).toEqual([]);
  });

  it('carry none of the copyrighted translation\'s signature phrases', () => {
    const phrases = /Personality of Godhead|devotional service|Supersoul|Kṛṣṇa consciousness|Krishna consciousness/i;
    expect(HINDU_SHLOKAS.filter((entry) => phrases.test(entry.meaning)).map((entry) => entry.id)).toEqual([]);
  });
});
