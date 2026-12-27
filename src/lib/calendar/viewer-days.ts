/**
 * The rows a calendar feed shows one viewer: those of their own town, and the printed days the town does not hold.
 *
 * A town's rows are stored at a rounded place (`storedPlaceOf`), never at the exact point in a profile. Sikh, Buddhist
 * and Jain days come from printed calendars and are often kept in the reference calendar only, so they are read there.
 * A Hindu day follows the sky over the town: another town's date never stands in for it.
 */
import { resolveObservanceLocationBucket } from '@sangam/panchang-engine';
import type { AtomicObservanceLocation } from './calendar-context';
import { calculationPlace, DEFAULT_CALENDAR_RESPONSE_LOCATION } from './response-location';
import { isHinduObservance } from './rules';

/** One occasion falls at most this far apart in two calendars. */
const SAME_OCCASION_DAYS = 3;

const REFERENCE: AtomicObservanceLocation = { label: null, ...DEFAULT_CALENDAR_RESPONSE_LOCATION };

const slugOf = (row: any): string => row.observance_definitions?.slug ?? '';
const dateOf = (row: any): string => row.manual_date_override || row.date;
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** Where the calendar of a saved location is stored, rounded as Home and the daily job round it. */
export function storedPlaceOf(location: AtomicObservanceLocation): AtomicObservanceLocation {
  if (location.latitude == null || location.longitude == null || !location.timezone) return location;
  const { lat, lon, tz } = resolveObservanceLocationBucket({
    saved: { lat: location.latitude, lon: location.longitude, tz: location.timezone },
  });
  return { ...location, latitude: lat, longitude: lon, timezone: tz };
}

/** `read` returns the feed's rows for the place it is given; a failed read must throw. */
export async function readViewerRows(
  location: AtomicObservanceLocation | null | undefined,
  read: (place: AtomicObservanceLocation) => Promise<any[]>,
): Promise<any[]> {
  const town = calculationPlace(location);
  if (town.latitude === REFERENCE.latitude && town.longitude === REFERENCE.longitude && town.timezone === REFERENCE.timezone) {
    return read(REFERENCE);
  }
  const [own, reference] = await Promise.all([read({ label: null, ...town }), read(REFERENCE)]);
  const printed = reference.filter(row => slugOf(row) && !isHinduObservance(slugOf(row))
    && !own.some(held => slugOf(held) === slugOf(row) && daysApart(dateOf(held), dateOf(row)) <= SAME_OCCASION_DAYS));
  // A printed day is the same day everywhere, so it is answered for the viewer's town. The row keeps its own id.
  return [...own, ...printed.map(row => ({
    ...row, computed_latitude: town.latitude, computed_longitude: town.longitude, computed_timezone: town.timezone,
  }))];
}
