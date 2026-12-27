/**
 * The days each member is reminded of: those of the town they saved, not the reference calendar's.
 *
 * Every stored town has its own rows of the same festivals, and abroad about a third of the dates fall a day apart from
 * Ujjain's. A member's town is found exactly as Home finds it (resolveObservanceLocationBucket), so a reminder names the
 * day Home shows.
 *
 * What may be sent is still decided once, in the reference calendar: a day goes out only when that calendar has the same
 * observance approved within three days and its series is complete. The town supplies the date.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { resolveObservanceLocationBucket } from '@sangam/panchang-engine';
import { fetchIncompleteSeriesOccurrenceIds } from './calendar/observance-series-eligibility';
import { isVaishnavaReading } from './calendar/own-reading';
import { readAllRows } from './calendar/read-all-rows';
import { DEFAULT_CALENDAR_PROFILE } from './calendar/request-profile';
import { DEFAULT_CALENDAR_RESPONSE_LOCATION, whereCalculationPlace } from './calendar/response-location';
import { isHinduObservance } from './calendar/rules';
import { filterWithheldJoinedRows } from './calendar/withheld';
import {
  fetchReviewedObservancesForNotifications,
  isReviewedNotificationObservance,
  toReviewedObservance,
  type ReviewedObservance,
  type ReviewedObservanceKind,
} from './observance-notification-source';
import { shiftCivilDate } from './observance-timing';

/** The columns of `profiles` a job has to select for this. */
export const MEMBER_PLACE_COLUMNS = 'calendar_profile, latitude, longitude, timezone';

export interface MemberPlace {
  calendar_profile?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  timezone?: string | null;
}

/** One occasion falls at most this far apart at two towns, or for a Smarta and a Vaishnava. */
const SAME_OCCASION_DAYS = 3;
const PLACES_AT_ONCE = 4;

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const numberOrNull = (value: number | string | null | undefined) => (value == null || value === '' ? null : Number(value));

function placeOf(member: MemberPlace) {
  const { lat, lon, tz } = resolveObservanceLocationBucket({
    saved: { lat: numberOrNull(member.latitude), lon: numberOrNull(member.longitude), tz: member.timezone ?? null },
  });
  const calendarProfile = member.calendar_profile || DEFAULT_CALENDAR_PROFILE;
  return { lat, lon, tz, calendarProfile, key: `${calendarProfile}|${lat}|${lon}|${tz}` };
}
type Place = ReturnType<typeof placeOf>;

const isReferencePlace = ({ lat, lon, tz }: Place) =>
  lat === DEFAULT_CALENDAR_RESPONSE_LOCATION.latitude
  && lon === DEFAULT_CALENDAR_RESPONSE_LOCATION.longitude
  && tz === DEFAULT_CALENDAR_RESPONSE_LOCATION.timezone;

/** Every row of the place, also the hidden ones: a day on hold there must not be filled in from the reference calendar. */
async function readPlaceRows(supabase: SupabaseClient, place: Place, from: string, to: string): Promise<any[]> {
  return readAllRows<any>((first, last) => whereCalculationPlace(
    supabase
      .from('observance_occurrences')
      .select('*, observance_definitions(*)')
      .eq('calendar_profile', place.calendarProfile)
      .or(`and(date.gte.${from},date.lte.${to}),and(manual_date_override.gte.${from},manual_date_override.lte.${to})`),
    { label: null, latitude: place.lat, longitude: place.lon, timezone: place.tz },
  ).order('date', { ascending: true }).order('id', { ascending: true }).range(first, last));
}

/** The days of one town that may be sent. `approved` is what the reference calendar approves, with a wider window. */
export function chooseTownDays(
  townRows: readonly any[],
  approved: readonly ReviewedObservance[],
  kinds: ReadonlySet<ReviewedObservanceKind>,
): ReviewedObservance[] {
  const dateOf = (row: any): string => row.manual_date_override || row.date;
  const slugOf = (row: any): string => row.observance_definitions?.slug ?? '';
  const days: ReviewedObservance[] = [];

  const published = townRows.filter(row => row.publication_status === 'published' && row.final_date_source !== 'fallback');
  for (const row of filterWithheldJoinedRows(published)) {
    const sameOccasion = approved.filter(day =>
      day.slug === slugOf(row) && daysApart(day.date, dateOf(row)) <= SAME_OCCASION_DAYS);
    if (sameOccasion.length === 0) continue;
    if (isReviewedNotificationObservance(row, new Set(kinds))) {
      days.push(toReviewedObservance(row));
      continue;
    }
    // Not marked as approved at this town, but it is the very day the reference calendar approves. The label stays the
    // town's own: 'smarta' says a Vaishnava has another day there (own-reading.ts). So does the id, which is in the key
    // that stops a second reminder: the town's row can be approved between two runs of one morning.
    const sameDay = sameOccasion.find(day => day.date === dateOf(row) && isVaishnavaReading(day) === isVaishnavaReading(row));
    if (sameDay) days.push({ ...sameDay, id: row.id, variant_key: row.variant_key ?? null });
  }

  // Sikh, Buddhist and Jain days, and fixed dates, come from printed calendars and are often kept in the reference
  // calendar only. A Hindu day follows the sky over the town, so another town's date never stands in for it.
  for (const day of approved) {
    if (!day.slug || isHinduObservance(day.slug)) continue;
    const heldByTown = townRows.some(row => slugOf(row) === day.slug && daysApart(dateOf(row), day.date) <= SAME_OCCASION_DAYS);
    if (!heldByTown) days.push(day);
  }
  return days;
}

export interface MemberObservances {
  /** The member's days. The same array for everyone in one town, so a job can prepare it once. */
  of: (member: MemberPlace) => ReviewedObservance[];
  /** Everything read, for a report. */
  all: ReviewedObservance[];
  /** Towns with no stored calendar yet. Nobody there is reminded until the daily job has saved it. */
  townsWithoutDates: number;
  error: Error | null;
}

/** Reads the calendars of these members' towns for the given days. A failed read is an error, never "no observances". */
export async function fetchMemberObservances(
  supabase: SupabaseClient,
  members: readonly MemberPlace[],
  kinds: ReviewedObservanceKind[],
  { fromDate, toDate }: { fromDate: string; toDate: string },
): Promise<MemberObservances> {
  const nothing = { of: () => [], all: [], townsWithoutDates: 0 };
  // Wider than asked for: the Smarta and Vaishnava days of one occasion, or its days at two towns, may straddle the edge.
  const from = shiftCivilDate(fromDate, -SAME_OCCASION_DAYS) ?? fromDate;
  const to = shiftCivilDate(toDate, SAME_OCCASION_DAYS) ?? toDate;

  const reference = await fetchReviewedObservancesForNotifications(supabase, kinds, {
    fromDate: shiftCivilDate(from, -SAME_OCCASION_DAYS) ?? from,
    toDate: shiftCivilDate(to, SAME_OCCASION_DAYS) ?? to,
  });
  if (reference.error) return { ...nothing, error: reference.error };

  // A reviewed day whose series (Navratri, the five days of Diwali) is missing or disputing a sibling is not sent.
  const incomplete = await fetchIncompleteSeriesOccurrenceIds(
    supabase, reference.observances.map(day => day.slug), reference.observances.map(day => day.date));
  const approved = reference.observances.filter(day => !day.id || !incomplete.has(day.id));

  const places = new Map(members.map(placeOf).map(place => [place.key, place]));
  const days = new Map<string, ReviewedObservance[]>();
  let townsWithoutDates = 0;
  const list = [...places.values()];
  for (let i = 0; i < list.length; i += PLACES_AT_ONCE) {
    await Promise.all(list.slice(i, i + PLACES_AT_ONCE).map(async place => {
      if (isReferencePlace(place)) {
        days.set(place.key, approved);
        return;
      }
      const rows = await readPlaceRows(supabase, place, from, to);
      if (rows.length === 0) townsWithoutDates += 1;
      days.set(place.key, rows.length === 0 ? [] : chooseTownDays(rows, approved, new Set(kinds)));
    }));
  }
  if (townsWithoutDates > 0) {
    console.warn(`[member-observances] ${townsWithoutDates} of ${list.length} towns have no stored calendar; no reminders go there.`);
  }
  return {
    of: member => days.get(placeOf(member).key) ?? [],
    all: [...new Set([...days.values()].flat())],
    townsWithoutDates,
    error: null,
  };
}
