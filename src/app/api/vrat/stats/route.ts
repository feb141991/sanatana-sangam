import { NextRequest, NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { localSpiritualDate } from '@/lib/sacred-time';
import { whereReferenceCalendar } from '@/lib/calendar/reference-calendar';
import {
  createTimedFetch,
  DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS,
} from '@/lib/supabase-timed-fetch';

const VRAT_ID_PATTERN = /^[a-z0-9-]{1,80}$/;

function createPublicVratStatsClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Supabase public environment variables are not configured');
  }
  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: { fetch: createTimedFetch(DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS) },
  });
}

async function queryVratStats(vratId: string, today: string) {
  const supabase = createPublicVratStatsClient();
  const recType = `vrat_obs:${vratId}`;

  const [totalRes, todayRes, nextOccRes] = await Promise.all([
    supabase
      .from('recommendations')
      .select('*', { count: 'exact', head: true })
      .eq('type', recType),
    supabase
      .from('recommendations')
      .select('*', { count: 'exact', head: true })
      .eq('type', recType)
      .eq('date', today),
    whereReferenceCalendar(
      supabase
        .from('observance_occurrences')
        .select('date, observance_definitions!inner(slug)')
        .eq('observance_definitions.slug', vratId)
        .gte('date', today),
    )
      .order('date', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const queryError = totalRes.error ?? todayRes.error ?? nextOccRes.error;
  if (queryError) {
    throw new Error(`vrat_stats_query_failed:${queryError.code ?? 'unknown'}`);
  }

  return {
    today_count: todayRes.count ?? 0,
    total_count: totalRes.count ?? 0,
    next_date: nextOccRes.data?.date ?? null,
    today,
  };
}

const getCachedVratStats = unstable_cache(
  async (vratId: string, today: string) => queryVratStats(vratId, today),
  ['vrat-stats-v2-reference-calendar'],
  { revalidate: 300 },
);

/**
 * GET /api/vrat/stats?vrat_id=ekadashi
 *
 * Public cookie-free endpoint — cached at Edge (s-maxage=300) and server Data Cache.
 */
export async function GET(req: NextRequest) {
  const vratId = req.nextUrl.searchParams.get('vrat_id')?.trim() ?? '';
  if (!VRAT_ID_PATTERN.test(vratId)) {
    return NextResponse.json({ error: 'Invalid or missing vrat_id' }, { status: 400 });
  }

  const today = localSpiritualDate('Asia/Kolkata', 4);

  try {
    const payload = await getCachedVratStats(vratId, today);
    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err) {
    console.error('[vrat/stats] failed to read stats:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Stats temporarily unavailable' },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}
