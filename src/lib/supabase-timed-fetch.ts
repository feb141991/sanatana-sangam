/**
 * Bounded-timeout fetch helpers for Supabase operational health & cron callers.
 * Prevents hanging origin sockets (e.g. Cloudflare 522 stalls) from outliving
 * Vercel serverless function maxDuration before Slack P0 alerts can fire.
 */

export const DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS = 8000;

export interface SupabaseAuthHealthResult {
  ok: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
}

const DB_OUTAGE_PATTERN =
  /PGRST|timeout|timed out|AbortError|TimeoutError|ECONNREFUSED|ECONNRESET|ETIMEDOUT|fetch failed|email_outbox_claim_failed|57014|502|503|504|520|521|522|523|524/i;

export function isDatabaseOutageMessage(message: string): boolean {
  return DB_OUTAGE_PATTERN.test(message);
}

export function createTimedFetch(
  timeoutMs: number = DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal
      ? typeof AbortSignal.any === 'function'
        ? AbortSignal.any([init.signal, timeoutSignal])
        : timeoutSignal
      : timeoutSignal;
    return baseFetch(input, { ...init, signal });
  };
}

export async function probeSupabaseAuthHealth(
  timeoutMs: number = DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS,
  baseFetch: typeof fetch = fetch,
): Promise<SupabaseAuthHealthResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const apiKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !apiKey) {
    return { ok: true, skipped: true };
  }

  try {
    const res = await baseFetch(`${url}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      return { ok: true, status: res.status };
    }

    return {
      ok: false,
      status: res.status,
      error: `Auth health endpoint returned HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    };
  }
}
