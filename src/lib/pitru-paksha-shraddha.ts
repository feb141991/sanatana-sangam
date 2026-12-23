/**
 * The day of the Amavasya shraddha (Mahalaya Amavasya) by the book's afternoon rule.
 *
 * `getPitruPakshaDay` counts the window by sunrise and marks its last day Mahalaya. The Dharmasindhu gives the day of a
 * shraddha as the one whose afternoon (aparahna) holds the tithi, which for Amavasya is sometimes the day before: at
 * Ujjain in 2027 the window ends on 30 September and the Amavasya afternoon is on 29 September. Founder decision
 * 2026-12-16: the afternoon rule is the app's rule for the shraddha day and its reminder; the day count is unchanged.
 *
 * The date comes from the calendar engine's own rule (`mahalaya-amavasya`, book rule `sarva_pitru`), never from a
 * second copy of the rule here. The rule is a proposed reading of the text, not yet checked by a pandit.
 */
import { bookDays } from '@sangam/dharma-rules';
import type { LocationInput } from '@sangam/panchang-engine';
import { CANONICAL_RULES } from '@/lib/calendar/rules';
import type { PitruPakshaDay } from '@/lib/pitru-paksha';

const MAHALAYA_SLUG = 'mahalaya-amavasya';

/** The civil date of the Amavasya shraddha in the year of `date`, or null when the rule cannot give one. */
export function getMahalayaShraddhaDate(date: string, location: LocationInput): string | null {
  const rule = CANONICAL_RULES.find((r) => r.slug === MAHALAYA_SLUG)?.book_rule;
  if (!rule) return null;
  try {
    const days = bookDays(rule, Number(date.slice(0, 4)), location);
    return days.length === 1 ? days[0].date : null;
  } catch (error) {
    console.error('[pitru-paksha-shraddha] the Amavasya shraddha day could not be resolved:', error instanceof Error ? error.message : 'unknown');
    return null;
  }
}

/**
 * The same window day with the Mahalaya mark on the afternoon-rule day. The day number and the window length are
 * untouched. Only the last two days of the window can differ, so the engine is asked only then. If the rule gives no
 * single date, no day is marked Mahalaya: an unresolved date is not announced as the day.
 */
export function withAfternoonMahalaya(info: PitruPakshaDay, location: LocationInput): PitruPakshaDay {
  if (info.day < info.totalDays - 1) return info;
  const mahalaya = getMahalayaShraddhaDate(info.date, location);
  const isMahalaya = mahalaya === info.date;
  return {
    ...info,
    isMahalaya,
    tithiName: isMahalaya ? 'Mahalaya Amavasya' : info.sunriseTithiName,
  };
}
