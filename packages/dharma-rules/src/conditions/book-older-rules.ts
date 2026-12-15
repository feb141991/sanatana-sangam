/**
 * Day rules for observances the app already dated by its own older logic, now read from Dharmasindhu
 * (added 2026-12-15, "update the rules" from the plan): Gudi Padwa and Ugadi, Narasimha Jayanti, Raksha Bandhan,
 * Anant Chaturdashi, Durga Ashtami (Maha Ashtami) and Karva Chauth. Hartalika Teej needs no rule of its own: it
 * takes the later day, which is the existing `later_sunrise` rule.
 *
 * Same ground rules as book-days.ts: these are readings of Dharmasindhu, none is checked by a pandit, and where
 * the text gives no figure the day is marked provisional and the comment says so.
 * docs/content-reviews/book-older-rules-2026-12.md lists every rule with its source and what it changes.
 *
 * This module and book-days.ts import from each other. Nothing here may read an import from book-days.ts while
 * the module is still loading.
 */
import { findNextMoonrise } from '../../../panchang-engine/src/core/moon-rise-set.js';
import { addDays, elongation, following, holds, last, wrap180 } from './book-days.js';
import type { OccasionRule } from './book-occasions.js';
import type { BookRuleId } from './types.js';

/**
 * Gudi Padwa and Ugadi: "the Pratipada at sunrise is taken; if it is at both sunrises, or at neither, the earlier".
 * (Tithinirnaya, Chaitra Shukla Pratipada.) The app used to take the day after when no sunrise had it.
 */
const sunriseFirst: OccasionRule = (t, p) => {
  const atSun = p.atSunrise(t);
  if (atSun.length) {
    return { date: atSun[0], note: atSun.length > 1 ? 'Pratipada at both sunrises: the earlier' : 'Pratipada at sunrise' };
  }
  return { date: p.days(t)[0], note: 'Pratipada at neither sunrise: the earlier day' };
};

/**
 * Narasimha Jayanti: Chaturdashi at sunset; "if it is at both sunsets, or at neither, the later".
 * The app used to test most of the late afternoon instead of the moment of sunset.
 */
const sunsetSecond: OccasionRule = (t, p) => {
  const days = p.days(t);
  const hit = days.filter(d => holds(t, p.sunset(d)));
  if (hit.length === 1) return { date: hit[0], note: 'Chaturdashi at sunset' };
  return {
    date: last(hit.length ? hit : days),
    note: hit.length ? 'Chaturdashi at both sunsets: the later' : 'Chaturdashi at neither sunset: the later',
  };
};

/**
 * Anant Chaturdashi: Chaturdashi lasting three muhurtas from sunrise is the main view; failing that, two (the
 * second choice); under two, the day before. At both sunrises the earlier, since it holds the tithi whole.
 * The text names no case where no sunrise has Chaturdashi: the day it falls in, marked provisional.
 */
const anantChaturdashi: OccasionRule = (t, p) => {
  const atSun = p.atSunrise(t);
  if (!atSun.length) {
    return { date: p.days(t)[0], note: 'Chaturdashi at no sunrise: the day it falls in (the text names no such case)', provisional: true };
  }
  if (atSun.length > 1) return { date: atSun[0], note: 'Chaturdashi at both sunrises: the earlier, which holds it whole' };
  const d = atSun[0];
  const after = t.end - p.sunrise(d);
  if (after >= 3 * p.muhurta(d)) return { date: d, note: 'three muhurtas after sunrise' };
  if (after >= 2 * p.muhurta(d)) return { date: d, note: 'two muhurtas after sunrise (the second choice)' };
  return { date: addDays(d, -1), note: 'under two muhurtas after sunrise: the day before' };
};

/**
 * Maha Ashtami (Mahashtami-nirnaya). The Ashtami at sunrise that is joined with Navami, even by one ghati, is
 * taken. An Ashtami joined with Saptami is rejected, with two exceptions that take the earlier, Saptami-joined
 * day: when the later day has no Ashtami at sunrise or under a ghati of it, and when Navami is lost (it reaches
 * no sunrise) so that the Navami-joined day would not stand. When Ashtami fills the earlier day, the text rejects
 * the Navami-joined later day if it holds Ashtami only for a muhurta "and so on"; it gives no figure, so three
 * muhurtas is used and the day is marked provisional.
 */
const durgaAshtami: OccasionRule = (t, p) => {
  const days = p.days(t);
  const atSun = p.atSunrise(t);
  const first = days[0];
  // The first day, when its sunrise still has Saptami and Ashtami begins later in it.
  const saptamiDay = t.start > p.sunrise(first) ? first : null;
  if (!atSun.length) return { date: first, note: 'Ashtami at no sunrise: the day it falls in' };
  const earlier = atSun[0];
  if (saptamiDay && t.end - p.sunrise(earlier) < p.ghati(earlier)) {
    return { date: saptamiDay, note: 'under a ghati of Ashtami at the next sunrise: the earlier, Saptami-joined day' };
  }
  if (atSun.length > 1) {
    const later = last(atSun);
    return t.end - p.sunrise(later) <= 3 * p.muhurta(later)
      ? { date: earlier, note: 'Ashtami fills the first day and only a short part of the second: the first', provisional: true }
      : { date: later, note: 'Ashtami at both sunrises and over three muhurtas on the second: the Navami-joined day', provisional: true };
  }
  const navami = following(p, t, 9);
  if (saptamiDay && navami && !p.atSunrise(navami).length) {
    return { date: saptamiDay, note: 'Navami is lost: the Saptami-joined Ashtami' };
  }
  return { date: earlier, note: 'Ashtami at sunrise, Navami joining it' };
};

/**
 * Raksha Bandhan (Dharmasindhu: Bhadra-free Purnima that holds more than three muhurtas at sunrise is done in the
 * afternoon (aparahna) or at dusk (pradosha); if it holds fewer than three muhurtas at sunrise, the day before, at
 * a Bhadra-free dusk or later). Bhadra is the first half of Purnima (the 174-degree mark of the Moon's elongation,
 * as in Holika Dahan). A day counts as Bhadra-free when Bhadra ended before its sunrise, or when the part of
 * Purnima after Bhadra reaches that day's aparahna or pradosha. Where Purnima ends before aparahna the ritual is
 * done in the morning, after Bhadra: the text names no other time for it. The day before is taken when the
 * sunrise day fails; no Bhadra-free time on that day is checked, because the text names no further fallback.
 */
const rakshaBandhan: OccasionRule = (t, p) => {
  let lo = t.start;
  let hi = t.end;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    if (wrap180(elongation(mid) - 174) < 0) lo = mid;
    else hi = mid;
  }
  const bhadraEnd = Math.max(t.start, hi);
  const clearOfBhadra = (d: string) =>
    bhadraEnd <= p.sunrise(d)
    || [p.day(d, 0.6, 0.8), p.night(d, 0, 3 / 15)].some(window => Math.min(t.end, window[1]) > Math.max(bhadraEnd, window[0]));
  const atSun = p.atSunrise(t);
  const day = atSun.filter(d => t.end - p.sunrise(d) > 3 * p.muhurta(d)).find(clearOfBhadra);
  if (day) return { date: day, note: 'Purnima over three muhurtas after sunrise and clear of Bhadra' };
  return {
    date: atSun.length ? addDays(atSun[0], -1) : p.days(t)[0],
    note: 'not over three muhurtas after sunrise, or only in Bhadra: the day before',
  };
};

/**
 * Karva Chauth: Chaturthi at moonrise, and "if it is on both days, or on neither, as for Sankashti": at both
 * moonrises the earlier (the one joined with Tritiya), at neither the later. The app gave no date in those two
 * cases (London 2026 and 2035).
 */
const moonriseTithi: OccasionRule = (t, p) => {
  const days = p.days(t);
  const hit = days.filter(d => {
    const rise = findNextMoonrise(new Date(p.sunset(d)), p.location.lat, p.location.lon)?.getTime();
    return rise !== undefined && rise < p.sunrise(addDays(d, 1)) && holds(t, rise);
  });
  if (hit.length === 1) return { date: hit[0], note: 'Chaturthi at moonrise' };
  if (hit.length > 1) return { date: hit[0], note: 'Chaturthi at both moonrises: the earlier, joined with Tritiya' };
  return { date: last(days), note: 'Chaturthi at neither moonrise: the later' };
};

export const OLDER_RULES: Partial<Record<BookRuleId, OccasionRule>> = {
  sunrise_first: sunriseFirst,
  sunset_second: sunsetSecond,
  anant_chaturdashi: anantChaturdashi,
  durga_ashtami: durgaAshtami,
  raksha_bandhan: rakshaBandhan,
  moonrise_tithi: moonriseTithi,
};
