import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { postSlackOperationalAlert } from '@/lib/slack-alerts';
import { auditResolverBacklog, describeResolverRunProblems, reportResolverRun } from './notification-resolver-health';
import type { ResolverPipelineRunResult } from './notification-resolver-pipeline';

vi.mock('@/lib/slack-alerts', () => ({ postSlackOperationalAlert: vi.fn().mockResolvedValue(true) }));
const alert = vi.mocked(postSlackOperationalAlert);

/** Answers the three head counts in the order they are asked: waiting, parked, expired unsent. */
function backlog(waiting: number, parked: number, expired: number, error: { code: string } | null = null) {
  const counts = [waiting, parked, expired];
  let asked = 0;
  return {
    from: vi.fn(() => {
      const result = { count: counts[asked++ % 3], error };
      const query: any = {};
      for (const method of ['select', 'in', 'eq', 'gt', 'gte', 'lte']) query[method] = vi.fn(() => query);
      query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return query;
    }),
  } as unknown as SupabaseClient;
}

const runResult = (userRun: Partial<NonNullable<ResolverPipelineRunResult['userRun']>>) => ({
  dryRun: false,
  userRun: {
    usersProcessed: 0, usersFailed: 0, maxConsecutiveFailures: 0, parkedCount: 0,
    stopReason: 'drained', failureCodes: {}, ...userRun,
  },
}) as ResolverPipelineRunResult;

describe('notification resolver health', () => {
  beforeEach(() => alert.mockClear());

  it('stays quiet for a clean run with nothing waiting', async () => {
    await reportResolverRun(backlog(0, 0, 0), runResult({ usersProcessed: 4 }));
    expect(alert).not.toHaveBeenCalled();
  });

  it('speaks after two failures in a row, not after one', () => {
    expect(describeResolverRunProblems(runResult({ maxConsecutiveFailures: 1, failureCodes: { '57014': 1 } }))).toEqual([]);
    expect(describeResolverRunProblems(runResult({ maxConsecutiveFailures: 2, failureCodes: { '57014': 2 } }))[0]).toContain('57014 x2');
  });

  it('speaks when candidates are set aside or waiting', async () => {
    await reportResolverRun(backlog(3, 0, 0), runResult({ parkedCount: 2 }));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0].desc).toContain('2 candidates were set aside');
    expect(alert.mock.calls[0][0].desc).toContain('3 due candidates have waited');
  });

  it('audits expiries only above the daily threshold', async () => {
    expect(await auditResolverBacklog(backlog(0, 0, 5))).toEqual([]);
    expect(await auditResolverBacklog(backlog(0, 0, 6))).toEqual(['6 candidates expired unsent in the last 24 hours.']);
  });

  it('does not read a failed count as all clear', async () => {
    await expect(auditResolverBacklog(backlog(0, 0, 0, { code: '57014' }))).rejects.toThrow('57014');
  });
});
