import { after } from 'next/server';
import { recordCronTelemetry } from '@/lib/monitoring/cron-telemetry';

/**
 * Records how long a cron route ran and how it ended, without changing what it returns.
 *
 * Why: on 2026-11-12 the database stalled and nobody could say how long the cron routes normally run, or
 * whether two of them overlapped, because almost none recorded a duration (docs/INFRA_LOAD_SHEDDING_2026-11-12.md).
 * A statement timeout for the service role cannot be chosen without that.
 *
 * Rules this wrapper keeps:
 *  - It never changes the response and never throws because of the recording. A thrown handler is recorded as a
 *    500 and re-thrown unchanged.
 *  - A call that was refused (401, 403) is NOT recorded. Anyone can request a cron URL; a refused request must not
 *    be able to write to the database.
 *  - The write runs after the response (`after()`), so it cannot push a route that is near its `maxDuration` over
 *    it. The write itself is bounded (see recordCronTelemetry).
 *  - It reads nothing from the response body. Only status and elapsed time are recorded.
 *  - A route that runs more than a few times a day records only runs that are slow or failed (`slow_or_failed`):
 *    a write every five minutes is load on a database that is already marginal, and it would fill the admin
 *    matrix's 1,000-row window with no-ops. Every run is still written to the function log.
 */
export type CronRecordMode = 'always' | 'slow_or_failed';
export type CronTrigger = 'vercel_cron' | 'pg_cron' | 'admin_manual';

export type CronTelemetryOptions = {
  /** `always` (default) for jobs that run a few times a day or less. */
  record?: CronRecordMode;
  /** Who calls the route. Vercel cron by default; pg_cron for jobs started from the database. */
  triggeredBy?: CronTrigger;
  /**
   * A run still going after this long writes one "still running" row at once. A run the platform ends mid-way never
   * reaches the normal record, and those are the runs a timeout decision most needs to see. Default 55 s.
   */
  watchdogMs?: number;
};

/** Default for `watchdogMs`: under the 60 s `maxDuration` that several routes declare. */
export const DEFAULT_CRON_WATCHDOG_MS = 55_000;

/** A run at least this long is recorded even in `slow_or_failed` mode. */
export const SLOW_CRON_RUN_MS = 5_000;

/**
 * The admin dashboard's "run now" button calls the cron URL over HTTP and records that run itself (with the
 * response data and `admin_manual`). It sends this header so the route does not record the same run a second time.
 * The header only suppresses the route's own record, and only matters to a caller that already holds CRON_SECRET.
 */
export const CRON_TRIGGER_HEADER = 'x-shoonaya-cron-trigger';

function isRecordedByCaller(firstArg: unknown): boolean {
  const headers = (firstArg as { headers?: { get?: (name: string) => string | null } } | null | undefined)?.headers;
  try {
    return headers?.get?.(CRON_TRIGGER_HEADER) === 'admin_manual';
  } catch {
    return false;
  }
}

export function shouldRecordCronRun(mode: CronRecordMode, statusCode: number, durationMs: number): boolean {
  if (statusCode === 401 || statusCode === 403) return false;
  if (mode === 'always') return true;
  return statusCode >= 400 || durationMs >= SLOW_CRON_RUN_MS;
}

function schedulePostResponse(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    // Outside a request scope (a script or a test): run it now, never let it reject.
    void task();
  }
}

export function withCronTelemetry<Args extends unknown[]>(
  route: string,
  handler: (...args: Args) => Promise<Response>,
  options: CronTelemetryOptions = {},
): (...args: Args) => Promise<Response> {
  const mode = options.record ?? 'always';
  const triggeredBy = options.triggeredBy ?? 'vercel_cron';

  const finish = (statusCode: number, startedAt: number, error?: unknown) => {
    if (statusCode === 401 || statusCode === 403) return;
    const durationMs = Math.max(0, Date.now() - startedAt);
    // One line per run for the function log, whatever the mode. No body, no identifiers.
    console.info('[cron-run]', JSON.stringify({ route, status: statusCode, durationMs }));
    if (!shouldRecordCronRun(mode, statusCode, durationMs)) return;
    schedulePostResponse(async () => {
      try {
        // emit: false = write the one durable row and nothing else. The default also queues a second copy through
        // emitEvent (a duplicate row five seconds later) and posts a P1 Slack alert for every 5xx, which during a
        // database stall would be one page per failing cron run.
        const written = await recordCronTelemetry({ route, statusCode, durationMs, error, triggeredBy, emit: false });
        if (!written) console.warn('[cron-run] duration was not recorded for', route);
      } catch (recordingError) {
        console.warn('[cron-run] duration was not recorded:', recordingError instanceof Error ? recordingError.message : 'unknown');
      }
    });
  };

  const watchdogMs = options.watchdogMs ?? DEFAULT_CRON_WATCHDOG_MS;

  return async (...args: Args): Promise<Response> => {
    const startedAt = Date.now();
    const callerRecords = isRecordedByCaller(args[0]);

    // The watchdog writes immediately and does NOT use after(): after() waits until the response has ended, which for
    // a run the platform kills is never. The write is bounded (see recordCronTelemetry). Nothing is written if the run
    // finishes first, or if the admin dashboard is recording this run itself.
    let finished = false;
    const watchdog = callerRecords
      ? null
      : setTimeout(() => {
          if (finished) return;
          const durationMs = Date.now() - startedAt;
          console.warn('[cron-run]', JSON.stringify({ route, status: 'still_running', durationMs }));
          void recordCronTelemetry({
            route,
            statusCode: 504,
            durationMs,
            error: `still running after ${Math.round(durationMs / 1000)} s; the platform may end it`,
            triggeredBy,
            emit: false,
          }).catch(() => undefined);
        }, watchdogMs);
    watchdog?.unref?.();

    let response: Response;
    try {
      response = await handler(...args);
    } catch (error) {
      finished = true;
      if (watchdog) clearTimeout(watchdog);
      if (!callerRecords) finish(500, startedAt, error);
      throw error;
    }
    finished = true;
    if (watchdog) clearTimeout(watchdog);
    if (!callerRecords) finish(response.status, startedAt);
    return response;
  };
}
