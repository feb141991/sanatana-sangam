/**
 * The day of the yearly death anniversary (barsi, the annual shraddha) in its normal form.
 *
 * Dharmasindhu, third paricheda. The section on the death-day rite gives the annual shraddha of a father and others as
 * the three-ancestor (Parvana) form, and the Parvana day is the one whose afternoon (aparahna, the fourth fifth of the
 * daytime, 0.6 to 0.8) holds the tithi. One day holds it: that day. Both days alike, or neither: the earlier. Unequal
 * parts on the two days: the day with more. A tithi that no sunrise carries has its day by the same test.
 *
 * Both days whole, and equal parts, are marked provisional: Madhava, quoted there, lets the growth of the next tithi
 * decide between the two days, where the Dharmasindhu's default is the earlier.
 *
 * Read from OCR of the text, not yet checked by a pandit: proposed, not ratified. Midday is the rule of the one-person
 * (Ekoddishta) form only, which applies in particular cases and is not built here. The Pitru Paksha rules
 * (`sarvaPitru`) take the later day in two tie cases where the text, as read, says the earlier; that is open.
 */
import { getLunarMonth, type LocationInput, type MonthSystem } from '../../../panchang-engine/src/index.js';
import { addDays, covers, overlap, placeFor } from './book-days.js';
import type { BookDay, Place, Tithi } from './book-days.js';

/** Shares closer than this count as equal: the daytime, and so the afternoon, differs a little from day to day. */
const EQUAL_SHARE_MS = 60_000;

/** The day of one occurrence of a tithi by the afternoon rule. */
export function annualShraddhaDay(t: Tithi, p: Place): BookDay {
  const afternoon = (d: string) => p.day(d, 0.6, 0.8);
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, afternoon(d)) > 0);
  if (hit.length === 0) return { date: days[0], note: 'the afternoon has the tithi on neither day: the earlier' };
  if (hit.length === 1) return { date: hit[0], note: 'the afternoon has the tithi' };
  const [earlier, later] = hit;
  if (covers(t, afternoon(earlier)) && covers(t, afternoon(later))) return { date: earlier, note: 'the afternoon on both days alike: the earlier', provisional: true };
  const more = overlap(t, afternoon(later)) - overlap(t, afternoon(earlier));
  if (more > EQUAL_SHARE_MS) return { date: later, note: 'the later afternoon holds more of the tithi' };
  if (more < -EQUAL_SHARE_MS) return { date: earlier, note: 'the earlier afternoon holds more of the tithi' };
  return { date: earlier, note: 'equal parts of the afternoon: the earlier', provisional: true };
}

export type TithiAnniversary = {
  /** 1 to 30: Shukla Pratipada is 1, Purnima 15, Amavasya 30. */
  tithi: number;
  /** 1 to 12, Chaitra is 1, named in `monthSystem`. */
  masa: number;
  /** True only for the extra month. A date of an ordinary month never moves into an extra one, or the reverse. */
  adhika: boolean;
  monthSystem: MonthSystem;
};

/**
 * The first day on or after `from` (a civil date, `YYYY-MM-DD`, at `location`) on which the yearly rite for this month
 * and tithi falls, or null when none falls within `withinDays`. An ordinary month and tithi comes round inside a lunar
 * year and a month; an extra month may not return for many years.
 */
export function nextAnnualShraddhaDate(
  wanted: TithiAnniversary,
  from: string,
  location: LocationInput,
  withinDays = 400,
): BookDay | null {
  const until = addDays(from, withinDays);
  const year = Number(from.slice(0, 4));
  // A year's list of tithis runs from the November before to the February after, so two years cover the search. In
  // December the next year's list already holds all of it; starting there builds one list instead of two.
  const first = from.slice(5, 7) === '12' ? year + 1 : year;
  for (const listYear of [first, first + 1]) {
    const place = placeFor(listYear, location);
    for (const t of place.tithis) {
      if (t.n !== wanted.tithi) continue;
      // The rite day is within a day of the tithi, so anything further outside the range cannot be it.
      if (place.civil(t.end) < addDays(from, -1)) continue;
      if (place.civil(t.start) > addDays(until, 1)) break;
      // The month is read inside the tithi, so it is the month of the tithi and not of whichever day is kept.
      const month = getLunarMonth(new Date((t.start + t.end) / 2), wanted.monthSystem);
      if (!month.ok || month.monthIndex !== wanted.masa - 1 || month.isAdhika !== wanted.adhika) continue;
      const day = annualShraddhaDay(t, place);
      if (day.date >= from && day.date <= until) return day;
    }
  }
  return null;
}
