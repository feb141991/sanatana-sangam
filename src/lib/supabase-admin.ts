import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import { supabaseGlobalOptions, type SupabaseClientTimeoutOptions } from '@/lib/supabase-timeouts';

/**
 * Pass `timeoutMs` (see src/lib/supabase-timeouts.ts) where the right bound is known. Without it the
 * client has no request bound, exactly as before.
 */
export function createAdminClient(options: SupabaseClientTimeoutOptions = {}) {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      ...supabaseGlobalOptions(options.timeoutMs),
    },
  );
}
