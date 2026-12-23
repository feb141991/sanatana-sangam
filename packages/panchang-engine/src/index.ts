import {
  normalizeAngle,
  unwrapForward,
  lahiriAyanamsha,
  computeAstronomy,
  type AstroSnapshot as PanchangAstronomy,
} from './core/astronomy.js';
import {
  dateToJde,
  getSunriseSunsetTimes,
  getSunriseSunsetTimesForCivilDate,
  civilDateAtOffset,
  civilDateOnMachineClock,
  getSolarApparentLongitude,
  binaryRoot,
  type CivilDate,
} from './core/astronomy-adapter.js';
import { findNewMoonBefore, findNewMoonAfter } from './lunar-month/index.js';
import { TZ_REFERENCE_COORDINATES } from './data/tz-reference-coordinates.js';



export type {
  MonthSystem,
  Paksha,
  LunarMonthResult,
  LunarMonthSuccess,
  LunarMonthFailure,
} from './lunar-month/index.js';
export {
  getLunarMonth,
  findNewMoonBefore,
  findNewMoonAfter,
  findFullMoonBefore,
  findFullMoonAfter,
  findSankrantisBetween,
} from './lunar-month/index.js';
export { MONTH_NAMES, nextMonthIndex } from './lunar-month/names.js';

export {
  DAY_BOUNDARY_VERSION,
  formatCivilDateInTz,
  parseCivilDateUtc,
  offsetCivilDateStr,
  getTzOffsetHours,
  getSunriseForDateStr,
  resolveVedicDayForInstant,
  resolveVedicDayForInterval,
  type LocationInput,
  type VedicDayResolution,
  type IntervalVedicDayResolution,
} from './core/day-boundary.js';

export type {
  MuhurtaWindow,
  MuhurtaSet,
  MuhurtaResult,
} from './core/muhurta.js';
export {
  getMuhurtaWindows,
} from './core/muhurta.js';

export type {
  SolarMonthRule,
  SolarProfile,
  SolarMonthResult,
  SolarMonthSuccess,
} from './solar-month/index.js';
export {
  PROFILE_RULE,
  assignSankrantiToCivilDay,
  getSolarMonth,
  compareAssignments,
} from './solar-month/index.js';

export type {
  RiseSetResult,
  MoonRiseSetResult,
} from './core/moon-rise-set.js';
export {
  getMoonRiseSet,
  findNextMoonrise,
} from './core/moon-rise-set.js';

export {
  lahiriAyanamsha,
  normalizeAngle,
  computeAstronomy,
  type AstroSnapshot as PanchangAstronomy,
} from './core/astronomy.js';

export {
  dateToJde,
  getSolarApparentLongitude,
  getMoonPosition,
  getNutation,
  getSunriseSunsetTimes,
  getSunriseSunsetTimesForCivilDate,
  civilDateAtOffset,
  civilDateFromUtcFields,
  civilDateOnMachineClock,
  type CivilDate,
} from './core/astronomy-adapter.js';

export { getUtcOffsetHours };

export const PANCHANG_ENGINE_VERSION = '0.2.7';

export interface PanchangData {
  tithi: string;
  tithiIndex: number;
  paksha: 'Shukla' | 'Krishna';
  tithiUpto: string;
  nakshatra: string;
  nakshatraUpto: string;
  yoga: string;
  yogaUpto: string;
  karana: string;
  karanaUpto: string;
  vara: string;
  rahuKaal: string;
  abhijitMuhurat: string;
  sunrise: string;
  sunset: string;
  brahmaMuhurta: string;
  date: string;
  masaName: string;
  samvatYear: number;
  samvatName: string;
}

export interface PanchangTrustMeta {
  methodLabel: string;
  precisionLabel: string;
  guidanceNote: string;
}

export const PANCHANG_TRUST_META: PanchangTrustMeta = {
  methodLabel: 'Astronomy-backed Panchang estimate',
  precisionLabel: 'Higher precision for daily guidance; observance rules still under validation',
  guidanceNote: 'This Panchang now uses astronomy-backed solar and lunar positions plus solved transition windows. It is materially stronger than the older in-app estimate, but temple- or guru-specific observances should still win when exact vrata timing matters.',
};

export const TITHIS = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];

export const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha',
  'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

export const YOGAS = [
  'Vishkamba', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarman', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata',
  'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva',
  'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];

export const VARAS = ['Ravivara', 'Somavara', 'Mangalavara', 'Budhavara', 'Guruvara', 'Shukravara', 'Shanivara'];

const MASA_NAMES = [
  'Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada',
  'Ashwin', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna',
];

const NANAKSHAHI_MONTHS = [
  { name: 'Chet',     startMonth: 2, startDay: 14 }, // March 14
  { name: 'Vaisakh',  startMonth: 3, startDay: 14 }, // April 14
  { name: 'Jeth',     startMonth: 4, startDay: 15 }, // May 15
  { name: 'Harh',     startMonth: 5, startDay: 15 }, // June 15
  { name: 'Sawan',    startMonth: 6, startDay: 16 }, // July 16
  { name: 'Bhadon',   startMonth: 7, startDay: 16 }, // August 16
  { name: 'Assu',     startMonth: 8, startDay: 15 }, // September 15
  { name: 'Katik',    startMonth: 9, startDay: 15 }, // October 15
  { name: 'Maghar',   startMonth: 10, startDay: 14 }, // November 14
  { name: 'Poh',      startMonth: 11, startDay: 14 }, // December 14
  { name: 'Magh',     startMonth: 0, startDay: 13 }, // January 13
  { name: 'Phagun',   startMonth: 1, startDay: 12 }, // February 12
];

const SAMVAT_NAMES = [
  'Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajapati', 'Angirasa', 'Shrimukha', 'Bhava',
  'Yuva', 'Dhatri', 'Ishvara', 'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrisha', 'Chitrabhanu',
  'Subhanu', 'Tarana', 'Parthiva', 'Vyaya', 'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikrita',
  'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi', 'Hevilambi', 'Vilambi',
  'Vikari', 'Sharvari', 'Plava', 'Shubhakrit', 'Shobhana', 'Krodhi', 'Vishvavasu', 'Parabhava',
  'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhikrit', 'Paridhavi', 'Pramadi', 'Ananda',
  'Rakshasa', 'Nala', 'Pingala', 'Kalayukta', 'Siddharthi', 'Raudri', 'Durmati', 'Dundubhi',
  'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Akshaya',
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
const RAHU_KAAL_ORDER = [8, 2, 7, 5, 6, 4, 3];

// Module-level formatters: no timeZone → uses runtime timezone (correct in browser, UTC on server).
// calculatePanchang creates scoped timezone-aware formatters when `timezone` is supplied.
const LOCAL_TIME_FORMAT = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});
const LOCAL_DAY_LABEL_FORMAT = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/**
 * Returns the UTC offset in hours for the given IANA timezone and date.
 * e.g. "Europe/London" → 1 (BST), "Asia/Kolkata" → 5.5
 */
function getUtcOffsetHours(timeZone: string, date: Date): number {
  try {
    // Compare the full local date and time with UTC. Comparing clock hours
    // alone cannot tell +13 (New Zealand summer, Tonga) or +14 (Kiribati) from
    // -11 or -10, which put those places a whole day off.
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric',
      }).formatToParts(date).map((p) => [p.type, p.value]),
    );
    const localAsIfUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    const wholeSecond = Math.floor(date.getTime() / 1000) * 1000;
    return Math.round((localAsIfUtc - wholeSecond) / 60_000) / 60;
  } catch {
    // Unknown / invalid IANA zone → fall back to runtime offset
    return -(date.getTimezoneOffset() / 60);
  }
}


// Default (module-level) formatters — used when no timezone is supplied.
function formatClock(date: Date | null, fmt = LOCAL_TIME_FORMAT): string {
  if (!date) return 'Unavailable';
  return fmt.format(date);
}

function formatTransition(
  baseDate: Date,
  targetDate: Date | null,
  clockFmt = LOCAL_TIME_FORMAT,
  dayFmt   = LOCAL_DAY_LABEL_FORMAT,
): string {
  if (!targetDate) return 'Unavailable';

  // Same day or not is decided in dayFmt's timezone (the place's, when one was
  // given), not by the machine's clock.
  const timePart = formatClock(targetDate, clockFmt);
  if (dayFmt.format(baseDate) === dayFmt.format(targetDate)) {
    return timePart;
  }

  return `${timePart}, ${dayFmt.format(targetDate)}`;
}

function subtractMinutes(date: Date | null, minutes: number): Date | null {
  if (!date) return null;
  return new Date(date.getTime() - minutes * 60_000);
}

function addMinutes(date: Date | null, minutes: number): Date | null {
  if (!date) return null;
  return new Date(date.getTime() + minutes * 60_000);
}

/** Weekday (0 = Sunday) of a calendar date, independent of any clock. */
function weekdayOf(civil: CivilDate): number {
  return new Date(Date.UTC(civil.year, civil.month - 1, civil.day)).getUTCDay();
}

/**
 * The calendar date a sunrise belongs to. With the place's UTC offset it is the
 * date at the place; without one it falls back to the machine's clock, which is
 * only right when the machine is in the place's timezone.
 */
function civilDateForSunrise(date: Date, utcOffsetHours?: number): CivilDate {
  return utcOffsetHours !== undefined ? civilDateAtOffset(date, utcOffsetHours) : civilDateOnMachineClock(date);
}

function getApproxSunriseSunset(
  lat: number,
  lon: number,
  date: Date,
  /** Explicit UTC offset in hours (e.g. 5.5 for IST, 1 for BST).
   *  Defaults to the runtime's local offset via `getTimezoneOffset`. */
  utcOffsetHours?: number,
): { sunrise: Date; sunset: Date } {
  const civil = civilDateForSunrise(date, utcOffsetHours);
  const utcMidnight = Date.UTC(civil.year, civil.month - 1, civil.day);
  const dayOfYear = Math.floor((utcMidnight - Date.UTC(civil.year, 0, 0)) / 86_400_000);
  const latRad = (lat * Math.PI) / 180;
  const declination = 23.45 * Math.sin((((360 / 365) * (284 + dayOfYear)) * Math.PI) / 180);
  const decRad = (declination * Math.PI) / 180;
  const cosH = (
    Math.cos((90.833 * Math.PI) / 180) / (Math.cos(latRad) * Math.cos(decRad)) -
    Math.tan(latRad) * Math.tan(decRad)
  );
  const hourAngle = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI;
  // Use the explicitly-supplied offset when available (correct on both server and client).
  const timezone = utcOffsetHours !== undefined ? utcOffsetHours : -(date.getTimezoneOffset() / 60);
  const equationOfTime = (() => {
    const b = (((360 / 365) * (dayOfYear - 81)) * Math.PI) / 180;
    return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  })();

  const solarNoon = 12 + timezone - lon / 15 - equationOfTime / 60;
  const sunriseHour = solarNoon - hourAngle / 15;
  const sunsetHour = solarNoon + hourAngle / 15;
  // Midnight at the place: sunriseHour and sunsetHour are clock hours at the place.
  const startOfDay = utcMidnight - timezone * 3_600_000;

  return {
    sunrise: new Date(startOfDay + Math.round(sunriseHour * 60) * 60_000),
    sunset: new Date(startOfDay + Math.round(sunsetHour * 60) * 60_000),
  };
}

function getSunriseSunset(
  lat: number,
  lon: number,
  date: Date,
  utcOffsetHours?: number,
): { sunrise: Date; sunset: Date; noon: Date } {
  try {
    const { sunrise, sunset, noon } = getSunriseSunsetTimesForCivilDate(lat, lon, civilDateForSunrise(date, utcOffsetHours));
    if (sunrise && sunset && noon) {
      return {
        sunrise,
        sunset,
        noon,
      };
    }
  } catch {
    // Fall back to the older approximation for edge locations or library failures.
  }

  const fallback = getApproxSunriseSunset(lat, lon, date, utcOffsetHours);
  const noon = new Date((fallback.sunrise.getTime() + fallback.sunset.getTime()) / 2);
  return { ...fallback, noon };
}

export function getTithiName(tithiIndex: number, paksha: 'Shukla' | 'Krishna'): string {
  const tithiInPaksha = ((tithiIndex - 1) % 15) + 1;
  if (tithiInPaksha === 15) {
    return paksha === 'Shukla' ? 'Purnima' : 'Amavasya';
  }
  return TITHIS[tithiInPaksha - 1];
}

export function getKaranaName(karanaIndex: number): string {
  if (karanaIndex === 1) return 'Kimstughna';
  if (karanaIndex >= 58) {
    return ['Shakuni', 'Chatushpada', 'Nagava'][karanaIndex - 58] ?? 'Nagava';
  }
  return MOVABLE_KARANAS[(karanaIndex - 2) % MOVABLE_KARANAS.length];
}

export function solveNextBoundary(
  startDate: Date,
  startValue: number,
  stepDegrees: number,
  valueAt: (date: Date) => number,
  maxSearchHours = 72
): Date | null {
  let target = Math.ceil(startValue / stepDegrees) * stepDegrees;
  if (Math.abs(target - startValue) < 1e-9) {
    target += stepDegrees;
  }

  let low = startDate.getTime();
  let high = low + 6 * 60 * 60 * 1000;
  const maxHigh = low + maxSearchHours * 60 * 60 * 1000;

  while (high <= maxHigh) {
    const highValue = unwrapForward(valueAt(new Date(high)), startValue);
    if (highValue >= target) {
      break;
    }
    high += 6 * 60 * 60 * 1000;
  }

  if (high > maxHigh) {
    return null;
  }

  const f = (t: number) => {
    const val = unwrapForward(valueAt(new Date(t)), startValue);
    return val - target;
  };

  const rootMs = binaryRoot(f, low, high);
  return new Date(rootMs);
}

/** Explicit opt-in reference location. §8 "Bharat reference" mode.
 *  Any UI using this MUST label the result reference-only. Never a
 *  silent fallback for a user whose location is simply unknown. */
export const REFERENCE_LOCATION_UJJAIN = {
  lat: 23.1765,
  lon: 75.7885,
  tz: 'Asia/Kolkata',
} as const;

export type LocationSource = 'device' | 'saved' | 'reference';

export interface ResolvedLocation {
  lat: number;
  lon: number;
  tz: string; // ALWAYS the tz belonging to THESE coordinates
  source: LocationSource;
  /** true when source === 'reference' — UI MUST disclose */
  isReference: boolean;
  /** e.g. "Ujjain (reference)" | "Bedford" — for display */
  label: string;
}

export function resolveObservanceLocation(input?: {
  coords?: { lat?: number | null; lon?: number | null; tz?: string | null; city?: string | null } | null;
  saved?:  { lat?: number | null; lon?: number | null; tz?: string | null; city?: string | null } | null;
}): ResolvedLocation {
  const coordsLat = input?.coords?.lat;
  const coordsLon = input?.coords?.lon;
  if (typeof coordsLat === 'number' && typeof coordsLon === 'number' && !isNaN(coordsLat) && !isNaN(coordsLon)) {
    const tz = input?.coords?.tz || (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : REFERENCE_LOCATION_UJJAIN.tz);
    const city = input?.coords?.city;
    return {
      lat: coordsLat,
      lon: coordsLon,
      tz: tz || REFERENCE_LOCATION_UJJAIN.tz,
      source: 'device',
      isReference: false,
      label: city || 'Device Location',
    };
  }

  const savedLat = input?.saved?.lat;
  const savedLon = input?.saved?.lon;
  if (typeof savedLat === 'number' && typeof savedLon === 'number' && !isNaN(savedLat) && !isNaN(savedLon)) {
    const tz = input?.saved?.tz || (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : REFERENCE_LOCATION_UJJAIN.tz);
    const city = input?.saved?.city;
    return {
      lat: savedLat,
      lon: savedLon,
      tz: tz || REFERENCE_LOCATION_UJJAIN.tz,
      source: 'saved',
      isReference: false,
      label: city || 'Saved Location',
    };
  }

  return {
    lat: REFERENCE_LOCATION_UJJAIN.lat,
    lon: REFERENCE_LOCATION_UJJAIN.lon,
    tz: REFERENCE_LOCATION_UJJAIN.tz,
    source: 'reference',
    isReference: true,
    label: 'Ujjain (reference)',
  };
}

/** Coarse bucket size for `resolveObservanceLocationBucket`, in degrees.
 *  City-scale (~55km), not exact-GPS-point: sunrise-boundary effects that
 *  matter for a civil-day tithi assignment don't need finer than this, and
 *  a coarser bucket keeps the number of distinct materialized locations
 *  bounded to real geographic clustering rather than growing per exact
 *  user coordinate. */
const LOCATION_BUCKET_DEGREES = 0.5;

function roundToLocationBucket(value: number): number {
  return Math.round(value / LOCATION_BUCKET_DEGREES) * LOCATION_BUCKET_DEGREES;
}

export type LocationBucketSource = 'device_bucketed' | 'saved_bucketed' | 'timezone_reference' | 'reference';

export interface ResolvedLocationBucket {
  lat: number;
  lon: number;
  tz: string;
  source: LocationBucketSource;
}

/**
 * Resolves a location for MATERIALIZATION (not display) — a coarse,
 * bounded bucket rather than an exact point, so festival-date computation
 * can be cached and shared across every user who happens to fall in the
 * same bucket. Independent of `resolveObservanceLocation` (display-facing,
 * exact-point, unchanged) so existing callers of that function are
 * unaffected by this addition.
 *
 * Precedence: real device/saved coordinates (rounded to
 * `LOCATION_BUCKET_DEGREES`) -> a known IANA timezone's reference
 * coordinate (`tz-reference-coordinates.ts`, already coarse) -> Ujjain.
 */
export function resolveObservanceLocationBucket(input?: {
  coords?: { lat?: number | null; lon?: number | null; tz?: string | null } | null;
  saved?:  { lat?: number | null; lon?: number | null; tz?: string | null } | null;
}): ResolvedLocationBucket {
  const resolved = resolveObservanceLocation(input);

  if (resolved.source === 'device') {
    return {
      lat: roundToLocationBucket(resolved.lat),
      lon: roundToLocationBucket(resolved.lon),
      tz: resolved.tz,
      source: 'device_bucketed',
    };
  }

  if (resolved.source === 'saved') {
    return {
      lat: roundToLocationBucket(resolved.lat),
      lon: roundToLocationBucket(resolved.lon),
      tz: resolved.tz,
      source: 'saved_bucketed',
    };
  }

  // resolveObservanceLocation found no coordinates at all. Before accepting
  // the Ujjain fallback, check whether a bare timezone (no coords) is known.
  const tzOnly = input?.coords?.tz || input?.saved?.tz;
  const tzRef = tzOnly ? TZ_REFERENCE_COORDINATES[tzOnly] : undefined;
  if (tzOnly && tzRef) {
    return { lat: tzRef.lat, lon: tzRef.lon, tz: tzOnly, source: 'timezone_reference' };
  }

  return {
    lat: REFERENCE_LOCATION_UJJAIN.lat,
    lon: REFERENCE_LOCATION_UJJAIN.lon,
    tz: REFERENCE_LOCATION_UJJAIN.tz,
    source: 'reference',
  };
}

export function findNewMoonForRashi(year: number, targetRashi: number): Date {
  const midMonth = targetRashi === 11 ? 2 : 9; // 0-indexed: 2 = March, 9 = October
  const startSearch = new Date(Date.UTC(year, midMonth, 15, 12, 0, 0));
  
  const nm1 = findNewMoonBefore(startSearch);
  const nm2 = findNewMoonAfter(startSearch);
  
  const candidates = [nm1, nm2].filter((d): d is Date => d !== null);
  
  for (const candidate of candidates) {
    const jde = dateToJde(candidate);
    const t = (jde - 2451545.0) / 36525.0;
    const sunSidereal = normalizeAngle((getSolarApparentLongitude(t) * 180) / Math.PI - lahiriAyanamsha(jde));
    const rashi = Math.floor(sunSidereal / 30) % 12;
    if (rashi === targetRashi) {
      return candidate;
    }
  }

  if (nm1) {
    const nmPrev = findNewMoonBefore(new Date(nm1.getTime() - 15 * 24 * 3600 * 1000));
    if (nmPrev) {
      const jde = dateToJde(nmPrev);
      const t = (jde - 2451545.0) / 36525.0;
      const sunSidereal = normalizeAngle((getSolarApparentLongitude(t) * 180) / Math.PI - lahiriAyanamsha(jde));
      const rashi = Math.floor(sunSidereal / 30) % 12;
      if (rashi === targetRashi) return nmPrev;
    }
  }
  if (nm2) {
    const nmNext = findNewMoonAfter(new Date(nm2.getTime() + 15 * 24 * 3600 * 1000));
    if (nmNext) {
      const jde = dateToJde(nmNext);
      const t = (jde - 2451545.0) / 36525.0;
      const sunSidereal = normalizeAngle((getSolarApparentLongitude(t) * 180) / Math.PI - lahiriAyanamsha(jde));
      const rashi = Math.floor(sunSidereal / 30) % 12;
      if (rashi === targetRashi) return nmNext;
    }
  }

  throw new Error(`Failed to find new moon for rashi ${targetRashi} in year ${year}`);
}

// ─── Vikram Samvat ───────────────────────────────────────────────────────────
const MEENA_RASHI = 11;
const chaitraNewMoons = new Map<number, Date>();

/**
 * The new moon that opens a Gregorian year's first Chaitra: the first with the Sun in sidereal Meena. An added Chaitra
 * begins that way too, so it is found first when there is one.
 */
function findChaitraNewMoon(gregorianYear: number): Date {
  const known = chaitraNewMoons.get(gregorianYear);
  if (known) return known;

  let newMoon = findNewMoonAfter(new Date(Date.UTC(gregorianYear, 1, 25)));
  for (let lunation = 0; newMoon && lunation < 3; lunation += 1) {
    if (Math.floor(computeAstronomy(newMoon).sunSidereal / 30) === MEENA_RASHI) {
      chaitraNewMoons.set(gregorianYear, newMoon);
      return newMoon;
    }
    newMoon = findNewMoonAfter(new Date(newMoon.getTime() + 86_400_000));
  }
  throw new Error(`No Chaitra new moon found for ${gregorianYear}`);
}

/** Sunrise at a place on a civil date, found the way the panchang's own sunrise is. */
function sunriseOnCivilDate(lat: number, lon: number, civil: CivilDate, timezone?: string): Date {
  const utcNoon = Date.UTC(civil.year, civil.month - 1, civil.day, 12);
  const offset = timezone ? getUtcOffsetHours(timezone, new Date(utcNoon)) : undefined;
  const noonThere = offset === undefined
    ? new Date(civil.year, civil.month - 1, civil.day, 12)
    : new Date(utcNoon - offset * 3_600_000);
  return getSunriseSunset(lat, lon, noonThere, offset).sunrise;
}

/** The civil date at a place on which a Gregorian year's Chaitra Shukla Pratipada begins the Vikram year. */
function chaitraPratipadaDay(gregorianYear: number, lat: number, lon: number, timezone?: string): CivilDate {
  const newMoon = findChaitraNewMoon(gregorianYear);
  const day = timezone
    ? civilDateAtOffset(newMoon, getUtcOffsetHours(timezone, newMoon))
    : civilDateOnMachineClock(newMoon);
  if (sunriseOnCivilDate(lat, lon, day, timezone) > newMoon) return day;

  // Amavasya still ran at that sunrise. The next day is taken if Pratipada is still running at its sunrise; if
  // neither sunrise has it, the earlier day stays.
  const next = civilDateAtOffset(new Date(Date.UTC(day.year, day.month - 1, day.day + 1, 12)), 0);
  return computeAstronomy(sunriseOnCivilDate(lat, lon, next, timezone)).elongation < 12 ? next : day;
}

/**
 * The Vikram Samvat year on a civil date at a place. The year begins on Chaitra Shukla Pratipada:
 *   Dharmasindhu, second pariccheda, the Chaitra tithi decisions: the Pratipada at sunrise is taken; when it is at both
 *   sunrises, or at neither, the earlier day. When Chaitra is an added month, the new year's name is taken into the
 *   sankalpa from that month's Pratipada; Navaratri and its observances wait for the regular month.
 *   https://www.transliteral.org/pages/z80421204850/view
 * Read by an AI assistant; not checked by a pandit. Gujarat counts from Kartika Shukla Pratipada instead.
 * `timezone` is the place's IANA zone; without one the machine's clock names the days.
 */
export function vikramSamvatYear(day: CivilDate, lat: number, lon: number, timezone?: string): number {
  // Chaitra Shukla Pratipada always falls in March or April.
  if (day.month < 3) return day.year + 56;
  if (day.month > 4) return day.year + 57;
  const newYear = chaitraPratipadaDay(day.year, lat, lon, timezone);
  const begun = Date.UTC(day.year, day.month - 1, day.day) >= Date.UTC(newYear.year, newYear.month - 1, newYear.day);
  return day.year + (begun ? 57 : 56);
}

export function calculatePanchang(
  date: Date,
  lat: number,
  lon: number,
  timezone?: string,
  era: 'vikram_north' | 'vikram_gujarat' | 'shaka' | 'kollam' | 'bengali_san' | 'bikram_sambat' | 'nanakshahi' | null = 'vikram_north',
): PanchangData {
  // ── Timezone-aware formatters ────────────────────────────────────────────────
  // When a timezone is provided we create scoped formatters so the output is
  // correct both in Node.js (server-side, UTC runtime) and in the browser.
  const utcOffsetHours = timezone ? getUtcOffsetHours(timezone, date) : undefined;

  const clockFmt = timezone
    ? new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: timezone })
    : LOCAL_TIME_FORMAT;

  const dayFmt = timezone
    ? new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: timezone })
    : LOCAL_DAY_LABEL_FORMAT;

  const fc  = (d: Date | null) => formatClock(d, clockFmt);
  const ft  = (target: Date | null) => formatTransition(date, target, clockFmt, dayFmt);

  // ── Astronomical calculations (location-independent) ─────────────────────────
  const astro = computeAstronomy(date);

  const tithiIndex = Math.floor(astro.elongation / 12) + 1;
  const paksha: 'Shukla' | 'Krishna' = tithiIndex <= 15 ? 'Shukla' : 'Krishna';
  const tithi = getTithiName(tithiIndex, paksha);

  const nakshatraIndex = Math.floor(astro.moonSidereal / (360 / 27)) % 27;
  const yogaIndex = Math.floor(normalizeAngle(astro.sunSidereal + astro.moonSidereal) / (360 / 27)) % 27;
  const karanaIndex = Math.floor(astro.elongation / 6) + 1;

  const nextTithi = solveNextBoundary(
    date,
    astro.elongation,
    12,
    (candidate) => computeAstronomy(candidate).elongation
  );
  const nextNakshatra = solveNextBoundary(
    date,
    astro.moonSidereal,
    360 / 27,
    (candidate) => computeAstronomy(candidate).moonSidereal
  );
  const nextYoga = solveNextBoundary(
    date,
    normalizeAngle(astro.sunSidereal + astro.moonSidereal),
    360 / 27,
    (candidate) => {
      const candidateAstro = computeAstronomy(candidate);
      return normalizeAngle(candidateAstro.sunSidereal + candidateAstro.moonSidereal);
    }
  );
  const nextKarana = solveNextBoundary(
    date,
    astro.elongation,
    6,
    (candidate) => computeAstronomy(candidate).elongation
  );

  // ── Location-dependent timings ───────────────────────────────────────────────
  const { sunrise, sunset, noon } = getSunriseSunset(lat, lon, date, utcOffsetHours);
  const prevDate = new Date(date.getTime() - 86_400_000);
  const { sunset: prevSunset } = getSunriseSunset(lat, lon, prevDate, utcOffsetHours);
  const nightLengthMs = (prevSunset && sunrise)
    ? sunrise.getTime() - prevSunset.getTime()
    : 12 * 3600 * 1000;
  const nightMuhurtaMs = nightLengthMs > 0 ? nightLengthMs / 15 : 48 * 60_000;
  const brahmaMuhurtaStart = new Date(sunrise.getTime() - 2 * nightMuhurtaMs);
  const brahmaMuhurtaEnd = new Date(sunrise.getTime() - 1 * nightMuhurtaMs);


  const dayLengthMs = Math.max(0, sunset.getTime() - sunrise.getTime());
  const partLengthMs = dayLengthMs / 8;
  let dow = date.getDay();
  if (timezone) {
    try {
      const weekdayStr = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long' }).format(date);
      const weekdayMap: Record<string, number> = {
        Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6
      };
      if (weekdayStr in weekdayMap) {
        dow = weekdayMap[weekdayStr];
      }
    } catch {}
  }
  const rahuPartIndex = RAHU_KAAL_ORDER[dow] - 1;
  const rahuStart = new Date(sunrise.getTime() + rahuPartIndex * partLengthMs);
  const rahuEnd = new Date(rahuStart.getTime() + partLengthMs);
  const abhijitStart = addMinutes(noon, -24);
  const abhijitEnd = addMinutes(noon, 24);

  const vara = VARAS[dow];
  const masaIndex = (Math.floor(astro.sunSidereal / 30) + 11) % 12;
  const masaName = MASA_NAMES[masaIndex];

  const gregYear = utcOffsetHours !== undefined ? civilDateAtOffset(date, utcOffsetHours).year : date.getFullYear();
  let samvatYear = gregYear + 57;
  let samvatName = '';

  if (era === 'vikram_north' || era === 'legacy-ujjain' as any || !era) {
    // The year begins on the day of Chaitra Shukla Pratipada at this place, not at the new moon.
    samvatYear = vikramSamvatYear(civilDateForSunrise(date, utcOffsetHours), lat, lon, timezone);
    samvatName = SAMVAT_NAMES[(samvatYear - 1) % 60] ?? '';
  } else if (era === 'vikram_gujarat') {
    // Vikram Samvat Gujarat rolls over at Kartika Shukla Pratipada new moon (Sun in Tula). [S] pending ratification.
    // Sourced from calendar-profiles.md §3.
    const newYearDate = findNewMoonForRashi(gregYear, 6);
    samvatYear = date >= newYearDate ? gregYear + 57 : gregYear + 56;
    samvatName = SAMVAT_NAMES[(samvatYear - 1) % 60] ?? '';
  } else if (era === 'shaka') {
    // Shaka Samvat rolls over at Chaitra 1 (March 22, or March 21 in Gregorian leap years). [S] pending ratification.
    // Sourced from calendar-profiles.md §3.
    const isLeap = (gregYear % 4 === 0 && gregYear % 100 !== 0) || (gregYear % 400 === 0);
    const newYearDate = new Date(Date.UTC(gregYear, 2, isLeap ? 21 : 22, 0, 0, 0));
    samvatYear = date >= newYearDate ? gregYear - 78 : gregYear - 79;
    samvatName = ''; // Shaka does not use 60-year Jovian cycles
  } else {
    // Out of scope: kollam, bengali_san, bikram_sambat, nanakshahi.
    // These depend on solar calendar day assignment rules or council decisions which are pending [S].
    // Sourced from calendar-profiles.md §3/§8.
    samvatYear = 0;
    samvatName = `[S] Era ${era} pending ratification/out-of-scope`;
  }

  return {
    tithi,
    tithiIndex,
    paksha,
    tithiUpto: ft(nextTithi),
    nakshatra: NAKSHATRAS[nakshatraIndex],
    nakshatraUpto: ft(nextNakshatra),
    yoga: YOGAS[yogaIndex],
    yogaUpto: ft(nextYoga),
    karana: getKaranaName(karanaIndex),
    karanaUpto: ft(nextKarana),
    vara,
    rahuKaal: `${fc(rahuStart)} – ${fc(rahuEnd)}`,
    abhijitMuhurat: `${fc(abhijitStart)} – ${fc(abhijitEnd)}`,
    sunrise: fc(sunrise),
    sunset: fc(sunset),
    brahmaMuhurta: `${fc(brahmaMuhurtaStart)} – ${fc(brahmaMuhurtaEnd)}`,
    date: date.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      ...(timezone ? { timeZone: timezone } : {}),
    }),
    masaName,
    samvatYear,
    samvatName,
  };
}

// ─── getPanchangTimes ──────────────────────────────────────────────────────────
// Returns raw Date objects (not formatted strings) so server-side cron jobs
// can compare them directly against `new Date()` for smart notification timing.
// Falls back to Ujjain (traditional meridian of Indian astronomy) when coords
// are missing.

export interface PanchangTimes {
  brahmaMuhurtaStart: Date;
  brahmaMuhurtaEnd: Date;
  rahuKaalStart: Date;
  rahuKaalEnd: Date;
  abhijitStart: Date;
  abhijitEnd: Date;
  tithiIndex: number;
  paksha: 'Shukla' | 'Krishna';
  tithi: string;
  nakshatra: string;
  yoga: string;
}

const UJJAIN_LAT =  23.1765;
const UJJAIN_LON =  75.7885;

export function getPanchangTimes(
  date: Date = new Date(),
  lat?: number | null,
  lon?: number | null,
  /** The place's IANA timezone. Without it the day comes from the machine's clock, which on a UTC server is the wrong day for most of India's night. */
  timezone?: string,
): PanchangTimes {
  const utcOffsetHours = timezone ? getUtcOffsetHours(timezone, date) : undefined;
  const safeLat = (lat != null && Number.isFinite(lat)) ? lat : UJJAIN_LAT;
  const safeLon = (lon != null && Number.isFinite(lon)) ? lon : UJJAIN_LON;

  const astro          = computeAstronomy(date);
  const tithiIndex     = Math.floor(astro.elongation / 12) + 1;
  const paksha: 'Shukla' | 'Krishna' = tithiIndex <= 15 ? 'Shukla' : 'Krishna';
  const tithi          = getTithiName(tithiIndex, paksha);
  const nakshatraIndex = Math.floor(astro.moonSidereal / (360 / 27)) % 27;
  const yogaIndex      = Math.floor(normalizeAngle(astro.sunSidereal + astro.moonSidereal) / (360 / 27)) % 27;

  const { sunrise, sunset, noon } = getSunriseSunset(safeLat, safeLon, date, utcOffsetHours);
  const brahmaMuhurtaStart = subtractMinutes(sunrise, 96);
  const brahmaMuhurtaEnd   = subtractMinutes(sunrise, 48);

  const dayLengthMs  = Math.max(0, sunset.getTime() - sunrise.getTime());
  const partLengthMs = dayLengthMs / 8;
  const dow          = utcOffsetHours !== undefined ? weekdayOf(civilDateAtOffset(date, utcOffsetHours)) : date.getDay();
  const rahuPartIdx  = RAHU_KAAL_ORDER[dow] - 1;
  const rahuKaalStart = new Date(sunrise.getTime() + rahuPartIdx * partLengthMs);
  const rahuKaalEnd   = new Date(rahuKaalStart.getTime() + partLengthMs);

  const abhijitStart = addMinutes(noon, -24);
  const abhijitEnd   = addMinutes(noon,  24);

  // subtractMinutes / addMinutes return Date | null when their input is null.
  // getSunriseSunset always returns real Dates, so these are safe — we fall back
  // to sunrise/sunset themselves only to satisfy the type system.
  return {
    brahmaMuhurtaStart: brahmaMuhurtaStart ?? sunrise,
    brahmaMuhurtaEnd:   brahmaMuhurtaEnd   ?? sunrise,
    rahuKaalStart,
    rahuKaalEnd,
    abhijitStart: abhijitStart ?? noon,
    abhijitEnd:   abhijitEnd   ?? noon,
    tithiIndex,
    paksha,
    tithi,
    nakshatra: NAKSHATRAS[nakshatraIndex],
    yoga:      YOGAS[yogaIndex],
  };
}

// ─── isInWindow ───────────────────────────────────────────────────────────────
// Returns true if `now` falls within [start - toleranceMs, end + toleranceMs].
export function isInWindow(
  now: Date,
  start: Date,
  end: Date,
  toleranceMs = 0,
): boolean {
  const t = now.getTime();
  return t >= start.getTime() - toleranceMs && t <= end.getTime() + toleranceMs;
}

// ─── getTithiReminder ─────────────────────────────────────────────────────────
// Returns tradition-aware notification copy for the given tithiIndex, or null
// if the tithi is not a special observance day.
export type TithiReminder = { title: string; body: string; emoji: string };

export function getTithiReminder(
  tithiIndex: number,
  tradition: string | null | undefined,
): TithiReminder | null {
  const t = tradition ?? 'hindu';

  // Ekadashi — index 11 (Shukla) or 26 (Krishna)
  if (tithiIndex === 11 || tithiIndex === 26) {
    const paksha = tithiIndex === 11 ? 'Shukla' : 'Krishna';
    return {
      emoji: '🌿',
      title: `🌿 Ekadashi Today (${paksha} Paksha)`,
      body:  t === 'vaishnava' || t === 'hindu'
        ? 'A sacred day for fasting, chanting, and surrender. Avoid grains and deepen your bhajan practice.'
        : 'A powerful day for inner renewal — fasting, silence, or extra meditation.',
    };
  }

  // Purnima — index 15
  if (tithiIndex === 15) {
    return {
      emoji: '🌕',
      title: '🌕 Purnima — Full Moon Today',
      body:  t === 'buddhist'
        ? 'Uposatha day — the full moon is a time for deeper practice, precepts, and collective refuge.'
        : t === 'sikh'
          ? 'Puranmashi — the full moon is a blessed day for kirtan and sangat.'
          : 'The full moon amplifies every intention. A beautiful day for sadhana, gratitude, and community.',
    };
  }

  // Amavasya — index 30
  if (tithiIndex === 30) {
    return {
      emoji: '🌑',
      title: '🌑 Amavasya — New Moon Today',
      body:  'A day for ancestor remembrance (Pitru Tarpan), deep stillness, and planting new seeds of intention.',
    };
  }

  // Pradosh — Trayodashi: index 13 (Shukla) or 28 (Krishna)
  if ((tithiIndex === 13 || tithiIndex === 28) && (t === 'hindu' || t === 'shaiva' || t === 'vaishnava')) {
    return {
      emoji: '🕉️',
      title: '🕉️ Pradosh Today',
      body:  'Trayodashi Pradosh — Shiva and Parvati are near at twilight. A powerful evening for Pradosh Puja and letting go.',
    };
  }

  // Chaturthi — Vinayaka (index 4) or Sankashti (index 19)
  if (tithiIndex === 4 || tithiIndex === 19) {
    const name = tithiIndex === 4 ? 'Vinayaka Chaturthi' : 'Sankashti Chaturthi';
    return {
      emoji: '🐘',
      title: `🐘 ${name} Today`,
      body:  'Worship Ganesha today — the remover of obstacles clears the path for your sadhana.',
    };
  }

  // Shivaratri — 14th tithi of Krishna paksha (index 29)
  if (tithiIndex === 29 && (t === 'hindu' || t === 'shaiva')) {
    return {
      emoji: '🕉️',
      title: '🕉️ Masik Shivaratri Today',
      body:  'Monthly Shivaratri — a powerful night for Shiva worship, night vigil, and Panchabhishek.',
    };
  }

  return null;
}

// ─── getTodaySpiritualPulse ───────────────────────────────────────────────────
// The "Heartbeat" engine — identifies if today is a sacred rhythm day for the
// user's tradition. Used to drive the Pathshala home screen and daily guidance.
export type SpiritualPulse = {
  label: string;
  emoji: string;
  description: string;
  intensity: 'low' | 'medium' | 'high';
  translationKey?: string;
  descKey?: string;
};

export function getTodaySpiritualPulses(
  tithiIndex: number,
  tradition: string | null | undefined,
  date: Date = new Date(),
  /** The place's IANA timezone; Sangrand falls on the place's date, not the machine's. */
  timezone?: string,
): SpiritualPulse[] {
  const t = tradition ?? 'hindu';
  const pulses: SpiritualPulse[] = [];

  // 1. Hindu / Vaishnava / Shaiva Pulse
  if (t === 'hindu' || t === 'vaishnava' || t === 'shaiva' || t === 'all') {
    if (tithiIndex === 11 || tithiIndex === 26) {
      pulses.push({
        label: 'Ekadashi',
        emoji: '🌿',
        description: 'Sacred day for fasting and deep bhajan.',
        intensity: 'high',
        translationKey: 'pulseEkadashi',
        descKey: 'pulseEkadashiDesc'
      });
    }
    if (tithiIndex === 15) {
      pulses.push({
        label: 'Purnima',
        emoji: '🌕',
        description: 'Full moon — clarity and community worship.',
        intensity: 'medium',
        translationKey: 'pulsePurnima',
        descKey: 'pulsePurnimaDesc'
      });
    }
    if (tithiIndex === 30) {
      pulses.push({
        label: 'Amavasya',
        emoji: '🌑',
        description: 'New moon — ancestor remembrance and stillness.',
        intensity: 'medium',
        translationKey: 'pulseAmavasya',
        descKey: 'pulseAmavasyaDesc'
      });
    }
    if (tithiIndex === 13 || tithiIndex === 28) {
      pulses.push({
        label: 'Pradosh',
        emoji: '🕉️',
        description: 'Twilight worship of Lord Shiva.',
        intensity: 'low',
        translationKey: 'pulsePradosh',
        descKey: 'pulsePradoshDesc'
      });
    }
    if (tithiIndex === 29) {
      pulses.push({
        label: 'Masik Shivaratri',
        emoji: '🌙',
        description: 'Night of Shiva — vigil and devotion.',
        intensity: 'medium',
        translationKey: 'pulseShivaratri',
        descKey: 'pulseShivaratriDesc'
      });
    }
  }

  // 2. Sikh Pulse (Sangrand Awareness)
  if (t === 'sikh' || t === 'all') {
    const civil = timezone ? civilDateAtOffset(date, getUtcOffsetHours(timezone, date)) : civilDateOnMachineClock(date);
    const day = civil.day;
    const month = civil.month - 1;
    const currentMonth = NANAKSHAHI_MONTHS.find(m => m.startMonth === month && m.startDay === day);

    if (currentMonth) {
      pulses.push({
        label: `Sangrand (${currentMonth.name})`,
        emoji: '☬',
        description: `The 1st of ${currentMonth.name} — a day for new beginnings.`,
        intensity: 'high',
        translationKey: 'pulseSangrand',
        descKey: 'pulseSangrandDesc'
      });
    }
    if (tithiIndex === 15) {
      pulses.push({
        label: 'Puranmashi',
        emoji: '🌕',
        description: 'Full moon — gathering for kirtan and sangat.',
        intensity: 'medium',
        translationKey: 'pulsePurnima',
        descKey: 'pulsePurnimaDesc'
      });
    }
  }

  // 3. Buddhist Pulse (Uposatha Awareness)
  if (t === 'buddhist' || t === 'all') {
    if (tithiIndex === 15 || tithiIndex === 30) {
      pulses.push({
        label: 'Uposatha',
        emoji: '☸️',
        description: 'Lunar observance — a day for deeper practice.',
        intensity: 'high',
        translationKey: 'pulseUposatha',
        descKey: 'pulseUposathaDesc'
      });
    }
  }

  // 4. Jain Pulse (Tithi-based observances)
  if (t === 'jain' || t === 'all') {
    if (tithiIndex === 8 || tithiIndex === 14 || tithiIndex === 23 || tithiIndex === 29) {
      pulses.push({
        label: 'Ashtami/Chaturdashi',
        emoji: '🤲',
        description: 'Auspicious day for fasting and Tattvartha study.',
        intensity: 'medium',
        translationKey: 'pulseAshtamiChaturdashi',
        descKey: 'pulseAshtamiChaturdashiDesc'
      });
    }
    if (tithiIndex === 15) {
      pulses.push({
        label: 'Purnima',
        emoji: '🌕',
        description: 'Full moon — remembrance of the Tirthankaras.',
        intensity: 'medium',
        translationKey: 'pulsePurnima',
        descKey: 'pulsePurnimaDesc'
      });
    }
  }

  return pulses;
}

// ─── PanchangInfo / getTodayPanchang ─────────────────────────────────────────
// Lightweight interface used by the daily-digest API route.  It intentionally
// stays independent of the heavier `PanchangData` (which needs a lat/lon and
// uses the astronomia library).  Jean Meeus low-precision formulas, ±1 tithi.

export interface PanchangInfo {
  tithi: number;          // 1–30 (lunar day, Shukla 1–15, Krishna 1–15)
  tithiName: string;      // 'Pratipada', 'Dwitiya' … 'Purnima', 'Amavasya'
  paksha: 'Shukla' | 'Krishna';
  weekday: string;        // 'Monday' … 'Sunday'
  weekdayDeity: string;   // 'Shiva', 'Mangal', 'Vishnu', 'Guru', 'Shukra', 'Shani', 'Surya'
  isEkadashi: boolean;
  isPurnima: boolean;
  isAmavasya: boolean;
  isPradosh: boolean;     // Trayodashi (13th tithi)
  nakshatra?: string;     // optional, approximate
}

const _WEEKDAY_DEITIES: Record<string, string> = {
  'Sunday':    'Surya',
  'Monday':    'Shiva',
  'Tuesday':   'Mangal',
  'Wednesday': 'Vishnu',
  'Thursday':  'Guru',
  'Friday':    'Shukra',
  'Saturday':  'Shani',
};

export function getTodayPanchang(dateInput?: Date, timezone?: string): PanchangInfo {
  const now  = new Date();
  const date = dateInput ?? now;

  const astro = computeAstronomy(date);

  // Tithi
  const elongation  = astro.elongation;
  const tithiRaw    = Math.floor(elongation / 12) + 1;
  const tithi       = Math.max(1, Math.min(30, tithiRaw));
  const paksha: 'Shukla' | 'Krishna' = tithi <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = tithi <= 15 ? tithi : tithi - 15;

  let tithiName: string;
  if (tithiInPaksha === 15) {
    tithiName = paksha === 'Shukla' ? 'Purnima' : 'Amavasya';
  } else {
    tithiName = TITHIS[tithiInPaksha - 1] ?? 'Pratipada';
  }

  // Weekday — must reflect the user's LOCAL calendar day, not server UTC.
  // Use the 'sv' (Swedish) locale which always emits YYYY-MM-DD with no
  // AM/PM or locale-specific separators — safe to parse as a Date.
  const weekdayIndex = (() => {
    if (timezone) {
      // e.g. "2026-05-27" in the user's local date
      const localIso = new Intl.DateTimeFormat('sv', { timeZone: timezone }).format(date);
      // Append noon UTC so getDay() returns the right calendar day regardless of server tz
      return new Date(`${localIso}T12:00:00Z`).getUTCDay();
    }
    return date.getDay();
  })();

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekday      = weekdays[weekdayIndex] ?? 'Wednesday';
  const weekdayDeity = _WEEKDAY_DEITIES[weekday] ?? 'Shiva';

  // Indicators
  const isEkadashi = tithiInPaksha === 11;
  const isPurnima  = tithi === 15;
  const isAmavasya = tithi === 30;
  const isPradosh  = tithiInPaksha === 13;

  // Precise nakshatra (27 divisions of the sidereal ecliptic)
  const nakshatraIdx = Math.floor(astro.moonSidereal / (360 / 27));
  const nakshatra    = NAKSHATRAS[Math.max(0, Math.min(26, nakshatraIdx))];

  return { tithi, tithiName, paksha, weekday, weekdayDeity,
           isEkadashi, isPurnima, isAmavasya, isPradosh, nakshatra };
}


export type PrecisionEngineMode = 'fallback' | 'swiss-ephemeris';
export type PrecisionStatus = 'planned' | 'configured' | 'validated';

export interface PanchangTransitionWindow {
  name: string;
  startsAt: string | null;
  endsAt: string | null;
  source: 'estimated' | 'precise';
}

export interface PrecisePanchangDay {
  date: string;
  timezone: string;
  latitude: number;
  longitude: number;
  sunriseAt: string;
  sunsetAt: string;
  tithi: PanchangTransitionWindow;
  nakshatra: PanchangTransitionWindow;
  yoga: PanchangTransitionWindow;
  karana: PanchangTransitionWindow | null;
  rahuKaal: PanchangTransitionWindow | null;
  abhijitMuhurat: PanchangTransitionWindow | null;
  methodLabel: string;
  validationStatus: PrecisionStatus;
}

export interface PanchangEngineConfig {
  mode: PrecisionEngineMode;
  ephemerisPath?: string;
  ayanamsha?: 'lahiri' | 'raman' | 'krishnamurti';
  licenseMode?: 'agpl' | 'professional' | 'undecided';
  debug?: boolean;
}

export interface PrecisePanchangQuery {
  date: string;
  timezone: string;
  latitude: number;
  longitude: number;
}

export interface PanchangPrecisionEngine {
  getDay(query: PrecisePanchangQuery): Promise<PrecisePanchangDay>;
}

class PlannedPanchangPrecisionEngine implements PanchangPrecisionEngine {
  constructor(private readonly config: PanchangEngineConfig) {}

  async getDay(query: PrecisePanchangQuery): Promise<PrecisePanchangDay> {
    if (this.config.mode === 'swiss-ephemeris' && this.config.licenseMode === 'undecided') {
      throw new Error('Swiss Ephemeris mode requires an explicit license decision before activation.');
    }

    throw new Error('High-precision Panchang engine is scaffolded but not yet wired to Swiss Ephemeris.');
  }
}

export function createPanchangEngine(config: PanchangEngineConfig): PanchangPrecisionEngine {
  return new PlannedPanchangPrecisionEngine(config);
}
