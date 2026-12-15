import { NextResponse } from "next/server";
import { emitEvent } from "@/lib/monitoring/events";

const RATE_LIMIT_RPC_ROUTE = "rpc:check_and_increment_rate_limit";
const RATE_LIMIT_SLOW_MS = 300;

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const MAX_RATE_LIMIT_BUCKETS = 5000;

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

function pruneBuckets(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }

  while (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export function rejectLargeRequest(req: Request, maxBytes: number) {
  const rawLength = req.headers.get("content-length");
  if (!rawLength) return null;

  const length = Number(rawLength);
  if (!Number.isFinite(length) || length < 0) {
    return NextResponse.json({ error: "Invalid content length" }, { status: 400 });
  }

  if (length > maxBytes) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }

  return null;
}

export function rateLimitByIp(
  req: Request,
  options: { keyPrefix: string; limit: number; windowMs: number },
) {
  const now = Date.now();
  const key = options.keyPrefix + ":" + clientIp(req);
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    pruneBuckets(now);
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return null;
  }

  bucket.count += 1;
  if (bucket.count > options.limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  return null;
}

export async function checkDurableRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  supabaseClient?: any
): Promise<NextResponse | null> {
  const now = Date.now();

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient.rpc("check_and_increment_rate_limit", {
        p_key: key,
        p_limit: limit,
        p_window_seconds: Math.ceil(windowMs / 1000),
      });
      const rpcMs = Date.now() - now;

      if (error || rpcMs >= RATE_LIMIT_SLOW_MS) {
        emitEvent({
          severity: "P2",
          domain: "app",
          route: RATE_LIMIT_RPC_ROUTE,
          latency_ms: rpcMs,
          error_code: error ? "RATE_LIMIT_RPC_ERROR" : "RATE_LIMIT_RPC_SLOW",
          error_message: error
            ? "check_and_increment_rate_limit RPC failed"
            : `Rate-limit RPC took ${rpcMs}ms (threshold ${RATE_LIMIT_SLOW_MS}ms)`,
          context: { threshold_ms: RATE_LIMIT_SLOW_MS, failed: Boolean(error) },
        });
      }

      if (!error && data && typeof data === "object") {
        const allowed = Boolean(data.allowed);
        if (!allowed) {
          const resetAt = data.reset_at ? new Date(data.reset_at).getTime() : now + windowMs;
          const retryAfter = Math.max(1, Math.ceil((resetAt - now) / 1000));
          return NextResponse.json(
            { error: "Too many requests" },
            { status: 429, headers: { "Retry-After": String(retryAfter) } }
          );
        }
        return null;
      }
    } catch {
      // Fallback
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    pruneBuckets(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  return null;
}

export function truncateString(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export function asBoundedString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}
