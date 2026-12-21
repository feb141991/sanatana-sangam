/**
 * Day rules taken from the books, for the observances where the engine's older
 * window tests gave a different day (founder instruction 2026-12-15: where the
 * books and the app disagree, follow the books).
 *
 * Dharmasindhu for Smarta rules, Hari Bhakti Vilasa for Vaishnava Ekadashi.
 * These are readings of the texts, not yet checked by a pandit. Where a text is
 * silent the comment on the rule says what is kept instead. The list of rules,
 * dates and open readings is in docs/content-reviews/book-rules-2026-12.md.
 *
 * A rule works on whole tithis (and the Sun's Makara ingress), not on one civil
 * day at a time: it finds each tithi near the year, applies the text, and returns
 * the civil date at the given place.
 */
import {
  computeAstronomy,
  formatCivilDateInTz,
  getLunarMonth,
  getTzOffsetHours,
  offsetCivilDateStr,
  parseCivilDateUtc,
  LocationInput,
} from '../../../panchang-engine/src/index.js';
import { getSunriseSunsetForCivilDate } from '../../../panchang-engine/src/core/astronomy.js';
import { civilDateFromUtcFields } from '../../../panchang-engine/src/core/astronomy-adapter.js';
import { findNextMoonrise } from '../../../panchang-engine/src/core/moon-rise-set.js';
import type { BookRule, BookRuleId } from './types.js';
import { OCCASION_RULES, YEAR_RULES } from './book-occasions.js';
import { OLDER_RULES } from './book-older-rules.js';
import type { OccasionRule } from './book-occasions.js';

export type { BookRule, BookRuleId };

export interface BookDay {
  date: string;
  note: string;
  /** True where the text leaves the case open and the day rests on a stated reading. */
  provisional?: boolean;
}

export const HOUR = 3_600_000;
export const addDays = offsetCivilDateStr;

// ---------------------------------------------------------------------------
// Tithis (independent of place) and their lunar month
// ---------------------------------------------------------------------------

export interface Tithi {
  /** 1..30, Shukla Pratipada = 1, Amavasya = 30. */
  n: number;
  start: number;
  end: number;
  /** Amanta month name at this tithi, and whether it is the extra (adhika) month. */
  month: string;
  adhika: boolean;
}

export const wrap180 = (x: number) => ((((x % 360) + 540) % 360) - 180);
export const elongation = (t: number) => computeAstronomy(new Date(t)).elongation;
const tithiCache = new Map<number, Tithi[]>();

/** Every tithi from November of the year before to February of the year after. */
function tithisAround(year: number): Tithi[] {
  const cached = tithiCache.get(year);
  if (cached) return cached;
  const from = Date.UTC(year - 1, 10, 1);
  const to = Date.UTC(year + 1, 2, 1);
  const step = 6 * HOUR; // the Moon gains at most about 4 degrees on the Sun in 6 h; a tithi is 12
  const crossings: { k: number; at: number }[] = [];
  let prevT = from;
  let prevE = elongation(from);
  for (let t = from + step; t <= to; t += step) {
    const e = elongation(t);
    const reached = prevE + wrap180(e - prevE);
    const k = Math.floor(reached / 12);
    if (12 * k > prevE && 12 * k <= reached) {
      let lo = prevT;
      let hi = t;
      for (let i = 0; i < 30; i += 1) {
        const mid = (lo + hi) / 2;
        if (wrap180(elongation(mid) - 12 * k) < 0) lo = mid;
        else hi = mid;
      }
      crossings.push({ k: ((k % 30) + 30) % 30, at: hi });
    }
    prevT = t;
    prevE = e;
  }
  const list: Tithi[] = [];
  let month: { name: string; adhika: boolean } | null = null;
  for (let i = 0; i + 1 < crossings.length; i += 1) {
    const n = crossings[i].k + 1;
    const start = crossings[i].at;
    const end = crossings[i + 1].at;
    if (n === 1 || month === null) {
      const res = getLunarMonth(new Date((start + end) / 2), 'amanta');
      month = res.ok ? { name: res.amantaMonthName, adhika: res.isAdhika } : null;
    }
    list.push({ n, start, end, month: month?.name ?? '', adhika: month?.adhika ?? false });
  }
  tithiCache.set(year, list);
  return list;
}

// ---------------------------------------------------------------------------
// The day at a place
// ---------------------------------------------------------------------------

export type Span = readonly [number, number];

export interface Place {
  year: number;
  tithis: Tithi[];
  location: LocationInput;
  sunrise: (date: string) => number;
  sunset: (date: string) => number;
  /** A muhurta of that day: a fifteenth of the daytime. */
  muhurta: (date: string) => number;
  /** A ghati of that day and night: a sixtieth of sunrise to sunrise. */
  ghati: (date: string) => number;
  /** Part of the daytime, as fractions of it. */
  day: (date: string, from: number, to: number) => Span;
  /** Part of the night after that day, as fractions of it. */
  night: (date: string, from: number, to: number) => Span;
  civil: (instant: number) => string;
  /** Civil days (sunrise to sunrise) the tithi touches. */
  days: (t: Tithi) => string[];
  /** The days whose sunrise falls inside the tithi. */
  atSunrise: (t: Tithi) => string[];
}

export function placeFor(year: number, location: LocationInput): Place {
  const sunCache = new Map<string, { sr: number; ss: number }>();
  const effLat = Math.abs(location.lat) >= 66.5 ? (location.lat >= 0 ? 60 : -60) : location.lat;
  const sun = (date: string) => {
    let value = sunCache.get(date);
    if (!value) {
      const sample = parseCivilDateUtc(date);
      const riseSet = getSunriseSunsetForCivilDate(effLat, location.lon, civilDateFromUtcFields(sample), getTzOffsetHours(sample, location.tz));
      if (!riseSet.sunrise || !riseSet.sunset) throw new Error(`book-days: no sunrise on ${date}`);
      value = { sr: riseSet.sunrise.getTime(), ss: riseSet.sunset.getTime() };
      sunCache.set(date, value);
    }
    return value;
  };
  const sunrise = (d: string) => sun(d).sr;
  const sunset = (d: string) => sun(d).ss;
  const civil = (instant: number) => formatCivilDateInTz(new Date(instant), location.tz);
  const days = (t: Tithi) => {
    const base = civil(t.start);
    const out: string[] = [];
    for (let k = -2; k <= 3; k += 1) {
      const d = addDays(base, k);
      if (t.start < sunrise(addDays(d, 1)) && t.end > sunrise(d)) out.push(d);
    }
    return out;
  };
  return {
    year,
    tithis: tithisAround(year),
    location,
    sunrise,
    sunset,
    muhurta: d => (sunset(d) - sunrise(d)) / 15,
    ghati: d => (sunrise(addDays(d, 1)) - sunrise(d)) / 60,
    day: (d, from, to) => [sunrise(d) + from * (sunset(d) - sunrise(d)), sunrise(d) + to * (sunset(d) - sunrise(d))],
    night: (d, from, to) => {
      const length = sunrise(addDays(d, 1)) - sunset(d);
      return [sunset(d) + from * length, sunset(d) + to * length];
    },
    civil,
    days,
    atSunrise: t => days(t).filter(d => t.start <= sunrise(d) && sunrise(d) < t.end),
  };
}

export const overlap = (t: Tithi, w: Span) => Math.max(0, Math.min(t.end, w[1]) - Math.max(t.start, w[0]));
export const covers = (t: Tithi, w: Span) => t.start <= w[0] && t.end >= w[1];
export const holds = (t: Tithi, instant: number) => t.start <= instant && instant <= t.end;
export const last = <T>(a: T[]) => a[a.length - 1];

const moonSidereal = (t: number) => computeAstronomy(new Date(t)).moonSidereal;
const ROHINI: Span = [40, 40 + 40 / 3];
const SHRAVANA: Span = [280, 280 + 40 / 3];
const inStar = (t: number, star: Span) => moonSidereal(t) >= star[0] && moonSidereal(t) < star[1];
export function starIn(w: Span, star: Span): boolean {
  for (let t = w[0]; t <= w[1]; t += 10 * 60_000) if (inStar(t, star)) return true;
  return false;
}

/** The tithi with number `n` that comes next after `t`. */
export function following(p: Place, t: Tithi, n: number): Tithi | undefined {
  return p.tithis.find(x => x.n === n && x.start >= t.end - 1000);
}

export type Rule = (t: Tithi, p: Place) => BookDay | null;

// ---------------------------------------------------------------------------
// Dharmasindhu rules
// ---------------------------------------------------------------------------

/** Navaratra (Pratipada): the sunrise day if the tithi lasts a muhurta after sunrise, else the day before. */
const navratriStart: Rule = (t, p) => {
  const d = p.atSunrise(t)[0];
  if (!d) return { date: p.days(t)[0], note: 'Pratipada reaches no sunrise: the day it falls in' };
  return t.end - p.sunrise(d) >= p.muhurta(d)
    ? { date: d, note: 'Pratipada at sunrise for a muhurta or more' }
    : { date: addDays(d, -1), note: 'under a muhurta after sunrise: the day before' };
};

/**
 * Rama Navami: the day whose midday has Navami, since Rama was born at midday; if midday has it on both days or on
 * neither, the later, because an Ashtami-joined day is refused (Dharmasindhu, Rama Navami nirnaya). The same passage
 * reports, as "some say", a different rule that prefers any later day with three muhurtas after sunrise; it is not used.
 */
const ramNavamiBase: Rule = (t, p) => {
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, p.day(d, 0.4, 0.6)) > 0);
  if (hit.length === 1) return { date: hit[0], note: 'Navami at midday' };
  return {
    date: last(hit.length ? hit : days),
    note: hit.length ? 'midday has Navami on both days: the later' : 'midday has Navami on neither day: the later',
  };
};

/**
 * One exception, given in the passage's reported view and kept from the earlier reading: if Dashami is lost so that the
 * Smarta Ekadashi fast falls on the day the Navami fast is broken, Smartas keep the Ashtami-joined day. (Vaishnavas
 * keep the later; the app has one Rama Navami.)
 */
const ramNavami: Rule = (t, p) => {
  const base = ramNavamiBase(t, p)!;
  const ekadashi = following(p, t, 11);
  const fast = ekadashi ? ekadashiSmarta(ekadashi, p)! : null;
  if (fast?.date === addDays(base.date, 1) && p.days(t).includes(addDays(base.date, -1))) {
    // Provisional every time: the passage gives this exception only inside its reported view.
    return { date: addDays(base.date, -1), note: 'the Smarta Ekadashi falls on the parana day: the Ashtami-joined Navami', provisional: true };
  }
  return base;
};

/** Siddhi Vinayaka, and the monthly Vinayaka Chaturthi: midday; the second day only if it alone holds all of midday. */
const vinayaka: Rule = (t, p) => {
  const midday = (d: string) => p.day(d, 0.4, 0.6);
  const hit = p.days(t).filter(d => overlap(t, midday(d)) > 0);
  if (hit.length === 0) return { date: p.days(t)[0], note: 'midday has Chaturthi on neither day: the first' };
  if (hit.length === 1) return { date: hit[0], note: 'midday has Chaturthi' };
  const second = covers(t, midday(hit[1])) && !covers(t, midday(hit[0]));
  return { date: second ? hit[1] : hit[0], note: second ? 'only the second day has all of midday' : 'midday on both days: the first' };
};

/** Yama Dvitiya: the day whose afternoon has Dvitiya; on both days or neither, the later. */
const bhaiDooj: Rule = (t, p) => {
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, p.day(d, 0.6, 0.8)) > 0);
  return { date: hit.length === 1 ? hit[0] : last(days), note: hit.length === 1 ? 'the afternoon has Dvitiya' : 'the later day' };
};

/** Janmashtami for Smartas: Ashtami at midnight, with Rohini deciding between two days. */
const janmashtamiSmarta: Rule = (t, p) => {
  const days = p.days(t);
  const midnight = (d: string) => p.night(d, 7 / 15, 8 / 15);
  const withMidnight = days.filter(d => overlap(t, midnight(d)) > 0);
  const jayanti = withMidnight.filter(d => starIn(midnight(d), ROHINI));
  if (jayanti.length === 1) return { date: jayanti[0], note: 'Ashtami and Rohini both at midnight' };
  const sunriseDays = p.atSunrise(t);
  const plain = withMidnight.length === 1 ? withMidnight[0]
    : withMidnight.length === 0 ? last(days)
      : sunriseDays.includes(withMidnight[0]) && sunriseDays.length >= 2 ? withMidnight[0] : last(withMidnight);
  const rohiniOutsideMidnight = (d: string) => {
    const lo = Math.max(t.start, p.sunrise(d));
    const hi = Math.min(t.end, p.sunrise(addDays(d, 1)));
    const w = midnight(d);
    for (let x = lo; x < hi; x += 15 * 60_000) if ((x < w[0] || x > w[1]) && inStar(x, ROHINI)) return true;
    return false;
  };
  let date = plain;
  if (withMidnight.length >= 1) {
    const d1 = withMidnight[0];
    const d2 = withMidnight.length > 1 ? last(withMidnight) : addDays(d1, 1);
    const r1 = rohiniOutsideMidnight(d1);
    const r2 = rohiniOutsideMidnight(d2);
    if (withMidnight.length === 2) {
      if (r1 && !r2) date = d1;
      else if (r2 && !r1) date = d2;
    } else if (withMidnight.length === 1 && r2 && !r1 && days.includes(d2)) date = d2;
  }
  return {
    date,
    note: date !== plain ? 'Rohini decides between the two days' : 'Ashtami at midnight',
    ...(jayanti.length === 2 ? { provisional: true } : {}),
  };
};

/** Maha Navami: the day Navami begins if it then holds the last three muhurtas of that day, else the next. */
const mahaNavami: Rule = (t, p) => {
  const days = p.days(t);
  const begins = days.find(d => t.start >= p.sunrise(d) && t.start < p.sunrise(addDays(d, 1))) ?? days[0];
  return t.start <= p.sunset(begins) - 3 * p.muhurta(begins)
    ? { date: begins, note: 'Navami holds the last three muhurtas of the Ashtami day' }
    : { date: addDays(begins, 1), note: 'under three muhurtas before sunset: the next day' };
};

/** Vijaya Dashami: the afternoon, with the Shravana star deciding. */
const vijayaDashami: Rule = (t, p) => {
  const days = p.days(t);
  const d1 = days[0];
  const d2 = last(days);
  if (days.length === 1) return { date: d1, note: 'Dashami on one day only' };
  const afternoon = (d: string) => p.day(d, 0.6, 0.8);
  const a1 = overlap(t, afternoon(d1)) > 0;
  const a2 = overlap(t, afternoon(d2)) > 0;
  const s1 = starIn(afternoon(d1), SHRAVANA);
  const s2 = starIn(afternoon(d2), SHRAVANA);
  if (a2 && !a1) return { date: d2, note: 'only the later day has Dashami in the afternoon' };
  if (a1 && a2) return s1 !== s2 ? { date: s1 ? d1 : d2, note: 'afternoon on both days: Shravana decides' } : { date: d1, note: 'afternoon on both days: the first' };
  if (!a1 && !a2) return s1 !== s2 ? { date: s1 ? d1 : d2, note: 'no afternoon on either: Shravana decides' } : { date: d1, note: 'no afternoon on either day: the first' };
  const muhurtas = (t.end - p.sunrise(d2)) / p.muhurta(d2);
  if (s2 && !s1 && muhurtas >= 3) return { date: d2, note: 'over three muhurtas and Shravana on the later day' };
  return { date: d1, note: 'the first day has the afternoon' };
};

/** Naraka Chaturdashi: the oil bath at the pre-dawn moonrise that falls inside Chaturdashi. */
const narakaChaturdashi: Rule = (t, p) => {
  const base = p.civil(t.start);
  const candidates = [-2, -1, 0, 1, 2, 3].map(k => addDays(base, k));
  const dawnMoonrise = (d: string) => {
    const rise = findNextMoonrise(new Date(p.sunrise(d) - 10 * HOUR), p.location.lat, p.location.lon)?.getTime();
    return rise !== undefined && rise < p.sunrise(d) ? rise : null;
  };
  const hit = candidates.filter(d => {
    const rise = dawnMoonrise(d);
    return rise !== null && holds(t, rise);
  });
  if (hit.length) return { date: hit[0], note: hit.length > 1 ? 'moonrise inside Chaturdashi on both mornings: the earlier' : 'moonrise inside Chaturdashi' };
  const atSun = candidates.find(d => t.start <= p.sunrise(d) && p.sunrise(d) <= t.end);
  if (atSun) {
    const before = p.sunrise(atSun) - t.start;
    return before > 0
      ? { date: atSun, note: 'Chaturdashi covers the dawn and sunrise', ...(before < p.ghati(atSun) ? { provisional: true } : {}) }
      : { date: addDays(atSun, 1), note: 'Chaturdashi covers only the sunrise: the next moonrise' };
  }
  return { date: candidates.find(d => p.sunrise(d) > t.start)!, note: 'Chaturdashi lies between two sunrises: the later moonrise' };
};

/** Lakshmi puja: Amavasya in the evening, with the Purushartha-chintamani exception the text quotes. */
const lakshmiPuja: Rule = (t, p) => {
  const days = p.days(t);
  const sure = days.find(d => t.start <= p.sunrise(d) && t.end >= p.sunset(d) + p.ghati(d));
  if (sure) return { date: sure, note: 'Amavasya from sunrise to more than a ghati past sunset' };
  const hit = days.filter(d => overlap(t, p.night(d, 0, 3 / 15)) > 0);
  if (hit.length >= 2) return { date: last(hit), note: 'both evenings have Amavasya: the later' };
  if (hit.length === 0) return { date: last(days), note: 'no evening has Amavasya: the later' };
  const d = hit[0];
  const later = last(days);
  if (d === later) return { date: d, note: 'only the later evening has Amavasya' };
  // Only the earlier evening. The later day still takes it if Amavasya lasts over three watches there and the
  // Pratipada that follows is the longer ("grows" read as the whole tithi; the other reading gives the same days).
  const watch = (p.sunrise(addDays(later, 1)) - p.sunrise(later)) / 8;
  const onLater = Math.max(0, Math.min(t.end, p.sunrise(addDays(later, 1))) - Math.max(t.start, p.sunrise(later)));
  const pratipada = following(p, t, 1);
  if (pratipada && onLater / watch > 3 && pratipada.end - pratipada.start > t.end - t.start) {
    return { date: later, note: 'over three watches of Amavasya on the later day and a longer Pratipada', provisional: true };
  }
  return { date: d, note: 'only the earlier evening has Amavasya' };
};

/** Purnima and Amavasya vrats (and Kartik Purnima): a day the tithi fills whole, else the later. */
const fullDayElseLater: Rule = (t, p) => {
  const days = p.days(t);
  const full = days.find(d => t.start <= p.sunrise(d) && t.end >= p.sunrise(addDays(d, 1)));
  return full ? { date: full, note: 'the tithi fills this day' } : { date: last(days), note: 'the later day' };
};

/** Vasant Panchami: the forenoon (first half of the day); the later day only if it alone holds it. */
const vasantPanchami: Rule = (t, p) => {
  const hit = p.days(t).filter(d => overlap(t, p.day(d, 0, 0.5)) > 0);
  return { date: hit[0] ?? p.days(t)[0], note: hit.length ? 'the forenoon has Panchami' : 'no forenoon has Panchami: the first day' };
};

/** The spring day after Holika: Pratipada at sunrise, the first of two. Text silent if it reaches none. */
const springPratipada: Rule = (t, p) => {
  const atSun = p.atSunrise(t);
  if (atSun.length) return { date: atSun[0], note: 'Pratipada at sunrise' };
  // Kept from the app's own convention: the day after Holika Dahan, which is then the day Pratipada falls in.
  return { date: p.days(t)[0], note: 'Pratipada reaches no sunrise: the text is silent', provisional: true };
};

/** Maha Shivaratri: the eighth muhurta of the night. */
const shivaratri: Rule = (t, p) => {
  const days = p.days(t);
  const midnight = (d: string) => p.night(d, 7 / 15, 8 / 15);
  const hit = days.filter(d => overlap(t, midnight(d)) > 0);
  if (hit.length === 1) return { date: hit[0], note: 'Chaturdashi in the eighth muhurta of the night' };
  if (hit.length === 0) return { date: last(days), note: 'neither midnight: the second' };
  if (covers(t, midnight(hit[0])) && !covers(t, midnight(last(hit)))) return { date: hit[0], note: 'only the first has the whole muhurta' };
  return { date: last(hit), note: 'both midnights: the second' };
};

/** A bright-fortnight Ashtami: the later day (Radha Ashtami). */
const laterSunrise: Rule = (t, p) => {
  const atSun = p.atSunrise(t);
  return { date: atSun.length ? last(atSun) : last(p.days(t)), note: 'the later day' };
};

/** Shashthi joined with Saptami; the earlier day only if Panchami ends within 12 ghatis of its sunrise. */
const saptamiShashthi: Rule = (t, p) => {
  const days = p.days(t);
  const begins = days.find(d => p.sunrise(d) <= t.start && t.start < p.sunrise(addDays(d, 1))) ?? days[0];
  const atSun = p.atSunrise(t);
  const later = atSun.length ? last(atSun) : last(days);
  const early = (t.start - p.sunrise(begins)) / (24 * 60_000) < 12 && begins !== later;
  return { date: early ? begins : later, note: early ? 'Panchami ends within 12 ghatis of sunrise' : 'the Saptami-joined day' };
};

/** Pradosh: the evening that holds more Trayodashi in the first three muhurtas of the night; else the later. */
const pradosh: Rule = (t, p) => {
  const days = p.days(t);
  const evening = (d: string) => p.night(d, 0, 3 / 15);
  const hit = days.filter(d => overlap(t, evening(d)) > 0);
  if (hit.length === 1) return { date: hit[0], note: 'one evening has Trayodashi' };
  if (hit.length === 0) return { date: last(days), note: 'neither evening: the second' };
  const [a, b] = [hit[0], last(hit)];
  // The text does not say how much more the earlier evening must hold. "Any more" keeps the app's present day.
  return overlap(t, evening(a)) > overlap(t, evening(b))
    ? { date: a, note: 'the earlier evening holds more', provisional: true }
    : { date: b, note: 'the later evening holds as much or more' };
};

/** Sarva Pitru Amavasya for householders: the afternoon that holds Amavasya, the longer share of two. */
export const sarvaPitru: Rule = (t, p) => {
  const afternoon = (d: string) => p.day(d, 0.6, 0.8);
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, afternoon(d)) > 0);
  if (hit.length === 1) return { date: hit[0], note: 'the afternoon has Amavasya' };
  if (hit.length === 0) return { date: last(days), note: 'no afternoon on either day: the later' };
  const [a, b] = [hit[0], last(hit)];
  if (covers(t, afternoon(a)) && covers(t, afternoon(b))) return { date: b, note: 'whole afternoon on both days: the later' };
  const difference = overlap(t, afternoon(a)) - overlap(t, afternoon(b));
  if (Math.abs(difference) > 60_000) return { date: difference > 0 ? a : b, note: 'the longer share of the afternoon' };
  const dayOf = (x: number) => days.find(d => x >= p.sunrise(d) && x < p.sunrise(addDays(d, 1))) ?? days[0];
  const startGhati = (t.start - p.sunrise(dayOf(t.start))) / p.ghati(dayOf(t.start));
  const endGhati = (t.end - p.sunrise(dayOf(t.end))) / p.ghati(dayOf(t.end));
  return { date: endGhati > startGhati ? b : a, note: 'equal shares: growth of the tithi decides', provisional: true };
};

/**
 * Holika Dahan: Purnima in the first three muhurtas of the night, clear of Bhadra (the first half of Purnima).
 * With Bhadra on the only such evening, the next day takes it only if Purnima lasts three and a half watches
 * there and the Pratipada is the longer; otherwise it stays on the first night, lit after or in the tail of
 * Bhadra. The date is that of the evening, even when the hour falls after midnight.
 */
const holikaDahan: Rule = (t, p) => {
  let lo = t.start;
  let hi = t.end;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    if (wrap180(elongation(mid) - 174) < 0) lo = mid;
    else hi = mid;
  }
  const bhadraEnd = hi;
  const evening = (d: string) => p.night(d, 0, 3 / 15);
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, evening(d)) > 0);
  if (hit.length >= 2) return { date: last(hit), note: 'both evenings have Purnima: the later' };
  if (hit.length === 0) return { date: days[0], note: 'Purnima touches neither evening: the earlier day, in Bhadra or its tail' };
  const d = hit[0];
  const [from, to] = evening(d);
  if (Math.min(bhadraEnd, to) <= Math.max(t.start, from)) return { date: d, note: 'Purnima in the evening, clear of Bhadra' };
  const later = last(days);
  const pratipada = following(p, t, 16);
  const watch = (p.sunrise(addDays(later, 1)) - p.sunrise(later)) / 8;
  if (later !== d && t.end - p.sunrise(later) >= 3.5 * watch && pratipada && pratipada.end - pratipada.start > t.end - t.start) {
    return { date: later, note: 'Bhadra on the first evening and over three and a half watches of Purnima on the next day', provisional: true };
  }
  return { date: d, note: 'Bhadra on the only evening: lit after Bhadra ends, or in its tail, that night' };
};

/**
 * The evening that has the tithi: the Yama lamp of Dhanteras (Trayodashi). The books give no rule for two evenings
 * or none. Also the app's earlier reading of Kartik Purnima, which the Jain day keeps.
 */
const eveningTithi: Rule = (t, p) => {
  const days = p.days(t);
  const hit = days.filter(d => overlap(t, p.night(d, 0, 3 / 15)) > 0);
  return hit.length === 1
    ? { date: hit[0], note: 'the tithi is there at nightfall' }
    : { date: last(days), note: 'the tithi is there at nightfall on both days or neither: the later (no rule in the books)', provisional: true };
};

// ---------------------------------------------------------------------------
// Ekadashi
// ---------------------------------------------------------------------------

/**
 * The day whose sunrise is nearest to the end of Dashami (the book counts an Ekadashi from the sunrise Dashami
 * runs into, or just ends before). Where Dashami runs far past that sunrise, beyond the book's own examples,
 * the day is marked provisional.
 */
function ekadashiShape(t: Tithi, p: Place) {
  const base = p.civil(t.start);
  let a = base;
  let best = Infinity;
  for (let k = -1; k <= 2; k += 1) {
    const d = addDays(base, k);
    const gap = Math.abs(t.start - p.sunrise(d));
    if (gap < best) { best = gap; a = d; }
  }
  const b = addDays(a, 1);
  const dvadashi = following(p, t, t.n + 1);
  const viddha = t.start > p.sunrise(a);
  const ekadashiRunsOver = t.end > p.sunrise(b);
  const dvadashiRunsOver = !!dvadashi && dvadashi.end > p.sunrise(addDays(a, 2));
  const dashamiGhati = (t.start - p.sunrise(a)) / p.ghati(addDays(a, -1));
  return { a, b, dvadashi, viddha, ekadashiRunsOver, dvadashiRunsOver, dashamiGhati };
}

/** Dharmasindhu's eight cases, the day householders fast. */
export function ekadashiSmarta(t: Tithi, p: Place): BookDay {
  const { a, b, viddha, ekadashiRunsOver: e, dvadashiRunsOver: d, dashamiGhati } = ekadashiShape(t, p);
  const provisional = viddha && dashamiGhati > 4.5 ? { provisional: true } : {};
  if (e && d) return { date: b, note: 'Ekadashi and Dvadashi both run over: the later day' };
  if (e) return { date: a, note: 'only Ekadashi runs over: householders the earlier day', ...provisional };
  if (d) return viddha
    ? { date: b, note: 'viddha and only Dvadashi runs over: the Dvadashi' }
    : { date: a, note: 'only Dvadashi runs over: the Ekadashi day (Madhava)' };
  return { date: a, note: 'neither runs over: the Ekadashi day' };
}

/** Hari Bhakti Vilasa: Dashami after the 56th ghati pierces; over-running tithis and Paksha-vardhini move the fast. */
function ekadashiVaishnava(t: Tithi, p: Place): BookDay {
  const { a, b, dvadashi, viddha, ekadashiRunsOver, dvadashiRunsOver } = ekadashiShape(t, p);
  const pierced = viddha || t.start > p.sunrise(a) - 4 * p.ghati(addDays(a, -1));
  if (ekadashiRunsOver || dvadashiRunsOver) return { date: b, note: 'a tithi runs over: the later day' };
  if (pierced) return { date: b, note: 'Dashami after the 56th ghati: the Dvadashi' };
  const fortnightEnd = following(p, t, t.n === 11 ? 15 : 30);
  if (fortnightEnd && dvadashi && p.atSunrise(fortnightEnd).length >= 2) {
    return { date: p.atSunrise(dvadashi)[0] ?? p.days(dvadashi)[0], note: 'Paksha-vardhini: the Dvadashi' };
  }
  return { date: a, note: 'Ekadashi, Dashami ended before the 56th ghati' };
}

// ---------------------------------------------------------------------------
// The Makara ingress (solar)
// ---------------------------------------------------------------------------

/** Entry by day: that day. After sunset: the next. Before sunrise: that sunrise day. */
function makarSankranti(year: number, p: Place): BookDay[] {
  const sunSidereal = (t: number) => computeAstronomy(new Date(t)).sunSidereal;
  let lo = Date.UTC(year, 0, 8);
  let hi = Date.UTC(year, 0, 20);
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    if (wrap180(sunSidereal(mid) - 270) < 0) lo = mid;
    else hi = mid;
  }
  const date = p.civil(hi);
  return hi > p.sunset(date)
    ? [{ date: addDays(date, 1), note: 'the Sun enters after sunset: the next day' }]
    : [{ date, note: hi >= p.sunrise(date) ? 'the Sun enters by day' : 'the Sun enters before sunrise' }];
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

const TITHI_RULES: Partial<Record<BookRuleId, Rule>> = {
  navratri_start: navratriStart,
  ram_navami: ramNavami,
  vinayaka,
  bhai_dooj: bhaiDooj,
  janmashtami_smarta: janmashtamiSmarta,
  holika_dahan: holikaDahan,
  evening_tithi: eveningTithi,
  maha_navami: mahaNavami,
  vijaya_dashami: vijayaDashami,
  naraka_chaturdashi: narakaChaturdashi,
  lakshmi_puja: lakshmiPuja,
  full_day_else_later: fullDayElseLater,
  vasant_panchami: vasantPanchami,
  spring_pratipada: springPratipada,
  shivaratri,
  later_sunrise: laterSunrise,
  saptami_shashthi: saptamiShashthi,
  pradosh,
  sarva_pitru: sarvaPitru,
  ekadashi_smarta: ekadashiSmarta,
  ekadashi_vaishnava: ekadashiVaishnava,
  // The Vaishnava day only where it is not the Smarta day, so one fast never appears twice.
  ekadashi_vaishnava_distinct: (t, p) => {
    const vaishnava = ekadashiVaishnava(t, p);
    return vaishnava.date === ekadashiSmarta(t, p).date ? null : vaishnava;
  },
};

const cache = new Map<string, BookDay[]>();

/** Every date the rule gives at this place in this civil year, in order. */
export function bookDays(rule: BookRule, year: number, location: LocationInput): BookDay[] {
  const key = `${JSON.stringify(rule)}|${year}|${location.lat}|${location.lon}|${location.tz}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const place = placeFor(year, location);
  let found: BookDay[];
  const fromSky = rule.id === 'makar_sankranti' ? makarSankranti : YEAR_RULES[rule.id];
  if (fromSky) {
    found = fromSky(year, place, rule);
  } else {
    const apply = (TITHI_RULES[rule.id] as OccasionRule | undefined) ?? OCCASION_RULES[rule.id] ?? OLDER_RULES[rule.id];
    if (!apply) throw new Error(`book-days: no rule named ${rule.id}`);
    found = place.tithis
      .filter(t => (rule.tithis ?? []).includes(t.n)
        && (rule.month === undefined || (t.month === rule.month && (rule.adhika === 'both' || !t.adhika))))
      .flatMap(t => {
        const day = apply(t, place, rule);
        return day ? [day] : [];
      });
  }
  const inYear = found.filter(day => day.date.startsWith(`${year}-`)).sort((x, y) => x.date.localeCompare(y.date));
  if (cache.size > 2000) cache.clear();
  cache.set(key, inYear);
  return inYear;
}

/** The rule's reading of one civil date, if it falls on that date. */
export function bookDayOn(rule: BookRule, civilDate: string, location: LocationInput): BookDay | undefined {
  return bookDays(rule, Number(civilDate.slice(0, 4)), location).find(day => day.date === civilDate);
}
