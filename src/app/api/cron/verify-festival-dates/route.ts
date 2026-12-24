import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { attachFestivalTrust, mapOccurrenceToFestival, getFallbackFestivalCalendar, type FestivalSourceRow } from '@/lib/festivals';
import { verifyFestivalDatesWithAI, buildAIUpdatePayload, type VerificationReport } from '@/lib/festival-verify';
import { emitEvent, emitError } from '@/lib/monitoring/events';
import type { Database } from '@/types/database';
import { invalidatePublicCalendarSnapshot } from '@/lib/calendar/public-calendar-snapshot';
import { readAllRows } from '@/lib/calendar/read-all-rows';
import { whereCalculationPlace } from '@/lib/calendar/response-location';

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const year = new Date().getFullYear();
  const supabase = createAdminClient() as any;

  let report: VerificationReport;
  let usedFallback = false;

  try {
    // The reference place only. The check has no notion of place, so other places' dates would
    // be judged against the wrong city, and this job writes what it concludes back to the row.
    const dbRows = await readAllRows<any>((from, to) => whereCalculationPlace(
      supabase
        .from('observance_occurrences')
        .select('id, date, year, final_date_source, manual_date_override, locked_for_regeneration, source_provenance, review_status, verification_status, verification_confidence, verification_note, suggested_date, verification_run_at, audit_status, audit_failure_reason, audit_retry_count, last_audited_at, observance_definitions(slug, display_name, kind, tradition, emoji, description, verification_type, route_kind, route_slug, active)')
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
      await Promise.all(report.results.map(async (result) => {
        const row = dbRows.find((candidate: any) => (
          candidate.id === result.id
          || (() => {
            const def = candidate.observance_definitions || {};
            return def.display_name === result.name && candidate.date === result.storedDate;
          })()
        ));
        if (!row) return;
        const currentRetryCount = typeof (row as any).audit_retry_count === 'number'
          ? (row as any).audit_retry_count
          : 0;
        const updatePayload = buildAIUpdatePayload(result, report.runAt, currentRetryCount);
        await supabase
          .from('observance_occurrences')
          .update(updatePayload)
          .eq('id', row.id);
      }));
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
  });
}
