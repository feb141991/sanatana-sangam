import { beforeEach, describe, expect, it, vi } from 'vitest';

// Origin: 2026-11-15 review. Through the wrapper and the real recorder together, a failing cron run must leave exactly
// one row and must not reach the alerting path. Each half passed its own tests while the pair wrote two rows and paged.

const insert = vi.fn(async (_rows: unknown) => ({ error: null }));
const emitEvent = vi.fn();
const postSlack = vi.fn(async (_alert: unknown) => true);
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => ({ from: () => ({ insert }) }) }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: (event: unknown) => emitEvent(event), _eventSink: [] }));
vi.mock('@/lib/slack-alerts', () => ({ postSlackOperationalAlert: (alert: unknown) => postSlack(alert), scheduleSlack: (task: () => unknown) => void task() }));
vi.mock('next/server', () => ({ after: (task: () => Promise<void> | void) => { void task(); } }));

import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const run = (status: number) => withCronTelemetry('/api/cron/example', async (..._args: unknown[]) => new Response('{}', { status }))();

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  emitEvent.mockClear();
  postSlack.mockClear();
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('a cron run recorded through the wrapper', () => {
  it.each([200, 500, 503])('status %i leaves exactly one row', async (status) => {
    await run(status);
    await flush();
    expect(insert).toHaveBeenCalledTimes(1);
    expect((insert.mock.calls[0][0] as unknown[]).length).toBe(1);
    expect(emitEvent).not.toHaveBeenCalled();
  });

  it('a failing run does not page anyone', async () => {
    await run(503);
    await flush();
    expect(postSlack).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  it('the row says the run failed, with its status and duration', async () => {
    await run(503);
    await flush();
    expect((insert.mock.calls[0][0] as Array<Record<string, unknown>>)[0]).toMatchObject({
      domain: 'cron', route: '/api/cron/example', severity: 'P1', error_code: '503',
      context: { status_code: 503, triggered_by: 'vercel_cron' },
    });
  });

  it('a row that could not be written is noticed, and the response is untouched', async () => {
    insert.mockResolvedValue({ error: { code: '57014' } } as never);
    const response = await run(200);
    await flush();
    expect(response.status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith('[cron-run] duration was not recorded for', '/api/cron/example');
  });
});
