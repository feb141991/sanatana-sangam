import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import {
  SUPABASE_INTERACTIVE_TIMEOUT_MS,
  supabaseGlobalOptions,
  type SupabaseClientTimeoutOptions,
} from '@/lib/supabase-timeouts';

/**
 * Request-scoped client that acts as the signed-in person. A person is waiting, so each call is bounded by
 * default. The bound is above the 8 s statement timeout of the `authenticated` role, so it cannot cut off a
 * query the database would have allowed; it only frees the function when a request is stuck.
 */
export async function createServerSupabaseClient(
  options: SupabaseClientTimeoutOptions = { timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS },
) {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      ...supabaseGlobalOptions(options.timeoutMs),
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignore: called from Server Component
          }
        },
      },
    }
  );
}
