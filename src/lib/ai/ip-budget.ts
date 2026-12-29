import { checkDurableRateLimit, clientIp } from '@/lib/api-security';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A daily ceiling, shared by every server instance, on paid AI work that needs no sign-in.
 * The per-minute limiter lives in one instance's memory, so on its own it is not a ceiling.
 * It bounds one address; it does not stop a caller who rotates addresses.
 */
export async function checkAiDailyBudget(req: Request, keyPrefix: string, limit: number) {
  let client: ReturnType<typeof createAdminClient> | undefined;
  try {
    client = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  } catch {
    client = undefined; // checkDurableRateLimit then counts in memory
  }
  return checkDurableRateLimit(`ai-day:${keyPrefix}:${clientIp(req)}`, limit, DAY_MS, client);
}
