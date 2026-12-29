import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { filterProfileRows, getUserSafetyState } from '@/lib/user-safety';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export async function GET(request: NextRequest) {
  const { user, error: authError } = await getApiUser(request);
  if (!user) return getApiAuthFailureResponse(authError);

  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (query.length < 2 || query.length > 40) return NextResponse.json({ profiles: [] });

  const admin = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  const [{ data, error }, safety] = await Promise.all([
    // Accounts in their deletion cool-off are unlisted from discovery.
    admin.from('profiles').select('id, username, avatar_url').ilike('username', `%${query}%`).neq('id', user.id)
      .not('is_deleting', 'is', true).limit(20),
    getUserSafetyState(admin, user.id),
  ]);
  if (error) return NextResponse.json({ error: 'Search unavailable.' }, { status: 500 });
  return NextResponse.json({ profiles: filterProfileRows(data ?? [], safety) });
}
