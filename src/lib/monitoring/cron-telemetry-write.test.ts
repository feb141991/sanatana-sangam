import { beforeEach, describe, expect, it, vi } from 'vitest';

const insert = vi.fn(async (_rows: unknown): Promise<{ error: { code?: string; message?: string } | null }> => ({ error: null }));
const from = vi.fn((_table: string) => ({ insert }));
const createAdminClient = vi.fn((_options?: unknown) => ({ from }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: (options?: unknown) => createAdminClient(options) }));
const emitEvent = vi.fn();
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: (event: unknown) => emitEvent(event), _eventSink: [] }));

import { CRON_TELEMETRY_WRITE_TIMEOUT_MS, recordCronTelemetry } from '@/lib/monitoring/cron-telemetry';

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  from.mockClear();
  createAdminClient.mockClear();
  emitEvent.mockClear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('recordCronTelemetry', () => {
  it('writes one cron-domain row with the duration, using a client bounded by the telemetry limit', async () => {
    await recordCronTelemetry({ route: '/api/cron/example', statusCode: 200, durationMs: 1234, triggeredBy: 'pg_cron' });
    expect(createAdminClient).toHaveBeenCalledWith({ timeoutMs: CRON_TELEMETRY_WRITE_TIMEOUT_MS });
    expect(from).toHaveBeenCalledWith('monitoring_events');
    const rows = insert.mock.calls[0][0] as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      domain: 'cron', route: '/api/cron/example', latency_ms: 1234, severity: 'P3',
      context: { status_code: 200, duration_ms: 1234, triggered_by: 'pg_cron' },
    });
  });

  it('marks a failure as an error with its status', async () => {
    await recordCronTelemetry({ route: '/api/cron/example', statusCode: 503, durationMs: 40, error: new Error('down') });
    const rows = insert.mock.calls[0][0] as Array<Record<string, unknown>>;
    expect(rows[0]).toMatchObject({ severity: 'P1', error_code: '503', error_message: 'down' });
  });

  it('reports whether the row was written', async () => {
    expect(await recordCronTelemetry({ route: '/api/cron/example', statusCode: 200, durationMs: 1 })).toBe(true);
  });

  it('a failed insert is a value in supabase-js, not a throw: it is noticed and reported as not written', async () => {
    insert.mockResolvedValue({ error: { code: '57014', message: 'canceling statement due to statement timeout' } });
    expect(await recordCronTelemetry({ route: '/api/cron/example', statusCode: 200, durationMs: 1 })).toBe(false);
    expect(console.warn).toHaveBeenCalledWith('[Cron Telemetry] Immediate insert failed:', '57014');
  });

  it('does not throw when the write throws, and reports not written', async () => {
    insert.mockRejectedValue(new Error('timeout'));
    expect(await recordCronTelemetry({ route: '/api/cron/example', statusCode: 200, durationMs: 1 })).toBe(false);
  });

  it('keeps its earlier behaviour by default: the event is also emitted (second insert, Slack for a 5xx)', async () => {
    await recordCronTelemetry({ route: '/api/cron/example', statusCode: 500, durationMs: 1 });
    expect(emitEvent).toHaveBeenCalledTimes(1);
    expect(emitEvent).toHaveBeenCalledWith(expect.objectContaining({ severity: 'P1', domain: 'cron' }));
  });

  it('emit: false writes the one durable row and emits nothing', async () => {
    await recordCronTelemetry({ route: '/api/cron/example', statusCode: 500, durationMs: 1, emit: false });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(emitEvent).not.toHaveBeenCalled();
  });

  it('keeps the write limit short: a cron must not wait long on a database that cannot answer', () => {
    expect(CRON_TELEMETRY_WRITE_TIMEOUT_MS).toBeGreaterThan(0);
    expect(CRON_TELEMETRY_WRITE_TIMEOUT_MS).toBeLessThanOrEqual(10_000);
  });
});
