/** The places whose calendars are kept: one per calendar profile and place people have saved in their profile. */
import { resolveObservanceLocationBucket } from '@sangam/panchang-engine';
import { readAllRows } from './read-all-rows';

export interface ProfilePlace { calendarProfile: string; lat: number; lon: number; tz: string }

export async function readProfilePlaces(supabase: any): Promise<ProfilePlace[]> {
  const profiles = await readAllRows<any>((from, to) => supabase
    .from('profiles').select('calendar_profile, latitude, longitude, timezone').order('id').range(from, to));
  const places = new Map<string, ProfilePlace>();
  for (const row of profiles) {
    // Rounded exactly as Home rounds it, or the saved rows would never be found.
    const { lat, lon, tz } = resolveObservanceLocationBucket({
      saved: { lat: row.latitude ?? null, lon: row.longitude ?? null, tz: row.timezone ?? null },
    });
    const calendarProfile = row.calendar_profile ?? 'legacy-ujjain';
    places.set(`${calendarProfile}|${lat}|${lon}|${tz}`, { calendarProfile, lat, lon, tz });
  }
  return [...places.values()];
}
