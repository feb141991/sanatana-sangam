import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { createTimeoutFetch } from '@/lib/supabase-timeouts';

// Origin: 2026-11-15 review. The helper was tested alone, never through the real client. postgrest-js retries a failed
// GET or HEAD three more times (1 s, 2 s, 4 s) unless the error is named AbortError, so a read stuck behind a stalled
// database was sent four times and took 47 s at a "10 s" limit. This uses the real client against a server that never
// answers and counts what the server actually received.

const LIMIT_MS = 150;
const hits: Record<string, number> = {};
let server: http.Server;
let url = '';

beforeAll(async () => {
  server = http.createServer((req) => {
    const key = `${req.method} ${(req.url ?? '').split('?')[0]}`;
    hits[key] = (hits[key] ?? 0) + 1;
    // never answers
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const client = () =>
  createClient(url, 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: createTimeoutFetch(LIMIT_MS) },
  });

async function timed(run: () => PromiseLike<{ error: { message?: string; code?: string } | null }>) {
  const startedAt = Date.now();
  const { error } = await run();
  return { ms: Date.now() - startedAt, error };
}

describe('the real Supabase client with the request bound', () => {
  it('a stuck read is sent once and ends at the limit, not after retries', async () => {
    const before = hits['GET /rest/v1/profiles'] ?? 0;
    const { ms, error } = await timed(() => client().from('profiles').select('id').limit(1));
    expect((hits['GET /rest/v1/profiles'] ?? 0) - before).toBe(1);
    expect(ms).toBeLessThan(LIMIT_MS * 4);
    expect(error?.message).toContain('timed out');
    expect(error?.code).toBe('');
  }, 30_000);

  it('a stuck count (HEAD) is sent once as well', async () => {
    const before = hits['HEAD /rest/v1/profiles'] ?? 0;
    const { ms } = await timed(() => client().from('profiles').select('id', { count: 'exact', head: true }));
    expect((hits['HEAD /rest/v1/profiles'] ?? 0) - before).toBe(1);
    expect(ms).toBeLessThan(LIMIT_MS * 4);
  }, 30_000);

  it('a stuck write or RPC is sent once and ends at the limit', async () => {
    const insertBefore = hits['POST /rest/v1/monitoring_events'] ?? 0;
    const rpcBefore = hits['POST /rest/v1/rpc/register_native_push_token'] ?? 0;
    const a = await timed(() => client().from('monitoring_events').insert([{ a: 1 }]));
    const b = await timed(() => client().rpc('register_native_push_token', { p: 1 }));
    expect((hits['POST /rest/v1/monitoring_events'] ?? 0) - insertBefore).toBe(1);
    expect((hits['POST /rest/v1/rpc/register_native_push_token'] ?? 0) - rpcBefore).toBe(1);
    expect(a.ms).toBeLessThan(LIMIT_MS * 4);
    expect(b.ms).toBeLessThan(LIMIT_MS * 4);
  }, 30_000);

  it('the error is a value the caller can read, carrying no database code that could be mistaken for a constraint', async () => {
    const { error } = await timed(() => client().from('profiles').select('id').limit(1));
    expect(error).not.toBeNull();
    expect(error?.code).toBe('');
  }, 30_000);
});
