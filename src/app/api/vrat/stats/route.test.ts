import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  totalRes: { count: 42, error: null as any },
  todayRes: { count: 7, error: null as any },
  nextOccRes: { data: { date: '2026-12-20' } as any, error: null as any },
}));

vi.mock('next/cache', () => ({
  unstable_cache: (fn: (...args: any[]) => Promise<any>) => fn,
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table === 'observance_occurrences') {
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          or: () => chain,
          gte: () => chain,
          lte: () => chain,
          order: () => chain,
          limit: () => chain,
          maybeSingle: () => Promise.resolve(mocks.nextOccRes),
        };
        return chain;
      }
      // recommendations: differentiate all-time vs today by whether `.eq('date', ...)` was called
      let hasDate = false;
      const chain: any = {
        select: () => chain,
        eq: (col: string) => {
          if (col === 'date') hasDate = true;
          return chain;
        },
        then: (resolve: (val: any) => void) =>
          Promise.resolve(hasDate ? mocks.todayRes : mocks.totalRes).then(resolve),
      };
      return chain;
    },
  }),
}));

import { GET } from './route';

describe('GET /api/vrat/stats', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    };
    mocks.totalRes = { count: 42, error: null };
    mocks.todayRes = { count: 7, error: null };
    mocks.nextOccRes = { data: { date: '2026-12-20' }, error: null };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('rejects missing or malformed vrat_id with 400', async () => {
    const missing = await GET(new NextRequest('https://www.shoonaya.com/api/vrat/stats'));
    expect(missing.status).toBe(400);

    const invalid = await GET(new NextRequest('https://www.shoonaya.com/api/vrat/stats?vrat_id=bad/id'));
    expect(invalid.status).toBe(400);
  });

  it('returns cached s-maxage stats on success without touching cookies', async () => {
    const res = await GET(new NextRequest('https://www.shoonaya.com/api/vrat/stats?vrat_id=vaikunta-ekadashi'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=300');
    const body = await res.json();
    expect(body).toMatchObject({
      today_count: 7,
      total_count: 42,
      next_date: '2026-12-20',
    });
  });

  it('fails closed with 503 no-store instead of returning fake zeroes when Supabase fails', async () => {
    mocks.totalRes = { count: null as any, error: { code: '503', message: 'Service Unavailable' } };
    const res = await GET(new NextRequest('https://www.shoonaya.com/api/vrat/stats?vrat_id=vaikunta-ekadashi'));
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body.error).toBe('Stats temporarily unavailable');
  });
});
