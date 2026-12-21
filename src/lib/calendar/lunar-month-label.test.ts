import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lunarMonthLabel } from './lunar-month-label';
import { CalendarFactory } from '@/lib/strategies/CalendarFactory';

describe('lunarMonthLabel', () => {
  it('gives one name in Shukla paksha and both, marked, in Krishna paksha', () => {
    expect(lunarMonthLabel(new Date('2026-12-20T06:30:00Z'))?.text).toBe('Margashirsha');
    expect(lunarMonthLabel(new Date('2026-11-26T06:30:00Z'))?.text)
      .toBe('Kartika (Amanta) / Margashirsha (Purnimanta)');
  });

  it('names a leap month once and never invents a purnimanta leap name', () => {
    expect(lunarMonthLabel(new Date('2026-05-25T06:30:00Z'))?.text).toBe('Adhika Jyeshtha');
    expect(lunarMonthLabel(new Date('2026-06-10T06:30:00Z'))?.text).toBe('Adhika Jyeshtha (Amanta)');
    expect(lunarMonthLabel(new Date('2026-06-20T06:30:00Z'))?.text).toBe('Jyeshtha');
  });

  it('returns null for an invalid instant instead of a name', () => {
    expect(lunarMonthLabel(new Date('nonsense'))).toBeNull();
  });
});

describe('the era shown beside a year', () => {
  it.each([['vedic', 'Vikram Samvat'], ['jain', 'V.N.S.'], ['buddhist_lunar', 'B.E.'], ['nanakshahi', 'Nanakshahi']])(
    '%s names its era, not a year name', (type, era) => {
      const day = CalendarFactory.getStrategy(type).calculate(new Date('2026-12-21T06:30:00Z'), 28.61, 77.2, 'Asia/Kolkata');
      expect(day.eraName).toBe(era);
    });
});

describe('the legacy solar-derived masaName (D1) and the year name are never shown to a person', () => {
  // PanchangWidget is imported by nothing; delete this entry with the file.
  const UNUSED = new Set(['src/components/PanchangWidget.tsx']);

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sourceFiles(path);
      return /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : [];
    });
  }

  const root = process.cwd();
  // Screens and components, and every route: a route can print the value too. On 2026-12-21 the text version of the
  // city Panchang (api/content-negotiation, a .ts file) was doing so while this test read .tsx files only.
  const files = sourceFiles(resolve(root, 'src'))
    .map((path) => path.slice(root.length + 1))
    .filter((path) => path.endsWith('.tsx') || path.startsWith('src/app/'));

  // PanchangData.samvatName counts the sixty-year cycle in a way that matches neither the northern nor the southern
  // almanac (it gave "Saumya" for Vikram 2083), so it stays off screen until a book settles which count to use.
  it.each(['masaName', 'samvatName'])('no screen or route reads %s', (field) => {
    expect(files.length).toBeGreaterThan(300);
    const readers = files.filter((path) => new RegExp(`\\b${field}\\b`).test(readFileSync(resolve(root, path), 'utf8')));
    expect(readers.filter((path) => !UNUSED.has(path))).toEqual([]);
  });

  it('the one listed file is still imported by nothing', () => {
    const importers = files.filter((path) => /components\/PanchangWidget['"]|\.\/PanchangWidget['"]/.test(readFileSync(resolve(root, path), 'utf8')));
    expect(importers).toEqual([]);
  });
});
