import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type ShrutiLeaderboardUser = {
  id: string;
  full_name: string | null;
  username: string;
  avatar_url: string | null;
  tradition: string | null;
  active_symbol_id?: string | null;
  avg_score_100: number;
  total_recordings: number;
  scored_count: number;
  unique_verses_attempted: number;
  certified_count: number;
};

export async function GET(request: NextRequest) {
  try {
    const { user, error: authError } = await getApiUser(request);
    if (!user) return getApiAuthFailureResponse(authError);
    const admin = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
    const { data, error } = await admin
      .from('pathshala_recitation_stats')
      .select(`
        user_id,
        total_recordings,
        scored_count,
        avg_overall_score,
        unique_verses_attempted,
        certified_count,
        last_reviewed_at,
        profiles!inner (
          id,
          username,
          avatar_url,
          active_symbol_id,
          is_deleting
        )
      `)
      .gte('scored_count', 3)
      .order('avg_overall_score', { ascending: false })
      .order('scored_count', { ascending: false })
      .limit(50);

    if (error) {
      console.error('[scoreboard/shruti] fetch failed:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const users: ShrutiLeaderboardUser[] = (data ?? []).flatMap((row: any) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      if (!profile?.id || profile.is_deleting) return [];
      return [{
        id: profile.id,
        full_name: null,
        username: profile.username ?? '',
        avatar_url: profile.avatar_url ?? null,
        tradition: null,
        active_symbol_id: profile.active_symbol_id ?? null,
        avg_score_100: Math.round((Number(row.avg_overall_score ?? 0) || 0) * 20),
        total_recordings: Number(row.total_recordings ?? 0),
        scored_count: Number(row.scored_count ?? 0),
        unique_verses_attempted: Number(row.unique_verses_attempted ?? 0),
        certified_count: Number(row.certified_count ?? 0),
      }];
    });

    return NextResponse.json({ users });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[scoreboard/shruti] unexpected failure:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
