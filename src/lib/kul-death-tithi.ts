/**
 * Which tithi was running when a person died, so a family that does not know it can be offered one to confirm.
 *
 * The death tithi is the tithi running at the moment of death, not the sunrise tithi of that date (Dharmasindhu, third
 * paricheda; read from a scan, not checked by a pandit). The result is a suggestion: a tithi the family already follows
 * wins over it. Nothing here is stored or logged.
 */
import { computeAstronomy, getLunarMonth, type MonthSystem } from "@sangam/panchang-engine";

import { isRealIsoDate } from "@/lib/iso-date";
import { birthLocalToUTC } from "@/lib/jyotish/astro-engine";
import { getKulLocalDate, kulTithiNames, validateKulCalendarTimezone } from "@/lib/native-kul-tithi";

export const EARLIEST_DEATH_DATE = "1800-01-01";
/** A recorded time is often rough, so a change of tithi this close to it offers both. */
const EXACT_MARGIN_MS = 30 * 60_000;
const HOUR_MS = 3_600_000;

/** Parts of the civil date at the place of death, as local hours. */
const PARTS = {
  early: [0, 6],
  morning: [6, 12],
  afternoon: [12, 18],
  night: [18, 24],
  unknown: [0, 24],
} as const;

export type DeathDayPart = keyof typeof PARTS;

export type DeathTithiInput = {
  /** Civil date at the place of death, `YYYY-MM-DD`. */
  date: string;
  /** `HH:MM`, or a part of that date. */
  time: string;
  timeZone: string;
  monthSystem: MonthSystem;
};

/** One tithi that was running, in the fields a family date is saved with. */
export type DeathTithiCandidate = {
  masa: number;
  paksha: "shukla" | "krishna";
  tithi: number;
  monthSystem: MonthSystem;
  masaIsAdhika: boolean;
  label: string;
  /** When this tithi began and ended, as `YYYY-MM-DD HH:MM` at the place of death. */
  startsAt: string;
  endsAt: string;
  /** True for the one running at the exact minute given. */
  atRecordedTime: boolean;
};

export class DeathTimeClockChangeError extends Error {
  constructor() {
    super("That time does not exist, or happens twice, at that place because the clocks changed. Choose a part of the day instead.");
    this.name = "DeathTimeClockChangeError";
  }
}

const isPart = (value: string): value is DeathDayPart => Object.prototype.hasOwnProperty.call(PARTS, value);
const EXACT_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseDeathTithiInput(
  body: unknown,
  now: Date,
): { ok: true; input: DeathTithiInput } | { ok: false; error: string } {
  const record = typeof body === "object" && body !== null && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const { date, time, timeZone, monthSystem } = record;
  if (typeof timeZone !== "string" || !timeZone || !validateKulCalendarTimezone(timeZone)) {
    return { ok: false, error: "Choose the place again so its time zone is known." };
  }
  if (typeof date !== "string" || !isRealIsoDate(date) || date < EARLIEST_DEATH_DATE || date > getKulLocalDate(now, timeZone)) {
    return { ok: false, error: "Choose a real date of death, from 1800 up to today." };
  }
  if (typeof time !== "string" || !(isPart(time) || EXACT_TIME.test(time))) {
    return { ok: false, error: "Enter the time as HH:MM, or choose a part of the day." };
  }
  if (monthSystem !== "amanta" && monthSystem !== "purnimanta") {
    return { ok: false, error: "Choose the family's month system." };
  }
  return { ok: true, input: { date, time, timeZone, monthSystem } };
}

/**
 * The instant a whole hour of the local date falls on. Where the clocks skipped or repeated that hour, the nearest hour
 * outward from the window is used (into the neighbouring date at midnight), so the window is never narrower than the
 * part of the day asked for.
 */
function boundaryInstant(date: string, hour: number, timeZone: string, outward: 1 | -1): number {
  const wall = Date.parse(`${date}T00:00:00Z`) + hour * HOUR_MS;
  for (const shift of [0, outward, 2 * outward]) {
    const shifted = new Date(wall + shift * HOUR_MS).toISOString();
    try {
      return birthLocalToUTC(shifted.slice(0, 10), shifted.slice(11, 16), timeZone).getTime();
    } catch {
      // That wall-clock hour does not name one instant here; try the next one out.
    }
  }
  throw new DeathTimeClockChangeError();
}

const tithiIndexAt = (instant: number) => Math.floor(computeAstronomy(new Date(instant)).elongation / 12) + 1;

/** The first instant, to the second, going `direction` from `from`, at which the tithi is no longer the one at `from`. */
function changeInstant(from: number, direction: 1 | -1): number {
  const current = tithiIndexAt(from);
  let same = from;
  let other = from;
  // A tithi lasts between about 19 and 27 hours, so hourly steps cannot jump over one.
  for (let step = 1; step <= 30; step += 1) {
    other = from + direction * step * HOUR_MS;
    if (tithiIndexAt(other) !== current) break;
    same = other;
  }
  while (Math.abs(other - same) > 1000) {
    const middle = (same + other) / 2;
    if (tithiIndexAt(middle) === current) same = middle;
    else other = middle;
  }
  return other;
}

function localText(instant: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/** Every tithi that ran during the time given: one, or two or three where it changed within it. */
export function deathTithiCandidates(input: DeathTithiInput): DeathTithiCandidate[] {
  let from: number;
  let to: number;
  let recorded: number | null = null;
  if (isPart(input.time)) {
    const [first, last] = PARTS[input.time];
    from = boundaryInstant(input.date, first, input.timeZone, -1);
    to = boundaryInstant(input.date, last, input.timeZone, 1);
  } else {
    try {
      recorded = birthLocalToUTC(input.date, input.time, input.timeZone).getTime();
    } catch {
      throw new DeathTimeClockChangeError();
    }
    from = recorded - EXACT_MARGIN_MS;
    to = recorded + EXACT_MARGIN_MS;
  }

  const candidates: DeathTithiCandidate[] = [];
  let inside = from;
  while (inside < to) {
    const start = changeInstant(inside, -1);
    const end = changeInstant(inside, 1);
    const n = tithiIndexAt(inside);
    const month = getLunarMonth(new Date((start + end) / 2), input.monthSystem);
    if (!month.ok) throw new Error("The lunar month could not be worked out");
    const fields = {
      masa: month.monthIndex + 1,
      paksha: n <= 15 ? "shukla" as const : "krishna" as const,
      tithi: ((n - 1) % 15) + 1,
      masaIsAdhika: month.isAdhika,
    };
    candidates.push({
      ...fields,
      monthSystem: input.monthSystem,
      label: kulTithiNames(fields).tithiLabel,
      startsAt: localText(start, input.timeZone),
      endsAt: localText(end, input.timeZone),
      atRecordedTime: recorded !== null && start <= recorded && recorded < end,
    });
    inside = end + 1000;
  }
  return candidates;
}
