import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { assertNotBanned } from '@/lib/api-guards';
import { awardKarmaOnce } from '@/lib/karma-once';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const banned = await assertNotBanned(supabase, user.id);
    if (banned) return banned;

    let body: { event_id?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const { event_id } = body;
    if (!event_id) {
      return NextResponse.json({ error: 'Missing required field: event_id' }, { status: 400 });
    }

    // Fetch the kul_event details
    const { data: event, error: eventError } = await supabase
      .from('kul_events')
      .select('kul_id, created_by, event_type')
      .eq('id', event_id)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'Kul event not found' }, { status: 404 });
    }

    // Verify it is a satsang event
    if (event.event_type !== 'satsang') {
      return NextResponse.json({ error: 'Event is not a Satsang' }, { status: 400 });
    }

    // Verify user is authorized:
    // (a) Is creator of the event (created_by = user.id)
    // (b) Is a guardian of the Kul
    let isAuthorized = event.created_by === user.id;

    if (!isAuthorized) {
      const { data: member, error: memberError } = await supabase
        .from('kul_members')
        .select('role')
        .eq('kul_id', event.kul_id)
        .eq('user_id', user.id)
        .single();

      if (!memberError && member && member.role === 'guardian') {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'Forbidden: You must be a guardian or the event creator' }, { status: 403 });
    }

    // 50 karma to the host: once for each Satsang, and at most one Satsang a day.
    let awarded: number;
    try {
      awarded = await awardKarmaOnce({
        userId: user.id,
        reason: 'satsang_hosted',
        amount: 50,
        date: new Date().toISOString().slice(0, 10),
        sourceRoute: '/api/kul/event/complete-satsang',
        metadata: { event_id },
        eventId: event_id,
      });
    } catch (awardError) {
      console.error('[kul/event/complete-satsang] award_karma failed:', awardError);
      return NextResponse.json({ error: 'Failed to award karma points for Satsang completion' }, { status: 500 });
    }

    if (awarded <= 0) {
      return NextResponse.json({ error: 'Satsang karma already awarded for this Satsang or for today.', already_awarded: true }, { status: 429 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[kul/event/complete-satsang] Unexpected error:', err);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
