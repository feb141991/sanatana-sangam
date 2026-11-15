import { beforeEach, describe, expect, it, vi } from 'vitest';

const recordCronTelemetry = vi.fn(async (_params: Record<string, unknown>) => true);
const after = vi.fn((task: () => Promise<void> | void) => { void task(); });
vi.mock('@/lib/monitoring/cron-telemetry', () => ({ recordCronTelemetry: (p: Record<string, unknown>) => recordCronTelemetry(p) }));
vi.mock('next/server', () => ({ after: (task: () => Promise<void> | void) => after(task) }));

import {
  CRON_TRIGGER_HEADER,
  SLOW_CRON_RUN_MS,
  shouldRecordCronRun,
  withCronTelemetry,
} from '@/lib/monitoring/with-cron-telemetry';

const ROUTE = '/api/cron/example';
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const respond = (status = 200, body: unknown = { ok: true }) => async (..._args: unknown[]) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  recordCronTelemetry.mockReset().mockResolvedValue(true);
  after.mockReset().mockImplementation((task) => { void task(); });
  vi.useRealTimers();
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('shouldRecordCronRun', () => {
  it.each([
    ['always', 200, 10, true],
    ['always', 500, 10, true],
    ['always', 401, 10, false],
    ['always', 403, 10, false],
    ['slow_or_failed', 200, 10, false],
    ['slow_or_failed', 200, SLOW_CRON_RUN_MS - 1, false],
    ['slow_or_failed', 200, SLOW_CRON_RUN_MS, true],
    ['slow_or_failed', 400, 10, true],
    ['slow_or_failed', 500, 10, true],
    ['slow_or_failed', 401, 99999, false],
    ['slow_or_failed', 403, 99999, false],
  ] as const)('%s, status %i, %i ms -> %s', (mode, status, ms, expected) => {
    expect(shouldRecordCronRun(mode, status, ms)).toBe(expected);
  });
});

describe('withCronTelemetry', () => {
  it('records route, status and elapsed time, and returns the very same response', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-12T06:00:00Z'));
    const response = new Response('{}', { status: 200 });
    const wrapped = withCronTelemetry(ROUTE, async (..._args: unknown[]) => {
      vi.setSystemTime(new Date('2026-11-12T06:00:02.500Z'));
      return response;
    });
    expect(await wrapped(new Request('https://x.test/api/cron/example'))).toBe(response);
    await vi.runAllTimersAsync();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(1);
    expect(recordCronTelemetry).toHaveBeenCalledWith({
      route: ROUTE, statusCode: 200, durationMs: 2500, error: undefined, triggeredBy: 'vercel_cron', emit: false,
    });
  });

  it('passes every argument through to the handler, in order', async () => {
    const handler = vi.fn(async (..._args: unknown[]) => new Response('x'));
    await withCronTelemetry(ROUTE, handler)('a', 2, { c: 3 });
    expect(handler).toHaveBeenCalledWith('a', 2, { c: 3 });
  });

  it('records a thrown handler as a 500 with the error, and re-throws the same error', async () => {
    const boom = new Error('boom');
    const wrapped = withCronTelemetry(ROUTE, async () => { throw boom; });
    await expect(wrapped()).rejects.toBe(boom);
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledWith(expect.objectContaining({ route: ROUTE, statusCode: 500, error: boom }));
  });

  it.each([401, 403])('never records a refused call (%i), in either mode, nor a refused call that threw nothing', async (status) => {
    await withCronTelemetry(ROUTE, respond(status))();
    await withCronTelemetry(ROUTE, respond(status), { record: 'slow_or_failed' })();
    await flush();
    expect(recordCronTelemetry).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it('slow_or_failed: skips a fast success, records a slow one and a failure', async () => {
    const fast = withCronTelemetry(ROUTE, respond(200), { record: 'slow_or_failed' });
    await fast();
    await flush();
    expect(recordCronTelemetry).not.toHaveBeenCalled();

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-12T06:00:00Z'));
    const slow = withCronTelemetry(ROUTE, async () => {
      vi.setSystemTime(new Date(Date.now() + SLOW_CRON_RUN_MS));
      return new Response('{}');
    }, { record: 'slow_or_failed' });
    await slow();
    await vi.runAllTimersAsync();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(1);
    vi.useRealTimers();

    await withCronTelemetry(ROUTE, respond(503), { record: 'slow_or_failed' })();
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(2);
    expect(recordCronTelemetry).toHaveBeenLastCalledWith(expect.objectContaining({ statusCode: 503 }));
  });

  it('passes triggeredBy through', async () => {
    await withCronTelemetry(ROUTE, respond(200), { triggeredBy: 'pg_cron' })();
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledWith(expect.objectContaining({ triggeredBy: 'pg_cron' }));
  });

  it('does not record a run the admin dashboard is already recording', async () => {
    const manual = new Request('https://x.test/api/cron/example', { headers: { [CRON_TRIGGER_HEADER]: 'admin_manual' } });
    await withCronTelemetry(ROUTE, respond(200))(manual);
    await expect(withCronTelemetry(ROUTE, async (..._args: unknown[]) => { throw new Error('x'); })(manual)).rejects.toThrow('x');
    await flush();
    expect(recordCronTelemetry).not.toHaveBeenCalled();
    // any other value of the header is an ordinary run
    await withCronTelemetry(ROUTE, respond(200))(new Request('https://x.test/', { headers: { [CRON_TRIGGER_HEADER]: 'something' } }));
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(1);
  });

  it('writes after the response through after(), not before returning', async () => {
    let release!: () => void;
    recordCronTelemetry.mockImplementation(() => new Promise<boolean>((resolve) => { release = () => resolve(true); }));
    after.mockImplementation((task) => { void task(); });
    const returned = await withCronTelemetry(ROUTE, respond(200))();
    expect(returned.status).toBe(200); // returned although the write has not finished
    expect(after).toHaveBeenCalledTimes(1);
    release();
  });

  it('falls back to running the write itself when after() is unavailable', async () => {
    after.mockImplementation(() => { throw new Error('after was called outside a request scope'); });
    await withCronTelemetry(ROUTE, respond(200))();
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(1);
  });

  it('a failing or throwing recorder changes nothing for the caller', async () => {
    recordCronTelemetry.mockRejectedValue(new Error('database unavailable'));
    const response = await withCronTelemetry(ROUTE, respond(200, { sent: 3 }))();
    await flush();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 3 });
    expect(console.warn).toHaveBeenCalled();
  });

  it('asks for exactly one durable row and no alert, whatever the status', async () => {
    for (const status of [200, 500, 503]) await withCronTelemetry(ROUTE, respond(status))();
    await flush();
    expect(recordCronTelemetry).toHaveBeenCalledTimes(3);
    for (const [call] of recordCronTelemetry.mock.calls) expect(call).toMatchObject({ emit: false });
  });

  it('says so when the row could not be written, and still changes nothing for the caller', async () => {
    recordCronTelemetry.mockResolvedValue(false);
    const response = await withCronTelemetry(ROUTE, respond(200, { ok: 1 }))();
    await flush();
    expect(response.status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith('[cron-run] duration was not recorded for', ROUTE);
  });

  it('never touches the response body', async () => {
    const response = await withCronTelemetry(ROUTE, respond(200, { sent: 7, private: 'not read' }))();
    await flush();
    expect(response.bodyUsed).toBe(false);
    expect(await response.json()).toEqual({ sent: 7, private: 'not read' });
    const call = recordCronTelemetry.mock.calls[0][0];
    expect(Object.keys(call).sort()).toEqual(['durationMs', 'emit', 'error', 'route', 'statusCode', 'triggeredBy']);
  });

  it('writes one line to the function log for every run, whatever the mode, but none for a refused call', async () => {
    await withCronTelemetry(ROUTE, respond(200), { record: 'slow_or_failed' })();
    expect(console.info).toHaveBeenCalledWith('[cron-run]', expect.stringContaining('"route":"/api/cron/example"'));
    (console.info as ReturnType<typeof vi.fn>).mockClear();
    await withCronTelemetry(ROUTE, respond(401))();
    expect(console.info).not.toHaveBeenCalled();
  });
});
