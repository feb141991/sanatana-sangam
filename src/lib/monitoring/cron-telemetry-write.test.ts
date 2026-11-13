import { beforeEach, describe, expect, it, vi } from 'vitest';

const insert = vi.fn(async (_rows: unknown) => ({ error: null }));
const from = vi.fn((_table: string) => ({ insert }));
const createAdminClient = vi.fn((_options?: unknown) => ({ from }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: (options?: unknown) => createAdminClient(options) }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: vi.fn(), _eventSink: [] }));

import { CRON_TELEMETRY_WRITE_TIMEOUT_MS, recordCronTelemetry } from '@/lib/monitoring/cron-telemetry';

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  from.mockClear();
  createAdminClient.mockClear();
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

  it('does not throw when the write fails', async () => {
    insert.mockRejectedValue(new Error('timeout'));
    await expect(recordCronTelemetry({ route: '/api/cron/example', statusCode: 200, durationMs: 1 })).resolves.toBeUndefined();
  });

  it('keeps the write limit short: a cron must not wait long on a database that cannot answer', () => {
    expect(CRON_TELEMETRY_WRITE_TIMEOUT_MS).toBeGreaterThan(0);
    expect(CRON_TELEMETRY_WRITE_TIMEOUT_MS).toBeLessThanOrEqual(10_000);
  });
});
