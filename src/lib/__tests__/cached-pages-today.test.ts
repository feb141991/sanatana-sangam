import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// A page that reads the clock while it renders is showing "today" to someone.
// Next.js serves a cached copy of an expired page to the next visitor before it
// rebuilds it, so a day-long cache can show a crawler or a reader yesterday's
// date, tithi or daily pick, or an older one on a quiet page.
//
// This reads the page files only: a date worked out inside an imported module
// is not seen here.
const APP_DIR = join(process.cwd(), 'src/app');
const MAX_CACHE_SECONDS = 3600;
const READS_THE_CLOCK = /\bnew Date\(\)|\bDate\.now\(\)/;

function pageFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(path);
    return entry.name === 'page.tsx' ? [path] : [];
  });
}

const clockPages = pageFiles(APP_DIR)
  .map((path) => ({ path: relative(APP_DIR, path), source: readFileSync(path, 'utf8') }))
  .filter(({ source }) => !source.startsWith("'use client'") && READS_THE_CLOCK.test(source));

describe('pages that show "today" are not cached for long', () => {
  it('finds the pages it is meant to watch', () => {
    const found = clockPages.map((page) => page.path);
    expect(found).toContain('(main)/panchang/today/page.tsx');
    expect(found).toContain('(main)/bhakti/page.tsx');
    expect(found).toContain('(main)/bhakti/katha/page.tsx');
  });

  it('caches none of them for more than an hour', () => {
    const tooLong = clockPages.filter(({ source }) => {
      const seconds = /^export const revalidate = ([\d_]+)/m.exec(source)?.[1];
      return seconds !== undefined && Number(seconds.replaceAll('_', '')) > MAX_CACHE_SECONDS;
    });
    expect(tooLong.map((page) => page.path)).toEqual([]);
  });
});
