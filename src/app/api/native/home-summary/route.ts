import { NextRequest, NextResponse } from 'next/server';
import { filterWithheldJoinedRows } from '@/lib/calendar/withheld';
import { ServerTimingCollector } from '@/lib/server-timing';

import { mapHeroAssetToTheme, resolveHomeHeroTheme, type HeroAssetRow, type HomeHeroTheme } from '@/config/festivalThemes';
import { getApiAuthFailureResponse, getApiUser, getDeletedAccountResponse } from '@/lib/api-auth';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { resolveAuthProfile, type AuthProfileOutcome } from '@/lib/auth-profile';
import { getDharmVeerRoster, selectDharmVeerOfTheDayFromRoster } from '@/lib/dharm-veer-db';
import { NATIVE_NITYA_STEP_ORDER, countCompletedNativeNityaSteps } from '@/lib/native-nitya-karma';
import { localSpiritualDate } from '@/lib/sacred-time';
import { getDayOfYear } from '@/lib/sacred-texts';
import { SACRED_RELICS } from '@/lib/relics';
import { buildDailySacredText } from '@/lib/daily-sacred-text';
import { PATHSHALA_PATH_IDS } from '@/lib/pathshala-paths';
import { calculatePanchang, getTodaySpiritualPulses } from '@/lib/panchang';
import { resolveMonthLabelForSlug } from '@/lib/calendar/month-label-resolver';
import { ownReading } from '@/lib/calendar/own-reading';
import { getOrMaterializeOccurrences } from '@/lib/calendar/resolve-occurrences';
import { resolveObservanceLocationBucket } from '@sangam/panchang-engine';
import { buildObservanceSeries } from '@/lib/calendar/observance-series';
import { fetchSeriesCompositionResults } from '@/lib/calendar/observance-series-eligibility';
import type { ObservanceSeries } from '../../../../../contracts/observance-series-contract';
import {
  formatOccurrencesToResults,
  buildObservanceEntry,
  type ObservanceDefinitionJoin,
  type ObservanceRow,
  type ObservanceEntry,
} from '@/lib/calendar/observance-formatter';
import { resolveCalendarContext, type TraditionProfileDefinition } from '@/lib/calendar/calendar-context';
import { pickTraditionProfileRow, traditionProfileLookupSlugs } from '@/lib/calendar/tradition-profile-lookup';
import { toEkadashiMethod, toJanmashtamiMethod } from '@/lib/calendar/request-profile';
import { buildObservanceHref, getPulseRouteSlug } from '@/lib/observance-route';
import { attachMaterialisationBatches } from '@/lib/calendar/occurrence-reader';
import { selectDisplayObservances } from '@/lib/calendar/display-observances';
import { getPublishedObservanceStoryCards } from '@/lib/observance-content';
import type { HomeObservanceStoryCard } from '../../../../../contracts/observance-story-contract';
import { getHomeObservanceWindowEnd } from '@/lib/home-observance-window';
import { settleOptionalSection } from '@/lib/optional-section';
import { HOME_PROFILE_COLUMNS, readHomeProfile } from '@/lib/home-profile-read';
import { filterFinalCalendarOccurrences } from '@/lib/calendar/regional-calendar-provenance';
import { localTimeToUtc } from '@/lib/observance-timing';
import { unscheduledHomePulse } from '@/lib/tithi-day-names';

export const runtime = 'nodejs';

type TraditionKey = 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'all';

type ProfileRow = {
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  tradition: string | null;
  sampradaya: string | null;
  ishta_devata: string | null;
  app_language: string | null;
  active_symbol_id: string | null;
  karma_points: number | null;
  nitya_rhythm_mode: string | null;
  shloka_streak: number | null;
  last_shloka_date: string | null;
  calendar_scope: string | null;
  calendar_profile: string | null;
  wants_festival_reminders: boolean | null;
  wants_vrat_reminders: boolean | null;
  wants_tithi_reminders: boolean | null;
};

type DailySadhanaRow = {
  date: string;
  streak_count: number | null;
  japa_done: boolean | null;
  quiz_done: boolean | null;
  nitya_done: boolean | null;
  pathshala_done: boolean | null;
  dharmveer_done: boolean | null;
  panchang_viewed: boolean | null;
};

type GuidedPathProgressRow = {
  path_id: string;
  status: string | null;
  updated_at: string | null;
  current_lesson: number | null;
  completed_lessons: number[] | null;
};

type SankalpaRow = {
  id: string;
  text: string;
  start_date: string;
  target_days: number | null;
  tradition: string | null;
  related_practice: string | null;
};



type PracticeRow = {
  id: 'japa' | 'nitya' | 'pathshala' | 'quiz' | 'dharmveer';
  icon: string;
  label: string;
  detail: string;
  href: string;
  done: boolean;
  progress: number;
  color: string;
  streak?: number;
};

type HomeSummaryResponse = {
  profile: {
    name: string;
    firstName: string;
    tradition: string;
    appLanguage: 'en' | 'hi' | 'pa';
    city: string;
    country: string;
    karmaPoints: number;
    relicImageUrl: string | null;
    avatarUrl: string | null;
    wantsFestivalReminders: boolean | null;
    wantsVratReminders: boolean | null;
    wantsTithiReminders: boolean | null;
  };
  hero: {
    imageUrl: string;
    alt: string;
    objectPosition: string;
    label: string;
  };
  date: {
    iso: string;
    timezone: string;
    latitude: number;
    longitude: number;
  };
  sacredText: {
    label: string;
    icon: string;
    original: string;
    transliteration: string;
    meaning: string;
    source: string;
    accentColour: string;
    accentLight: string;
  };
  // Omitted entirely (not `null`) when the request opted out of calendar
  // computation via `?skipCalendar=true` -- see HomeSummaryCoordinator's
  // 12h calendar-freshness window on the native client. An absent key is
  // the client's signal to keep whatever calendar data it already has
  // rather than treating this response as "confirmed empty".
  panchang?: {
    href: string;
    tithiLabel: string;
    festivalLabel: string | null;
    vratLabel: string | null;
    viewedToday: boolean;
    // Was a hand-duplicated literal missing monthLabel/description (both of
    // which are actually sent) -- reusing ObservanceEntry keeps this type
    // honest with what buildObservanceEntry() actually returns, including
    // the nameLocal/namePa/descriptionLocal/descriptionPa fields added for
    // SacredDaysCard's Hindi/Punjabi support.
    observance: ObservanceEntry | null;
    upcomingObservances: ObservanceEntry[];
    series?: ObservanceSeries[];
    storyCards?: HomeObservanceStoryCard[];
    /**
     * 'ready': occurrence data reflects this profile/location's actual
     * materialized state (which may legitimately be empty for the window).
     * 'pending': materialization for this combination is known to be
     * incomplete or still running -- native should show a neutral loading
     * state, never treat this the same as a confirmed-empty window.
     * 'unavailable': a real error occurred (not a timeout) -- native should
     * not imply an imminent retry will succeed.
     */
    calendarStatus: 'ready' | 'pending' | 'unavailable';
    /**
     * The resolved calendar_profile ('legacy-ujjain' when the viewer has
     * none set) actually used to compute this response's observance data.
     * Exposed so a client-side retry/cache-invalidation key can detect a
     * calendar-profile/sampradaya change directly, instead of only
     * inferring it indirectly through `tradition` (a much coarser
     * category -- e.g. multiple distinct calendar_profile values can share
     * the same `tradition`).
     */
    calendarProfile: string;
    /** The viewer's sampradaya at response time, null if unset. Also feeds
     * observance-variant selection (formatOccurrencesToResults) independently
     * of calendarProfile/tradition -- exposed for the same reason. */
    sampradaya: string | null;
  };
  nextPractice: {
    id: PracticeRow['id'];
    contextLabel: string;
    title: string;
    suggestion: string;
    nudge: string;
    actionLabel: string;
    actionHref: string;
    progress: number;
  };
  practices: PracticeRow[];
  sankalpa: {
    id: string;
    text: string;
    startDate: string;
    endDate: string;
    targetDays: number;
    day: number;
    progress: number;
    tradition: string;
    relatedPractice: string | null;
  } | null;
  dharmVeer: {
    id: string;
    name: string;
    nameLocal?: string | null;
    namePa?: string | null;
    tagline: string;
    taglineLocal?: string | null;
    taglinePa?: string | null;
    href: string;
  };
  // True when the user has no shloka-reading streak, no last-shloka-read
  // date, and no guided-path progress rows — identical to the PWA's own
  // showFirstTimeGuidance formula (src/app/(main)/home/page.tsx), so native
  // and web agree on who counts as "new" without inventing a second
  // definition.
  firstWeek: boolean;
  dailyGuidance?: {
    suggestion: string;
    nudge: string | null;
    contextLabel: string;
  } | null;
};

async function withTimeout<T>(promise: PromiseLike<{ data: T | null }>, timeoutMs: number): Promise<{ data: T | null }> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<{ data: null }>((resolve) => {
        timeout = setTimeout(() => resolve({ data: null }), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function withValueTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((resolve) => {
        timeout = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function shiftIsoDate(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getMetadataName(metadata: Record<string, unknown> | null | undefined) {
  const fullName = metadata?.full_name;
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();

  const name = metadata?.name;
  if (typeof name === 'string' && name.trim()) return name.trim();

  return '';
}

function getDisplayName({
  profileName,
  username,
  metadata,
  email,
}: {
  profileName?: string | null;
  username?: string | null;
  metadata?: Record<string, unknown> | null;
  email?: string | null;
}) {
  const savedName = profileName?.trim() || username?.trim();
  if (savedName) return savedName;
  const metadataName = getMetadataName(metadata);
  if (metadataName) return metadataName;
  return email?.split('@')[0] || 'Seeker';
}

function getFirstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'Seeker';
}

function getDefinition(row: ObservanceRow): ObservanceDefinitionJoin | null {
  if (Array.isArray(row.observance_definitions)) {
    return row.observance_definitions[0] ?? null;
  }
  return row.observance_definitions;
}

// 'ekadashi' is the sole generic lunar_tithi_recurring rule -- it fires on
// every Ekadashi tithi year-round so months without their own named,
// cited variant (Aja, Kamada, Nirjala, ...) still get a reminder. On a
// date where a named Ekadashi ALSO lands, both rows survive the slug:date
// dedup below (different slugs) and render as two cards for the same vrat
// day. The named row carries the citation/significance content, so it wins;
// this drops the generic row whenever a '*-ekadashi' row shares its date.
function suppressGenericEkadashiWhenNamed(rows: ObservanceRow[]): ObservanceRow[] {
  const namedEkadashiDates = new Set(
    rows
      .map((row) => ({ row, definition: getDefinition(row) }))
      .filter(({ definition }) => definition?.slug?.endsWith('-ekadashi'))
      .map(({ row }) => row.date),
  );
  return rows.filter((row) => {
    const definition = getDefinition(row);
    return !(definition?.slug === 'ekadashi' && namedEkadashiDates.has(row.date));
  });
}



function clampProgress(value: number) {
  return Math.max(0, Math.min(1, value));
}

function isPresentString(value: string | null): value is string {
  return Boolean(value);
}

function buildEndDate(startDate: string, targetDays: number) {
  const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
  return new Date(startMs + Math.max(targetDays - 1, 0) * 86_400_000).toISOString().slice(0, 10);
}

function buildDayNumber(startDate: string, today: string) {
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const current = new Date(`${today}T00:00:00Z`).getTime();
  return Math.max(1, Math.floor((current - start) / 86_400_000) + 1);
}

function getRelicImageUrl(activeSymbolId?: string | null) {
  if (!activeSymbolId) return null;
  return SACRED_RELICS.find((relic) => relic.id === activeSymbolId)?.imageUrl ?? null;
}

function toFestivalTradition(value?: string | null): TraditionKey {
  return value === 'hindu' || value === 'sikh' || value === 'buddhist' || value === 'jain' || value === 'all'
    ? value
    : 'all';
}

function buildPractices({
  todaySadhana,
  malaDone,
  nityaCompletedCount,
  pathshalaDone,
  pathshalaHref,
  japaStreak,
  nityaStreak,
}: {
  todaySadhana: DailySadhanaRow | null;
  malaDone: boolean;
  nityaCompletedCount: number;
  pathshalaDone: boolean;
  pathshalaHref: string;
  japaStreak: number;
  nityaStreak: number;
}): PracticeRow[] {
  const nityaProgress = clampProgress(nityaCompletedCount / NATIVE_NITYA_STEP_ORDER.length);
  const nityaDone = Boolean(todaySadhana?.nitya_done) || nityaCompletedCount === NATIVE_NITYA_STEP_ORDER.length;

  return [
    {
      id: 'japa',
      icon: 'circle',
      label: 'Japa Mala',
      detail: malaDone || todaySadhana?.japa_done ? 'Mala completed today' : 'Begin your mala',
      // Must be '/bhakti/mala', not bare '/bhakti' — native's
      // resolveNativeRoute (lib/routes.ts) treats these as two distinct
      // screens (japa mala counter vs. the broader bhakti hub) and only
      // sends '/bhakti/mala' to the actual mala counter. This previously
      // sent every japa CTA (Home hero card + practices list row) to the
      // bhakti hub instead of the mala screen.
      href: '/bhakti/mala',
      done: Boolean(todaySadhana?.japa_done) || malaDone,
      progress: Boolean(todaySadhana?.japa_done) || malaDone ? 1 : 0,
      color: '#F59E4A',
      streak: japaStreak,
    },
    {
      id: 'nitya',
      icon: 'check-circle',
      label: 'Nitya Karma',
      detail: nityaDone || todaySadhana?.nitya_done ? 'Morning practice complete' : 'Open your daily sequence',
      href: '/nitya-karma',
      done: nityaDone,
      progress: nityaDone ? 1 : nityaProgress,
      color: '#5aaa38',
      streak: nityaStreak,
    },
    {
      id: 'pathshala',
      icon: 'book-open',
      label: 'Pathshala',
      detail: pathshalaDone || todaySadhana?.pathshala_done ? 'Study completed today' : 'Study scripture',
      href: pathshalaHref,
      done: Boolean(todaySadhana?.pathshala_done) || pathshalaDone,
      progress: Boolean(todaySadhana?.pathshala_done) || pathshalaDone ? 1 : 0,
      color: '#5aaa38',
    },
    {
      id: 'quiz',
      icon: 'help-circle',
      label: 'Daily Quiz',
      detail: todaySadhana?.quiz_done ? 'Quiz completed today' : 'Test your dharmic memory',
      href: '/quiz',
      done: Boolean(todaySadhana?.quiz_done),
      progress: todaySadhana?.quiz_done ? 1 : 0,
      color: '#A594E0',
    },
    {
      id: 'dharmveer',
      icon: 'shield',
      label: 'Dharm Veer',
      detail: todaySadhana?.dharmveer_done ? 'Remembered today' : 'Remember a life of courage',
      href: '/dharm-veer',
      done: Boolean(todaySadhana?.dharmveer_done),
      progress: todaySadhana?.dharmveer_done ? 1 : 0,
      color: '#FF8A65',
    },
  ];
}

function buildNextPractice(
  practices: PracticeRow[],
  dailyRecommendation?: {
    suggestion?: string;
    nudge?: string | null;
    context_label?: string;
    action?: { label?: string; href?: string };
  } | null,
) {
  const next = practices.find((practice) => !practice.done) ?? practices[0];
  const actionLabels: Record<PracticeRow['id'], string> = {
    japa: 'Start Japa',
    nitya: 'Open Nitya Karma',
    pathshala: 'Study Now',
    quiz: 'Answer Quiz',
    dharmveer: 'Open Dharm Veer',
  };

  const suggestion = dailyRecommendation?.suggestion
    ?? (next.done ? 'All core practices are complete. Review Panchang or rest in gratitude.' : next.detail);
  const nudge = dailyRecommendation?.nudge
    ?? (next.done ? 'Progress is quiet when the day is complete.' : 'One steady action is enough to keep the rhythm alive.');
  const contextLabel = dailyRecommendation?.context_label
    ?? (next.done ? 'Today complete' : 'Next Practice');

  return {
    id: next.id,
    contextLabel,
    title: next.done ? 'Daily practice complete' : next.label,
    suggestion,
    nudge,
    actionLabel: next.done ? 'View all practices' : (dailyRecommendation?.action?.label ?? actionLabels[next.id]),
    actionHref: next.done ? '/my-progress' : (dailyRecommendation?.action?.href ?? next.href),
    progress: next.done ? 1 : next.progress,
  };
}

type CachedGlobal<T> = {
  data: T;
  timestamp: number;
};

const GLOBAL_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes bounded TTL for slow-changing global content

let heroAssetsCache: CachedGlobal<HeroAssetRow[]> | null = null;
let dharmVeerRosterCache: CachedGlobal<any[]> | null = null;

async function getCachedHeroAssets(supabase: any, timeoutMs: number): Promise<HeroAssetRow[]> {
  const now = Date.now();
  if (heroAssetsCache && now - heroAssetsCache.timestamp < GLOBAL_CACHE_TTL_MS) {
    return heroAssetsCache.data;
  }
  try {
    const res = await withTimeout<HeroAssetRow[]>(
      supabase
        .from('hero_assets')
        .select('id, label, hero_image, hero_alt, object_position, traditions, sampradayas, ishta_devatas, festival_slugs, priority, is_active')
        .eq('is_active', true)
        .order('priority', { ascending: false }),
      timeoutMs,
    );
    const data = res.data ?? [];
    if (data.length > 0) {
      heroAssetsCache = { data, timestamp: now };
    }
    return data;
  } catch {
    return heroAssetsCache?.data ?? [];
  }
}

async function getCachedDharmVeerRoster(supabase: any, timeoutMs: number): Promise<any[]> {
  const now = Date.now();
  if (dharmVeerRosterCache && now - dharmVeerRosterCache.timestamp < GLOBAL_CACHE_TTL_MS) {
    return dharmVeerRosterCache.data;
  }
  try {
    const roster = await withValueTimeout(getDharmVeerRoster(supabase), timeoutMs, []);
    if (roster && roster.length > 0) {
      dharmVeerRosterCache = { data: roster, timestamp: now };
    }
    return roster ?? [];
  } catch {
    return dharmVeerRosterCache?.data ?? [];
  }
}

// calendar_profiles and tradition_profiles are slow-changing reference rows
// (a handful of distinct slugs shared across every user), queried by slug
// rather than a single global row like hero_assets/dharm_veer above -- a
// small Map keyed by slug, same TTL and same "never cache a null/failed
// read" discipline as the two caches above. Caching a transient failure
// would mean one person's slow request serves `data: null` to everyone
// else requesting the same slug for the next 5 minutes (AGENTS.md section
// 18): only a genuine row is cached; a miss falls back to the slug's own
// last-good value, if any, exactly like the caches above.
const calendarProfileCache = new Map<string, CachedGlobal<{ month_system: string | null }>>();
const traditionProfileCache = new Map<
  string,
  CachedGlobal<{ slug: string; ekadashi_method: string | null; janmashtami_method: string | null }>
>();

async function getCachedCalendarProfile(
  supabase: any,
  slug: string,
  timeoutMs: number,
): Promise<{ data: { month_system: string | null } | null }> {
  const now = Date.now();
  const cached = calendarProfileCache.get(slug);
  if (cached && now - cached.timestamp < GLOBAL_CACHE_TTL_MS) {
    return { data: cached.data };
  }
  const res = await withTimeout<{ month_system: string | null }>(
    supabase.from('calendar_profiles').select('month_system').eq('slug', slug).maybeSingle(),
    timeoutMs,
  );
  if (res.data) {
    calendarProfileCache.set(slug, { data: res.data, timestamp: now });
    return res;
  }
  return cached ? { data: cached.data } : res;
}

type TraditionProfileRow = { slug: string; ekadashi_method: string | null; janmashtami_method: string | null };

// `slugs` comes from traditionProfileLookupSlugs (preferred first, then the
// `unspecified` fallback). One query for all of them, so a failed read stays a
// failure instead of turning into the Smarta fallback.
async function getCachedTraditionProfile(
  supabase: any,
  slugs: string[],
  timeoutMs: number,
): Promise<{ data: TraditionProfileRow | null }> {
  const now = Date.now();
  const key = slugs.join('|');
  const cached = traditionProfileCache.get(key);
  if (cached && now - cached.timestamp < GLOBAL_CACHE_TTL_MS) {
    return { data: cached.data };
  }
  const res = await withTimeout<TraditionProfileRow[]>(
    supabase
      .from('tradition_profiles')
      .select('slug, ekadashi_method, janmashtami_method')
      .in('slug', slugs),
    timeoutMs,
  );
  const row = pickTraditionProfileRow(res.data, slugs);
  if (row) {
    traditionProfileCache.set(key, { data: row, timestamp: now });
    return { data: row };
  }
  return cached ? { data: cached.data } : { data: null };
}

export async function GET(request: NextRequest) {
  const timings = new ServerTimingCollector();
  const degradedSections = new Set<string>();
  // Native's HomeSummaryCoordinator sends this once the calendar deck it
  // already has is still within its own 12h freshness window (independent
  // of the 5-minute window for sadhana/practice fields) -- festival/vrat
  // dates don't change minute to minute, so there's nothing to gain by
  // recomputing and shipping them on every focus refetch. Every calendar
  // query/computation below is skipped and `panchang` is omitted from the
  // response entirely; everything else (profile, sadhana, sankalpa,
  // dharmVeer) is computed exactly as always.
  const skipCalendar = request.nextUrl.searchParams.get('skipCalendar') === 'true';

  const { user, error, supabase } = await timings.measure('auth', 'Authentication', async () => getApiUser(request));

  if (error || !user || !supabase) {
    return getApiAuthFailureResponse(error);
  }

  const DB_TIMEOUT = 4_000;

  const profileStartedAt = performance.now();
  const repairOutcome: { value: AuthProfileOutcome | null } = { value: null };
  const profileRead = await readHomeProfile<ProfileRow>({
    read: (signal) => supabase
      .from('profiles')
      .select(HOME_PROFILE_COLUMNS)
      .eq('id', user.id)
      .abortSignal(signal)
      .maybeSingle<ProfileRow>(),
    repair: async () => {
      repairOutcome.value = await resolveAuthProfile(user, supabase);
      return repairOutcome.value.kind === 'ready' ? repairOutcome.value.profile : null;
    },
  });
  timings.record('profile', performance.now() - profileStartedAt, `Profile Fetch (${profileRead.status})`);

  if (!profileRead.profile) {
    const requestId = request.headers.get('x-request-id');
    // Only the database saying the auth.users row is gone (FK violation on
    // profiles_id_fkey while repairing a missing profile) means the account was
    // deleted. A stalled or failed read/repair never reaches this branch, so a
    // database outage still answers 503 and nobody is signed out by it.
    if (repairOutcome.value?.kind === 'user_deleted') {
      return getDeletedAccountResponse({
        'Server-Timing': timings.toHeaderValue(),
        ...(requestId ? { 'X-Request-ID': requestId } : {}),
      });
    }
    console.error('[home-summary][profile-unavailable]', {
      stage: 'profile',
      status: profileRead.status,
      attempts: profileRead.attempts,
      requestId,
      release: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    });
    return NextResponse.json(
      { error: 'Profile temporarily unavailable', code: 'PROFILE_UNAVAILABLE' },
      { status: 503, headers: {
        'Cache-Control': 'private, no-store', 'Retry-After': '5',
        'Server-Timing': timings.toHeaderValue(),
        'X-Shoonaya-Degraded-Sections': 'profile',
        ...(requestId ? { 'X-Request-ID': requestId } : {}),
      } },
    );
  }

  const profile = profileRead.profile;
  const timezone = profile?.timezone ?? 'UTC';
  const today = localSpiritualDate(timezone, 4);
  const historyFrom = shiftIsoDate(today, -27);
  const calendarTo = getHomeObservanceWindowEnd(today);
  const tradition = profile?.tradition ?? 'all';
  const latitude = profile?.latitude ?? 23.1765;
  const longitude = profile?.longitude ?? 75.7885;
  const calendarScope = profile?.calendar_scope ?? null;

  const calendarProfileSlug = profile?.calendar_profile;
  const calendarProfilePromise = skipCalendar
    ? Promise.resolve({ data: null })
    : calendarProfileSlug
      ? timings.measure('calendar_profile', 'Calendar Profile', async () =>
          getCachedCalendarProfile(supabase, calendarProfileSlug, DB_TIMEOUT)
        )
      : Promise.resolve({ data: null });

  // Same fallback resolveRequestProfile() already uses elsewhere: an
  // authenticated Hindu-tradition user with no stated sampradaya resolves
  // to the literal 'unspecified' tradition_profiles row (ekadashi_method:
  // 'smarta', janmashtami_method: 'smarta_nishita' -- identical to the
  // 'smarta' row itself, per governance rule 3: "unspecified uses approved
  // Smarta calculation behavior but remains labelled unspecified"). Without
  // this, requestedSampradaya is null, resolveCalendarContext() below never
  // gets a matching TraditionProfileDefinition, normalizeTraditionProfileId
  // falls back to 'unknown', and selectTraditionVariant() has no branch for
  // 'unknown' -- every variant of a disputed festival (Janmashtami, named
  // Ekadashis) is marked under_review with civilDate: null instead of
  // showing the intended Smarta default.
  // A saved sampradaya with no row of its own (e.g. Arya Samaj) also falls
  // back to 'unspecified'; 'iskcon' is looked up as 'gaudiya_iskcon'
  // (tradition-profile-lookup.ts).
  const traditionLookupSlugs = traditionProfileLookupSlugs(profile?.sampradaya, Boolean(user) && tradition === 'hindu');
  const traditionProfilePromise = skipCalendar
    ? Promise.resolve({ data: null })
    : traditionLookupSlugs.length > 0
      ? timings.measure('tradition_profile', 'Tradition Profile', async () =>
          getCachedTraditionProfile(supabase, traditionLookupSlugs, DB_TIMEOUT)
        )
      : Promise.resolve({ data: null });

  const observanceCalendarProfile = profile?.calendar_profile ?? 'legacy-ujjain';
  const observanceLocation = resolveObservanceLocationBucket({
    saved: { lat: profile?.latitude ?? null, lon: profile?.longitude ?? null, tz: profile?.timezone ?? null },
  });

  // When skipCalendar, this must resolve as 'ready' with an empty window --
  // not the { materializationPending: true } fallback used for a genuine
  // timeout/error below, which would incorrectly report calendarStatus:
  // 'pending' (a "still computing, retry soon" signal) for a section that
  // was never asked to compute at all.
  const observancePromise = skipCalendar
    ? Promise.resolve({ value: { rows: [] as ObservanceRow[], materializationPending: false }, status: 'ready' as const, durationMs: 0 })
    : settleOptionalSection(
        getOrMaterializeOccurrences({
          // Service-role, not the caller's own client: a never-before-requested
          // (calendarProfile, location) bucket falls into isYearMaterialized's
          // manifest/batch check inside this call, and both
          // observance_materialisation_manifests and
          // observance_materialisation_batches revoke all privileges from
          // `authenticated` by design (server-side reads/writes only -- see
          // their migrations). The user's own anon-key client got a genuine
          // Postgres permission-denied error there, surfaced to native as
          // `calendarStatus: 'unavailable'` for every first-ever request to an
          // unseeded location -- not a timeout, not a client network issue.
          // observance_occurrences itself (this function's other reads) is
          // public, published content, not per-user data, so reading it via the
          // admin client changes nothing about what's exposed.
          supabase: createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }),
          fromDate: today,
          toDate: calendarTo,
          tradition,
          calendarScope,
          calendarProfile: observanceCalendarProfile,
          location: observanceLocation,
        }),
        DB_TIMEOUT,
        { rows: [] as ObservanceRow[], materializationPending: true },
      );

  const [
    personalizedBatchResult,
    globalContentResult,
    calendarProfileResult,
    traditionProfileResult,
    observanceSection,
  ] = await Promise.all([
    timings.measure('personalized_batch', 'Personalized Data Batch', async () =>
      Promise.all([
        withTimeout<GuidedPathProgressRow[]>(
          supabase
            .from('guided_path_progress')
            .select('path_id, status, updated_at, current_lesson, completed_lessons')
            .eq('user_id', user.id),
          DB_TIMEOUT,
        ),
        withTimeout<DailySadhanaRow[]>(
          supabase
            .from('daily_sadhana')
            .select('date, streak_count, japa_done, quiz_done, nitya_done, pathshala_done, dharmveer_done, panchang_viewed')
            .eq('user_id', user.id)
            .gte('date', historyFrom)
            .lte('date', today),
          DB_TIMEOUT,
        ),
        withTimeout<Array<{ log_date: string; step_id: string | null }>>(
          supabase
            .from('nitya_karma_log')
            .select('log_date, step_id')
            .eq('user_id', user.id)
            .gte('log_date', historyFrom)
            .lte('log_date', today),
          DB_TIMEOUT,
        ),
        withTimeout<{ current_streak: number | null }>(
          supabase
            .from('nitya_karma_streaks')
            .select('current_streak')
            .eq('user_id', user.id)
            .maybeSingle(),
          DB_TIMEOUT,
        ),
        withTimeout<Array<{ id: string }>>(
          supabase
            .from('mala_sessions')
            .select('id')
            .eq('user_id', user.id)
            .gte('completed_at', `${today}T00:00:00Z`)
            .lte('completed_at', `${today}T23:59:59Z`)
            .limit(1),
          DB_TIMEOUT,
        ),
        withTimeout<SankalpaRow>(
          supabase
            .from('sankalpas')
            .select('id, text, start_date, target_days, tradition, related_practice')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          DB_TIMEOUT,
        ),
        withTimeout<{ content: Record<string, unknown> | null }>(
          supabase
            .from('recommendations')
            .select('content')
            .eq('user_id', user.id)
            .eq('date', today)
            .eq('type', 'daily_content')
            .maybeSingle(),
          DB_TIMEOUT,
        ),
      ])
    ),
    timings.measure('global_lookup', 'Global Roster & Assets Lookup', async () =>
      Promise.all([
        getCachedHeroAssets(supabase, DB_TIMEOUT),
        getCachedDharmVeerRoster(supabase, DB_TIMEOUT),
      ])
    ),
    calendarProfilePromise,
    traditionProfilePromise,
    observancePromise,
  ]);

  timings.record(
    'occurrences',
    observanceSection.durationMs,
    `Occurrence Resolution (${observanceSection.status})`,
  );
  if (observanceSection.status !== 'ready') degradedSections.add('calendar_occurrences');

  // calendarStatus is the honest signal native reads to decide between real
  // content, a "materializing, check back shortly" pending state, and a
  // genuine "will not resolve on retry" unavailable state -- previously only
  // degradedSections existed for this, and it never reached the JSON body
  // (header + server log only), so native had no way to distinguish "nothing
  // to show" from "still preparing" and rendered both as an empty pill.
  // 'failed' (a real thrown error) maps to 'unavailable', not 'pending' --
  // implying an imminent retry for a genuine error would itself mislead.
  const calendarStatus: 'ready' | 'pending' | 'unavailable' =
    observanceSection.status === 'failed'
      ? 'unavailable'
      : observanceSection.status === 'timed_out'
        ? 'pending'
        : observanceSection.value.materializationPending
          ? 'pending'
          : 'ready';

  const [
    guidedResult,
    sadhanaResult,
    nityaResult,
    nityaStreakResult,
    malaResult,
    sankalpaResult,
    recommendationResult,
  ] = personalizedBatchResult;

  const [
    heroAssetRows,
    dharmVeerRoster,
  ] = globalContentResult;

  const monthSystem = calendarProfileResult.data?.month_system ?? null;

  const traditionProfileRow = traditionProfileResult.data;
  const traditionProfileDefinition: TraditionProfileDefinition | null = traditionProfileRow?.slug
    ? {
        slug: traditionProfileRow.slug,
        ekadashiMethod: toEkadashiMethod(traditionProfileRow.ekadashi_method),
        janmashtamiMethod: toJanmashtamiMethod(traditionProfileRow.janmashtami_method),
      }
    : null;
  const calendarContext = resolveCalendarContext({
    calendarProfile: observanceCalendarProfile,
    traditionProfile: traditionProfileDefinition?.slug ?? null,
    traditionProfileDefinition,
    location: observanceLocation
      ? { label: null, latitude: observanceLocation.lat, longitude: observanceLocation.lon, timezone: observanceLocation.tz }
      : null,
    isAuthenticated: !!user,
  });

  const composeStart = performance.now();

  const guidedPathProgress = guidedResult.data ?? [];
  const firstWeek = (profile?.shloka_streak ?? 0) === 0 && !profile?.last_shloka_date && guidedPathProgress.length === 0;
  const sadhanaRows = sadhanaResult.data ?? [];
  const nityaRows = nityaResult.data ?? [];
  const nityaStreak = nityaStreakResult.data?.current_streak ?? 0;
  const malaRows = malaResult.data ?? [];
  const sankalpaRow = sankalpaResult.data ?? null;
  const rawObservanceData: ObservanceRow[] = Array.isArray(observanceSection.value?.rows)
    ? observanceSection.value.rows
    : [];
  const finalObservanceRows: ObservanceRow[] = suppressGenericEkadashiWhenNamed(
    filterFinalCalendarOccurrences(filterWithheldJoinedRows(rawObservanceData)),
  );
  // The person's own sampradaya's day; the formatter below gets both, to know when it shows a default.
  const observanceRows = ownReading(finalObservanceRows, calendarContext).rows.filter(row => row.date <= calendarTo);
  // finalObservanceRows is already guaranteed [] when skipCalendar (observancePromise
  // above never fetched anything), so attachMaterialisationBatches would have
  // nothing to decorate anyway -- skip the query and its own DB round-trip too.
  const batchSection = skipCalendar
    ? { value: finalObservanceRows as (ObservanceRow & { batch: null; batch_family_complete: boolean; requested_profile_family_incomplete: boolean; fixture_approval_complete: boolean })[], status: 'ready' as const, durationMs: 0 }
    : await settleOptionalSection(
        attachMaterialisationBatches(
          finalObservanceRows,
          undefined,
          observanceCalendarProfile,
          {
            latitude: observanceLocation.lat,
            longitude: observanceLocation.lon,
            timezone: observanceLocation.tz,
          },
        ),
        750,
        finalObservanceRows,
      );
  timings.record(
    'calendar_batches',
    batchSection.durationMs,
    `Calendar Batch Metadata (${batchSection.status})`,
  );
  if (batchSection.status !== 'ready') degradedSections.add('calendar_batches');
  const occurrencesWithBatches = batchSection.value;

  const todaySadhana = sadhanaRows.find((row) => row.date === today) ?? null;
  const activePathshala = guidedPathProgress.find(
    (progress) => progress.status === 'active' && PATHSHALA_PATH_IDS.includes(progress.path_id),
  );
  const pathshalaDoneToday = guidedPathProgress.some((progress) => progress.updated_at?.startsWith(today));
  const pathshalaHref = activePathshala
    ? `/pathshala/${activePathshala.path_id}`
    : '/pathshala';
  const latestStreakRow = sadhanaRows
    .filter((row) => row.streak_count != null)
    .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const japaStreak = todaySadhana?.streak_count ?? latestStreakRow?.streak_count ?? 0;
  const nityaDoneIdsToday = new Set(
    nityaRows
      .filter((row) => row.log_date === today && row.step_id)
      .map((row) => row.step_id)
      .filter(isPresentString),
  );
  const nityaCompletedCount = countCompletedNativeNityaSteps(nityaDoneIdsToday);

  const practices = buildPractices({
    todaySadhana,
    malaDone: malaRows.length > 0,
    nityaCompletedCount,
    pathshalaDone: pathshalaDoneToday,
    pathshalaHref,
    japaStreak,
    nityaStreak,
  });

  const firstObservance = observanceRows
    .map((row) => ({ row, definition: getDefinition(row) }))
    .find((entry) => entry.definition?.active !== false) ?? null;
  const firstDefinition = firstObservance?.definition ?? null;
  const firstIsToday = firstObservance?.row.date === today;

  const tithiPulse = (() => {
    try {
      // Noon at the person's place. `${today}T12:00:00` was noon on the server's clock (UTC), which is
      // already tomorrow at UTC+12 and later once the day is read in the person's timezone.
      const noonAtPlace = localTimeToUtc(today, '12:00', timezone) ?? new Date(`${today}T12:00:00Z`);
      const panchang = calculatePanchang(noonAtPlace, latitude, longitude, timezone);
      // A day the calendar dates is named only from the calendar's rows, never from this tithi.
      return unscheduledHomePulse(getTodaySpiritualPulses(panchang.tithiIndex, tradition, noonAtPlace, timezone), tradition);
    } catch {
      return null;
    }
  })();

  const fallbackPulse = !firstIsToday && tithiPulse ? tithiPulse : null;
  const festivalLabel = firstDefinition
    ? `${firstDefinition.emoji ?? '🪔'} ${firstDefinition.display_name}`
    : fallbackPulse
      ? `${fallbackPulse.emoji} ${fallbackPulse.label}`
    : null;
  const vratLabel = firstDefinition?.kind === 'vrat' ? festivalLabel : null;

  let observance: ObservanceEntry | null = null;
  if (fallbackPulse) {
    const routeSlug = getPulseRouteSlug(fallbackPulse.label);
    observance = {
      name: fallbackPulse.label,
      emoji: fallbackPulse.emoji,
      daysLeft: 0,
      routeKind: 'vrat',
      routeSlug: routeSlug ?? 'vrat',
      href: buildObservanceHref('vrat', routeSlug),
      label: `${fallbackPulse.label} Today`,
      monthLabel: null,
      description: null,
      date: today,
    };
  } else if (firstDefinition && firstObservance) {
    observance = buildObservanceEntry(firstObservance.row, firstDefinition, today, monthSystem);
  }

  const upcomingObservances = (() => {
    const used = new Set<string>();
    if (!fallbackPulse && firstDefinition && firstObservance) {
      used.add(`${firstDefinition.slug}:${firstObservance.row.date}`);
    }

    return observanceRows
      .map((row) => ({ row, definition: getDefinition(row) }))
      .filter((entry): entry is { row: ObservanceRow; definition: ObservanceDefinitionJoin } => Boolean(entry.definition?.active !== false && entry.definition))
      .filter(({ row, definition }) => {
        const key = `${definition.slug}:${row.date}`;
        if (used.has(key)) return false;
        used.add(key);
        return true;
      })
      .slice(0, 4)
      .map(({ row, definition }) => buildObservanceEntry(row, definition, today, monthSystem));
  })();

  const dbHeroThemes = heroAssetRows
    .map(mapHeroAssetToTheme)
    .filter((theme): theme is HomeHeroTheme => Boolean(theme));
  const heroTheme = resolveHomeHeroTheme({
    tradition,
    sampradaya: profile?.sampradaya,
    ishtaDevata: profile?.ishta_devata,
    festival: firstDefinition
      ? { name: firstDefinition.display_name, tradition: toFestivalTradition(firstDefinition.tradition) }
      : null,
    dbThemes: dbHeroThemes,
  });

  let seriesResults: ReturnType<typeof formatOccurrencesToResults> = [];
  let displaySeriesResults: ReturnType<typeof selectDisplayObservances> = [];
  let series: ObservanceSeries[] = [];
  try {
    seriesResults = formatOccurrencesToResults(
      occurrencesWithBatches,
      [],
      tradition,
      observanceCalendarProfile,
      profile?.sampradaya ?? null,
      today,
      calendarTo,
      calendarContext,
    );
    displaySeriesResults = selectDisplayObservances(seriesResults);
    const primarySeriesContext = seriesResults.find(result => result.isPrimary) ?? seriesResults[0] ?? null;
    if (primarySeriesContext) {
      const seriesOptions = {
          spiritualDate: today,
          profile: primarySeriesContext.profile,
          location: primarySeriesContext.location,
          tradition,
      };
      // The viewport window stays unchanged. Completeness needs earlier and later
      // siblings too; a forward-only slice otherwise falsely marks active journeys pending.
      const familySection = await settleOptionalSection(
        fetchSeriesCompositionResults(createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }), seriesResults, seriesOptions),
        DB_TIMEOUT, seriesResults,
      );
      if (familySection.status !== 'ready') degradedSections.add('calendar_series_siblings');
      series = buildObservanceSeries(familySection.value, seriesOptions);
    }
  } catch (error) {
    degradedSections.add('calendar_series');
    console.error('[home-summary] calendar series composition failed:', error);
  }
  const storyLanguage = profile?.app_language === 'hi' || profile?.app_language === 'pa' ? profile.app_language : 'en';
  // displaySeriesResults is already guaranteed [] when skipCalendar (derived
  // from occurrencesWithBatches, itself [] above) -- nothing for this query
  // to actually look up, so skip its DB round-trip too.
  const storySection = skipCalendar
    ? { value: [] as HomeObservanceStoryCard[], status: 'ready' as const, durationMs: 0 }
    : await settleOptionalSection(
        getPublishedObservanceStoryCards(displaySeriesResults, storyLanguage, today),
        500,
        [] as HomeObservanceStoryCard[],
      );
  timings.record(
    'calendar_stories',
    storySection.durationMs,
    `Festival Stories (${storySection.status})`,
  );
  if (storySection.status !== 'ready') degradedSections.add('calendar_stories');
  const storyCards = storySection.value;

  const targetDays = sankalpaRow?.target_days ?? 30;
  const sankalpaDay = sankalpaRow ? buildDayNumber(sankalpaRow.start_date, today) : 1;
  const name = getDisplayName({
    profileName: profile?.full_name,
    username: profile?.username,
    metadata: user.user_metadata,
    email: user.email,
  });
  const dharmVeer = selectDharmVeerOfTheDayFromRoster(dharmVeerRoster, tradition, today);

  const dailyRecommendation = (recommendationResult?.data?.content as {
    suggestion?: string;
    nudge?: string | null;
    context_label?: string;
    action?: { label?: string; href?: string };
  } | null) ?? null;

  const response: HomeSummaryResponse = {
    profile: {
      name,
      firstName: getFirstName(name),
      tradition,
      appLanguage: profile?.app_language === 'hi' || profile?.app_language === 'pa' ? profile.app_language : 'en',
      city: profile?.city ?? '',
      country: profile?.country ?? '',
      karmaPoints: profile?.karma_points ?? 0,
      relicImageUrl: getRelicImageUrl(profile?.active_symbol_id),
      avatarUrl: profile?.avatar_url ?? null,
      wantsFestivalReminders: typeof profile?.wants_festival_reminders === 'boolean' ? profile.wants_festival_reminders : null,
      wantsVratReminders: typeof profile?.wants_vrat_reminders === 'boolean' ? profile.wants_vrat_reminders : null,
      wantsTithiReminders: typeof profile?.wants_tithi_reminders === 'boolean' ? profile.wants_tithi_reminders : null,
    },
    hero: {
      imageUrl: profile?.cover_url ?? heroTheme.heroImage,
      alt: heroTheme.heroAlt,
      objectPosition: heroTheme.objectPosition,
      label: heroTheme.label,
    },
    date: {
      iso: today,
      timezone,
      latitude,
      longitude,
    },
    sacredText: buildDailySacredText(profile, getDayOfYear()),
    // Omitted entirely (see the `panchang?:` doc comment on HomeSummaryResponse)
    // when skipCalendar -- every input above is already the safe "nothing
    // computed" shape in that case, so this object itself is cheap to build,
    // it's just never sent.
    ...(skipCalendar
      ? {}
      : {
          panchang: {
            href: '/panchang',
            tithiLabel: 'Today’s Panchang',
            festivalLabel,
            vratLabel,
            viewedToday: Boolean(todaySadhana?.panchang_viewed),
            observance,
            upcomingObservances,
            series,
            storyCards,
            calendarStatus,
            calendarProfile: observanceCalendarProfile,
            sampradaya: profile?.sampradaya ?? null,
          },
        }),
    nextPractice: buildNextPractice(practices, dailyRecommendation),
    dailyGuidance: dailyRecommendation?.suggestion
      ? {
          suggestion: dailyRecommendation.suggestion,
          nudge: dailyRecommendation.nudge ?? null,
          contextLabel: dailyRecommendation.context_label ?? 'Daily Guidance',
        }
      : null,
    practices,
    sankalpa: sankalpaRow
      ? {
          id: sankalpaRow.id,
          text: sankalpaRow.text,
          startDate: sankalpaRow.start_date,
          endDate: buildEndDate(sankalpaRow.start_date, targetDays),
          targetDays,
          day: Math.min(sankalpaDay, targetDays),
          progress: clampProgress(sankalpaDay / targetDays),
          tradition: sankalpaRow.tradition ?? tradition,
          relatedPractice: sankalpaRow.related_practice,
        }
      : null,
    dharmVeer: {
      id: dharmVeer.id,
      name: dharmVeer.name,
      nameLocal: dharmVeer.nameLocal ?? null,
      namePa: dharmVeer.namePa ?? null,
      tagline: dharmVeer.tagline,
      taglineLocal: dharmVeer.taglineLocal ?? null,
      taglinePa: dharmVeer.taglinePa ?? null,
      href: `/dharm-veer/${dharmVeer.id}`,
    },
    firstWeek,
  };

  timings.record('compose', performance.now() - composeStart, 'Response Composition');

  const performanceReceipt = timings.receipt();
  if (performanceReceipt.totalMs >= 1_500 || degradedSections.size > 0) {
    console.warn('[home-summary][performance]', JSON.stringify({
      ...performanceReceipt,
      degradedSections: [...degradedSections].sort(),
      release: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    }));
  }

  return NextResponse.json(response, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Server-Timing': timings.toHeaderValue(),
      ...(degradedSections.size > 0
        ? { 'X-Shoonaya-Degraded-Sections': [...degradedSections].sort().join(',') }
        : {}),
    },
  });
}
