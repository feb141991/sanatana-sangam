/**
 * Day rules for the occasions the books teach that the app did not date (added
 * 2026-12-15 at the founder's request). Same ground rules as book-days.ts: these
 * are readings of Dharmasindhu unless a comment names another book, none is yet
 * checked by a pandit, and where a text is silent the result is marked
 * provisional or no date is given. docs/content-reviews/book-occasions-2026-12.md
 * lists every rule with its source.
 *
 * This module and book-days.ts import from each other. Nothing here may read an
 * import from book-days.ts while the module is still loading.
 */
import * as Astronomy from 'astronomy-engine';
import { computeAstronomy } from '../../../panchang-engine/src/index.js';
import {
  addDays,
  ekadashiSmarta,
  following,
  last,
  overlap,
  sarvaPitru,
  starIn,
  wrap180,
} from './book-days.js';
import type { BookDay, Place, Span, Tithi } from './book-days.js';
import type { BookRule, BookRuleId, BookWindow } from './types.js';

export type OccasionRule = (t: Tithi, p: Place, rule: BookRule) => BookDay | null;
export type YearRule = (year: number, p: Place, rule: BookRule) => BookDay[];

const MINUTE = 60_000;
const STAR = 40 / 3;
const star = (index: number): Span => [index * STAR, (index + 1) * STAR];
const quarter = (index: number): Span => [index * (STAR / 4), (index + 1) * (STAR / 4)];
const ROHINI = star(3);
const PUNARVASU = star(6);
const PUSHYA = star(7);
const HASTA = star(12);
const MULA = star(18);
const PURVASHADHA = star(19);
const UTTARASHADHA = star(20);
const SHRAVANA = star(21);
const SHATABHISHA = star(23);

const astro = (t: number) => computeAstronomy(new Date(t));
const yogaAt = (t: number) => {
  const a = astro(t);
  return Math.floor(((a.sunSidereal + a.moonSidereal) % 360) / STAR) + 1;
};
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

const daytime = (p: Place, d: string): Span => [p.sunrise(d), p.sunset(d)];
/** The part of a span that falls inside the tithi (empty spans come back reversed). */
const within = (t: Tithi, w: Span): Span => [Math.max(t.start, w[0]), Math.min(t.end, w[1])];
const anyIn = (w: Span, test: (t: number) => boolean) => {
  for (let x = w[0]; x <= w[1]; x += 10 * MINUTE) if (test(x)) return true;
  return false;
};
/** Days whose daytime the tithi touches; every day it touches if it touches no daytime. */
function daytimeDays(t: Tithi, p: Place): string[] {
  const hit = p.days(t).filter(d => overlap(t, daytime(p, d)) > 0);
  return hit.length ? hit : p.days(t);
}
/** The sunrise-to-sunrise day holding an instant. */
function dayOf(p: Place, instant: number): string {
  let d = p.civil(instant);
  if (instant < p.sunrise(d)) d = addDays(d, -1);
  if (instant >= p.sunrise(addDays(d, 1))) d = addDays(d, 1);
  return d;
}
const beginsOn = (t: Tithi, p: Place) =>
  p.days(t).find(d => p.sunrise(d) <= t.start && t.start < p.sunrise(addDays(d, 1))) ?? p.days(t)[0];
/** The tithi numbered `n` that ended last before `t` began. */
function preceding(p: Place, t: Tithi, n: number): Tithi | undefined {
  for (let i = p.tithis.length - 1; i >= 0; i -= 1) {
    const x = p.tithis[i];
    if (x.n === n && x.end <= t.start + 1000) return x;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Rules that name a part of the day
// ---------------------------------------------------------------------------

function windowFor(p: Place, name: BookWindow, d: string): Span {
  switch (name) {
    case 'forenoon': return p.day(d, 0, 0.5);
    case 'midday': return p.day(d, 0.4, 0.6);
    case 'afternoon': return p.day(d, 0.6, 0.8);
    case 'evening': return p.day(d, 0.8, 1);
    case 'pradosha': return p.night(d, 0, 3 / 15);
    case 'arunodaya': return [p.sunrise(d) - 96 * MINUTE, p.sunrise(d)];
    case 'first_watch': return p.night(d, 0, 0.25);
    case 'nishitha': return p.night(d, 7 / 15, 8 / 15);
  }
}

/** The day whose named part has the tithi; `both` and `neither` say what the book does otherwise. */
const tithiWindow: OccasionRule = (t, p, rule) => {
  const window = rule.window as BookWindow;
  const all = p.days(t);
  // The dawn that precedes a date belongs to the previous sunrise-to-sunrise day.
  const candidates = window === 'arunodaya' ? [...all, addDays(last(all), 1)] : all;
  const hit = candidates.filter(d => overlap(t, windowFor(p, window, d)) > 0);
  if (hit.length === 1) return { date: hit[0], note: `the tithi is there at ${window} on this day` };
  if (hit.length > 1) {
    return {
      date: rule.both === 'later' ? last(hit) : hit[0],
      note: `there at ${window} on both days: the ${rule.both ?? 'earlier'}`,
      ...(rule.tieSilent ? { provisional: true } : {}),
    };
  }
  if (rule.neither === 'none' || rule.neither === undefined) return null;
  const days = daytimeDays(t, p);
  return { date: rule.neither === 'later' ? last(days) : days[0], note: `there at ${window} on neither day: the ${rule.neither}` };
};

/** The earlier day only if the tithi has over two muhurtas before sunset there and ends before the next sunset. */
const purvaViddha: OccasionRule = (t, p) => {
  const begins = beginsOn(t, p);
  const next = addDays(begins, 1);
  if (t.end <= p.sunrise(next)) return { date: begins, note: 'the tithi lies within one day' };
  const before = t.start < p.sunset(begins) ? (p.sunset(begins) - Math.max(t.start, p.sunrise(begins))) / p.muhurta(begins) : 0;
  return before > 2 && t.end <= p.sunset(next)
    ? { date: begins, note: 'over two muhurtas before sunset on the first day' }
    : { date: next, note: 'the later day' };
};

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
  'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];
/** The name of tithi 1 to 30 (1 to 15 bright fortnight, 16 to 30 dark). */
function tithiNameOf(n: number): string {
  const k = ((n - 1) % 15) + 1;
  return k === 15 ? (n <= 15 ? 'Purnima' : 'Amavasya') : TITHI_NAMES[k - 1];
}

/**
 * The afternoon rule of the new-moon shraddha, used for every tithi of the dark fortnight of the ancestors. The
 * day is the one `sarvaPitru` picks; only its reason is renamed, because that function writes "Amavasya" and
 * these rules date other tithis (a reason saying Amavasya on an Ashtami shraddha would be shown to people).
 */
const shraddha: OccasionRule = (t, p) => {
  const day = sarvaPitru(t, p);
  return day ? { ...day, note: day.note.replace('Amavasya', tithiNameOf(t.n)) } : day;
};

/** The day the Ekadashi fast is broken (Damanotsava and Vishnu's Pavitraropana, on Dvadashi). */
const ekadashiParana: OccasionRule = (t, p) => ({
  date: addDays(ekadashiSmarta(t, p).date, 1),
  note: 'the day the Ekadashi fast is broken',
});

const firstDaytime: OccasionRule = (t, p) => ({ date: daytimeDays(t, p)[0], note: 'the earlier day that has the tithi' });

/** Akshaya Tritiya: the forenoon; on two forenoons the later if it holds over three muhurtas, else the earlier. */
const akshayaTritiya: OccasionRule = (t, p) => {
  const hit = p.days(t).filter(d => overlap(t, p.day(d, 0, 0.5)) > 0);
  if (hit.length === 0) return { date: p.days(t)[0], note: 'no forenoon has Tritiya: the day it falls in' };
  if (hit.length === 1) return { date: hit[0], note: 'the forenoon has Tritiya' };
  const later = hit[1];
  return t.end - p.sunrise(later) > 3 * p.muhurta(later)
    ? { date: later, note: 'two forenoons, over three muhurtas on the later' }
    : { date: hit[0], note: 'two forenoons, under three muhurtas on the later: the earlier' };
};

/**
 * Vat Savitri, both forms: the Chaturdashi-joined day if the tithi has over three muhurtas before sunset there,
 * else the later (Dharmasindhu for Purnima; Nirnayasindhu says the same ruling covers Amavasya).
 */
const savitri: OccasionRule = (t, p) => {
  const begins = beginsOn(t, p);
  const before = p.sunset(begins) - Math.max(t.start, p.sunrise(begins));
  return before > 3 * p.muhurta(begins)
    ? { date: begins, note: 'over three muhurtas before sunset on the day the tithi begins' }
    : { date: addDays(begins, 1), note: 'under three muhurtas before sunset: the later day' };
};

/**
 * Guru Purnima: the Purnima that reaches the third muhurta after sunrise, else the Chaturdashi-joined day
 * (the Ashadha passage on Vyasa puja, read with the full-moon section's line for the same rite).
 */
const vyasaPurnima: OccasionRule = (t, p) => {
  const qualifying = p.atSunrise(t).filter(d => t.end - p.sunrise(d) > 2 * p.muhurta(d));
  if (qualifying.length) {
    const date = last(qualifying);
    const full = t.end - p.sunrise(date) >= 3 * p.muhurta(date);
    return { date, note: 'Purnima reaches the third muhurta after sunrise', ...(full ? {} : { provisional: true }) };
  }
  return { date: beginsOn(t, p), note: 'no sunrise holds it that long: the Chaturdashi-joined day' };
};

/** Nag Panchami: the sunrise day with three muhurtas of Panchami, with the book's cases when it is shorter. */
const nagaPanchami: OccasionRule = (t, p) => {
  const later = last(p.atSunrise(t));
  if (!later) return { date: beginsOn(t, p), note: 'Panchami reaches no sunrise: the day it falls in' };
  const held = (t.end - p.sunrise(later)) / p.muhurta(later);
  if (held >= 3) return { date: later, note: 'three muhurtas of Panchami after sunrise' };
  const earlier = addDays(later, -1);
  const chaturthi = (t.start - p.sunrise(earlier)) / p.muhurta(earlier);
  if (chaturthi < 3) return { date: earlier, note: 'short on the later day and under three muhurtas of Chaturthi on the earlier' };
  if (held >= 2) return { date: later, note: 'Chaturthi over three muhurtas on the earlier day: two muhurtas are enough' };
  return { date: earlier, note: 'under two muhurtas on the later day', ...(held >= 1 ? { provisional: true } : {}) };
};

/** Rath Yatra: Ashadha Shukla Dvitiya with Pushya, else the tithi alone (Dharmasindhu; Nirnayasindhu agrees). */
const rathYatra: OccasionRule = (t, p) => {
  const days = daytimeDays(t, p);
  const pushya = days.filter(d => starIn(daytime(p, d), PUSHYA));
  if (pushya.length > 1) return { date: pushya[0], note: 'two days have Dvitiya and Pushya: the text is silent', provisional: true };
  return {
    date: pushya[0] ?? p.atSunrise(t)[0] ?? days[0],
    note: pushya.length ? 'Dvitiya with Pushya' : 'no Pushya: the tithi alone',
  };
};

/** Vamana Jayanti: midday Dvadashi with Shravana. Without the star the text has further cases, left open here. */
const vamana: OccasionRule = (t, p) => {
  const days = daytimeDays(t, p);
  const midday = days.filter(d => overlap(t, p.day(d, 0.4, 0.6)) > 0);
  const withStar = midday.filter(d => starIn(within(t, p.day(d, 0.4, 0.6)), SHRAVANA));
  if (withStar.length) return { date: withStar[0], note: 'midday Dvadashi with Shravana' };
  return { date: midday[0] ?? days[0], note: 'no Shravana at midday', provisional: true };
};

/** Ganga Dashahara: the forenoon holding more of the yogas the book lists. */
const gangaDashahara: OccasionRule = (t, p) => {
  const score = (d: string) => {
    const w = p.day(d, 0, 0.5);
    if (overlap(t, w) <= 0) return -1;
    const inside = within(t, w);
    const wednesday = weekday(d) === 3;
    const nakIn = (span: Span, range: Span) => starIn(range, span);
    return [
      wednesday,
      nakIn(HASTA, inside),
      anyIn(inside, x => yogaAt(x) === 17),
      anyIn(inside, x => { const e = ((astro(x).elongation % 360) + 360) % 360; return e >= 114 && e < 120; }),
      wednesday && nakIn(HASTA, w),
      nakIn([150, 180], inside),
      anyIn(w, x => { const s = astro(x).sunSidereal; return s >= 30 && s < 60; }),
    ].filter(Boolean).length;
  };
  const scored = daytimeDays(t, p).map(d => ({ d, s: score(d) }));
  const best = Math.max(...scored.map(x => x.s));
  const top = scored.filter(x => x.s === best);
  return { date: top[0].d, note: 'the forenoon with most of the listed yogas', ...(top.length > 1 ? { provisional: true } : {}) };
};

/** Champa Shashthi: the day with more of Sunday or Tuesday, Shatabhisha and Vaidhriti; with none, the later. */
const champaShashthi: OccasionRule = (t, p) => {
  const all = daytimeDays(t, p);
  const long = all.filter(d => overlap(t, daytime(p, d)) >= 3 * p.muhurta(d));
  const days = long.length ? long : all;
  const score = (d: string) => {
    const inside = within(t, daytime(p, d));
    return [weekday(d) === 0 || weekday(d) === 2, starIn(inside, SHATABHISHA), anyIn(inside, x => yogaAt(x) === 27)].filter(Boolean).length;
  };
  const scored = days.map(d => ({ d, s: score(d) }));
  const best = Math.max(...scored.map(x => x.s));
  if (best === 0) return { date: last(days), note: 'none of the yogas: the later day' };
  const top = scored.filter(x => x.s === best);
  return { date: top[0].d, note: 'the day with more of the yogas', ...(top.length > 1 ? { provisional: true } : {}) };
};

/** Surya Shashthi: the day on which Saptami also holds part of the daytime; the book gives no other day. */
const suryaShashthi: OccasionRule = (t, p) => {
  const saptami = following(p, t, t.n + 1);
  const hit = daytimeDays(t, p).filter(d => !!saptami && overlap(saptami, daytime(p, d)) > 0);
  return hit.length ? { date: hit[0], note: 'Shashthi joined with Saptami' } : null;
};

/** Patrika puja: Saptami for over a muhurta of the daytime, else the earlier day. */
const patrika: OccasionRule = (t, p) => {
  const days = daytimeDays(t, p);
  const long = days.filter(d => overlap(t, daytime(p, d)) > p.muhurta(d));
  return { date: long[0] ?? days[0], note: 'Saptami in the day' };
};

/** Bhishma Panchaka, first day: five days ending on the Purnima at sunrise. */
const bhishmaPanchaka: OccasionRule = (t, p) => {
  const purnima = p.atSunrise(t)[0] ?? p.days(t)[0];
  const ekadashi = preceding(p, t, 11);
  if (!ekadashi) return null;
  const fast = ekadashiSmarta(ekadashi, p).date;
  const span = Math.round((Date.parse(purnima) - Date.parse(fast)) / 86_400_000) + 1;
  return { date: span <= 5 ? addDays(purnima, -4) : fast, note: 'the first of the five days' };
};

/** Shravana Dvadashi: Dvadashi with the Shravana star, or the Ekadashi that has the star when Dvadashi has none. */
const shravanaDvadashi: OccasionRule = (t, p) => {
  const window = (d: string): Span => [p.sunrise(d), p.night(d, 0, 0.25)[1]];
  const ekadashi = preceding(p, t, 11);
  const days = p.days(t).filter(d => overlap(t, window(d)) > 0);
  const hit = days.filter(d => starIn(within(t, window(d)), SHRAVANA));
  if (hit.length === 0) {
    const onEkadashi = ekadashi ? p.days(ekadashi).filter(d => starIn(within(ekadashi, window(d)), SHRAVANA)) : [];
    return onEkadashi.length ? { date: onEkadashi[0], note: 'the Ekadashi with Shravana' } : null;
  }
  if (hit.length === 1) return { date: hit[0], note: 'Dvadashi with Shravana' };
  const [a, b] = hit;
  const triple = !!ekadashi && overlap(ekadashi, [p.sunrise(a), p.sunrise(addDays(a, 1))]) > 0;
  const atSunrise = (d: string) => starIn([p.sunrise(d), p.sunrise(d)], SHRAVANA) && p.atSunrise(t).includes(d);
  return { date: triple || (atSunrise(a) && atSunrise(b)) ? a : b, note: 'two days with Shravana' };
};

/** Kapila Shashthi: only when Tuesday, Rohini and Vyatipata meet the dark Shashthi by day. */
const kapilaShashthi: OccasionRule = (t, p) => {
  const hit = daytimeDays(t, p).find(d => {
    const inside = within(t, daytime(p, d));
    return weekday(d) === 2 && starIn(inside, ROHINI) && anyIn(inside, x => yogaAt(x) === 17);
  });
  return hit ? { date: hit, note: 'all three meet' } : null;
};

// ---------------------------------------------------------------------------
// Star spans in a bright fortnight (Saraswati puja, Upakarma)
// ---------------------------------------------------------------------------

/** When the Moon is inside `range`, between two instants. */
function starSpans(range: Span, from: number, to: number): Span[] {
  const inside = (t: number) => { const m = astro(t).moonSidereal; return m >= range[0] && m < range[1]; };
  const edge = (lo: number, hi: number, entering: boolean) => {
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      if (inside(mid) === entering) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  const spans: Span[] = [];
  let was = inside(from);
  let start = from;
  let previous = from;
  for (let t = from + 20 * MINUTE; t <= to; t += 20 * MINUTE) {
    const is = inside(t);
    if (is && !was) start = edge(previous, t, true);
    if (!is && was) spans.push([start, edge(previous, t, false)]);
    was = is;
    previous = t;
  }
  if (was) spans.push([start, to]);
  return spans;
}
const spanDays = (p: Place, w: Span) => {
  const out: string[] = [];
  for (let d = dayOf(p, w[0]); d <= dayOf(p, w[1]); d = addDays(d, 1)) out.push(d);
  return out;
};
const inDaytime = (p: Place, w: Span, d: string) => Math.max(0, Math.min(w[1], p.sunset(d)) - Math.max(w[0], p.sunrise(d)));

/** The four days of the Saraswati puja, found from the first tithi of Ashwin's bright fortnight. */
const saraswati: OccasionRule = (t, p, rule) => {
  const purnima = following(p, t, 15);
  if (!purnima) return null;
  const from = t.start;
  const to = purnima.end;
  if (rule.step === 'avahan') {
    const first = starSpans([MULA[0], MULA[0] + STAR / 4], from, to)[0];
    if (!first) return null;
    const long = spanDays(p, first).find(d => inDaytime(p, first, d) >= 3 * p.muhurta(d));
    if (long) return { date: long, note: 'the first quarter of Mula holds three muhurtas of the day' };
    const after = addDays(dayOf(p, first[1]), 1);
    const whole = starSpans(MULA, from, to)[0];
    const stillMula = !!whole && inDaytime(p, whole, after) > 0;
    return { date: stillMula ? after : dayOf(p, first[1]), note: 'under three muhurtas: the following day that still has Mula' };
  }
  if (rule.step === 'visarjan') {
    const first = starSpans([SHRAVANA[0], SHRAVANA[0] + STAR / 4], from, to + 3 * 86_400_000)[0];
    if (!first) return null;
    for (let d = dayOf(p, first[0]); d <= addDays(dayOf(p, first[1]), 1); d = addDays(d, 1)) {
      const w: Span = [p.sunrise(d), p.night(d, 0, 0.25)[1]];
      if (Math.min(first[1], w[1]) - Math.max(first[0], w[0]) > 0) return { date: d, note: 'the first quarter of Shravana' };
    }
    return null;
  }
  const range = rule.step === 'puja' ? PURVASHADHA : UTTARASHADHA;
  const whole = starSpans(range, from, to + 2 * 86_400_000)[0];
  if (!whole) return null;
  const best = spanDays(p, whole).map(d => ({ d, o: inDaytime(p, whole, d) / p.muhurta(d) })).sort((a, b) => b.o - a.o)[0];
  return { date: best.d, note: 'the day holding most of the star' };
};

/** A visible (umbral) lunar eclipse, or a change of the Sun's sign, between the midnights around a date. */
function spoiled(p: Place, date: string): boolean {
  const from = p.night(addDays(date, -1), 0.5, 0.5)[0];
  const to = p.night(date, 0.5, 0.5)[0];
  if (Math.floor(astro(from).sunSidereal / 30) !== Math.floor(astro(to).sunSidereal / 30)) return true;
  return lunarEclipses(p, from - 86_400_000, to + 86_400_000).some(e => e.end > from && e.begin < to);
}

/** Rigveda Upakarma: the Shravana star in the bright half of Shravana. */
const upakarmaRig: OccasionRule = (t, p) => {
  const purnima = following(p, t, 15);
  if (!purnima) return null;
  const span = starSpans(SHRAVANA, t.start, purnima.end + 2 * 86_400_000).find(w => w[1] > t.start + 3 * 86_400_000);
  if (!span) return null;
  const days = spanDays(p, span).filter(d => inDaytime(p, span, d) > 0);
  let date: string | undefined = days[0];
  if (days.length >= 2) {
    const [a, b] = days;
    const atFirst = span[0] <= p.sunrise(a) && p.sunrise(a) < span[1];
    if (atFirst && span[1] > p.sunrise(b)) date = a;
    else if (span[1] - p.sunrise(b) >= 2 * p.muhurta(b)) date = b;
    else {
      // Shravana too short on both days: Panchami over three muhurtas after sunrise instead.
      const panchami = following(p, t, 5);
      date = panchami
        ? p.days(panchami).find(d => overlap(panchami, [p.sunrise(d), p.sunrise(d) + 3 * p.muhurta(d)]) > 0)
        : undefined;
    }
  }
  // The text rules a spoiled day out, and what replaces it depends on the person's branch: give no date.
  if (!date || spoiled(p, date)) return null;
  return { date, note: 'the Shravana-star day' };
};

/** Yajurveda Upakarma: Shravana Purnima. Where the branches differ, the day of the other Yajurvedis. */
const upakarmaYajur: OccasionRule = (t, p) => {
  const [first, second] = p.days(t);
  const atSun = p.atSunrise(t);
  let date = first;
  if (atSun.length >= 2) date = atSun[0];
  else if (second && t.end > p.sunrise(second)) {
    if ((t.end - p.sunrise(second)) / p.muhurta(second) >= 6) date = second;
  }
  return spoiled(p, date) ? null : { date, note: 'Shravana Purnima' };
};

// ---------------------------------------------------------------------------
// The eight Mahadvadashis (Hari Bhakti Vilasa)
// ---------------------------------------------------------------------------

const MAHADVADASHI_STAR: Record<string, Span> = {
  jaya: PUNARVASU,
  papanashini: PUSHYA,
  jayanti: ROHINI,
  vijaya: SHRAVANA,
};

const mahadvadashi: OccasionRule = (t, p, rule) => {
  const kind = rule.kind as string;
  if (kind === 'trisparsha') {
    // t is the Dvadashi: reaching no sunrise, it lies in a day that opens with Ekadashi and ends with Trayodashi.
    return p.atSunrise(t).length === 0 ? { date: p.days(t)[0], note: 'Ekadashi, Dvadashi and Trayodashi in one day' } : null;
  }
  if (kind === 'unmilani') {
    const dvadashi = following(p, t, t.n + 1);
    const atSun = p.atSunrise(t);
    return atSun.length >= 2 && !!dvadashi && p.atSunrise(dvadashi).length < 2
      ? { date: atSun[1], note: 'Ekadashi at two sunrises' }
      : null;
  }
  if (kind === 'vyanjuli') {
    const ekadashi = preceding(p, t, t.n - 1);
    const atSun = p.atSunrise(t);
    return atSun.length >= 2 && !!ekadashi && p.atSunrise(ekadashi).length < 2
      ? { date: atSun[0], note: 'Dvadashi at two sunrises' }
      : null;
  }
  if (kind === 'pakshavardhini') {
    if (p.atSunrise(t).length < 2) return null;
    const dvadashi = preceding(p, t, t.n - 3);
    return dvadashi ? { date: p.atSunrise(dvadashi)[0] ?? p.days(dvadashi)[0], note: 'the fortnight ends on a doubled tithi' } : null;
  }
  // The four star days. Only the strictest reading is dated (star and Dvadashi both at sunrise), which every
  // reading of the text accepts; looser readings would add days.
  const hit = p.atSunrise(t).find(d => starIn([p.sunrise(d), p.sunrise(d)], MAHADVADASHI_STAR[kind]));
  return hit ? { date: hit, note: 'the star at sunrise on Dvadashi' } : null;
};

export const OCCASION_RULES: Partial<Record<BookRuleId, OccasionRule>> = {
  tithi_window: tithiWindow,
  purva_viddha: purvaViddha,
  shraddha,
  ekadashi_parana: ekadashiParana,
  first_daytime: firstDaytime,
  akshaya_tritiya: akshayaTritiya,
  savitri,
  vyasa_purnima: vyasaPurnima,
  naga_panchami: nagaPanchami,
  rath_yatra: rathYatra,
  vamana,
  ganga_dashahara: gangaDashahara,
  champa_shashthi: champaShashthi,
  surya_shashthi: suryaShashthi,
  patrika,
  bhishma_panchaka: bhishmaPanchaka,
  shravana_dvadashi: shravanaDvadashi,
  kapila_shashthi: kapilaShashthi,
  saraswati,
  upakarma_rig: upakarmaRig,
  upakarma_yajur: upakarmaYajur,
  mahadvadashi,
};

// ---------------------------------------------------------------------------
// Occasions fixed by the sky, not by a tithi
// ---------------------------------------------------------------------------

/**
 * The day of a Sankranti's auspicious time (Dharmasindhu). By day: that day. At night: the night rules,
 * with Karka to the earlier day and Makara to the later. Makara itself keeps its own rule in book-days.ts.
 */
const sankranti: YearRule = (year, p, rule) => {
  const rashi = rule.rashi as number;
  const target = rashi * 30;
  const offset = (t: number) => wrap180(astro(t).sunSidereal - target);
  const found: BookDay[] = [];
  let previous = Date.UTC(year - 1, 11, 25);
  for (let t = previous + 86_400_000; t <= Date.UTC(year + 1, 0, 5); t += 86_400_000) {
    if (offset(previous) < 0 && offset(t) >= 0) {
      let lo = previous;
      let hi = t;
      for (let i = 0; i < 32; i += 1) {
        const mid = (lo + hi) / 2;
        if (offset(mid) < 0) lo = mid;
        else hi = mid;
      }
      const d = dayOf(p, hi);
      if (hi < p.sunset(d)) found.push({ date: d, note: 'the Sun enters by day' });
      else {
        const next = p.sunrise(addDays(d, 1));
        const [midFrom, midTo] = p.night(d, 7 / 15, 8 / 15);
        const half = p.night(d, 0.5, 0.5)[0];
        if (rashi === 3) found.push({ date: hi > next - 3 * p.ghati(d) ? addDays(d, 1) : d, note: 'Karka at night' });
        else if (hi >= midFrom && hi <= midTo) found.push({ date: d, note: 'in the middle of the night: both half days; the first is given', provisional: true });
        else found.push({ date: hi < half ? d : addDays(d, 1), note: 'the Sun enters at night' });
      }
    }
    previous = t;
  }
  return found;
};

const observerFor = (p: Place) => new Astronomy.Observer(p.location.lat, p.location.lon, 0);

function altitude(p: Place, body: Astronomy.Body, instant: number): number {
  const date = new Date(instant);
  const observer = observerFor(p);
  const eq = Astronomy.Equator(body, date, observer, true, true);
  return Astronomy.Horizon(date, observer, eq.ra, eq.dec, 'normal').altitude;
}
function seen(p: Place, body: Astronomy.Body, begin: number, end: number): boolean {
  for (let t = begin; t <= end; t += MINUTE) if (altitude(p, body, t) > 0) return true;
  return false;
}

/** Umbral lunar eclipses seen from the place; the book counts an eclipse only while the eye can see it. */
function lunarEclipses(p: Place, from: number, to: number): { peak: number; begin: number; end: number }[] {
  const out: { peak: number; begin: number; end: number }[] = [];
  let e = Astronomy.SearchLunarEclipse(new Date(from));
  while (e.peak.date.getTime() < to) {
    const peak = e.peak.date.getTime();
    const half = e.sd_partial * MINUTE;
    if (half > 0 && seen(p, Astronomy.Body.Moon, peak - half, peak + half)) out.push({ peak, begin: peak - half, end: peak + half });
    e = Astronomy.NextLunarEclipse(e.peak);
  }
  return out;
}

const lunarEclipse: YearRule = (year, p) =>
  lunarEclipses(p, Date.UTC(year - 1, 11, 25), Date.UTC(year + 1, 0, 5))
    .map(e => ({ date: p.civil(e.peak), note: 'a lunar eclipse seen here' }));

const solarEclipse: YearRule = (year, p) => {
  const out: BookDay[] = [];
  const observer = observerFor(p);
  let e = Astronomy.SearchLocalSolarEclipse(new Date(Date.UTC(year - 1, 11, 25)), observer);
  while (e.peak.time.date.getTime() < Date.UTC(year + 1, 0, 5)) {
    if (seen(p, Astronomy.Body.Sun, e.partial_begin.time.date.getTime(), e.partial_end.time.date.getTime())) {
      out.push({ date: p.civil(e.peak.time.date.getTime()), note: 'a solar eclipse seen here' });
    }
    e = Astronomy.NextLocalSolarEclipse(e.peak.time, observer);
  }
  return out;
};

export const YEAR_RULES: Partial<Record<BookRuleId, YearRule>> = {
  sankranti,
  lunar_eclipse: lunarEclipse,
  solar_eclipse: solarEclipse,
};
