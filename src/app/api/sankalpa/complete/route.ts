import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { assertNotBanned } from '@/lib/api-guards';

type ProfileKarmaRow = {
  karma_points: number | null;
};

export async function POST(req: NextRequest) {
  const { user, error: authError, supabase } = await getApiUser(req);
  if (!user || !supabase) {
    return getApiAuthFailureResponse(authError);
  }
  const banned = await assertNotBanned(supabase, user.id);
  if (banned) return banned;

  try {
    const body = await req.json();
    const { sankalpa_id } = body;

    if (!sankalpa_id) {
      return NextResponse.json({ error: 'sankalpa_id is required' }, { status: 400 });
    }

    // Verify the sankalpa belongs to user and status is 'active'
    const { data: sankalpa, error: fetchError } = await supabase
      .from('sankalpas')
      .select('id, status, user_id')
      .eq('id', sankalpa_id)
      .single();

    if (fetchError || !sankalpa || sankalpa.user_id !== user.id) {
      return NextResponse.json({ error: 'Sankalpa not found or not owned by user' }, { status: 404 });
    }

    if (sankalpa.status !== 'active') {
      return NextResponse.json({ error: 'Sankalpa is not active' }, { status: 400 });
    }

    // Generate the completion instant once so persistence and the response
    // receipt cannot disagree.
    const completedAt = new Date().toISOString();
    const { data: completedRow, error: updateError } = await supabase
      .from('sankalpas')
      .update({
        status: 'completed',
        completed_at: completedAt,
        updated_at: completedAt
      })
      .eq('id', sankalpa_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .select('id')
      .maybeSingle();

    if (updateError) throw updateError;
    if (!completedRow) {
      return NextResponse.json({ error: 'Sankalpa is no longer active' }, { status: 409 });
    }

    // Award +50 displayed karma. The existing seva RPCs update seva_score /
    // weekly_seva / monthly_seva, while Home reads profiles.karma_points.
    let karmaAwarded: number | null = null;
    try {
      const { data: profileRow, error: profileError } = await supabase
        .from('profiles')
        .select('karma_points')
        .eq('id', user.id)
        .single();

      if (profileError) throw profileError;

      const profile = profileRow as ProfileKarmaRow | null;
      // karma_points is server-only. The id comes from the verified session.
      const { error: karmaError } = await (createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as any)
        .from('profiles')
        .update({ karma_points: (profile?.karma_points ?? 0) + 50 })
        .eq('id', user.id);

      if (karmaError) {
        console.error('[sankalpa/complete] karma_points update failed:', karmaError.message);
      } else {
        karmaAwarded = 50;
      }
    } catch (karmaErr) {
      console.error('[sankalpa/complete] karma_points award failed:', karmaErr);
    }

    return NextResponse.json({ success: true, karmaAwarded, completedAt });
  } catch (err) {
    console.error('[sankalpa/complete/POST] Failed:', err);
    return NextResponse.json({ error: 'Failed to complete sankalpa' }, { status: 500 });
  }
}
