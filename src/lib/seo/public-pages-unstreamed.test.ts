import { existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';

/**
 * A `loading.tsx` above a page makes Next.js send the loading screen first and the page afterwards,
 * inside a `hidden` block that only a script reveals. AI search crawlers generally do not run scripts.
 * AGENTS.md, "A Public Page Arrives Whole".
 */
const APP = resolve(__dirname, '../../app');
const LOADING_FILES = ['loading.tsx', 'loading.ts', 'loading.jsx', 'loading.js'];

const childDirs = (dir: string) => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const isGroup = (name: string) => name.startsWith('(') && name.endsWith(')');
const isDynamic = (name: string) => name.startsWith('[') && name.endsWith(']');

/** A route handler (the homepage is one) sends its own response, so no loading screen applies to it. */
const isHandler = (folder: string) => !existsSync(join(folder, 'page.tsx')) && existsSync(join(folder, 'route.ts'));

/** The folder that serves these URL segments, matched the way the App Router does. */
function pageFolder(dir: string, segments: string[]): string | null {
  if (segments.length === 0 && ['page.tsx', 'route.ts'].some((file) => existsSync(join(dir, file)))) return dir;
  const [head, ...rest] = segments;
  const children = childDirs(dir);
  const candidates: Array<[string, string[]]> = [
    ...children.filter((name) => name === head).map((name): [string, string[]] => [name, rest]),
    ...children.filter(isGroup).map((name): [string, string[]] => [name, segments]),
    ...(head === undefined ? [] : children.filter(isDynamic).map((name): [string, string[]] => [name, rest])),
  ];
  for (const [name, remaining] of candidates) {
    const found = pageFolder(join(dir, name), remaining);
    if (found) return found;
  }
  return null;
}

/** Every loading file between app/ and the page, including the page's own folder. */
function loadingFilesAbove(folder: string): string[] {
  const parts = relative(APP, folder).split('/').filter(Boolean);
  return parts
    .reduce((dirs, part) => [...dirs, join(dirs[dirs.length - 1], part)], [APP])
    .flatMap((dir) => LOADING_FILES.map((file) => join(dir, file)).filter(existsSync))
    .map((file) => relative(APP, file));
}

// Public pages whose addresses come from the database, so the sitemap cannot list them in a test.
const DATABASE_PAGES = ['/discover/example'];

async function publicPaths(): Promise<string[]> {
  const listed = (await sitemap()).map((entry) => new URL(entry.url).pathname);
  return [...new Set([...listed, ...DATABASE_PAGES])];
}

describe('public pages arrive whole', () => {
  it('finds the page behind every public address', async () => {
    const paths = await publicPaths();
    expect(paths.length).toBeGreaterThan(500);
    const unknown = paths.filter((path) => !pageFolder(APP, path.split('/').filter(Boolean).map(decodeURIComponent)));
    expect(unknown).toEqual([]);
  });

  it('puts no loading screen above a public page', async () => {
    const offenders = new Map<string, string>();
    for (const path of await publicPaths()) {
      const folder = pageFolder(APP, path.split('/').filter(Boolean).map(decodeURIComponent));
      if (!folder || isHandler(folder)) continue;
      for (const file of loadingFilesAbove(folder)) offenders.set(file, offenders.get(file) ?? path);
    }
    expect(Object.fromEntries(offenders)).toEqual({});
  });
});
