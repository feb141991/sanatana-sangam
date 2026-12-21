/**
 * era-year.ts
 *
 * The year shown beside a tradition's calendar. Each one turns on that tradition's own new year, not on 1 January.
 * Null means no source settles the year for that day, and none is shown. The Vikram Samvat is not here: the panchang
 * engine works it out (vikramSamvatYear), so that the website and the app turn it on the same day.
 *
 * Days are civil dates (YYYY-MM-DD) at the place whose calendar is on screen. Free of rules.json and node:fs so that
 * client components can import it.
 */
import { getLunarMonth, getSunriseForDateStr, REFERENCE_LOCATION_UJJAIN } from '@sangam/panchang-engine';
import nanakshahiNewYears from '../../../docs/sources/nanakshahi-new-years.json';

/** The civil date of an instant in a timezone; without one, in the timezone the code is running in. */
export function civilDateOf(instant: Date, timezone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(instant);
}

// ─── Nanakshahi ──────────────────────────────────────────────────────────────
// The year begins on 1 Chet. The days, each with its printed source, are data: docs/sources/nanakshahi-new-years.json.
// None is calculated here.
export function nanakshahiYear(civilDate: string): number | null {
  const newYears = nanakshahiNewYears.new_years;
  const current = [...newYears].reverse().find((entry) => civilDate >= entry.from);
  if (!current) return null;
  const last = newYears[newYears.length - 1];
  // The year after the last one listed has no printed 1 Chet yet. 1 Chet is in March, so the last year is shown up
  // to the end of February and not after.
  if (current === last && civilDate >= `${Number(last.from.slice(0, 4)) + 1}-03-01`) return null;
  return current.samvat;
}

// ─── Vira Nirvana Samvat ─────────────────────────────────────────────────────
// The year turns at Kartika Shukla 1, the day after the Diwali new moon.
//   Pierre-Paul Amiel, Jains Today in World (Parshwanath Vidyapeeth), p. 183: the day after Divali, "the 1st of the
//   bright fortnight, it is the 'New Year of the era of Lord Mahavira's liberation'"
//   https://jainqq.org/pagetext/Jains_Today_in_World/001794/226
//   Numbering: the era begins in 527 BCE and 2552 started after Diwali 2025
//   https://en.wikipedia.org/wiki/Vira_Nirvana_Samvat
// The day used is the one the calendar gives Jain New Year: the first sunrise of amanta Kartika at Ujjain (the
// govardhan-puja window, founder approved 2026-11-11). When amavasya still runs at sunrise on the morning after
// Diwali, as in 2026, that is one day later.
const ERA_BEFORE_NEW_YEAR = 526;
const ERA_FROM_NEW_YEAR = 527;

export function viraNirvanaYear(civilDate: string): number | null {
  const gregorianYear = Number(civilDate.slice(0, 4));
  const month = Number(civilDate.slice(5, 7));
  // Kartika Shukla 1 always falls in October or November.
  if (month < 10) return gregorianYear + ERA_BEFORE_NEW_YEAR;
  if (month === 12) return gregorianYear + ERA_FROM_NEW_YEAR;

  const { sunrise } = getSunriseForDateStr(civilDate, REFERENCE_LOCATION_UJJAIN);
  const lunar = getLunarMonth(sunrise, 'amanta');
  if (!lunar.ok) return null;
  const begun = lunar.monthName === 'Kartika' || lunar.monthName === 'Margashirsha';
  return gregorianYear + (begun ? ERA_FROM_NEW_YEAR : ERA_BEFORE_NEW_YEAR);
}

// ─── Buddhist Era ────────────────────────────────────────────────────────────
// No year is shown. Countries count the era differently (Thailand CE + 543 from 1 January; Myanmar 543 or 542 by
// month; Sri Lanka starts its Buddha Varsa in 545 BCE), the new year falls on different days, and Tibetan Buddhists
// count another era (https://en.wikipedia.org/wiki/Buddhist_calendar). The app does not know which of these a person
// follows. Showing one needs a decision on which reckoning, with its source.
export function buddhistEraYear(): number | null {
  return null;
}
