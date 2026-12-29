import fs from 'node:fs';
import path from 'node:path';
import { getEventListeners } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn((..._args: unknown[]) => ({}));
const createServerClient = vi.fn((..._args: unknown[]) => ({}));
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => createClient(...args) }));
vi.mock('@supabase/ssr', () => ({ createServerClient: (...args: unknown[]) => createServerClient(...args) }));
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => undefined }) }));

import {
  SUPABASE_BATCH_TIMEOUT_MS,
  SUPABASE_CRON_TIMEOUT_MS,
  SUPABASE_INTERACTIVE_TIMEOUT_MS,
  createTimeoutFetch,
  supabaseGlobalOptions,
} from '@/lib/supabase-timeouts';
import { createAdminClient } from '@/lib/supabase-admin';
import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { createServerSupabaseClient } from '@/lib/supabase-server';

const ROOT = path.resolve(__dirname, '..', '..');

/** A fetch that never answers until its signal fires, like a request stuck behind a stalled database. */
const hangingFetch = ((_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    // Like the real fetch: a signal that is already aborted rejects at once.
    if (signal?.aborted) return reject(signal.reason);
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
  })) as typeof fetch;

describe('createTimeoutFetch', () => {
  it('gives up on a request that never answers, with an AbortError that says it timed out', async () => {
    const bounded = createTimeoutFetch(30, hangingFetch);
    const started = Date.now();
    await expect(bounded('https://example.test/rest/v1/profiles')).rejects.toMatchObject({
      name: 'AbortError', message: expect.stringContaining('timed out after 30 ms'),
    });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('passes a fast response through untouched, with the original method, headers and body', async () => {
    let seen: { input: unknown; init: RequestInit | undefined } | null = null;
    const base = (async (input: unknown, init?: RequestInit) => {
      seen = { input, init };
      return new Response('ok', { status: 200 });
    }) as typeof fetch;
    const bounded = createTimeoutFetch(5000, base);
    const response = await bounded('https://example.test/x', { method: 'POST', headers: { a: 'b' }, body: 'payload' });
    expect(await response.text()).toBe('ok');
    expect(seen!.input).toBe('https://example.test/x');
    expect(seen!.init).toMatchObject({ method: 'POST', headers: { a: 'b' }, body: 'payload' });
    expect(seen!.init!.signal).toBeInstanceOf(AbortSignal);
  });

  it('still honours the caller\'s own abort signal, and an already-aborted one', async () => {
    const bounded = createTimeoutFetch(5000, hangingFetch);
    const caller = new AbortController();
    const pending = bounded('https://example.test/x', { signal: caller.signal });
    caller.abort('caller gave up');
    await expect(pending).rejects.toBe('caller gave up');

    const already = new AbortController();
    already.abort('already');
    await expect(bounded('https://example.test/x', { signal: already.signal })).rejects.toBe('already');
  });

  it('honours BOTH signals when a Request and an init each carry one, whichever aborts', async () => {
    // Regression: signals were linked with Array.map, which passes the index as a second argument; the second signal
    // then received a number where a reason callback was expected and threw when it fired.
    const bounded = createTimeoutFetch(5000, hangingFetch);
    for (const abortSecond of [false, true]) {
      const fromInit = new AbortController();
      const fromRequest = new AbortController();
      const request = new Request('https://example.test/x', { signal: fromRequest.signal });
      const pending = bounded(request, { signal: fromInit.signal });
      (abortSecond ? fromRequest : fromInit).abort(abortSecond ? 'request signal' : 'init signal');
      await expect(pending).rejects.toBe(abortSecond ? 'request signal' : 'init signal');
    }
  });

  it('honours the abort signal carried by a Request input', async () => {
    const bounded = createTimeoutFetch(5000, hangingFetch);
    const caller = new AbortController();
    const request = new Request('https://example.test/x', { signal: caller.signal });
    const pending = bounded(request);
    caller.abort('request aborted');
    await expect(pending).rejects.toBe('request aborted');
  });

  it('keeps bounding the response body: the signal still fires after the headers arrived', async () => {
    let signal: AbortSignal | undefined;
    const base = (async (_input: unknown, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Response('headers came, body is slow', { status: 200 });
    }) as typeof fetch;
    await createTimeoutFetch(40, base)('https://example.test/x');
    expect(signal!.aborted).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(signal!.aborted).toBe(true);
    expect(signal!.reason).toMatchObject({ name: 'AbortError' });
  });

  it('does not leave a listener on a long-lived caller signal after the response settles', async () => {
    const shared = new AbortController();
    const base = (async () => new Response('ok')) as typeof fetch;
    const bounded = createTimeoutFetch(5000, base);
    for (let i = 0; i < 25; i++) await bounded('https://example.test/x', { signal: shared.signal });
    expect(getEventListeners(shared.signal, 'abort')).toHaveLength(0);
    await expect(
      createTimeoutFetch(5000, (async () => { throw new TypeError('network'); }) as typeof fetch)(
        'https://example.test/x', { signal: shared.signal },
      ),
    ).rejects.toThrow('network');
    expect(getEventListeners(shared.signal, 'abort')).toHaveLength(0);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('refuses a nonsensical limit (%s)', (value) => {
    expect(() => createTimeoutFetch(value)).toThrow(RangeError);
  });

  it('keeps the three limits ordered so they mean what their comments say', () => {
    // INTERACTIVE must stay above the `authenticated` role's 8 s statement timeout, or it could cut off a query the
    // database allows. BATCH must stay above Postgres's default 2 min, so the database limit binds legitimate work.
    expect(SUPABASE_INTERACTIVE_TIMEOUT_MS).toBeGreaterThan(8_000);
    expect(SUPABASE_INTERACTIVE_TIMEOUT_MS).toBeLessThan(SUPABASE_CRON_TIMEOUT_MS);
    expect(SUPABASE_CRON_TIMEOUT_MS).toBeLessThan(60_000);
    expect(SUPABASE_BATCH_TIMEOUT_MS).toBeGreaterThan(120_000);
  });
});

describe('client factories', () => {
  beforeEach(() => {
    createClient.mockClear();
    createServerClient.mockClear();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.test';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
  });

  it('supabaseGlobalOptions adds nothing without a limit and a fetch with one', () => {
    expect(supabaseGlobalOptions(undefined)).toEqual({});
    expect(typeof supabaseGlobalOptions(1000).global?.fetch).toBe('function');
  });

  it('createAdminClient and createServiceRoleSupabaseClient are unchanged unless a limit is passed', () => {
    createAdminClient();
    createServiceRoleSupabaseClient();
    for (const call of createClient.mock.calls) expect((call[2] as { global?: unknown }).global).toBeUndefined();

    createClient.mockClear();
    createAdminClient({ timeoutMs: 1234 });
    createServiceRoleSupabaseClient({ timeoutMs: 1234 });
    for (const call of createClient.mock.calls) {
      expect(typeof (call[2] as { global?: { fetch?: unknown } }).global?.fetch).toBe('function');
    }
  });

  it('createServerSupabaseClient is bounded by default and can be opted out explicitly', async () => {
    await createServerSupabaseClient();
    expect(typeof (createServerClient.mock.calls[0][2] as { global?: { fetch?: unknown } }).global?.fetch).toBe('function');
    createServerClient.mockClear();
    await createServerSupabaseClient({});
    expect((createServerClient.mock.calls[0][2] as { global?: unknown }).global).toBeUndefined();
  });
});

describe('call sites that must carry a limit', () => {
  const read = (relative: string) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
  const CALL = /\b(createAdminClient|createServiceRoleSupabaseClient)\(([^)]*)\)/g;

  function callsIn(relative: string): string[] {
    return [...read(relative).matchAll(CALL)].map((match) => match[2]);
  }

  // User-facing: a person is waiting, so these use the interactive limit.
  const INTERACTIVE_FILES = [
    'src/app/api/native/notification-taps/route.ts',
    'src/app/api/native/security/new-device/route.ts',
    'src/app/api/native/festival-quiz-seasons/route.ts',
    'src/app/api/native/product-analytics/route.ts',
    'src/app/api/native/festival-quiz-mandali-stats/route.ts',
    'src/app/api/native/home-summary/route.ts',
    'src/app/api/native/profile/route.ts',
    'src/app/api/native/sanskara/[action]/route.ts',
    'src/app/api/notifications/register-token/route.ts',
  ];
  // Multi-step writes that are not safe to cut off: the first step commits and a later step cannot be repeated (see the
  // comments in each route). They keep the longer limit.
  const MULTI_STEP_WRITE_FILES = [
    'src/app/api/native/mandali/notify-push/route.ts',
    'src/app/api/native/festival-quiz/answer/route.ts',
  ];
  // Scheduled jobs: a longer limit. 60 s routes get CRON; routes that may run one long RPC get BATCH.
  const CRON_FILES = ['src/app/api/cron/personalise/route.ts'];
  const BATCH_FILES = [
    'src/app/api/cron/sync-live-darshans/route.ts',
    'src/app/api/cron/check-live-darshans/route.ts',
    'src/app/api/cron/materialize-occurrences/route.ts',
    'src/app/api/cron/purge-deleted-accounts/route.ts',
    'src/app/api/cron/verify-festival-dates/route.ts',
  ];

  it.each(INTERACTIVE_FILES)('%s bounds every admin client with the interactive limit', (file) => {
    const calls = callsIn(file);
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) expect(args).toContain('timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS');
  });

  it.each(MULTI_STEP_WRITE_FILES)('%s keeps the longer limit, with its reason beside it', (file) => {
    const calls = callsIn(file);
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) expect(args).toContain('timeoutMs: SUPABASE_CRON_TIMEOUT_MS');
    expect(read(file)).toMatch(/Longer bound than other user-facing routes, on purpose/);
  });

  it.each(CRON_FILES)('%s bounds every admin client with the cron limit', (file) => {
    const calls = callsIn(file);
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) expect(args).toContain('timeoutMs: SUPABASE_CRON_TIMEOUT_MS');
  });

  // Set on the live site on 2026-12-12, after this file was first written: the outage alert has to fire well inside the route's 60 s.
  it('email-outbox gives up after the 8 second health limit, so its outage alert can still be sent', () => {
    const calls = callsIn('src/app/api/cron/email-outbox/route.ts');
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) expect(args).toContain('timeoutMs: DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS');
  });

  it.each(BATCH_FILES)('%s bounds every admin client with the batch limit', (file) => {
    const calls = callsIn(file);
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) expect(args).toContain('timeoutMs: SUPABASE_BATCH_TIMEOUT_MS');
  });

  it('no file under api/native opens an unbounded admin client', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const relative = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(relative);
        else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) && !relative.includes('__tests__')) {
          for (const args of callsIn(relative)) if (!args.includes('timeoutMs')) offenders.push(relative);
        }
      }
    };
    walk('src/app/api/native');
    expect(offenders).toEqual([]);
  });

  it('the Bearer client in api-auth is bounded with the interactive limit', () => {
    const source = read('src/lib/api-auth.ts');
    expect(source).toMatch(/global:\s*\{[\s\S]*?fetch:\s*createTimeoutFetch\(SUPABASE_INTERACTIVE_TIMEOUT_MS\)/);
  });
});
