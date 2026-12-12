import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import { createTimedFetch } from '@/lib/supabase-timed-fetch';

export function createAdminClient(timeoutMs?: number) {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      ...(timeoutMs ? { global: { fetch: createTimedFetch(timeoutMs) } } : {}),
    },
  );
}
