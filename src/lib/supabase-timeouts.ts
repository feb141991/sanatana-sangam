/**
 * Bounded request time for Supabase clients.
 *
 * Why this exists: on 2026-11-12 the database stalled and every request that was waiting on it
 * stayed open until the platform's own limit (60 to 300 s), so Vercel functions piled up behind a
 * database that could not answer. A statement timeout in the database does not cover a request
 * that is waiting for a connection, and the service role has none at all. A bound on the HTTP call
 * frees the function; it does NOT cancel work already running in Postgres.
 *
 * Choosing a limit:
 *  - INTERACTIVE: a person is waiting. Above the 8 s statement timeout of the `authenticated`
 *    role, so it can never cut off a query the database would have allowed; it only catches a
 *    request that is stuck before or after the query. The Native client gives up at 8 to 12 s.
 *  - CRON: a scheduled job whose route declares `maxDuration = 60`.
 *  - BATCH: a scheduled job that may run one long RPC. Just above Postgres's default 2 min
 *    statement timeout, so the database limit is the one that applies to legitimate work.
 *
 * A client created without a limit behaves exactly as before. That is deliberate: a limit is added
 * where the right value is known, not guessed for every caller (see
 * src/lib/supabase-timeouts.test.ts for the list that is checked).
 */
export const SUPABASE_INTERACTIVE_TIMEOUT_MS = 10_000;
export const SUPABASE_CRON_TIMEOUT_MS = 55_000;
export const SUPABASE_BATCH_TIMEOUT_MS = 125_000;

export type SupabaseClientTimeoutOptions = {
  /** Upper bound for one HTTP request made by the client. Omit for no bound (previous behaviour). */
  timeoutMs?: number;
};

type FetchLike = typeof fetch;

function signalsOf(input: Parameters<FetchLike>[0], init: Parameters<FetchLike>[1]): AbortSignal[] {
  const signals: AbortSignal[] = [];
  if (init?.signal) signals.push(init.signal);
  if (typeof Request !== 'undefined' && input instanceof Request) signals.push(input.signal);
  return signals;
}

/**
 * Returns a `fetch` that gives up after `timeoutMs`. The caller's own abort signal still works: either
 * one ends the request. Written without `AbortSignal.any` so it does not depend on the runtime version.
 * `baseFetch` is resolved at call time so tests and instrumentation that replace `fetch` still apply.
 */
export function createTimeoutFetch(timeoutMs: number, baseFetch?: FetchLike): FetchLike {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs must be a positive finite number');
  }
  return (input, init) => {
    const controller = new AbortController();
    const link = (signal: AbortSignal, reasonFor?: () => unknown): (() => void) | null => {
      if (signal.aborted) {
        controller.abort(reasonFor ? reasonFor() : signal.reason);
        return null;
      }
      const onAbort = () => controller.abort(reasonFor ? reasonFor() : signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      return () => signal.removeEventListener('abort', onAbort);
    };

    // The timeout signal is unref'd by the runtime and stays linked after the headers arrive, so a
    // stall while the body is being read is bounded too. Aborting a finished request is a no-op.
    //
    // The reason is named `AbortError`, deliberately, and not the runtime's own `TimeoutError`: postgrest-js
    // (2.112.3) retries a failed GET or HEAD three more times (waiting 1 s, 2 s, 4 s) unless the error is named
    // `AbortError`. With `TimeoutError` a read stuck behind a stalled database was sent four times and took four
    // times the limit plus seven seconds, which adds load exactly when the database is struggling. Proven against
    // the real client in src/lib/supabase-timeouts-client.test.ts.
    link(AbortSignal.timeout(timeoutMs), () => new DOMException(`The request timed out after ${timeoutMs} ms`, 'AbortError'));
    // The caller's own signals are detached once the response settles, so a long-lived shared
    // signal does not collect one listener per request.
    const detachCaller = signalsOf(input, init).map((signal) => link(signal));
    const release = () => {
      for (const detach of detachCaller) detach?.();
    };

    const send = baseFetch ?? ((...args: Parameters<FetchLike>) => fetch(...args));
    return send(input, { ...init, signal: controller.signal }).then(
      (response) => {
        release();
        return response;
      },
      (error) => {
        release();
        throw error;
      },
    );
  };
}

/** `{ global: { fetch } }` for createClient/createServerClient, or an empty object when no bound is wanted. */
export function supabaseGlobalOptions(timeoutMs: number | undefined): { global?: { fetch: FetchLike } } {
  return timeoutMs === undefined ? {} : { global: { fetch: createTimeoutFetch(timeoutMs) } };
}
