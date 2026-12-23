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

export type SupabaseModuleStatus = {
  module: 'rest' | 'auth' | 'storage' | 'realtime' | 'functions';
  label: string;
  reachable: boolean;
  healthy: boolean;
  status?: number;
  latencyMs: number;
  cfRay?: string | null;
  error?: string;
};

/**
 * Probes all 5 Supabase runtime planes in parallel when an outage occurs so Slack P0
 * alerts immediately show whether Postgres/PostgREST, Auth, Storage, Realtime, or Edge
 * Functions is down vs. returning 5xx vs. reachable.
 */
export async function probeSupabaseModules(
  timeoutMs: number = 4000,
  baseFetch: typeof fetch = fetch,
): Promise<SupabaseModuleStatus[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const apiKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !apiKey) return [];

  const headers: Record<string, string> = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
  };

  const targets: Array<{
    module: SupabaseModuleStatus['module'];
    label: string;
    endpoint: string;
    isHealthy: (status: number) => boolean;
  }> = [
    {
      module: 'rest',
      label: 'REST/Postgres',
      endpoint: `${url}/rest/v1/`,
      isHealthy: (s) => s >= 200 && s < 400,
    },
    {
      module: 'auth',
      label: 'Auth (GoTrue)',
      endpoint: `${url}/auth/v1/health`,
      isHealthy: (s) => s >= 200 && s < 300,
    },
    {
      module: 'storage',
      label: 'Storage',
      endpoint: `${url}/storage/v1/bucket`,
      isHealthy: (s) => s >= 200 && s < 500,
    },
    {
      module: 'realtime',
      label: 'Realtime',
      endpoint: `${url}/realtime/v1/api/tenants/realtime/health`,
      isHealthy: (s) => s >= 200 && s < 500,
    },
    {
      module: 'functions',
      label: 'Edge Functions',
      endpoint: `${url}/functions/v1/_health`,
      isHealthy: (s) => s >= 200 && s < 500,
    },
  ];

  return Promise.all(
    targets.map(async (target): Promise<SupabaseModuleStatus> => {
      const t0 = Date.now();
      try {
        const res = await baseFetch(target.endpoint, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        });
        return {
          module: target.module,
          label: target.label,
          reachable: true,
          healthy: target.isHealthy(res.status),
          status: res.status,
          latencyMs: Date.now() - t0,
          cfRay: res.headers.get('cf-ray'),
        };
      } catch (err) {
        return {
          module: target.module,
          label: target.label,
          reachable: false,
          healthy: false,
          latencyMs: Date.now() - t0,
          error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
        };
      }
    }),
  );
}

export function formatSupabaseModuleSummary(results: SupabaseModuleStatus[]): string {
  if (results.length === 0) return '';
  return results
    .map((r) => {
      const icon = r.healthy ? '✅' : r.reachable ? '⚠️' : '❌';
      const detail = r.reachable
        ? `HTTP ${r.status} (${r.latencyMs}ms)`
        : `${r.error || 'Unreachable'} (${r.latencyMs}ms)`;
      return `${icon} *${r.label}*: ${detail}`;
    })
    .join('\n');
}
