export const maxDuration = 300;
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { copyMainCalendarHolds } from '@/lib/calendar/main-calendar-holds';
import { SUPABASE_BATCH_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { materializeOccurrencesForYears } from '@/lib/calendar/materialize';
import { ensureYearMaterialized } from '@/lib/calendar/resolve-occurrences';
import { readProfilePlaces } from '@/lib/calendar/profile-places';
import { saveReferenceHinduCalendar } from '@/lib/calendar/save-hindu-calendar';
import { invalidatePublicCalendarSnapshot } from '@/lib/calendar/public-calendar-snapshot';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';

// Working out a year at one place takes many seconds, so a run starts no new place after this long. What is left is
// done by the next run, or when someone at that place opens the app.
const START_NO_PLACE_AFTER_MS = 200_000;

/**
 * Keeps the calendar of every place in people's profiles, also where the calendar profile is the reference one: the
 * place decides the dates. A place nobody has saved is not kept here; Home fills it when it is opened.
 */
async function saveProfilePlaces(supabase: any, targetYears: number[], startedAt: number) {
  const places = await readProfilePlaces(supabase).catch(error => {
    console.error('[materialize-occurrences cron] The places people saved could not be read:', error);
    return null;
  });
  if (!places) return { places: 0, attempted: 0, failed: 1, deferred: 0 };

  const tasks = places.flatMap(place => targetYears.map(year => ({ place, year })));
  let failed = 0;
  let deferred = 0;
  const CONCURRENCY_LIMIT = 2;
  for (let i = 0; i < tasks.length; i += CONCURRENCY_LIMIT) {
    if (Date.now() - startedAt > START_NO_PLACE_AFTER_MS) {
      deferred = tasks.length - i;
      break;
    }
    await Promise.all(tasks.slice(i, i + CONCURRENCY_LIMIT).map(async ({ place, year }) => {
      try {
        await ensureYearMaterialized({
          supabase, year, calendarProfile: place.calendarProfile,
          location: { lat: place.lat, lon: place.lon, tz: place.tz },
        });
      } catch (err) {
        failed += 1;
        console.error(`[materialize-occurrences cron] ${place.calendarProfile} ${year} failed at one place:`, err);
      }
    }));
  }

  // Counted as a place and a year together.
  return { places: places.length, attempted: tasks.length - deferred, failed, deferred };
}

/** A failure here must show, but must not stop the places from being saved. */
async function copyHolds(supabase: any, years: number[]) {
  try {
    return { ...await copyMainCalendarHolds(supabase, years), failures: [] };
  } catch (error: any) {
    console.error('[materialize-occurrences cron] The main calendar\'s holds could not be copied:', error);
    return { held: 0, released: 0, failures: [{ slug: 'main calendar holds', year: years[0], reason: error?.message ?? String(error) }] };
  }
}

async function handleGET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient({ timeoutMs: SUPABASE_BATCH_TIMEOUT_MS }) as any;

  const searchParams = request.nextUrl.searchParams;
  const yearParam = searchParams.get('year');

  let targetYears: number[] = [];
  if (yearParam) {
    const y = parseInt(yearParam, 10);
    if (!isNaN(y) && y > 0) {
      targetYears = [y];
    }
  }

  if (targetYears.length === 0) {
    const currentYear = new Date().getFullYear();
    targetYears = [currentYear, currentYear + 1];
  }

  const startedAt = Date.now();
  try {
    const commit = process.env.ENABLE_OBSERVANCE_MATERIALIZATION === 'true';
    // The reference calendar runs one year further, for pages about the year after next year's.
    const years = yearParam ? targetYears : [...targetYears, targetYears[targetYears.length - 1] + 1];
    const hindu = await saveReferenceHinduCalendar({ supabase, years, commit });
    const others = await materializeOccurrencesForYears({
      supabase,
      targetYears,
      calculatedBy: 'cron_job',
      commit,
    });
    // Before the places, which can use up the time that is left.
    const holds = commit ? await copyHolds(supabase, targetYears) : { held: 0, released: 0, failures: [] };

    const profilePlaces = commit
      ? await saveProfilePlaces(supabase, targetYears, startedAt)
      : { places: 0, attempted: 0, failed: 0, deferred: 0 };

    // This is the daily refresh: the next visit rebuilds the homepage snapshot.
    invalidatePublicCalendarSnapshot();
    // A refused write no longer stops the run, but it must still show as a failed run.
    const failures = [...hindu.failures, ...(others.failures ?? []), ...holds.failures];
    const refused = failures.length;
    return NextResponse.json({
      success: refused === 0,
      message: !commit
        ? 'Materialization is disabled by default. Set ENABLE_OBSERVANCE_MATERIALIZATION=true to persist generated rows.'
        : refused === 0
          ? `Materialized occurrences for years: ${targetYears.join(', ')}`
          : `Materialized occurrences for years: ${targetYears.join(', ')}, except ${refused} the database refused`,
      ...others,
      failures,
      hindu: hindu.saved,
      holds: { held: holds.held, released: holds.released },
      profilePlaces,
    }, { status: refused === 0 ? 200 : 500 });
  } catch (error: any) {
    console.error('[materialize-occurrences cron] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to materialize occurrences' },
      { status: 500 }
    );
  }
}

async function handlePOST(request: NextRequest) {
  return handleGET(request);
}

export const GET = withCronTelemetry('/api/cron/materialize-occurrences', handleGET);
export const POST = withCronTelemetry('/api/cron/materialize-occurrences', handlePOST);
