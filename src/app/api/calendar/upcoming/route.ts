import { NextRequest, NextResponse } from 'next/server';
import {
  resolveRequestProfile,
  resolveSpiritualDateTimezone,
  PROFILE_RESOLUTION_PAD_DAYS,
  shiftDate,
} from '@/lib/calendar/request-profile';
import { localSpiritualDate } from '@/lib/sacred-time';
import { formatOccurrencesToResults, type ClientObservanceResult } from '@/lib/calendar/observance-formatter';
import { attachMaterialisationBatches, CALENDAR_OCCURRENCE_SELECT } from '@/lib/calendar/occurrence-reader';
import { buildObservanceSeries } from '@/lib/calendar/observance-series';
import { fetchSeriesCompositionResults } from '@/lib/calendar/observance-series-eligibility';
import type { ObservanceSeries } from '../../../../../contracts/observance-series-contract';
import type { HomeObservanceStoryCard } from '../../../../../contracts/observance-story-contract';
import { selectDisplayObservances } from '@/lib/calendar/display-observances';
import { getPublishedObservanceStoryCards } from '@/lib/observance-content';
import { ServerTimingCollector } from '@/lib/server-timing';
import { deduplicateObservanceResults, filterObservancesToCalculationLocation, whereCalculationPlace } from '@/lib/calendar/response-location';
import { readViewerRows } from '@/lib/calendar/viewer-days';
import { readAllRows } from '@/lib/calendar/read-all-rows';

export const runtime = 'nodejs';

export interface UpcomingResponse {
  from: string;
  to: string;
  observances: ClientObservanceResult[];
  displayObservances: ClientObservanceResult[];
  series: ObservanceSeries[];
  storyCards: HomeObservanceStoryCard[];
}

export async function GET(request: NextRequest) {
  const timings = new ServerTimingCollector();
  try {
    const searchParams = request.nextUrl.searchParams;
    
    let days = searchParams.has('days') ? parseInt(searchParams.get('days')!, 10) : 14;
    if (isNaN(days) || days <= 0) days = 14;
    if (days > 60) days = 60;
    
    let tradition = searchParams.get('tradition') || 'all';
    let calendarProfile = searchParams.get('calendar_profile') || '';
    let sampradaya: string | null = null;
    const reviewedOnly = searchParams.get('reviewed') === '1' || searchParams.get('reviewed') === 'true';
    const requestedTimezone = searchParams.get('tz') || 'Asia/Kolkata';

    // Cookie OR Bearer: the native app sends a Bearer token, so the previous
    // cookie-only lookup silently gave every native user the default calendar.
    const resolved = await timings.measure('profile', 'Profile Resolution', () =>
      resolveRequestProfile(request, { tradition, calendarProfile })
    );
    // Credentials were sent and rejected: say so instead of quietly serving
    // the default calendar, which leaves a stale client with no way to learn
    // it must refresh.
    if (resolved.invalidCredentials) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // A failed profile READ is a fault, not an absent setting. Answering it
    // with the default would present a guess as the user's own choice.
    if (resolved.profileError) {
      console.error('[API Calendar Upcoming] Profile read error:', resolved.profileError);
      return NextResponse.json({ error: 'Calendar unavailable' }, { status: 500 });
    }
    const supabase = resolved.supabase;
    calendarProfile = resolved.calendarProfile;
    tradition = resolved.tradition;
    sampradaya = resolved.sampradaya;
    const calendarScope = resolved.calendarScope;
    const tz = resolveSpiritualDateTimezone(resolved, requestedTimezone);
    if (!tz) {
      return NextResponse.json({ error: 'Calendar timezone unavailable' }, { status: 500 });
    }

    const fromStr = localSpiritualDate(tz, 4);
    const [fy, fm, fd] = fromStr.split('-').map(Number);
    const endDate = new Date(Date.UTC(fy, fm - 1, fd + days));
    const toStr = endDate.toISOString().split('T')[0];

    // Read one place's rows, every page of them, in an order that keeps pages apart.
    const readOccurrences = () => readViewerRows(resolved.context.effectiveCalculationLocation, place => readAllRows<any>((from, to) => {
      let query = supabase
        .from('observance_occurrences')
        .select(CALENDAR_OCCURRENCE_SELECT)
        // Over-fetch so profile resolution can see rows just outside the window;
        // the formatter clips back to [fromStr, toStr] after resolving.
        .gte('date', shiftDate(fromStr, -PROFILE_RESOLUTION_PAD_DAYS))
        .lte('date', shiftDate(toStr, PROFILE_RESOLUTION_PAD_DAYS))
        .in('calendar_profile', [calendarProfile, 'legacy-ujjain'])
        .eq('observance_definitions.active', true)
        .eq('publication_status', 'published');

      if (reviewedOnly) {
        query = query
          .eq('review_status', 'reviewed')
          .eq('verification_status', 'verified')
          .eq('audit_status', 'completed');
      }

      if (tradition && tradition !== 'all') {
        query = query.in('observance_definitions.tradition', [tradition, 'all']);
      }

      // 'major_only' thins the feed to primary festivals, vrats, and major
      // fast days (kind IN major/vrat), excluding 'regional' (Sikh/Jain
      // calendar-specific observances). 'all_observances' or unset (the
      // default for every existing user who has never chosen) applies no
      // filter -- current behaviour is unchanged unless a user opts in.
      if (calendarScope === 'major_only') {
        query = query.in('observance_definitions.kind', ['major', 'vrat']);
      }
      return whereCalculationPlace(query, place)
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to);
    }));

    // Query unresolved items from the review queue. Built (not executed) here
    // so it can run concurrently with the occurrence read -- its filters
    // (calendarProfile, tradition, calendarScope) are already resolved above
    // and don't depend on the occurrences result, so there's no reason to
    // wait for it.
    let queueQuery = supabase
      .from('observance_review_queue')
      .select(`
        id,
        definition_id,
        year,
        calendar_profile,
        spiritual_tradition,
        variant_key,
        location_label,
        computed_latitude,
        computed_longitude,
        computed_timezone,
        ambiguity_type,
        reasoning,
        candidate_dates,
        evaluator_details,
        source_refs,
        review_status,
        observance_definitions!inner(
          slug,
          display_name,
          emoji,
          description,
          kind,
          tradition,
          route_kind,
          route_slug,
          active
        )
      `)
      .in('calendar_profile', [calendarProfile, 'legacy-ujjain'])
      .eq('observance_definitions.active', true)
      // Terminal states must not surface as 'under review'.
      .eq('review_status', 'pending_review');

    if (tradition && tradition !== 'all') {
      queueQuery = queueQuery.in('observance_definitions.tradition', [tradition, 'all']);
    }

    if (calendarScope === 'major_only') {
      queueQuery = queueQuery.in('observance_definitions.kind', ['major', 'vrat']);
    }

    const [occurrencesData, { data: queueResult, error: queueError }] = await Promise.all([
      timings.measure('occurrences_query', 'Occurrences Query', readOccurrences),
      timings.measure('review_queue', 'Review Queue Query', () => queueQuery),
    ]);

    let queueData = queueResult || [];
    if (queueError) {
      console.warn('[API Calendar Upcoming] Review queue unavailable; omitting pending-review items:', queueError);
      queueData = [];
    }

    let occurrencesWithBatches = occurrencesData;
    try {
      occurrencesWithBatches = await timings.measure('batch_enrichment', 'Materialisation Batch Enrichment', () =>
        attachMaterialisationBatches(
          occurrencesWithBatches,
          undefined,
          calendarProfile,
          resolved.context.effectiveCalculationLocation,
        )
      );
    } catch (error) {
      console.warn('[API Calendar Upcoming] Batch enrichment unavailable; serving core occurrences:', error);
    }

    const formatStartedAt = performance.now();
    const allFormattedResults = formatOccurrencesToResults(
      occurrencesWithBatches,
      queueData || [],
      tradition,
      calendarProfile,
      sampradaya,
      fromStr,
      toStr,
      resolved.context
    );
    const formattedResults = filterObservancesToCalculationLocation(
      allFormattedResults,
      resolved.context.effectiveCalculationLocation,
    );

    // Re-sort results by date in JS
    formattedResults.sort((a, b) => {
      const aDate = a.civilDate ?? a.reviewPlacementDate ?? '';
      const bDate = b.civilDate ?? b.reviewPlacementDate ?? '';
      return aDate.localeCompare(bDate)
        || Number(b.isPrimary) - Number(a.isPrimary)
        || a.display_name.localeCompare(b.display_name);
    });

    const dedupedResults = deduplicateObservanceResults(formattedResults, calendarProfile);

    const displayObservances = selectDisplayObservances(dedupedResults);

    const primaryContext = dedupedResults.find(result => result.isPrimary) ?? dedupedResults[0] ?? null;
    let series: ObservanceSeries[] = [];
    if (primaryContext) {
      try {
        const seriesOptions = {
          spiritualDate: fromStr,
          profile: primaryContext.profile,
          location: primaryContext.location,
          tradition,
        };
        const familyResults = await fetchSeriesCompositionResults(supabase, dedupedResults, seriesOptions);
        series = buildObservanceSeries(familyResults, seriesOptions);
      } catch (error) {
        console.warn('[API Calendar Upcoming] Series enrichment unavailable:', error);
      }
    }
    timings.record('format', performance.now() - formatStartedAt, 'Format, Sort & Series');

    const requestedLanguage = searchParams.get('lang');
    const language = requestedLanguage === 'hi' || requestedLanguage === 'pa' ? requestedLanguage : 'en';
    let storyCards: HomeObservanceStoryCard[] = [];
    try {
      storyCards = await timings.measure('story_cards', 'Story Card Enrichment', () =>
        getPublishedObservanceStoryCards(displayObservances, language, fromStr)
      );
    } catch (error) {
      console.warn('[API Calendar Upcoming] Story-card enrichment unavailable:', error);
    }

    const response: UpcomingResponse = {
      from: fromStr,
      to: toStr,
      observances: dedupedResults,
      displayObservances,
      series,
      storyCards,
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        // PRIVACY: `private` for signed-in requests, `public` for guests. This
        // response is personalised when a user is signed in -- `resolveRequestProfile`
        // unconditionally reads calendar_profile/tradition/sampradaya/location off the
        // SIGNED-IN USER's profile row, so two authenticated users requesting the
        // identical URL can get different bodies; a shared CDN cache keyed on the URL
        // alone would serve one user's calendar selection to another. `resolved.isAuthenticated`
        // is exactly the signal that distinguishes the two cases (see its doc comment
        // in request-profile.ts). For a guest, every input is an explicit query
        // parameter (including `tz`, since resolveSpiritualDateTimezone falls back to
        // it for guests) -- no cookie/profile state -- so the response is a pure
        // function of the URL and is safe for the edge/CDN to cache and serve to
        // other guests.
        'Cache-Control': resolved.isAuthenticated
          ? 'private, max-age=1800'
          : 'public, s-maxage=1800',
        'Server-Timing': timings.toHeaderValue(),
      },
    });
  } catch (err) {
    console.error('[API Calendar Upcoming] Unexpected error:', err);
    return NextResponse.json({ error: 'Calendar unavailable' }, { status: 500 });
  }
}
