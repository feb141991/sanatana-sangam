/**
 * Review-only Gaudiya policy from the Gaudiya Vedanta Publications calendar,
 * printed pp. 9–12. Supply boundaries from the source convention. Its
 * sunrise differs from our current production sunrise. This module never
 * supplies a published occurrence or a user's fasting recommendation.
 */
export const EKADASHI_REVIEW_SOURCE =
  'https://www.purebhakti.com/resources/ebooks-magazines/bhagavat-patrika/calendars/562-2026-27-vaisnava-calendar-english-vrindavan/file';

type Day = {
  sunriseTithi: number;
  arunodayaTithi: number;
};
type Mahadvadashi =
  | 'unmilani' | 'vyanjuli' | 'trisprsa' | 'paksa_vardhini'
  | 'jaya' | 'vijaya' | 'jayanti' | 'papa_nasani';

const stellarCases: Record<string, Mahadvadashi> = {
  punarvasu: 'jaya',
  shravana: 'vijaya',
  rohini: 'jayanti',
  pushya: 'papa_nasani',
};

export function reviewMahadvadashi(input: {
  previous: Day;
  current: Day;
  next: Day;
  nextPakshaEndSpansTwoSunrises: boolean;
  /** Nakshatras already verified to overlap the bright Dvadashi interval. */
  brightDvadashiNakshatras: readonly string[];
}): { status: 'needs_review'; candidates: Mahadvadashi[] } {
  const { previous, current, next } = input;
  const candidates: Mahadvadashi[] = [];
  const tithi = current.sunriseTithi;
  if (tithi === 11 || tithi === 26) {
    if (previous.sunriseTithi === tithi) candidates.push('unmilani');
    if (next.sunriseTithi === tithi + 2) candidates.push('trisprsa');
  }
  if ((tithi === 12 || tithi === 27) && previous.sunriseTithi !== tithi) {
    if (previous.sunriseTithi === tithi - 1 &&
        previous.arunodayaTithi === tithi - 1 &&
        next.sunriseTithi === tithi) candidates.push('vyanjuli');
    if (input.nextPakshaEndSpansTwoSunrises) candidates.push('paksa_vardhini');
    if (tithi === 12) {
      for (const key of input.brightDvadashiNakshatras) {
        if (Object.hasOwn(stellarCases, key)) candidates.push(stellarCases[key]);
      }
    }
  }
  return { status: 'needs_review', candidates: [...new Set(candidates)] };
}

/** UTC epoch milliseconds. The supplied interval must belong to the selected fast. */
export function reviewParana(input: {
  fast: 'ekadashi' | Mahadvadashi;
  sunrise: number;
  dvadashi: { start: number; end: number };
}): { status: 'needs_review'; window: { start: number; end: number } | null } {
  const { fast, sunrise, dvadashi } = input;
  // The ordinary and Vyanjuli rules have explicit Dvadashi bounds in this
  // source. The other categories require a separate reviewed timing policy.
  if (fast !== 'ekadashi' && fast !== 'vyanjuli') {
    return { status: 'needs_review', window: null };
  }
  const { start, end } = dvadashi;
  if (![sunrise, start, end].every(Number.isFinite) || start >= end) {
    return { status: 'needs_review', window: null };
  }
  const earliest = fast === 'ekadashi' ? start + (end - start) / 4 : start;
  const lowerBound = Math.max(sunrise, earliest);
  return {
    status: 'needs_review',
    window: lowerBound < end ? { start: lowerBound, end } : null,
  };
}
