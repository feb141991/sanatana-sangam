import { verifyAdminCookieAuth } from '@/lib/admin-auth';
import {
  csvCell,
  parseEarlyAccessFilters,
  type EarlyAccessWaitlistFilter,
} from '@/lib/early-access-policy';
import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { NextRequest, NextResponse } from 'next/server';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export const dynamic = 'force-dynamic';

const WAITLIST_FIELDS = 'id, email, name, tradition, source, timezone, founding_number, referred_by_number, referral_source, created_at';
const EXPORT_LIMIT = 10_000;
const PAGE_SIZE = 500;

export interface EarlyAccessSeeker {
  id: string;
  email: string;
  name: string | null;
  tradition: string | null;
  source: string | null;
  timezone: string | null;
  founding_number: number | null;
  referred_by_number: number | null;
  referral_source: string | null;
  created_at: string;
}

export interface EarlyAccessStats {
  total: number;
  today: number;
  thisWeek: number;
  androidInterestCount: number;
  iosInterestCount: number;
  webInterestCount: number;
  traditions: Record<string, number>;
}

function parsePositiveInteger(value: string | null, fallback: number, max: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  return Math.min(Math.max(Number(value), 1), max);
}

function buildFilteredQuery(supabase: ReturnType<typeof createServiceRoleSupabaseClient>, filters: EarlyAccessWaitlistFilter) {
  let query = supabase.from('waitlist').select(WAITLIST_FIELDS, { count: 'exact' });

  if (filters.query) {
    if (/^\d+$/.test(filters.query)) {
      query = query.or(`email.ilike.%${filters.query}%,name.ilike.%${filters.query}%,founding_number.eq.${filters.query}`);
    } else {
      query = query.or(`email.ilike.%${filters.query}%,name.ilike.%${filters.query}%`);
    }
  }
  if (filters.tradition === 'universal') query = query.is('tradition', null);
  else if (filters.tradition !== 'all') query = query.eq('tradition', filters.tradition);
  if (filters.platform === 'android') query = query.ilike('source', '%android%');
  else if (filters.platform === 'ios') query = query.ilike('source', '%ios%');
  else if (filters.platform === 'web') {
    query = query.or('source.is.null,and(source.not.ilike.%android%,source.not.ilike.%ios%)');
  }

  if (filters.sort === 'founding_asc') query = query.order('founding_number', { ascending: true, nullsFirst: false });
  else if (filters.sort === 'founding_desc') query = query.order('founding_number', { ascending: false, nullsFirst: false });
  else query = query.order('created_at', { ascending: filters.sort === 'oldest' });

  return query;
}

function platformInterest(source: string | null): string {
  const normalized = source?.toLowerCase() ?? '';
  if (normalized.includes('android')) return 'Android interest';
  if (normalized.includes('ios')) return 'iOS interest';
  return 'Web interest';
}

async function exportCsv(
  supabase: ReturnType<typeof createServiceRoleSupabaseClient>,
  filters: EarlyAccessWaitlistFilter,
): Promise<NextResponse> {
  const rows: Array<{
    id: string;
    email: string;
    name: string | null;
    tradition: string | null;
    source: string | null;
    timezone: string | null;
    founding_number: number | null;
    referred_by_number: number | null;
    referral_source: string | null;
    created_at: string | null;
  }> = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, count, error } = await buildFilteredQuery(supabase, filters).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    if ((count ?? 0) > EXPORT_LIMIT) {
      return NextResponse.json({ error: `Narrow the filters to export ${EXPORT_LIMIT.toLocaleString()} rows or fewer.` }, { status: 413 });
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE || rows.length >= (count ?? 0)) break;
  }

  const header = [
    'Request Number', 'Email', 'Name', 'Tradition', 'Platform Interest', 'Source', 'Timezone',
    'Referred By', 'Registered At',
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push([
      row.founding_number,
      row.email,
      row.name,
      row.tradition ?? 'universal',
      platformInterest(row.source),
      row.source,
      row.timezone,
      row.referred_by_number,
      row.created_at,
    ].map(csvCell).join(','));
  }

  const csv = lines.join('\r\n');
  const filename = `shoonaya-early-access-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

export async function GET(req: NextRequest) {
  const authError = await verifyAdminCookieAuth(req);
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const filters = parseEarlyAccessFilters(searchParams);
  try {
    const supabase = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
    if (searchParams.get('format') === 'csv') return await exportCsv(supabase, filters);

    const page = parsePositiveInteger(searchParams.get('page'), 1, 1_000_000);
    const limit = parsePositiveInteger(searchParams.get('limit'), 50, 100);
    const offset = (page - 1) * limit;
    const { data: seekers, count, error: listError } = await buildFilteredQuery(supabase, filters)
      .range(offset, offset + limit - 1);
    if (listError) throw listError;

    const rows: EarlyAccessSeeker[] = (seekers ?? []).map((seeker) => ({
      ...seeker,
      created_at: seeker.created_at ?? '',
    }));

    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [total, today, thisWeek, android, ios, web, hindu, sikh, buddhist, jain, universal] = await Promise.all([
      supabase.from('waitlist').select('id', { count: 'exact', head: true }),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).gte('created_at', todayStart),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).gte('created_at', weekStart),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).ilike('source', '%android%'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).ilike('source', '%ios%'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).or('source.is.null,and(source.not.ilike.%android%,source.not.ilike.%ios%)'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).eq('tradition', 'hindu'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).eq('tradition', 'sikh'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).eq('tradition', 'buddhist'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).eq('tradition', 'jain'),
      supabase.from('waitlist').select('id', { count: 'exact', head: true }).is('tradition', null),
    ]);

    const statsResults = [total, today, thisWeek, android, ios, web, hindu, sikh, buddhist, jain, universal];
    const failedStats = statsResults.find((result) => result.error);
    if (failedStats?.error) throw failedStats.error;

    const stats: EarlyAccessStats = {
      total: total.count ?? 0,
      today: today.count ?? 0,
      thisWeek: thisWeek.count ?? 0,
      androidInterestCount: android.count ?? 0,
      iosInterestCount: ios.count ?? 0,
      webInterestCount: web.count ?? 0,
      traditions: {
        hindu: hindu.count ?? 0,
        sikh: sikh.count ?? 0,
        buddhist: buddhist.count ?? 0,
        jain: jain.count ?? 0,
        universal: universal.count ?? 0,
      },
    };

    return NextResponse.json({ seekers: rows, total: count ?? 0, page, limit, stats }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
    console.error('[admin/early-access] GET failed', { code });
    return NextResponse.json(
      { error: 'Failed to fetch early-access requests.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
