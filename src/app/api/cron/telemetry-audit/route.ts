import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postSlackOperationalAlert } from '@/lib/slack-alerts';
import { isChunkLoadError } from '@/lib/chunk-load-recovery';
import { auditResolverBacklog } from '@/lib/notification-resolver-health';
import {
  DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS,
  formatSupabaseModuleSummary,
  probeSupabaseModules,
} from '@/lib/supabase-timed-fetch';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { supabaseGlobalOptions } from '@/lib/supabase-timeouts';

export const dynamic = 'force-dynamic';

async function handleGET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const hours = Math.max(1, Math.min(48, parseInt(url.searchParams.get('hours') || '4', 10)));
  const isTest = url.searchParams.get('test') === 'true';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Missing Supabase env vars' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    ...supabaseGlobalOptions(DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS),
  });

  if (isTest) {
    const alertSent = await postSlackOperationalAlert({
      title: 'Telemetry Audit: Vercel Cloud Cron Connectivity Test',
      desc: 'Automated test from /api/cron/telemetry-audit. 24/7 Vercel Cloud Cron and Slack operations alerts are successfully connected.',
      severity: 'P2',
      domain: 'monitoring',
      route: '/api/cron/telemetry-audit',
      href: '/admin/monitoring',
      metadata: { source: 'manual_test_trigger', timestamp: new Date().toISOString() },
    });

    return NextResponse.json({ success: true, test: true, alertDispatched: alertSent });
  }

  const sinceIso = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

  // Independent of the resolver, so it still speaks when the resolver is not running at all.
  let resolverBacklogProblems: string[] | null = null;
  try {
    resolverBacklogProblems = await auditResolverBacklog(supabase);
  } catch (err) {
    console.warn('[telemetry-audit] resolver backlog check failed:', err instanceof Error ? err.message : String(err));
  }

  try {
    // 1. Audit Native API Diagnostic Events
    //
    // Filtered on both received_at AND client_occurred_at. The Native app
    // buffers failures offline and flushes them in a batch on reconnect, so
    // received_at alone lets a stale, already-resolved failure from hours or
    // days ago (client_occurred_at) land inside a recent audit window just
    // because it happened to be *reported* late -- firing a real-time alert
    // for an incident that isn't live. client_occurred_at must also fall
    // inside the window for the failure to count as current.
    const { data: apiErrors, error: apiErr } = await supabase
      .from('native_api_diagnostic_events')
      .select('endpoint, method, final_status, outcome, duration_ms, received_at, client_occurred_at')
      .gt('received_at', sinceIso)
      .gt('client_occurred_at', sinceIso)
      .neq('final_status', 200)
      .order('received_at', { ascending: false })
      .limit(100);

    // 2. Audit Client Crashes
    const { data: clientErrors, error: clientErr } = await supabase
      .from('client_error_events')
      .select('error_name, error_message, route, created_at, client_release_sha, server_release_sha')
      .gt('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(50);

    // 3. Audit Monitoring Events (P0 / P1 / critical errors)
    //
    // Excludes this cron's own route. Every run that finds an incident
    // writes its own P0/P1 heartbeat into monitoring_events (below); without
    // this exclusion the next run's query picks that heartbeat back up as a
    // "critical backend event" and re-alerts on it, which produces another
    // P0/P1 heartbeat for the run after that -- a self-sustaining false-
    // positive loop with no real incident behind it. Confirmed against
    // monitoring_events: six straight 4-hourly runs (2026-11-06 16:00
    // through 2026-11-07 08:00) each reported "1 critical backend event"
    // that was only ever the previous run's own heartbeat. This exclusion
    // is safe: postSlackOperationalAlert (src/lib/slack-alerts.ts) only
    // posts to Slack, it never writes to monitoring_events, so this route's
    // own infrastructure failures (the "Database Query Failure" / "Cron
    // crashed" paths below) never depend on this query seeing their own
    // past rows -- there are none to exclude.
    const { data: monEvents, error: monErr } = await supabase
      .from('monitoring_events')
      .select('severity, domain, route, error_code, error_message, latency_ms, timestamp')
      .gt('timestamp', sinceIso)
      .in('severity', ['P0', 'P1', 'P2'])
      .neq('route', '/api/cron/telemetry-audit')
      .order('timestamp', { ascending: false })
      .limit(200);

    const dbErr = apiErr || clientErr || monErr;
    if (dbErr) {
      const errorMsg = dbErr.message || JSON.stringify(dbErr);
      console.error('[telemetry-audit] Database query error:', errorMsg);
      const modules = await probeSupabaseModules(4000).catch(() => []);
      const matrix = formatSupabaseModuleSummary(modules);
      await postSlackOperationalAlert({
        title: '[P0] Database Query Failure: Telemetry Audit Blocked',
        desc: `Telemetry audit cron was unable to query Supabase tables. Database may be offline, timing out, or PostgREST is failing:\n\`\`\`${errorMsg}\`\`\`${matrix ? `\n\n*Supabase Module Probe:*\n${matrix}` : ''}`,
        severity: 'P0',
        domain: 'monitoring',
        route: '/api/cron/telemetry-audit',
        href: '/admin/monitoring',
        metadata: { error: errorMsg, modules },
      });
      return NextResponse.json({ error: 'Database query failed', details: errorMsg }, { status: 500 });
    }

    const nativeFailures = apiErrors || [];
    const allClientErrors = clientErrors || [];
    // A ChunkLoadError whose client_release_sha differs from server_release_sha comes from a
    // pre-deploy browser tab requesting a superseded webpack chunk, not a broken live deploy.
    const isStaleDeployChunkError = (e: {
      error_name?: string | null;
      error_message?: string | null;
      client_release_sha?: string | null;
      server_release_sha?: string | null;
    }) =>
      Boolean(e.client_release_sha && e.server_release_sha && e.client_release_sha !== e.server_release_sha) &&
      isChunkLoadError({ name: e.error_name, message: e.error_message });

    const staleChunkCount = allClientErrors.filter(isStaleDeployChunkError).length;
    const clientCrashes = allClientErrors.filter((e) => !isStaleDeployChunkError(e));
    const allMonEvents = monEvents || [];
    const criticalMonEvents = allMonEvents.filter((e) => e.severity === 'P0' || e.severity === 'P1');
    const rateLimitSlowEvents = allMonEvents.filter(
      (e) => e.severity === 'P2' && e.route === 'rpc:check_and_increment_rate_limit'
    );
    const rateLimitTotalMs = rateLimitSlowEvents.reduce(
      (sum, e) => sum + (typeof e.latency_ms === 'number' ? e.latency_ms : 0),
      0
    );
    const rateLimitAvgMs = rateLimitSlowEvents.length > 0 ? Math.round(rateLimitTotalMs / rateLimitSlowEvents.length) : 0;
    // Alert when >= 20 slow/error events occur AND either avg latency exceeds +50% over 174ms baseline (>= 260ms)
    // or total slow DB time in the window reaches >= 10s.
    const rateLimitDegraded =
      rateLimitSlowEvents.length >= 20 && (rateLimitAvgMs >= 260 || rateLimitTotalMs >= 10_000);
    const rateLimitAlertSeverity: 'P1' | 'P2' | null = rateLimitDegraded
      ? rateLimitAvgMs >= 500 || rateLimitSlowEvents.length >= 100
        ? 'P1'
        : 'P2'
      : null;

    // Categorize server errors (HTTP 5xx) vs client 4xx
    const serverErrors = nativeFailures.filter(
      (e) => (typeof e.final_status === 'number' && e.final_status >= 500) || e.outcome === 'network_timeout'
    );

    const hasCriticalIncidents =
      serverErrors.length > 0 || clientCrashes.length > 0 || criticalMonEvents.length > 0 || rateLimitDegraded;

    let alertDispatched = false;

    if (hasCriticalIncidents) {
      const errorHighlights: string[] = [];

      if (serverErrors.length > 0) {
        const grouped = new Map<string, number>();
        for (const err of serverErrors) {
          const k = `${err.method || 'GET'} ${err.endpoint} (HTTP ${err.final_status || 'timeout'})`;
          grouped.set(k, (grouped.get(k) || 0) + 1);
        }
        const top = Array.from(grouped.entries())
          .map(([k, c]) => `• [${c}x] ${k}`)
          .slice(0, 5)
          .join('\n');
        errorHighlights.push(`🚨 *Native Server Failures (5xx / Timeouts):*\n${top}`);
      }

      if (clientCrashes.length > 0) {
        const topCrashes = clientCrashes
          .slice(0, 3)
          .map((c) => `• ${c.error_name} on \`${c.route}\`: ${c.error_message.slice(0, 80)}`)
          .join('\n');
        errorHighlights.push(`💥 *Client UI Crashes:*\n${topCrashes}`);
      }

      if (criticalMonEvents.length > 0) {
        const topMon = criticalMonEvents
          .slice(0, 3)
          .map(
            (m) =>
              `• [${m.severity}] ${m.domain} (${m.route || 'system'}): ${m.error_message?.slice(0, 80) || m.error_code}`
          )
          .join('\n');
        errorHighlights.push(`⚠️ *Critical Operational Events:*\n${topMon}`);
      }

      if (rateLimitDegraded) {
        errorHighlights.push(
          `🐢 *Rate-Limit RPC Degraded (\`check_and_increment_rate_limit\`):*\n• ${rateLimitSlowEvents.length} slow/error calls in ${hours}h (${rateLimitAvgMs}ms avg, ${Math.round(rateLimitTotalMs)}ms total)`
        );
      }

      const severity: 'P0' | 'P1' | 'P2' =
        serverErrors.length > 0
          ? 'P0'
          : clientCrashes.length > 0 || criticalMonEvents.length > 0 || rateLimitAlertSeverity === 'P1'
            ? 'P1'
            : 'P2';

      alertDispatched = await postSlackOperationalAlert({
        title: `Telemetry Audit: ${severity === 'P0' ? 'Critical Outages / Errors' : severity === 'P1' ? 'Operational Issues' : 'Performance Degradation'} Detected`,
        desc: errorHighlights.join('\n\n'),
        severity,
        domain: 'monitoring',
        route: '/api/cron/telemetry-audit',
        href: '/admin/monitoring',
        metadata: {
          windowHours: hours,
          server5xxCount: serverErrors.length,
          totalNativeFailures: nativeFailures.length,
          clientCrashCount: clientCrashes.length,
          staleChunkCount,
          criticalMonEventsCount: criticalMonEvents.length,
        },
      });
    }

    // Record audit heartbeat into monitoring_events for durable observability
    try {
      await supabase.from('monitoring_events').insert({
        severity: hasCriticalIncidents ? (serverErrors.length > 0 ? 'P0' : 'P1') : 'P3',
        domain: 'cron',
        route: '/api/cron/telemetry-audit',
        error_code: hasCriticalIncidents ? 'TELEMETRY_ANOMALIES_DETECTED' : 'TELEMETRY_AUDIT_CLEAN',
        error_message: hasCriticalIncidents
          ? `Audit found ${serverErrors.length} 5xx errors, ${clientCrashes.length} crashes, and ${criticalMonEvents.length} critical backend events.`
          : `Telemetry audit clean over last ${hours}h. 0 critical errors found.`,
        context: {
          windowHours: hours,
          alertDispatched,
          totalNativeFailures: nativeFailures.length,
          server5xxCount: serverErrors.length,
          clientCrashCount: clientCrashes.length,
          staleChunkCount,
          criticalMonEventsCount: criticalMonEvents.length,
        },
      });
    } catch (insertErr) {
      console.warn('[telemetry-audit] Failed to record heartbeat row:', insertErr);
    }

    return NextResponse.json({
      success: true,
      since: sinceIso,
      windowHours: hours,
      alertDispatched,
      summary: {
        clean: !hasCriticalIncidents,
        nativeFailuresTotal: nativeFailures.length,
        nativeServer5xx: serverErrors.length,
        clientCrashes: clientCrashes.length,
        staleChunkErrorsIgnored: staleChunkCount,
        criticalBackendEvents: criticalMonEvents.length,
        // null: the check itself failed, which is not the same as nothing wrong.
        resolverBacklogProblems: resolverBacklogProblems?.length ?? null,
      },
    });
  } catch (err: any) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[telemetry-audit] Cron crashed:', errorMsg);
    await postSlackOperationalAlert({
      title: '[P0] Database Connection Failed: Telemetry Audit Crashed',
      desc: `Critical exception during telemetry audit cron execution:\n\`\`\`${errorMsg}\`\`\``,
      severity: 'P0',
      domain: 'monitoring',
      route: '/api/cron/telemetry-audit',
      href: '/admin/monitoring',
      metadata: { error: errorMsg },
    });
    return NextResponse.json({ error: 'Telemetry audit crashed', details: errorMsg }, { status: 500 });
  }
}

export const GET = withCronTelemetry('/api/cron/telemetry-audit', handleGET, { record: 'slow_or_failed' });
