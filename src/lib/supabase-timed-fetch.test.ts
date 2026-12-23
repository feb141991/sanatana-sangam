import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createTimedFetch,
  formatSupabaseModuleSummary,
  isDatabaseOutageMessage,
  probeSupabaseAuthHealth,
  probeSupabaseModules,
} from './supabase-timed-fetch';

describe('supabase-timed-fetch', () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('classifies Cloudflare 522, timeouts, and claim_failed:unknown as database outages', () => {
    expect(isDatabaseOutageMessage('email_outbox_claim_failed:unknown')).toBe(true);
    expect(isDatabaseOutageMessage('TimeoutError: The operation was aborted due to timeout')).toBe(true);
    expect(isDatabaseOutageMessage('HTTP 522 Connection timed out')).toBe(true);
    expect(isDatabaseOutageMessage('invalid_email_payload')).toBe(false);
  });

  it('attaches an abort signal on createTimedFetch calls', async () => {
    const spy = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
    const timed = createTimedFetch(1500, spy);
    await timed('https://example.supabase.co/rest/v1/');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('reports auth failure when /auth/v1/health returns HTTP 522 or rejects on timeout', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    const fail522 = await probeSupabaseAuthHealth(
      1000,
      vi.fn().mockResolvedValue(new Response('timeout', { status: 522 })),
    );
    expect(fail522.ok).toBe(false);
    expect(fail522.status).toBe(522);

    const failTimeout = await probeSupabaseAuthHealth(
      1000,
      vi.fn().mockRejectedValue(Object.assign(new Error('The operation was aborted'), { name: 'TimeoutError' })),
    );
    expect(failTimeout.ok).toBe(false);
    expect(failTimeout.error).toContain('TimeoutError');
  });

  it('reports auth healthy on HTTP 200', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    const ok = await probeSupabaseAuthHealth(
      1000,
      vi.fn().mockResolvedValue(new Response('{"version":"v2"}', { status: 200 })),
    );
    expect(ok).toEqual({ ok: true, status: 200 });
  });

  it('probes all 5 Supabase modules and formats a readable diagnostic matrix', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/')) throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
      if (url.includes('/auth/v1/health')) throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
      if (url.includes('/storage/v1/bucket')) return new Response('db down', { status: 500 });
      if (url.includes('/realtime/v1/')) return new Response('unauthorized', { status: 401 });
      return new Response('not found', { status: 404 });
    });

    const modules = await probeSupabaseModules(1000, mockFetch as unknown as typeof fetch);
    expect(modules).toHaveLength(5);
    expect(modules.find((m) => m.module === 'rest')?.reachable).toBe(false);
    expect(modules.find((m) => m.module === 'storage')?.healthy).toBe(false);
    expect(modules.find((m) => m.module === 'realtime')?.healthy).toBe(true);
    expect(modules.find((m) => m.module === 'functions')?.healthy).toBe(true);

    const summary = formatSupabaseModuleSummary(modules);
    expect(summary).toContain('❌ *REST/Postgres*:');
    expect(summary).toContain('⚠️ *Storage*: HTTP 500');
    expect(summary).toContain('✅ *Realtime*: HTTP 401');
    expect(summary).toContain('✅ *Edge Functions*: HTTP 404');
  });
});
