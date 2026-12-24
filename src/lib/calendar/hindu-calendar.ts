/**
 * The Hindu calendar for one year at one place, worked out from the rules and nothing else.
 *
 * One function for the reference calendar and for every city. It reads no stored row, so what was saved before cannot
 * change its answer: the same rules give the same days every time it runs. It does not decide any day itself. The rules
 * are in rules.json, conditions/book-days.ts and same-fast.ts; the only dates set by hand are in FOUNDER_DATES below.
 *
 * Where Smartas and Vaishnavas keep different days it gives both, and own-reading.ts shows each person theirs. The
 * label says which is which, the same way for every observance and place:
 *   'smarta'               the main day, when the Vaishnava day is another one
 *   'vaishnava...'         that other day; never the main one
 *   anything else          one day for everybody
 *
 * Saved by save-hindu-calendar.ts, for the daily job and for a city opened in the app.
 */
import { createHash } from 'node:crypto';
import { REFERENCE_LOCATION_UJJAIN } from '@sangam/panchang-engine';
import { RULE_ENGINE_VERSION } from './engine';
import { calculateOccurrencesWithEvaluator } from './materialize';
import { CANONICAL_RULES, isHinduObservance } from './rules';
import { isVaishnavaReading } from './own-reading';
import { isSameFastAlreadyListed } from './same-fast';

type Calculated = ReturnType<typeof calculateOccurrencesWithEvaluator>['resolved'][number];
type Place = NonNullable<Parameters<typeof calculateOccurrencesWithEvaluator>[1]>;

export type HinduCalendarDay = Calculated & { variant_key: string; is_primary_variant: boolean };

const REFERENCE_PLACE: Place = {
  lat: REFERENCE_LOCATION_UJJAIN.lat,
  lon: REFERENCE_LOCATION_UJJAIN.lon,
  tz: 'Asia/Kolkata',
};

/**
 * Dates the founder set, for every place, over what the rules give. Two only (24 December 2026): the day after Holika
 * Dahan and the day after Diwali, as most calendars print them. The rules give 23 March 2027 and 19 October 2028. Other
 * years follow the rules.
 */
const FOUNDER_DATES: Record<string, string> = {
  'rangwali-holi:2027': '2027-03-22',
  'govardhan-puja:2028': '2028-10-18',
};

/**
 * Changes by itself when a rule, a founder date or the engine version changes, so every saved place is worked out again.
 * A change to the code alone still needs a new RULE_ENGINE_VERSION.
 */
let version: string | undefined;
export const hinduCalendarVersion = () => version ??= `${RULE_ENGINE_VERSION}-${
  createHash('sha256').update(JSON.stringify([CANONICAL_RULES, FOUNDER_DATES])).digest('hex').slice(0, 10)}`;

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** The other tradition's day for the same occasion. An Ekadashi and the next one are two weeks apart. */
const isOtherReading = (a: HinduCalendarDay, b: HinduCalendarDay) =>
  a.slug === b.slug && isVaishnavaReading(a) !== isVaishnavaReading(b) && daysApart(a.date, b.date) <= 3;

export function buildHinduCalendar(year: number, place: Place = REFERENCE_PLACE): HinduCalendarDay[] {
  const hindu = calculateOccurrencesWithEvaluator(year, place).resolved
    .filter(day => isHinduObservance(day.slug));

  const listed = hindu
    .filter(day => !(day.recurring && isSameFastAlreadyListed(day, hindu)))
    .map((day): HinduCalendarDay => ({
      ...day,
      date: FOUNDER_DATES[`${day.slug}:${year}`] ?? day.date,
      variant_key: day.variant_key ?? 'legacy-default',
      spiritual_tradition: null, // the label says it; a tradition here kept Janmashtami reminders from every Hindu
      is_primary_variant: day.is_primary_variant ?? true,
    }));

  const days = new Map<string, HinduCalendarDay>();
  for (const day of listed) {
    const others = listed.filter(other => isOtherReading(day, other));
    const sameForAll = others.length === 0 || others.some(other => other.date === day.date);
    if (isVaishnavaReading(day)) {
      if (others.some(other => other.date === day.date)) continue; // one day for both: the main entry is enough
    } else if (!sameForAll) {
      day.variant_key = 'smarta';
    } else if (day.variant_key === 'smarta' || others.length > 0) {
      day.variant_key = 'standard';
    }
    const key = `${day.date}|${day.slug}|${day.variant_key}`;
    if (!days.has(key)) days.set(key, day);
  }
  return [...days.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, day]) => day);
}
