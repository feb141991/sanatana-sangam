import type { EmbedCityPreset } from '@/lib/embed/cities';
import { PUBLIC_CALENDAR_TAG } from '@/lib/calendar/public-calendar-snapshot';
import { serverReleaseIdentity } from '@/lib/release-identity';
import { resolveFestivalSeoCity } from '@/lib/seo/festival-routes';
import { calculatePanchang, REFERENCE_LOCATION_UJJAIN } from '@/lib/panchang';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { lunarMonthLabel, type LunarMonthLabel } from '@/lib/calendar/lunar-month-label';
import { zonedTimeToUtcIso } from '@/lib/marketing/social/schedule-time';
import {
  filterEligibleMarketingObservances,
  type ObservanceJoinedRow,
} from '@/lib/marketing/sources/published-observance';

export { resolveFestivalSeoCity };

export interface FestivalCityFacts {
  city: EmbedCityPreset;
  year: number;
  festivalDate: string | null;
  panchang: ReturnType<typeof calculatePanchang>;
  /** Lunar month at local noon of the reference date; null without a reference date. */
  lunarMonth: LunarMonthLabel | null;
  calculationLabel: string;
}

export const FESTIVAL_DATE_LOCATION = {
  lat: REFERENCE_LOCATION_UJJAIN.lat,
  lon: REFERENCE_LOCATION_UJJAIN.lon,
  tz: REFERENCE_LOCATION_UJJAIN.tz,
} as const;

/** The instant of 12:00 in the city, so "at local noon" means the city's noon and not 12:00 UTC. */
export function localCivilNoon(date: string, timeZone: string): Date {
  return new Date(zonedTimeToUtcIso(date, '12:00', timeZone));
}

function currentCivilDate(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * The Ujjain reference point the app publishes. Rows on the same profile and an Indian timezone are also
 * materialised at other coordinates (Kolkata, Delhi, even London with an Indian timezone), and they can fall
 * on a different day, so the coordinates must match too.
 */
export const PUBLISHED_REFERENCE_PROFILE = 'legacy-ujjain';
const PUBLISHED_REFERENCE_TIMEZONES = new Set(['Asia/Kolkata', 'Asia/Calcutta']);
const COORDINATE_TOLERANCE = 0.001;

function isAtReferencePoint(row: PublishedOccurrenceRow): boolean {
  return typeof row.computed_latitude === 'number' && typeof row.computed_longitude === 'number'
    && Math.abs(row.computed_latitude - FESTIVAL_DATE_LOCATION.lat) < COORDINATE_TOLERANCE
    && Math.abs(row.computed_longitude - FESTIVAL_DATE_LOCATION.lon) < COORDINATE_TOLERANCE;
}

export type PublishedOccurrenceRow = ObservanceJoinedRow & {
  year?: number | null;
  calendar_profile?: string | null;
  computed_timezone?: string | null;
  computed_latitude?: number | null;
  computed_longitude?: number | null;
  is_primary_variant?: boolean | null;
  manual_date_override?: string | null;
};

function definitionSlug(row: ObservanceJoinedRow): string | undefined {
  const def = Array.isArray(row.observance_definitions) ? row.observance_definitions[0] : row.observance_definitions;
  return def?.slug;
}

const effectiveDate = (row: PublishedOccurrenceRow) => row.manual_date_override ?? row.date;

/** The rows that may speak for this festival: publishable, and on the Ujjain reference set. */
function referenceRows(rows: readonly PublishedOccurrenceRow[], festivalSlug: string): PublishedOccurrenceRow[] {
  return (filterEligibleMarketingObservances([...rows]) as PublishedOccurrenceRow[]).filter((row) =>
    definitionSlug(row) === festivalSlug
    && row.calendar_profile === PUBLISHED_REFERENCE_PROFILE
    && PUBLISHED_REFERENCE_TIMEZONES.has(row.computed_timezone ?? '')
    && isAtReferencePoint(row));
}

/**
 * The date Shoonaya has published for this festival on the Ujjain reference set, or null.
 *
 * Only published, rule-governed rows that pass the withheld/disputed and final-date gates
 * (the same gate marketing uses) count. The primary variant wins; without one, every
 * remaining row must agree. Disagreement is not resolved here: the page shows no date.
 * The page never computes a date of its own (AGENTS.md section 2).
 */
export function selectPublishedFestivalDate(
  rows: readonly PublishedOccurrenceRow[],
  festivalSlug: string,
  year: number,
): string | null {
  const inYear = referenceRows(rows, festivalSlug).filter((row) => effectiveDate(row)?.startsWith(`${year}-`));
  const primary = inYear.filter((row) => row.is_primary_variant === true);
  const dates = new Set((primary.length ? primary : inYear).map(effectiveDate));
  return dates.size === 1 ? [...dates][0] : null;
}

const PUBLISHED_OCCURRENCE_COLUMNS = [
  'id',
  'date',
  'occurrence_date',
  'year',
  'publication_status',
  'calendar_profile',
  'computed_timezone',
  'computed_latitude',
  'computed_longitude',
  'spiritual_tradition',
  'variant_key',
  'is_primary_variant',
  'manual_date_override',
  'final_date_source',
  'calculated_by',
  'review_status',
  'verification_status',
  'audit_status',
  'source_provenance',
  'source_refs',
  'diagnostics',
].join(',');

const PAGE_SIZE = 1000;

/** Published reference rows for these festivals between two civil dates, read in full. */
async function fetchReferenceRows(slugs: readonly string[], from: string, to: string): Promise<PublishedOccurrenceRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('Supabase is not configured for festival city pages.');
  const supabase = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  // Two-step lookup avoids PostgREST INNER JOIN LATERAL scanning observance_occurrences
  // before filtering definition slug, allowing exact equality-first index narrowing.
  const { data: definitions, error: defError } = await supabase
    .from('observance_definitions')
    .select('id, slug, tradition, verification_type')
    .in('slug', [...slugs]);
  // A failed read is not "no published date" (AGENTS.md section 18): throw, so nothing is cached.
  if (defError) throw new Error('Published festival dates are unavailable.');
  const byId = new Map((definitions ?? []).map((definition) => [definition.id, definition]));
  if (byId.size === 0) return [];

  const rows: PublishedOccurrenceRow[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('observance_occurrences')
      .select(`definition_id,${PUBLISHED_OCCURRENCE_COLUMNS}`)
      .in('definition_id', [...byId.keys()])
      .eq('publication_status', 'published')
      .eq('calendar_profile', PUBLISHED_REFERENCE_PROFILE)
      .gte('computed_latitude', FESTIVAL_DATE_LOCATION.lat - COORDINATE_TOLERANCE)
      .lte('computed_latitude', FESTIVAL_DATE_LOCATION.lat + COORDINATE_TOLERANCE)
      .gte('computed_longitude', FESTIVAL_DATE_LOCATION.lon - COORDINATE_TOLERANCE)
      .lte('computed_longitude', FESTIVAL_DATE_LOCATION.lon + COORDINATE_TOLERANCE)
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(start, start + PAGE_SIZE - 1);
    if (error) throw new Error('Published festival dates are unavailable.');

    const page = (data ?? []) as unknown as Array<Record<string, unknown> & { definition_id: string }>;
    rows.push(...page.map((row) => ({
      ...row,
      observance_definitions: byId.get(row.definition_id),
    }) as unknown as PublishedOccurrenceRow));
    if (page.length < PAGE_SIZE) return rows;
  }
}

export async function fetchPublishedFestivalDate(festivalSlug: string, year: number): Promise<string | null> {
  const rows = await fetchReferenceRows([festivalSlug], `${year - 1}-12-01`, `${year + 1}-01-31`);
  return selectPublishedFestivalDate(rows, festivalSlug, year);
}

/**
 * The shortest gap between two yearly occurrences of one festival: a lunar year is 353 to 355 days and a
 * year with a leap month is longer. So if next year's date is closer than this, this year's has passed.
 */
const SHORTEST_FESTIVAL_YEAR_DAYS = 353;

export interface UpcomingFestival {
  year: number;
  /** Null when no date is published for that year. */
  date: string | null;
}

/**
 * The year a festival page should be about on `today` (a civil date at the reference point): this year
 * until the festival has passed, then next year. It only picks among published dates and never derives
 * one, so a year with nothing published is shown as such.
 */
export function selectUpcomingFestival(
  rows: readonly PublishedOccurrenceRow[],
  festivalSlug: string,
  today: string,
): UpcomingFestival {
  const year = Number(today.slice(0, 4));
  const current = selectPublishedFestivalDate(rows, festivalSlug, year);
  const next = selectPublishedFestivalDate(rows, festivalSlug, year + 1);
  if (current && current >= today) return { year, date: current };
  if (current) return { year: year + 1, date: next };

  // No single date for this year: move on only with evidence that it is over.
  const daysToNext = next ? (Date.parse(next) - Date.parse(today)) / 86_400_000 : null;
  const thisYear = referenceRows(rows, festivalSlug)
    .map(effectiveDate)
    .filter((date): date is string => !!date?.startsWith(`${year}-`));
  const over = (daysToNext !== null && daysToNext < SHORTEST_FESTIVAL_YEAR_DAYS)
    || (thisYear.length > 0 && thisYear.every((date) => date < today));
  return over ? { year: year + 1, date: next } : { year, date: null };
}

/** The upcoming year and published date of each festival, as of `today` at the reference point. */
export async function fetchUpcomingFestivals(
  festivalSlugs: readonly string[],
  today: string,
): Promise<Record<string, UpcomingFestival>> {
  const year = Number(today.slice(0, 4));
  const rows = await fetchReferenceRows(festivalSlugs, `${year - 1}-12-01`, `${year + 2}-01-31`);
  return Object.fromEntries(festivalSlugs.map((slug) => [slug, selectUpcomingFestival(rows, slug, today)]));
}

/*
 * The cached answers. Next's data cache outlives a deployment, but which rows may be shown is decided by
 * the release's own code (rules.json and the gates), so the release is part of each key: a release that
 * makes a festival publishable is not answered from the last release's "nothing published", and one that
 * withholds a date stops showing it. The tag is the one every write that can change a published occurrence
 * already clears.
 */
const releaseKey = (name: string) => [name, serverReleaseIdentity().sha];
const CACHED_FOR_A_DAY = { revalidate: 86_400, tags: [PUBLIC_CALENDAR_TAG] };

const getCachedUpcomingFestivals = unstable_cache(
  async (slugList: string, today: string) => fetchUpcomingFestivals(slugList.split(','), today),
  releaseKey('upcoming-festivals-v1'),
  CACHED_FOR_A_DAY,
);

export async function getUpcomingFestivals(
  festivalSlugs: readonly string[],
  now = new Date(),
): Promise<Record<string, UpcomingFestival>> {
  return getCachedUpcomingFestivals(festivalSlugs.join(','), currentCivilDate(FESTIVAL_DATE_LOCATION.tz, now));
}

export const getCachedPublishedFestivalDate = unstable_cache(
  async (festivalSlug: string, year: number) => fetchPublishedFestivalDate(festivalSlug, year),
  releaseKey('published-festival-date-v1'),
  CACHED_FOR_A_DAY,
);

/** City facts around a festival date that was already published; never derives the date. */
export function computeFestivalCityFacts(
  citySlug: string,
  year: number,
  festivalDate: string | null,
): FestivalCityFacts | null {
  const city = resolveFestivalSeoCity(citySlug);
  if (!city) return null;

  const noon = localCivilNoon(festivalDate ?? currentCivilDate(city.tz), city.tz);

  return {
    city,
    year,
    festivalDate,
    panchang: calculatePanchang(noon, city.lat, city.lon, city.tz),
    lunarMonth: festivalDate ? lunarMonthLabel(noon) : null,
    calculationLabel: 'Festival date: Shoonaya published calendar (Ujjain reference) · timings: local coordinates and IANA timezone',
  };
}

const getCachedFestivalCityFacts = unstable_cache(
  async (festivalSlug: string, citySlug: string, year: number) => {
    if (!resolveFestivalSeoCity(citySlug)) return null;
    return computeFestivalCityFacts(citySlug, year, await getCachedPublishedFestivalDate(festivalSlug, year));
  },
  releaseKey('festival-city-facts-v4'),
  CACHED_FOR_A_DAY,
);

export async function getFestivalCityFacts(
  festivalSlug: string,
  citySlug: string,
  year: number,
): Promise<FestivalCityFacts | null> {
  return getCachedFestivalCityFacts(festivalSlug, citySlug, year);
}

export function formatCityCoordinates(city: EmbedCityPreset): string {
  return `${Math.abs(city.lat).toFixed(4)}° ${city.lat >= 0 ? 'N' : 'S'}, ${Math.abs(city.lon).toFixed(4)}° ${city.lon >= 0 ? 'E' : 'W'}`;
}
