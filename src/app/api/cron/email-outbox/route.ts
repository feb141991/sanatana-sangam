import { NextResponse } from 'next/server';

import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { processEmailOutboxBatch } from '@/lib/email-outbox';
import { postSlackOperationalAlert } from '@/lib/slack-alerts';
import {
  DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS,
  formatSupabaseModuleSummary,
  isDatabaseOutageMessage,
  probeSupabaseAuthHealth,
  probeSupabaseModules,
} from '@/lib/supabase-timed-fetch';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

async function handleGET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_SUPPRESSION_HMAC_KEY) {
    return NextResponse.json({ error: 'Email delivery is not configured' }, { status: 503 });
  }

  try {
    const limitParam = Number(new URL(request.url).searchParams.get('limit') ?? 20);
    const limit = Number.isInteger(limitParam) ? Math.min(Math.max(limitParam, 1), 20) : 20;
    const supabase = createServiceRoleSupabaseClient({ timeoutMs: DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS });
    const [result, authHealth] = await Promise.all([
      processEmailOutboxBatch(supabase, undefined, limit),
      probeSupabaseAuthHealth(DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS),
    ]);

    if (!authHealth.ok) {
      const modules = await probeSupabaseModules(4000).catch(() => []);
      const matrix = formatSupabaseModuleSummary(modules);
      await postSlackOperationalAlert({
        severity: 'P0',
        domain: 'auth',
        title: '[P0] Supabase Auth Unreachable (/auth/v1/health)',
        desc: `The 5-minute health probe detected Supabase GoTrue Auth failing (${authHealth.error || `HTTP ${authHealth.status}`}). OAuth sign-in and session verification may be down.${matrix ? `\n\n*Supabase Module Probe:*\n${matrix}` : ''}`,
        route: '/api/cron/email-outbox',
        href: '/admin/monitoring',
        metadata: { status: authHealth.status ?? null, error: authHealth.error ?? null, modules },
      });
    }

    return NextResponse.json({ ok: true, authOk: authHealth.ok, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.error('[email-outbox] cron run failed', message);

    const isDatabaseDown = isDatabaseOutageMessage(message);
    const modules = isDatabaseDown ? await probeSupabaseModules(4000).catch(() => []) : [];
    const matrix = formatSupabaseModuleSummary(modules);
    await postSlackOperationalAlert({
      severity: isDatabaseDown ? 'P0' : 'P1',
      domain: isDatabaseDown ? 'database' : 'cron',
      title: isDatabaseDown ? '[P0] Database Unreachable in Email Outbox' : '[P1] Email Outbox Worker Failed',
      desc: `The 5-minute email outbox worker failed to claim or process batches from Supabase:\n\`\`\`${message}\`\`\`${matrix ? `\n\n*Supabase Module Probe:*\n${matrix}` : ''}`,
      route: '/api/cron/email-outbox',
      href: '/admin/monitoring',
      metadata: { error: message, modules },
    });

    return NextResponse.json({ error: 'Email delivery run failed' }, { status: 500 });
  }
}

export const GET = withCronTelemetry('/api/cron/email-outbox', handleGET, { record: 'slow_or_failed' });
