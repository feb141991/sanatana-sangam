import { verifyAdminCookieAuth } from '@/lib/admin-auth';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAccess } from '@/lib/admin';
import { attachFestivalTrust, mapOccurrenceToFestival, getFallbackFestivalCalendar, type FestivalSourceRow } from '@/lib/festivals';
import { verifyFestivalDatesWithAI } from '@/lib/festival-verify';
import { applyAiCheckResults } from '@/lib/calendar/ai-check-write';
import type { Database } from '@/types/database';
import { invalidatePublicCalendarSnapshot } from '@/lib/calendar/public-calendar-snapshot';
import { readAllRows } from '@/lib/calendar/read-all-rows';
import { whereCalculationPlace } from '@/lib/calendar/response-location';

export async function POST(req: NextRequest) {
  const authError = await verifyAdminCookieAuth(req);
  if (authError) return authError;

  const adminCheck = await requireAdminAccess();
  if ('response' in adminCheck) {
    return adminCheck.response;
  }

  let year = new Date().getFullYear();
  try {
    const body = await req.json();
    if (body?.year && typeof body.year === 'number') year = body.year;
  } catch {
    // keep default year
  }

  try {
    // The reference place only. The check has no notion of place, so other places' dates would
    // be judged against the wrong city, and this job writes what it concludes back to the row.
    const dbRows = await readAllRows<any>((from, to) => whereCalculationPlace(
      adminCheck.supabase
        .from('observance_occurrences')
        .select('*, observance_definitions(*)')
        .eq('year', year),
      null,
    )
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to));

    let festivals = getFallbackFestivalCalendar(year);
    let source: 'database' | 'fallback' = 'fallback';

    if (dbRows.length > 0) {
      festivals = dbRows.map((row) => mapOccurrenceToFestival(row));
      source = 'database';
    }

    const report = await verifyFestivalDatesWithAI(festivals, year);

    let leftAsSettled = 0;
    if (dbRows.length > 0) {
      ({ leftAsSettled } = await applyAiCheckResults(adminCheck.supabase, dbRows, report));
    }

    invalidatePublicCalendarSnapshot();
    return NextResponse.json({
      ...report,
      source,
      leftAsSettled,
    });
  } catch (err: any) {
    console.error('[verify-festivals] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Verification failed' },
      { status: 500 },
    );
  }
}
