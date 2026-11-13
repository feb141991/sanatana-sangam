import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_BATCH_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { attachFestivalTrust, mapOccurrenceToFestival, getFallbackFestivalCalendar, type FestivalSourceRow } from '@/lib/festivals';
import { verifyFestivalDatesWithAI, type VerificationReport } from '@/lib/festival-verify';
import { applyAiCheckResults } from '@/lib/calendar/ai-check-write';
import { emitEvent, emitError } from '@/lib/monitoring/events';
import type { Database } from '@/types/database';
import { invalidatePublicCalendarSnapshot } from '@/lib/calendar/public-calendar-snapshot';
import { readAllRows } from '@/lib/calendar/read-all-rows';
import { whereCalculationPlace } from '@/lib/calendar/response-location';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';

async function handleGET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const year = new Date().getFullYear();
  const supabase = createAdminClient({ timeoutMs: SUPABASE_BATCH_TIMEOUT_MS }) as any;

  let report: VerificationReport;
  let usedFallback = false;
  let leftAsSettled = 0;

  try {
    // The reference place only. The check has no notion of place, so other places' dates would
    // be judged against the wrong city, and this job writes what it concludes back to the row.
    const dbRows = await readAllRows<any>((from, to) => whereCalculationPlace(
      supabase
        .from('observance_occurrences')
        .select('id, date, year, calculated_by, final_date_source, manual_date_override, locked_for_regeneration, source_provenance, review_status, verification_status, verification_confidence, verification_note, suggested_date, verification_run_at, audit_status, audit_failure_reason, audit_retry_count, last_audited_at, observance_definitions(slug, display_name, kind, tradition, emoji, description, verification_type, route_kind, route_slug, active)')
        .eq('year', year),
      null,
    )
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to));

    let festivals = getFallbackFestivalCalendar(year);

    if (dbRows.length > 0) {
      festivals = dbRows.map((row: any) => mapOccurrenceToFestival(row));
    } else {
      usedFallback = true;
    }

    report = await verifyFestivalDatesWithAI(festivals, year);

    if (dbRows.length > 0) {
      ({ leftAsSettled } = await applyAiCheckResults(supabase, dbRows, report));
    }
  } catch (err: any) {
    console.error('[verify-festival-dates cron] Error:', err);
    return NextResponse.json({ error: err?.message || 'Verification failed' }, { status: 500 });
  }

  const mismatches = report.results.filter((r) => r.status === 'mismatch');
  const uncertain = report.results.filter((r) => r.status === 'uncertain');
  const manualReview = report.results.filter((r) => r.status === 'manual_review');
  const allClear = mismatches.length === 0 && uncertain.length === 0;

  emitEvent({
    severity: allClear ? 'P3' : 'P1',
    domain: 'cron',
    route: '/api/cron/verify-festival-dates',
    context: {
      action: 'festival_date_verification',
      year: String(year),
      source: usedFallback ? 'fallback' : 'database',
      totalChecked: String(report.totalChecked),
      verified: String(report.verified),
      mismatches: String(report.mismatches),
      uncertain: String(report.uncertain),
      manualReview: String(report.manualReview),
      leftAsSettled: String(leftAsSettled),
      mismatchSummary: mismatches.map((m) => `${m.name}: ${m.storedDate}→${m.suggestedDate ?? '?'}`).join(' | ') || 'none',
      uncertainSummary: uncertain.map((u) => u.name).join(', ') || 'none',
      manualReviewSummary: manualReview.map((entry) => entry.name).join(', ') || 'none',
    },
  });

  if (!allClear) {
    emitError(
      'cron',
      new Error(
        `Festival calendar has ${mismatches.length} mismatch(es), ${uncertain.length} uncertain date(s), and ${manualReview.length} manual-review item(s) for ${year}.`,
      ),
      'P1',
      {
        route: '/api/cron/verify-festival-dates',
        context: {
          action: 'festival_date_mismatch',
          year: String(year),
          source: usedFallback ? 'fallback' : 'database',
        },
      },
    );
  }

  invalidatePublicCalendarSnapshot();
  return NextResponse.json({
    message: allClear
      ? `All ${report.totalChecked} AI-checkable festival dates verified`
      : `Found ${mismatches.length} mismatch(es), ${uncertain.length} uncertain date(s), and ${manualReview.length} manual-review item(s)`,
    source: usedFallback ? 'fallback' : 'database',
    report,
    leftAsSettled,
  });
}

export const GET = withCronTelemetry('/api/cron/verify-festival-dates', handleGET);
