import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Origin: 2026-11-15 review. The first guard (supabase-timeouts.test.ts) only read the route files, so a route that was
 * "bounded" still reached unbounded clients through the libraries it calls (push-token audit, home-summary's readers):
 * the bound was on the front door and the stall came in through the back. This walks each bounded route's imports and
 * fails if an unbounded Supabase client is reachable, except the entries listed below, each with its reason.
 */
const ROOT = path.resolve(__dirname, '..', '..');

const BOUNDED_ROUTES = [
  'src/app/api/native/notification-taps/route.ts',
  'src/app/api/native/mandali/notify-push/route.ts',
  'src/app/api/native/security/new-device/route.ts',
  'src/app/api/native/festival-quiz-seasons/route.ts',
  'src/app/api/native/product-analytics/route.ts',
  'src/app/api/native/festival-quiz-mandali-stats/route.ts',
  'src/app/api/native/festival-quiz/answer/route.ts',
  'src/app/api/native/home-summary/route.ts',
  'src/app/api/native/profile/route.ts',
  'src/app/api/native/sanskara/[action]/route.ts',
  'src/app/api/notifications/register-token/route.ts',
];

/** Files allowed to hold an unbounded client, with the number of calls and why. May only shrink. */
const DELIBERATELY_UNBOUNDED: Record<string, { calls: number; reason: string }> = {
  'src/lib/notification-delivery-audit.ts': {
    calls: 2,
    reason: 'the send log is written after the push left; cadence, duplicate suppression and tap matching read it, so a slow write must wait rather than lose the row',
  },
  // The two factory definitions are not call sites.
  'src/lib/admin.ts': { calls: 99, reason: 'defines createServiceRoleSupabaseClient; also the admin console guard, not a bounded route path' },
  'src/lib/supabase-admin.ts': { calls: 99, reason: 'defines createAdminClient' },
};

const UNBOUNDED_CALL = /\b(createAdminClient|createServiceRoleSupabaseClient)\(\s*\)/g;
const IMPORT = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;

function resolveImport(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = path.join(ROOT, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(path.join(ROOT, from)), spec);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return path.relative(ROOT, candidate);
  }
  return null;
}

function reachable(route: string): Set<string> {
  const seen = new Set<string>();
  const stack = [route];
  while (stack.length) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of source.matchAll(IMPORT)) {
      const resolved = resolveImport(match[1], file);
      if (resolved && resolved.startsWith('src/')) stack.push(resolved);
    }
  }
  return seen;
}

const unboundedCalls = (file: string) => [...fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(UNBOUNDED_CALL)].length;

describe('no bounded route reaches an unbounded Supabase client through its imports', () => {
  const found = new Map<string, Set<string>>(); // file -> routes that reach it
  for (const route of BOUNDED_ROUTES) {
    for (const file of reachable(route)) {
      if (unboundedCalls(file) > 0) found.set(file, (found.get(file) ?? new Set()).add(route));
    }
  }

  it('walks a believable graph (so a broken resolver cannot make this pass by finding nothing)', () => {
    expect(reachable('src/app/api/native/home-summary/route.ts').size).toBeGreaterThan(20);
    expect(reachable('src/app/api/notifications/register-token/route.ts')).toContain('src/lib/push-token-audit.ts');
  });

  it('every unbounded client that is reachable is on the list, with its reason', () => {
    const unlisted = [...found.keys()].filter((file) => !(file in DELIBERATELY_UNBOUNDED));
    expect(unlisted, 'a route is bounded but reaches an unbounded client here; pass { timeoutMs } or list it with a reason').toEqual([]);
  });

  it('the list does not carry stale entries', () => {
    for (const [file, entry] of Object.entries(DELIBERATELY_UNBOUNDED)) {
      if (entry.calls === 99) continue; // factory definitions
      expect(unboundedCalls(file), `${file} no longer has the unbounded calls listed for it`).toBe(entry.calls);
      expect(entry.reason.length).toBeGreaterThan(30);
    }
  });

  it('the libraries that were bounded in the review stay bounded', () => {
    for (const file of [
      'src/lib/push-token-audit.ts', 'src/lib/push-binding.ts', 'src/lib/push-server.ts', 'src/lib/auth-profile.ts',
      'src/lib/observance-content.ts', 'src/lib/calendar/occurrence-reader.ts',
    ]) {
      expect(unboundedCalls(file), file).toBe(0);
      expect(fs.readFileSync(path.join(ROOT, file), 'utf8'), file).toMatch(/timeoutMs:\s*SUPABASE_(INTERACTIVE|CRON)_TIMEOUT_MS/);
    }
  });
});

/**
 * The whole tree, not a list. A new `createAdminClient()` or `createServiceRoleSupabaseClient()` with no `timeoutMs`
 * anywhere in `src` fails here, and so does a cron route that builds its own service-role client without a bound.
 * Written 2026-11-18 after the remaining ~120 unbounded call sites were bounded (see docs/INFRA_LOAD_SHEDDING_2026-11-12.md).
 */
describe('no Supabase client in src is left without a request bound', () => {
  const sourceFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const relative = `${dir}/${entry.name}`;
      if (entry.isDirectory()) { if (entry.name !== 'node_modules') walk(relative); continue; }
      if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) && !relative.includes('__tests__')) sourceFiles.push(relative);
    }
  };
  walk('src');
  // Comments are not call sites.
  const code = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('finds the source tree', () => {
    expect(sourceFiles.length).toBeGreaterThan(500);
  });

  it('every createAdminClient() / createServiceRoleSupabaseClient() passes timeoutMs, except the listed send log', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      if (file in DELIBERATELY_UNBOUNDED) continue;
      const hits = [...code(file).matchAll(UNBOUNDED_CALL)].length;
      if (hits) offenders.push(`${file} (${hits})`);
    }
    expect(offenders, 'pass { timeoutMs } (see src/lib/supabase-timeouts.ts), or list the file with a reason').toEqual([]);
  });

  it('the listed unbounded files hold exactly the calls listed', () => {
    for (const [file, entry] of Object.entries(DELIBERATELY_UNBOUNDED)) {
      if (entry.calls === 99) continue;
      expect([...code(file).matchAll(UNBOUNDED_CALL)].length, file).toBe(entry.calls);
    }
  });

  it('a cron route that builds its own service-role client bounds it', () => {
    const offenders = sourceFiles
      .filter((file) => file.startsWith('src/app/api/cron/') && /\bcreateClient\(/.test(code(file)) && !/supabaseGlobalOptions\(/.test(code(file)))
      .map((file) => file);
    expect(offenders).toEqual([]);
  });

  it('every cron route uses the cron or batch limit, never the interactive one', () => {
    const wrong = sourceFiles
      .filter((file) => file.startsWith('src/app/api/cron/') && /SUPABASE_INTERACTIVE_TIMEOUT_MS/.test(code(file)));
    expect(wrong).toEqual([]);
  });
});
