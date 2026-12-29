import { NextRequest, NextResponse } from 'next/server';

import { enqueueDeletionCancelledNotice } from '@/lib/account-deletion-notices';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { deliverQueuedEmailSoon } from '@/lib/email-outbox-dispatch';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// Covers the email run that continues after the response.
export const maxDuration = 60;

/**
 * Cancels a pending account deletion within the 30-day cool-off window.
 * Called from ProfileClient.tsx's "Cancel Deletion Request" button and
 * native's Settings screen equivalent. Same auth story as
 * /api/user/delete/request -- getApiUser(req), RLS-scoped, own row only.
 */
export async function POST(req: NextRequest) {
  const { user, error: authError, supabase } = await getApiUser(req);
  if (authError || !user || !supabase) {
    return getApiAuthFailureResponse(authError);
  }

  // Read first: the update clears what says there was a request to cancel.
  const { data: before, error: readError } = await supabase
    .from('profiles')
    .select('is_deleting, deletion_requested_at')
    .eq('id', user.id)
    .maybeSingle();
  if (readError) console.error('[user/delete/cancel] could not read the request; no notice will be sent', readError.code ?? 'unknown');

  const { error } = await supabase
    .from('profiles')
    .update({ is_deleting: false, deletion_requested_at: null })
    .eq('id', user.id);

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  // Best effort: the account is already restored, so a failed e-mail must not fail the request.
  if (before?.is_deleting && user.email) {
    const outcome = await enqueueDeletionCancelledNotice({
      userId: user.id,
      email: user.email,
      deletionRequestedAt: before.deletion_requested_at ?? null,
    });
    if (outcome === 'queued') deliverQueuedEmailSoon();
  }

  return NextResponse.json({ success: true, isDeleting: false });
}
