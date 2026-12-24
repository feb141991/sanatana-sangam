/**
 * The Hindu calendar for one year at one place, worked out from the rules and nothing else.
 *
 * One function for the reference calendar and for every city. It reads no stored row, so what was saved before cannot
 * change its answer: the same rules give the same days every time it runs. It does not decide any day itself. The rules
 * are in rules.json, conditions/book-days.ts and same-fast.ts.
 *
 * Until 2026-12-24 there were two writers with different last steps. The city one listed the plain "Ekadashi" beside
 * the named one on the same day, and used other names for the readings ('smarta_nishita' for 'smarta'). The reference
 * one dropped the Vaishnava Janmashtami, because the old `festivals` table allows one row per name and year; since
 * migration 20260908154155 calculated rows are no longer copied there. Here both readings are kept, for every place,
 * and the reader picks one by the person's sampradaya.
 *
 * NOT CONNECTED YET: the daily job and the app still use the old writers.
 */
import { REFERENCE_LOCATION_UJJAIN } from '@sangam/panchang-engine';
import { calculateOccurrencesWithEvaluator } from './materialize';
import { CANONICAL_RULES } from './rules';
import { isSameFastAlreadyListed } from './same-fast';

type Calculated = ReturnType<typeof calculateOccurrencesWithEvaluator>['resolved'][number];
type Place = NonNullable<Parameters<typeof calculateOccurrencesWithEvaluator>[1]>;

export type HinduCalendarDay = Calculated & { variant_key: string; is_primary_variant: boolean };

const REFERENCE_PLACE: Place = {
  lat: REFERENCE_LOCATION_UJJAIN.lat,
  lon: REFERENCE_LOCATION_UJJAIN.lon,
  tz: 'Asia/Kolkata',
};

/** Hindu names, and the ones the rules mark as shared ('all'): Diwali and Guru Purnima. */
const HINDU_NAMES = new Set(
  CANONICAL_RULES
    .filter(rule => rule.tradition === 'hindu' || rule.tradition === 'all')
    .flatMap(rule => [rule.slug, ...(rule.sub_observances ?? []).map(part => part.slug)]),
);

export const isHinduObservance = (slug: string) => HINDU_NAMES.has(slug);

export function buildHinduCalendar(year: number, place: Place = REFERENCE_PLACE): HinduCalendarDay[] {
  const hindu = calculateOccurrencesWithEvaluator(year, place).resolved
    .filter(day => isHinduObservance(day.slug));

  const days = new Map<string, HinduCalendarDay>();
  for (const day of hindu) {
    if (day.recurring && isSameFastAlreadyListed(day, hindu)) continue;
    const variant_key = day.variant_key ?? 'legacy-default';
    const key = `${day.date}|${day.slug}|${variant_key}`;
    if (!days.has(key)) days.set(key, { ...day, variant_key, is_primary_variant: day.is_primary_variant ?? true });
  }
  return [...days.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, day]) => day);
}
