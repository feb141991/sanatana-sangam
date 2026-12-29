import { verifyAdminCookieAuth } from '@/lib/admin-auth';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export async function GET(request: NextRequest) {
  const authError = await verifyAdminCookieAuth(request);
  if (authError) return authError;

  const supabase = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });

  try {
    const { data, error } = await supabase
      .from('mandalis')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch mandalis' }, { status: 500 });
  }
}
