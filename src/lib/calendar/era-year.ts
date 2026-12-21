/**
 * era-year.ts
 *
 * The year shown beside a tradition's calendar. Each one turns on that tradition's own new year, not on 1 January.
 * Null means no source settles the year for that day, and none is shown.
 *
 * Days are civil dates (YYYY-MM-DD) at the place whose calendar is on screen. Free of rules.json and node:fs so that
 * client components can import it.
 */
import {
  computeAstronomy,
  findNewMoonAfter,
  getLunarMonth,
  getSunriseForDateStr,
  REFERENCE_LOCATION_UJJAIN,
} from '@sangam/panchang-engine';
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

// ─── Vikram Samvat ───────────────────────────────────────────────────────────
// The year begins on Chaitra Shukla Pratipada.
//   Dharmasindhu, second pariccheda, the Chaitra tithi decisions: the Pratipada at sunrise is taken; when it is at both
//   sunrises, or at neither, the earlier day. When Chaitra is an added month, the new year's name is taken into the
//   sankalpa from that month's Pratipada; Navaratri and its observances (and so the Gudi Padwa date) wait for the
//   regular month. https://www.transliteral.org/pages/z80421204850/view
//   Read by an AI assistant; not checked by a pandit.
// The sunrise is that of the place whose calendar is on screen. Gujarat counts the same era from Kartika Shukla
// Pratipada, after Diwali, so from Chaitra until then its year is one less (docs/calendar-profiles.md §3); this is the
// Chaitra reckoning only.
const YEARS_AHEAD_BEFORE_NEW_YEAR = 56;
const YEARS_AHEAD_FROM_NEW_YEAR = 57;
const CHAITRA = 0;
const ONE_DAY_MS = 86_400_000;
const chaitraNewMoons = new Map<number, Date>();

type Place = { lat: number; lon: number; tz: string };

/** The new moon that opens a Gregorian year's first Chaitra: the added month when there is one. */
function chaitraNewMoon(gregorianYear: number): Date {
  const known = chaitraNewMoons.get(gregorianYear);
  if (known) return known;

  let newMoon = findNewMoonAfter(new Date(Date.UTC(gregorianYear, 1, 25)));
  for (let lunation = 0; newMoon && lunation < 3; lunation += 1) {
    const dayLater = new Date(newMoon.getTime() + ONE_DAY_MS);
    const month = getLunarMonth(dayLater, 'amanta');
    if (month.ok && month.monthIndex === CHAITRA) {
      chaitraNewMoons.set(gregorianYear, newMoon);
      return newMoon;
    }
    newMoon = findNewMoonAfter(dayLater);
  }
  throw new Error(`No Chaitra new moon found for ${gregorianYear}`);
}

/** The civil day at a place on which the Chaitra Shukla Pratipada of a Gregorian year begins the new year. */
function chaitraPratipada(gregorianYear: number, place: Place): string {
  const newMoon = chaitraNewMoon(gregorianYear);
  const day = civilDateOf(newMoon, place.tz);
  if (getSunriseForDateStr(day, place).sunrise > newMoon) return day;

  // Amavasya still ran at that sunrise. The next day is taken if Pratipada is still running at its sunrise; if
  // neither sunrise has it, the earlier day stays.
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + ONE_DAY_MS).toISOString().slice(0, 10);
  return computeAstronomy(getSunriseForDateStr(next, place).sunrise).elongation < 12 ? next : day;
}

export function vikramSamvatYear(civilDate: string, place: Place): number {
  const gregorianYear = Number(civilDate.slice(0, 4));
  const month = Number(civilDate.slice(5, 7));
  // Chaitra Shukla Pratipada always falls in March or April.
  const begun = month > 4 || (month >= 3 && civilDate >= chaitraPratipada(gregorianYear, place));
  return gregorianYear + (begun ? YEARS_AHEAD_FROM_NEW_YEAR : YEARS_AHEAD_BEFORE_NEW_YEAR);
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
