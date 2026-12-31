import { describe, expect, it } from 'vitest';
import { getDailySacredText, DHAMMA_VERSES, SHABADS, JAIN_SUTRAS, DAILY_WISDOM_TEXTS } from '../sacred-texts';
import { BUDDHIST_VERSES } from './buddhist';
import { HINDU_SHLOKAS } from './hindu';
import { SHLOKAS, getTodayShloka } from '../shlokas';

describe('Sacred Texts & Traditions Pool', () => {
  it('Buddhist pool contains exactly 365 Dhammapada verses', () => {
    expect(BUDDHIST_VERSES.length).toBe(365);
    expect(DHAMMA_VERSES.length).toBe(365);
  });

  it('Hindu pool contains exactly 365 classical verses', () => {
    expect(HINDU_SHLOKAS.length).toBe(365);
    expect(SHLOKAS.length).toBe(365);
  });

  it('Jain pool contains exactly 365 canonical verses and sutras', () => {
    expect(JAIN_SUTRAS.length).toBe(365);
  });

  it('Sikh pool contains exactly 365 sacred shabads from Sri Guru Granth Sahib', () => {
    expect(SHABADS.length).toBe(365);
  });

  it('Universal wisdom pool contains exactly 365 classical verses', () => {
    expect(DAILY_WISDOM_TEXTS.length).toBe(365);
  });

  it('every Universal wisdom verse has valid original, transliteration, meaning, and source', () => {
    for (const u of DAILY_WISDOM_TEXTS) {
      expect(u.id).toBeGreaterThanOrEqual(1);
      expect(u.id).toBeLessThanOrEqual(365);
      expect(u.tradition).toBe('other');
      expect(u.original.trim().length).toBeGreaterThan(0);
      expect(u.transliteration.trim().length).toBeGreaterThan(0);
      expect(u.meaning.trim().length).toBeGreaterThan(0);
      expect(u.source.trim().length).toBeGreaterThan(0);
    }
  });

  it('rotates deterministically without repeating across 365 days for Universal wisdom', () => {
    const seen = new Set<string>();
    for (let day = 0; day < 365; day++) {
      const verse = getDailySacredText('other', day);
      expect(verse).not.toBeNull();
      expect(seen.has(verse!.original)).toBe(false);
      seen.add(verse!.original);
    }
    expect(seen.size).toBe(365);
  });

  it('every Sikh shabad has valid original, transliteration, meaning, and source', () => {
    for (const s of SHABADS) {
      expect(s.id).toBeGreaterThanOrEqual(1);
      expect(s.id).toBeLessThanOrEqual(365);
      expect(s.tradition).toBe('sikh');
      expect(s.original.trim().length).toBeGreaterThan(0);
      expect(s.transliteration.trim().length).toBeGreaterThan(0);
      expect(s.meaning.trim().length).toBeGreaterThan(0);
      expect(s.source.trim().length).toBeGreaterThan(0);
    }
  });

  it('rotates deterministically without repeating across 365 days for Sikh', () => {
    const seen = new Set<string>();
    for (let day = 0; day < 365; day++) {
      const verse = getDailySacredText('sikh', day);
      expect(verse).not.toBeNull();
      expect(seen.has(verse!.original)).toBe(false);
      seen.add(verse!.original);
    }
    expect(seen.size).toBe(365);
  });

  it('every Jain verse has valid original, transliteration, meaning, and source', () => {
    for (const j of JAIN_SUTRAS) {
      expect(j.id).toBeGreaterThanOrEqual(1);
      expect(j.id).toBeLessThanOrEqual(365);
      expect(j.tradition).toBe('jain');
      expect(j.original.trim().length).toBeGreaterThan(0);
      expect(j.transliteration.trim().length).toBeGreaterThan(0);
      expect(j.meaning.trim().length).toBeGreaterThan(0);
      expect(j.source.trim().length).toBeGreaterThan(0);
    }
  });

  it('rotates deterministically without repeating across 365 days for Jain', () => {
    const seen = new Set<string>();
    for (let day = 0; day < 365; day++) {
      const verse = getDailySacredText('jain', day);
      expect(verse).not.toBeNull();
      expect(seen.has(verse!.source)).toBe(false);
      seen.add(verse!.source);
    }
    expect(seen.size).toBe(365);
  });

  it('every Buddhist verse has valid original, transliteration, meaning, and source', () => {
    for (const v of BUDDHIST_VERSES) {
      expect(v.id).toBeGreaterThanOrEqual(1);
      expect(v.id).toBeLessThanOrEqual(365);
      expect(v.tradition).toBe('buddhist');
      expect(v.original.trim().length).toBeGreaterThan(0);
      expect(v.transliteration.trim().length).toBeGreaterThan(0);
      expect(v.meaning.trim().length).toBeGreaterThan(0);
      expect(v.source).toMatch(/^Dhammapada, Verse \d+ — /);
    }
  });

  it('every Hindu verse has valid sanskrit, transliteration, meaning, and source', () => {
    for (const s of SHLOKAS) {
      expect(s.id).toBeGreaterThanOrEqual(1);
      expect(s.id).toBeLessThanOrEqual(365);
      expect(s.sanskrit.trim().length).toBeGreaterThan(0);
      expect(s.transliteration.trim().length).toBeGreaterThan(0);
      expect(s.meaning.trim().length).toBeGreaterThan(0);
      expect(s.source.trim().length).toBeGreaterThan(0);
    }
  });

  it('rotates deterministically without repeating across 365 days for Buddhist', () => {
    const seen = new Set<string>();
    for (let day = 0; day < 365; day++) {
      const verse = getDailySacredText('buddhist', day);
      expect(verse).not.toBeNull();
      expect(seen.has(verse!.source)).toBe(false);
      seen.add(verse!.source);
    }
    expect(seen.size).toBe(365);
  });

  it('getTodayShloka returns a valid shloka with non-empty fields', () => {
    const today = getTodayShloka('Asia/Kolkata');
    expect(today).toBeDefined();
    expect(today.sanskrit.length).toBeGreaterThan(0);
    expect(today.transliteration.length).toBeGreaterThan(0);
    expect(today.meaning.length).toBeGreaterThan(0);
    expect(today.source.length).toBeGreaterThan(0);
  });

  it('existing traditions return non-null DailySacredText', () => {
    expect(getDailySacredText('sikh', 0)).toMatchObject({
      original: expect.any(String),
      transliteration: expect.any(String),
      meaning: expect.any(String),
      source: expect.any(String),
    });
    expect(getDailySacredText('jain', 0)).toMatchObject({
      original: expect.any(String),
      transliteration: expect.any(String),
      meaning: expect.any(String),
      source: expect.any(String),
    });
    expect(getDailySacredText('other', 0)).toMatchObject({
      original: expect.any(String),
      transliteration: expect.any(String),
      meaning: expect.any(String),
      source: expect.any(String),
    });
    expect(getDailySacredText('hindu', 0)).toBeNull(); // Hindu uses shlokas.ts
  });
});

// A verse breaks its lines with a real line break. The two characters backslash and "n" are never text a person should
// read: both apps print the string as it comes, so they show up on screen between the two halves of the verse.
// Origin: 2026-12-31, seen on Native Home and Pathshala in place of the line break of Gita 2.47. 234 strings in
// hindu.ts (121 original, 113 transliteration) had been written with a doubled escape since e230a02 (2026-11-13);
// the other pools use the single escape. The words were right; only the break character was wrong.
describe('verse text holds line breaks, never a literal backslash', () => {
  const stray = (rows: ReadonlyArray<Record<string, unknown>>, label: string) =>
    rows.flatMap((row) =>
      Object.entries(row)
        .filter(([, value]) => typeof value === 'string' && value.includes('\\'))
        .map(([field]) => `${label}#${String(row.id)}.${field}`),
    );

  it('no verse field in any tradition pool contains a backslash', () => {
    const offenders = [
      ...stray(HINDU_SHLOKAS, 'hindu'),
      ...stray(BUDDHIST_VERSES, 'buddhist'),
      ...stray(JAIN_SUTRAS, 'jain'),
      ...stray(SHABADS, 'sikh'),
      ...stray(DAILY_WISDOM_TEXTS, 'other'),
    ];
    // Reported by name so a failure says which verse and field to open.
    expect(offenders).toEqual([]);
  });

  it('what the daily shloka and sacred-text routes read has none either', () => {
    expect(stray(SHLOKAS, 'shlokas')).toEqual([]);
    const served = (['sikh', 'buddhist', 'jain', 'other'] as const).flatMap((tradition) =>
      Array.from({ length: 365 }, (_, day) => getDailySacredText(tradition, day)).flatMap((verse, day) =>
        stray([{ id: `${tradition}-day-${day}`, ...(verse as Record<string, unknown>) }], 'served'),
      ),
    );
    expect(served).toEqual([]);
  });

  it('Gita 2.47, the first daily verse, is two real lines in Sanskrit and in transliteration', () => {
    const first = HINDU_SHLOKAS[0];
    expect(first.original.split('\n')).toHaveLength(2);
    expect(first.transliteration.split('\n')).toHaveLength(2);
    expect(first.original.split('\n')[0]).toBe('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।');
  });
});
