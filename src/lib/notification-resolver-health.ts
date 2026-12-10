import type { SupabaseClient } from '@supabase/supabase-js';
import { postSlackOperationalAlert } from '@/lib/slack-alerts';
import type { ResolverPipelineRunResult } from '@/lib/notification-resolver-pipeline';

/**
 * Tells a person when reminders are not being saved. Before this, a failing resolver was reclaimed and failed
 * again until the reminders expired, while the cron job that calls it kept reporting success.
 * Alerts carry counts and error codes only: no user ids, candidate content or database message text.
 */
export const RESOLVER_FAILURES_IN_A_ROW_ALERT = 2;
export const RESOLVER_WAITING_ALERT_MINUTES = 30;
export const RESOLVER_DAILY_EXPIRY_ALERT_THRESHOLD = 5;

const ROUTE = '/api/cron/notification-resolver';
const HREF = '/admin/monitoring';

export interface ResolverBacklog {
  waiting: number;
  parked: number;
  expiredUnsent: number;
}

/** Counts over the last 24 hours (parked, expired) and right now (waiting). */
export async function readResolverBacklog(
  supabase: SupabaseClient,
  now: Date = new Date()
): Promise<ResolverBacklog> {
  const waitingBefore = new Date(now.getTime() - RESOLVER_WAITING_ALERT_MINUTES * 60 * 1000).toISOString();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const count = () => supabase.from('notification_candidates').select('id', { count: 'exact', head: true });
  const [waiting, parked, expired] = await Promise.all([
    count().in('status', ['pending', 'resolving']).lte('scheduled_for', waitingBefore).gt('expires_at', now.toISOString()),
    count().eq('status', 'parked').gte('updated_at', dayAgo),
    count().eq('status', 'expired').eq('decision_reason', 'window_expired').gte('resolved_at', dayAgo),
  ]);
  const failed = waiting.error ?? parked.error ?? expired.error;
  // A failed count is not zero: the caller must not read it as "all clear".
  if (failed) throw new Error(`Could not read resolver backlog (${failed.code ?? 'unknown'})`);
  return { waiting: waiting.count ?? 0, parked: parked.count ?? 0, expiredUnsent: expired.count ?? 0 };
}

export function describeResolverRunProblems(result: ResolverPipelineRunResult): string[] {
  const run = result.userRun;
  if (!run) return [];
  const problems: string[] = [];
  const codes = Object.entries(run.failureCodes).map(([code, n]) => `${code} x${n}`).join(', ');
  if (run.maxConsecutiveFailures >= RESOLVER_FAILURES_IN_A_ROW_ALERT) {
    problems.push(`${run.maxConsecutiveFailures} saves failed in a row (${codes}). ${run.usersProcessed} users were saved.`);
  }
  if (run.parkedCount > 0) {
    problems.push(`${run.parkedCount} candidates were set aside after repeated failures (${codes}). They will not be sent.`);
  }
  return problems;
}

/** Called after each live resolver run. Never throws: an alert must not fail a run that saved reminders. */
export async function reportResolverRun(
  supabase: SupabaseClient,
  result: ResolverPipelineRunResult
): Promise<void> {
  if (result.dryRun || !result.userRun) return;
  const problems = describeResolverRunProblems(result);
  try {
    const backlog = await readResolverBacklog(supabase);
    if (backlog.waiting > 0) {
      problems.push(`${backlog.waiting} due candidates have waited more than ${RESOLVER_WAITING_ALERT_MINUTES} minutes.`);
    }
  } catch (err) {
    console.error('[notification-resolver] backlog check failed:', err instanceof Error ? err.message : String(err));
  }
  if (problems.length === 0) return;
  await postSlackOperationalAlert({
    title: 'Notification resolver: reminders are not being saved',
    desc: problems.join('\n'),
    severity: 'P1',
    domain: 'notifications',
    route: ROUTE,
    href: HREF,
  });
}

export async function reportResolverCrash(): Promise<void> {
  await postSlackOperationalAlert({
    title: 'Notification resolver: run failed',
    desc: 'The run stopped with an error before finishing. See the function logs.',
    severity: 'P1',
    domain: 'notifications',
    route: ROUTE,
    href: HREF,
  });
}

/**
 * The independent check, run by the telemetry audit so it still speaks when the resolver itself is not running.
 * Returns the sentences it alerted on.
 */
export async function auditResolverBacklog(supabase: SupabaseClient, now: Date = new Date()): Promise<string[]> {
  const backlog = await readResolverBacklog(supabase, now);
  const problems: string[] = [];
  if (backlog.waiting > 0) {
    problems.push(`${backlog.waiting} due candidates have waited more than ${RESOLVER_WAITING_ALERT_MINUTES} minutes.`);
  }
  if (backlog.parked > 0) {
    problems.push(`${backlog.parked} candidates were set aside in the last 24 hours.`);
  }
  if (backlog.expiredUnsent > RESOLVER_DAILY_EXPIRY_ALERT_THRESHOLD) {
    problems.push(`${backlog.expiredUnsent} candidates expired unsent in the last 24 hours.`);
  }
  if (problems.length > 0) {
    await postSlackOperationalAlert({
      title: 'Notification resolver: backlog check',
      desc: problems.join('\n'),
      severity: 'P1',
      domain: 'notifications',
      route: '/api/cron/telemetry-audit',
      href: HREF,
    });
  }
  return problems;
}
