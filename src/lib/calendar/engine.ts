import { CANONICAL_RULES, evaluatorVariantToRuleQualifier, ObservanceRule } from './rules';
import { calculatePanchang, REFERENCE_LOCATION_UJJAIN } from '../panchang';
import { computeAstronomy, getLunarMonth, getSunriseForDateStr, resolveVedicDayForInstant, offsetCivilDateStr, findSankrantisBetween, assignSankrantiToCivilDay, PROFILE_RULE, MONTH_NAMES, nextMonthIndex, type LocationInput } from '@sangam/panchang-engine';
import { calculateOccurrencesWithEvaluator } from './materialize';
import { bookDays, evaluateCondition } from '@sangam/dharma-rules';
import { founderDate } from './founder-dates';
import { editionForDate, findMappedSidebarRow, mappedDateForEdition, regionalCalendarProvenanceFor, SGPC_EDITIONS, type RegionalCalendarDateResult } from './regional-calendar-provenance';

// Coordinates of Ujjain - traditional meridian for Hindu calendar calculations
export const UJJAIN_LAT = REFERENCE_LOCATION_UJJAIN.lat;
export const UJJAIN_LON = REFERENCE_LOCATION_UJJAIN.lon;

/**
 * Version flag for the calculation engine.
 *
 * BUMPED TO 2.0.0 — breaking [C] change (D1+D2, Tracker 3.7, Stage 2).
 * The corrected lunar month names (corrected_lunar_masa_name) are wired in.
 * Re-materialisation is required when USE_CORRECTED_MASA is flipped to true.
 * Stage 3 (the live switch) flips this flag default and triggers re-materialisation.
 */
// 2.2.0 (27 December 2026): Jain days linked to the Hindu calendar, Tibetan, Chinese and Thai days from published dates.
export const RULE_ENGINE_VERSION = '2.2.0';

/**
 * D1+D2 (Tracker 3.7) — Corrected lunar month path.
 *
 * FLIPPED TRUE 2026-08-17 — Stage 3 live switch. Decided directly by the
 * founder after reviewing docs/MASA_CORRECTION_DIFF_REPORT.md's full diff
 * (33/3/10 shifted dates across 2026-2028) with the real coverage numbers in
 * hand: 19 of 67 sourced golden_fixtures rows are human-approved, only
 * north_indian_purnimanta is council-ratified among 13 calendar_profiles,
 * ~60 of 69 masa-sensitive rules still have zero human-approved validation.
 * Sourcing and admin approval continue in parallel post-flip, not blocking
 * on full coverage first -- see docs/CALENDAR_ENGINE_ASSESSMENT.md 2.6/2.7.
 *
 * calculateObservancesForYear's dispatch is NOT a clean binary switch here:
 * pradosh-vrat/purnima-vrat/amavasya-vrat stay on the legacy path even with
 * this flag true (see LEGACY_ONLY_PENDING_MUHURTA_EVALUATOR below) --
 * they're recurring rules with 11-23 real candidate days per year and no
 * per-occurrence day-selection logic yet, genuinely still needing
 * USE_CONDITION_EVALUATOR, not just the masa correction.
 *
 * When false (legacy):
 *   - precomputePanchangForYear runs exactly as before (masaIndex via sun sidereal + 11)
 *   - CANONICAL_RULES use lunar_masa_name (legacy, D1-calibrated)
 * When true (now, corrected):
 *   - precomputePanchangCorrectedForYear replaces masaName with getLunarMonth() amanta result
 *   - CANONICAL_RULES use corrected_lunar_masa_name and corrected_lunar_tithi_index
 *   - integrity.ts's default 'legacy' diagnostic preference is UNCHANGED here
 *     on purpose -- it diffs stored production dates against whatever
 *     actually wrote them, and re-materialisation against the new baseline
 *     is a separate, deliberate step, not an automatic consequence of this
 *     flag flipping.
 */
export const USE_CORRECTED_MASA: boolean = true;

/**
 * Gate integration behind USE_CONDITION_EVALUATOR.
 *
 * FLIPPED TRUE 2026-08-17, same session and same founder decision as
 * USE_CORRECTED_MASA. Routes materialize.ts's EVALUATOR_RULES-covered slugs
 * (maha-shivaratri, krishna-janmashtami, karva-chauth, sankashti-chaturthi,
 * pradosh-vrat, diwali, dhanteras) through real muhurta/prevalence window
 * evaluation instead of a naive first-candidate date. Ambiguous windows
 * (vrddhi tithi, zero or multiple qualified dates) route to
 * observance_review_queue instead of guessing -- confirmed via direct run:
 * pradosh-vrat resolved 24-26 of its ~26 yearly occurrences cleanly in
 * 2026/2027, the rest correctly queued for review, not silently wrong.
 *
 * Found and fixed before flipping: calculateOccurrencesWithEvaluator's
 * baseline independently re-derived USE_CORRECTED_MASA rather than calling
 * calculateObservancesForYearMasaGated, which meant purnima-vrat/
 * amavasya-vrat (not yet in EVALUATOR_RULES) would have silently lost their
 * legacy-fallback protection the moment this flag flipped -- regressing
 * from "safely held on legacy" to "raw corrected-engine first-candidate."
 * Both functions now share the one masa-gated dispatch.
 */
export const USE_CONDITION_EVALUATOR: boolean = true;


export interface CalculatedOccurrence {
  slug: string;
  /**
   * Stable per-rule identity — slug::variant_key (or slug::sampradaya as
   * fallback, or just slug for single-row rules). Derived by ruleIdentityKey().
   *
   * This is the internal key the engine uses to isolate same-slug variants in
   * its occurrence maps. Consumers that only need the public route slug should
   * read `.slug`. Consumers that need to distinguish variants (e.g. the
   * materialiser's batch-tracking) should read `.ruleKey`.
   */
  ruleKey: string;
  date: string; // YYYY-MM-DD
  year: number;
  /** True for recurring tithi vrats (many per definition per year). Lets the
   *  materialize layer key these by (definition, date) instead of (definition, year). */
  recurring?: boolean;
  /** Named lunar observances may have more than one distinct cycle per civil year. */
  occurrencePolicy?: 'per_lunar_cycle';
  instanceAnchor?: string;
}

export interface ObservanceCandidateDiagnostic {
  slug: string;
  /**
   * Stable per-rule identity. One diagnostic is emitted per rule row, not per
   * slug — two same-slug variants each produce their own diagnostic entry.
   */
  ruleKey: string;
  year: number;
  ruleFamily: ObservanceRule['rule_family'];
  candidateDates: string[];
  candidateCount: number;
  selectedDate: string | null;
  /** Complete selected instance dates; selectedDate remains a representative for older callers. */
  selectedDates?: string[];
  selectionPolicy: 'all_recurring' | 'per_lunar_cycle' | 'first_match' | 'last_match' | 'none';
  recurring: boolean;
  /** True when the engine computed dates but publication is withheld. */
  publicationWithheld: boolean;
  /** Why it was withheld, or null when it publishes normally. */
  withheldReason: 'derivability' | 'deferred' | 'disputed_year' | null;
}

/**
 * Formats a Date object to YYYY-MM-DD in UTC timezone to prevent local timezone shifts.
 */
function formatUtcDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const r = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${r}`;
}

/**
 * Checks if a given year is a leap year.
 */
function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Whether this observance may be published at all.
 *
 * A rule carrying a `derivability` other than `computed` is one we cannot
 * honestly date:
 *
 *   requires_tradition_profile — computable, but only under a calendar profile
 *     Shoonaya does not ship. Our amanta/purnimanta profiles are not
 *     authoritative for it, so a date derived from them is an India-derived
 *     substitute, not the observance's date.
 *
 *   externally_curated — not computable by ANY calendar, because the date is
 *     chosen by an institution rather than computed (Kathina: a month-long
 *     season within which each monastery picks its own day).
 *
 * In both cases publishing our computed value would assert something we cannot
 * stand behind. The definition stays in rules.json — with its sources and
 * reasoning — so it can be switched on the moment a real profile exists. It
 * simply produces no occurrence, which means no calendar entry and no
 * notification, because both are built from occurrences.
 */
/**
 * Whether this observance may be published FOR A GIVEN YEAR.
 *
 * `isPublishable` answers "ever". This answers "this year", because a rule can
 * be sound in one year and disputed in another -- Janmashtami's 2026 date is
 * council-confirmed and reproduces, while its 2027 date is contested.
 *
 * This exists because a review correctly pointed out that `ratification_note`
 * is prose. I had written that recording a disputed year meant it "cannot ship
 * as silently verified". That was false: nothing read the note, so the disputed
 * dates would have materialised exactly like any other. Documentation is not a
 * gate. This is the gate.
 */
export function isPublishableForYear(rule: ObservanceRule, year: number): boolean {
  if (!isPublishable(rule)) return false;
  return !rule.disputed_years?.includes(year);
}

export function isPublishable(rule: ObservanceRule): boolean {
  const r = rule;

  // Not knowable — no calendar we ship can produce an honest date.
  if (r.derivability !== undefined && r.derivability !== 'computed') return false;

  // Knowable, but not in the launch subset. A separate axis on purpose: this one
  // is a scheduling decision that reverses with a data edit, where derivability
  // is a statement about what is computable at all. Collapsing them would lose
  // the difference between "we cannot know this" and "we know it but are not
  // ready to stand behind it".
  if (r.launch_status === 'deferred') return false;

  return true;
}

/**
 * Stable internal identity for a rule — distinct from the public route slug.
 *
 * For single-row rules (the overwhelming majority) this is just the slug.
 * For same-slug variant rows (e.g. the two krishna-janmashtami rows that
 * differ by sampradaya) it is slug::variant_key, or slug::sampradaya as a
 * fallback when variant_key is absent.
 *
 * WHY THIS EXISTS
 * ---------------
 * The occurrence builders keyed their internal maps by `rule.slug`. When two
 * rules share a slug, the second write silently overwrote the first's computed
 * dates. A publication gate on the second rule (e.g. `launch_status: deferred`)
 * then wrote `[]`, which the first rule's assembler-loop entry would later read
 * back — the included rule lost its dates. The outcome depended entirely on
 * array position, not on the rules' own gating fields.
 *
 * This function is the single definition of identity. Callers that need a
 * display slug should read `.slug`; callers that need to distinguish variants
 * should use this.
 */
export function ruleIdentityKey(rule: ObservanceRule): string {
  if (rule.variant_key) return `${rule.slug}::${rule.variant_key}`;
  if (rule.sampradaya) return `${rule.slug}::${rule.sampradaya}`;
  return rule.slug;
}

const legacyPanchangCache = new Map<string, Array<{ dateStr: string; panchang: any }>>();
export const DEFAULT_LOCATION: LocationInput = { lat: UJJAIN_LAT, lon: UJJAIN_LON, tz: 'Asia/Kolkata' };
const correctedPanchangCache = new Map<string, Array<{ dateStr: string; panchang: any; sunriseUtc?: string }>>();

/**
 * Computes panchang for all days of the target Gregorian year.
 * We evaluate at exactly 01:00:00 UTC (morning in India, aligning with Ujjain sunrise).
 * LEGACY PATH — uses masaName from sun sidereal position (D1-calibrated).
 * Byte-identical to pre-v2.0.0 when USE_CORRECTED_MASA is false.
 */
export function precomputePanchangForYear(
  year: number,
  location: LocationInput = DEFAULT_LOCATION,
): Array<{ dateStr: string; panchang: any }> {
  const cacheKey = `${year}:${location.lat}:${location.lon}:${location.tz}`;
  if (legacyPanchangCache.has(cacheKey)) {
    return legacyPanchangCache.get(cacheKey)!;
  }
  const numDays = isLeapYear(year) ? 366 : 365;
  const days: Array<{ dateStr: string; panchang: any }> = [];

  for (let i = 0; i < numDays; i++) {
    const current = new Date(Date.UTC(year, 0, i + 1, 1, 0, 0)); // 1am UTC = ~6:30am IST ≈ Ujjain sunrise
    const panchang = calculatePanchang(current, location.lat, location.lon, location.tz);
    days.push({
      dateStr: formatUtcDate(current),
      panchang,
    });
  }

  legacyPanchangCache.set(cacheKey, days);
  return days;
}

/**
 * Computes panchang for all days of the target Gregorian year using CORRECTED lunar month names.
 *
 * D1+D2 (Tracker 3.7, Stage 1). Active only when USE_CORRECTED_MASA is true.
 *
 * Replaces masaName in the panchang object with the result of getLunarMonth(instant, 'amanta')
 * from packages/panchang-engine/src/lunar-month/index.ts. This is the astronomically correct
 * amanta month name (amavasya-boundary + sankranti counting), not the D1-shifted sun-rashi name.
 *
 * All other panchang fields (tithiIndex, nakshatra, etc.) are unchanged. The handlers
 * (LunarTithiHandler etc.) still read panchang.masaName — only the data source changes.
 *
 * Rules must use corrected_lunar_masa_name (and corrected_lunar_tithi_index where different)
 * when this path is active.
 */
export function precomputePanchangCorrectedForYear(
  year: number,
  location: LocationInput = DEFAULT_LOCATION,
): Array<{ dateStr: string; panchang: any; sunriseUtc?: string }> {
  const cacheKey = `${year}:${location.lat}:${location.lon}:${location.tz}`;
  if (correctedPanchangCache.has(cacheKey)) {
    return correctedPanchangCache.get(cacheKey)!;
  }
  const numDays = isLeapYear(year) ? 366 : 365;
  const days: Array<{ dateStr: string; panchang: any; sunriseUtc?: string }> = [];
  let currentCivilDate = `${year}-01-01`;

  for (let i = 0; i < numDays; i++) {
    const { sunrise } = getSunriseForDateStr(currentCivilDate, location);
    const panchang = calculatePanchang(sunrise, location.lat, location.lon, location.tz);
    const vedicDay = resolveVedicDayForInstant(sunrise, location);

    const amanta = getLunarMonth(sunrise, 'amanta');
    const purnimanta = getLunarMonth(sunrise, 'purnimanta');

    days.push({
      dateStr: vedicDay.owningCivilDate,
      panchang: {
        ...panchang,
        masaName: amanta.ok ? amanta.monthName : '',
        masaNamePurnimanta: purnimanta.ok ? purnimanta.monthName : '',
      },
      sunriseUtc: sunrise.toISOString(),
    });

    currentCivilDate = offsetCivilDateStr(currentCivilDate, 1);
  }

  correctedPanchangCache.set(cacheKey, days);
  return days;
}

const madhyahnaPanchangCache = new Map<string, Array<{ dateStr: string; panchang: any }>>();

/**
 * D34: parallel to precomputePanchangCorrectedForYear, but samples each civil
 * day's panchang/masa at solar noon (madhyahna) instead of sunrise. Exists
 * because a handful of rules (ram-navami, ganesh-chaturthi,
 * guru-ravidas-jayanti -- see D34 in
 * docs/CALENDAR_ENGINE_ASSESSMENT.md) are traditionally defined by
 * "madhyahna-vyapini" tithi -- whichever tithi prevails at solar noon, not
 * sunrise -- and disagree with their own cited sources by exactly one day
 * under the sunrise-only default. Computed and cached lazily, separately
 * from the sunrise array, since only rules that declare
 * corrected_tithi_reference_time: 'madhyahna' ever need it -- most years/
 * calls never touch this function at all.
 *
 * noon = sunrise + (sunset - sunrise) / 2, the same definition
 * getMuhurtaWindows uses. Falls back to that day's sunrise instant (i.e.
 * behaves like the sunrise-based array for that one day) on the rare
 * high-latitude edge case where sunset is unavailable -- degrading to the
 * existing default rather than producing a hole in the year.
 */
export function precomputeMadhyahnaPanchangForYear(
  year: number,
  location: LocationInput = DEFAULT_LOCATION,
): Array<{ dateStr: string; panchang: any }> {
  const cacheKey = `${year}:${location.lat}:${location.lon}:${location.tz}`;
  if (madhyahnaPanchangCache.has(cacheKey)) {
    return madhyahnaPanchangCache.get(cacheKey)!;
  }
  const numDays = isLeapYear(year) ? 366 : 365;
  const days: Array<{ dateStr: string; panchang: any }> = [];
  let currentCivilDate = `${year}-01-01`;

  for (let i = 0; i < numDays; i++) {
    const { sunrise, sunset } = getSunriseForDateStr(currentCivilDate, location);
    const instant = sunset ? new Date(sunrise.getTime() + (sunset.getTime() - sunrise.getTime()) / 2) : sunrise;
    const panchang = calculatePanchang(instant, location.lat, location.lon, location.tz);

    const amanta = getLunarMonth(instant, 'amanta');
    const purnimanta = getLunarMonth(instant, 'purnimanta');

    days.push({
      dateStr: currentCivilDate,
      panchang: {
        ...panchang,
        masaName: amanta.ok ? amanta.monthName : '',
        masaNamePurnimanta: purnimanta.ok ? purnimanta.monthName : '',
      },
    });

    currentCivilDate = offsetCivilDateStr(currentCivilDate, 1);
  }

  madhyahnaPanchangCache.set(cacheKey, days);
  return days;
}

/**
 * True when a rule's civil date on `dateStr` is provably the same under
 * amanta and purnimanta labeling, so a fixture's calendar_profile month
 * system genuinely does not matter for this specific occurrence.
 *
 * Per the documented conversion law (D32, docs/calendar-profiles.md §1.3):
 * śukla-pakṣa → purnimantaMonth = amantaMonth (identical); kṛṣṇa-pakṣa →
 * purnimantaMonth = amantaMonth + 1 (genuinely different). So checking the
 * paksha active at the rule's own reference instant (sunrise, or noon for a
 * D34 madhyahna rule) is sufficient -- no need to independently recompute
 * the date under the other system.
 *
 * Used by evaluateApprovedFixture (approved-fixture-engine.ts) to avoid
 * rejecting a fixture whose profile's month system differs from the rule's
 * declared one, but whose computed date is unaffected by that difference --
 * e.g. raksha-bandhan (Shravana Purnima, tithi 15) or onam (a nakshatra
 * that happens to fall in śukla-pakṣa that year) approved against a
 * north_indian_purnimanta profile even though the rule declares amanta.
 * A rule occurring in kṛṣṇa-pakṣa still correctly requires an exact
 * ruleMonthSystem === profileMonthSystem match.
 */
export function isMonthSystemInvariantForDate(
  rule: ObservanceRule,
  dateStr: string,
  location: LocationInput = DEFAULT_LOCATION,
): boolean {
  const { sunrise, sunset } = getSunriseForDateStr(dateStr, location);
  const instant = rule.corrected_tithi_reference_time === 'madhyahna' && sunset
    ? new Date(sunrise.getTime() + (sunset.getTime() - sunrise.getTime()) / 2)
    : sunrise;
  const amanta = getLunarMonth(instant, 'amanta');
  return amanta.ok && amanta.paksha === 'shukla';
}

/**
 * Rule handler interface for future rule extensions
 */
export interface RuleHandler {
  evaluate(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any }>, year: number): string[];
}

/**
 * Handler for Solar Fixed rules
 */
export const SolarFixedHandler = {
  evaluate(rule: ObservanceRule, year: number): string[] {
    if (rule.solar_month === undefined || rule.solar_day === undefined) {
      return [];
    }
    const monthStr = String(rule.solar_month).padStart(2, '0');
    const dayStr = String(rule.solar_day).padStart(2, '0');
    return [`${year}-${monthStr}-${dayStr}`];
  }
};

/**
 * Verifies if the panchang's month name matches the rule's target month name
 * under the rule's Adhika masa policy.
 */
export function isMasaMatching(
  panchangMasaName: string,
  ruleMasaName: string,
  policy?: 'nija' | 'adhika' | 'both',
): boolean {
  if (!panchangMasaName || !ruleMasaName) return false;
  
  const isPanchangAdhika = panchangMasaName.startsWith('Adhika ');
  const cleanPanchangMasa = isPanchangAdhika ? panchangMasaName.slice(7) : panchangMasaName;
  
  if (cleanPanchangMasa !== ruleMasaName) return false;
  
  const p = policy || 'nija';
  if (p === 'nija') {
    return !isPanchangAdhika;
  }
  if (p === 'adhika') {
    return isPanchangAdhika;
  }
  if (p === 'both') {
    return true;
  }
  return false;
}

/**
 * Which of the two days around a skipped (kshaya) tithi proves that tithi's MONTH.
 *
 * A skipped tithi T never sits at a sunrise: one sunrise shows T-1 (`prev`) and the next shows T+1
 * (`curr`). `masaName` (amanta) changes after Amavasya, so the first tithi of a month, Shukla
 * Pratipada (1), is skipped between the OLD month's Amavasya and the new month's Dwitiya. Judging the
 * month on the day before (`previous_day` policy) therefore asks whether the OLD month matches and
 * never finds the rule's month: Govardhan Puja 2028 and Navratri 2027 returned no date. The month of
 * Pratipada is the month of the day after, Dwitiya, so for tithi 1 that day decides.
 *
 * Every other tithi keeps judging the day the policy selected, exactly as before. Known and unchanged:
 * a skipped Amavasya (30) under `following_day` is judged on the next month's Pratipada, the mirror of
 * this problem; no rule that sets a policy is affected today (`previous_day` is used by Devutthana, 11,
 * and Yogini, 26). Guard: __tests__/skipped-first-tithi.test.ts.
 */
export function skippedTithiMonthDay<D>(target: number, currDay: D, policyDay: D): D {
  return target === 1 ? currDay : policyDay;
}

/**
 * Handler for Lunar Tithi rules
 */
/** Arunodaya: 4 ghatikas (96 minutes) before sunrise, as the evaluator's arunodaya window (founder ruling 2026-11-26). */
const ARUNODAYA_MINUTES = 96;

export const LunarTithiHandler = {
  evaluate(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any }>): string[] {
    if (!rule.lunar_masa_name || rule.lunar_tithi_index === undefined) {
      return [];
    }
    const target = rule.lunar_tithi_index;
    const matchedDates: string[] = [];
    const matchedSet = new Set<string>();

    // Primary scan: exact tithi match
    for (const d of days) {
      if (
        isMasaMatching(d.panchang.masaName, rule.lunar_masa_name, rule.adhika_policy) &&
        d.panchang.tithiIndex === target
      ) {
        if (!matchedSet.has(d.dateStr)) {
          matchedDates.push(d.dateStr);
          matchedSet.add(d.dateStr);
        }
      }
    }
    // Founder ruling 2026-11-26 (Ekadashi): a tithi present at two consecutive sunrises is kept on the second.
    if (rule.corrected_vrddhi_day === 'second_sunrise') {
      for (let i = matchedDates.length - 2; i >= 0; i--) {
        if (offsetCivilDateStr(matchedDates[i], 1) === matchedDates[i + 1]) {
          matchedSet.delete(matchedDates[i]);
          matchedDates.splice(i, 1);
        }
      }
    }
    // Founder ruling 2026-11-26 (Ekadashi, single calendar): Dashami at Arunodaya (the 96 minutes before sunrise)
    // disqualifies the day; the fast moves to the next civil day. Tithi is location-independent, so the instant is enough.
    if (rule.corrected_arunodaya_viddha === 'next_day') {
      const sunriseByDate = new Map(days.map(d => [d.dateStr, (d as { sunriseUtc?: string }).sunriseUtc]));
      const previousTithi = target === 1 ? 30 : target - 1;
      for (let i = 0; i < matchedDates.length; i++) {
        const sunriseUtc = sunriseByDate.get(matchedDates[i]);
        if (!sunriseUtc) continue;
        const dawn = new Date(new Date(sunriseUtc).getTime() - ARUNODAYA_MINUTES * 60_000);
        if (calculatePanchang(dawn, REFERENCE_LOCATION_UJJAIN.lat, REFERENCE_LOCATION_UJJAIN.lon).tithiIndex === previousTithi) {
          matchedSet.delete(matchedDates[i]);
          matchedDates[i] = offsetCivilDateStr(matchedDates[i], 1);
          matchedSet.add(matchedDates[i]);
        }
      }
    }
    // Secondary scan: detect tithis that the 5am UTC scan misses because the
    // tithi is fast-moving and fully contained within a single 24h window.
    // When prev.tithiIndex === T-1 and curr.tithiIndex === T+1 (with curr in
    // the target masa), the target tithi was present at IST sunrise on curr's
    // date but had already advanced by the 5am UTC scan time. Observe on curr.
    const isCorrected = rule.corrected_month_system !== undefined;
    const canCheckSkipped = (rule.allow_skipped_tithi || rule.skipped_tithi_policy !== undefined) && (isCorrected ? (target >= 1 && target <= 30) : (target >= 1 && target < 15));

    if (canCheckSkipped) {
      const policy = rule.skipped_tithi_policy ?? 'following_day';
      for (let i = 1; i < days.length; i++) {
        const prev = days[i - 1].panchang;
        const curr = days[i].panchang;
        let skipped = false;

        if (target === 1) {
          skipped = prev.tithiIndex === 30 && curr.tithiIndex === 2;
        } else if (isCorrected && target === 16) {
          skipped = prev.tithiIndex === 15 && curr.tithiIndex === 17;
        } else if (isCorrected && target === 30) {
          skipped = prev.tithiIndex === 29 && curr.tithiIndex === 1;
        } else {
          skipped = prev.tithiIndex === target - 1 && curr.tithiIndex === target + 1;
        }

        if (skipped) {
          const targetDay = (policy === 'previous_day' || policy === 'day_before') ? days[i - 1] : days[i];
          const monthDay = isCorrected ? skippedTithiMonthDay(target, days[i], targetDay) : targetDay;
          if (isMasaMatching(monthDay.panchang.masaName, rule.lunar_masa_name, rule.adhika_policy)) {
            if (!matchedSet.has(targetDay.dateStr)) {
              matchedDates.push(targetDay.dateStr);
              matchedSet.add(targetDay.dateStr);
            }
          }
        }
      }
    }

    return matchedDates;
  }
};

/**
 * Handler for recurring lunar-tithi vrats (every masa, both pakshas).
 * Returns every date whose tithi matches one of `recurring_tithi_indices`,
 * reusing the skipped-tithi detection and collapsing a tithi that spans two
 * consecutive sunrises down to its first day. Unlike LunarTithiHandler this
 * does NOT filter by masa, so it yields ~12-26 occurrences per year.
 */
export const RecurringLunarTithiHandler = {
  evaluate(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any; sunriseUtc?: string }>): string[] {
    const targets = rule.recurring_tithi_indices;
    if (!targets || targets.length === 0) return [];
    const targetSet = new Set(targets);
    const matchedDates: string[] = [];
    const matchedSet = new Set<string>();
    let lastPushedTithi = -1;

    for (let i = 0; i < days.length; i++) {
      const curr = days[i].panchang;
      const prev = i > 0 ? days[i - 1].panchang : null;

      // Filter by Adhika policy if applicable
      const isAdhikaMasa = curr.masaName.startsWith('Adhika ');
      const adhikaPolicy = rule.adhika_policy || 'nija';
      if (adhikaPolicy === 'nija' && isAdhikaMasa) continue;
      if (adhikaPolicy === 'adhika' && !isAdhikaMasa) continue;

      // Primary: target tithi present at the sunrise scan. Collapse a tithi that
      // spans two consecutive sunrises to its first day.
      if (targetSet.has(curr.tithiIndex)) {
        if (curr.tithiIndex !== lastPushedTithi && !matchedSet.has(days[i].dateStr)) {
          matchedDates.push(days[i].dateStr);
          matchedSet.add(days[i].dateStr);
        }
        lastPushedTithi = curr.tithiIndex;
        continue;
      }
      lastPushedTithi = -1;

      // Skipped tithi: a fast target tithi fully contained between two scans
      // (prev = T-1, curr = T+1). Observe on curr, matching LunarTithiHandler.
      if (rule.allow_skipped_tithi && prev) {
        for (const T of targets) {
          const skippedWithinPaksha = T > 1 && T < 30 && prev.tithiIndex === T - 1 && curr.tithiIndex === T + 1;
          const skippedAmavasya = T === 30 && prev.tithiIndex === 29 && curr.tithiIndex === 1;
          if (skippedWithinPaksha || skippedAmavasya) {
            if (!matchedSet.has(days[i].dateStr)) {
              matchedDates.push(days[i].dateStr);
              matchedSet.add(days[i].dateStr);
            }
            break;
          }
        }
      }
    }
    if (rule.sunrise_solar_rashi === undefined) return matchedDates;
    const sunriseByDate = new Map(days.map(day => [day.dateStr, day.sunriseUtc]));
    return matchedDates.filter(date => {
      const sunrise = sunriseByDate.get(date);
      return sunrise !== undefined &&
        Math.floor(computeAstronomy(new Date(sunrise)).sunSidereal / 30) === rule.sunrise_solar_rashi;
    });
  }
};

/**
 * Handler for recurring weekday vrats inside a calibrated lunar masa, such as
 * Shravan Somvar and Mangala Gauri. Weekday uses the generated Gregorian date
 * at the same Ujjain sunrise scan as the rest of the engine.
 */
export const RecurringWeekdayHandler = {
  evaluate(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any }>): string[] {
    if (rule.recurring_weekday === undefined) return [];
    const matchedDates: string[] = [];

    for (const d of days) {
      if (rule.lunar_masa_name && !isMasaMatching(d.panchang.masaName, rule.lunar_masa_name, rule.adhika_policy)) {
        continue;
      }

      const weekday = new Date(`${d.dateStr}T00:00:00Z`).getUTCDay();
      if (weekday === rule.recurring_weekday) {
        matchedDates.push(d.dateStr);
      }
    }

    return matchedDates;
  }
};

/**
 * Handler for Nakshatra Based rules.
 *
 * The month that qualifies the star is either a lunar month (the default) or, when the rule names a
 * `solar_month_profile`, a regional SOLAR month. Onam is the second kind: Thiruvonam (Shravana) in the
 * Malayalam month Chingam. Testing it against a lunar month put it a month early in 8 of the 10 years
 * 2027-2036, because lunar Shravana/Bhadrapada can hold that star while the Sun is still in Karka.
 */
export const NakshatraBasedHandler = {
  evaluate(
    rule: ObservanceRule,
    days: Array<{ dateStr: string; panchang: any }>,
    location: LocationInput = DEFAULT_LOCATION,
  ): string[] {
    if (!rule.nakshatra_name) {
      return [];
    }
    if (rule.solar_month_profile !== undefined && rule.solar_month_target_rashi !== undefined) {
      return solarMonthNakshatraDates(rule, days, location);
    }
    if (!rule.lunar_masa_name) {
      return [];
    }
    const matchedDates: string[] = [];
    for (const d of days) {
      if (
        isMasaMatching(d.panchang.masaName, rule.lunar_masa_name, rule.adhika_policy) &&
        d.panchang.nakshatra === rule.nakshatra_name
      ) {
        matchedDates.push(d.dateStr);
      }
    }
    return matchedDates;
  }
};

/**
 * One date for each occurrence of the rule's solar month inside `days`:
 *  - the last day on which the star holds at sunrise (the later one when the month has it twice);
 *  - if it holds at no sunrise in that month, the civil day in which it runs.
 * The month starts by the profile's Sankranti day-assignment rule (unratified `[S]`, see solar-month).
 */
function solarMonthNakshatraDates(
  rule: ObservanceRule,
  days: Array<{ dateStr: string; panchang: any }>,
  location: LocationInput,
): string[] {
  if (days.length === 0 || rule.solar_month_profile === undefined) return [];
  const assignmentRule = PROFILE_RULE[rule.solar_month_profile];
  const searchStart = new Date(Date.parse(`${days[0].dateStr}T00:00:00Z`) - 40 * 86_400_000);
  const searchEnd = new Date(Date.parse(`${days[days.length - 1].dateStr}T00:00:00Z`) + 40 * 86_400_000);
  const monthStarts = findSankrantisBetween(searchStart, searchEnd).map(s => ({
    rashi: s.rashi,
    start: assignSankrantiToCivilDay(s.at, assignmentRule, location).civilDate,
  }));
  const nakshatraAtSunrise = (dateStr: string) =>
    Math.floor(computeAstronomy(getSunriseForDateStr(dateStr, location).sunrise!).moonSidereal / (360 / 27)) % 27;

  const matches: string[] = [];
  monthStarts.forEach((month, i) => {
    if (month.rashi !== rule.solar_month_target_rashi) return;
    const end = monthStarts[i + 1]?.start;
    if (!end) return;
    const inMonth = days.filter(d => d.dateStr >= month.start && d.dateStr < end);
    const atSunrise = inMonth.filter(d => d.panchang.nakshatra === rule.nakshatra_name);
    if (atSunrise.length > 0) {
      matches.push(atSunrise[atSunrise.length - 1].dateStr);
      return;
    }
    const target = NAKSHATRA_INDEX[rule.nakshatra_name!];
    if (target === undefined) return;
    for (const d of inMonth) {
      const next = offsetCivilDateStr(d.dateStr, 1);
      if (
        nakshatraAtSunrise(d.dateStr) === (target + 26) % 27 &&
        nakshatraAtSunrise(next) === (target + 1) % 27
      ) {
        matches.push(d.dateStr);
      }
    }
  });
  return matches;
}

// Index 0 = Ashwini. Only the stars a solar-month rule names need to be listed.
const NAKSHATRA_INDEX: Record<string, number> = { Shravana: 21 };

/**
 * Handler for Regional Calendar rules (e.g. Nanakshahi, etc.) - Defined for future expansion
 */
export interface RegionalCalendarRule {
  evaluate(rule: ObservanceRule, year: number): RegionalCalendarDateResult[];
}

const CULTURAL_SIKH_SLUGS = new Set(['lohri', 'sahibzade-shaheedi-diwas']);

export function isSgpcOnlySikhRule(rule: ObservanceRule): boolean {
  return rule.tradition === 'sikh' && !CULTURAL_SIKH_SLUGS.has(rule.slug);
}

export const NanakshahiHandler = {
  evaluate(rule: ObservanceRule, year: number): RegionalCalendarDateResult[] {
    for (const edition of SGPC_EDITIONS) {
      if (!findMappedSidebarRow(edition, rule.slug)) continue;
      const date = mappedDateForEdition(edition, rule.slug, year);
      if (!date || Number(date.slice(0, 4)) !== year || editionForDate(date)?.edition !== edition.edition) continue;
      const provenance = regionalCalendarProvenanceFor(rule.slug, date, [edition]).calendar_provenance;
      if (provenance?.provenance === 'sgpc_edition') return [{ date, calendarProvenance: provenance }];
    }
    return [];
  }
};

/** Days another calendar publishes. A year that is not loaded gives nothing, never a calculated day. */
const PublishedDatesHandler = {
  evaluate(rule: ObservanceRule, year: number): string[] {
    return (rule.published_dates?.dates ?? []).filter(date => date.startsWith(`${year}-`));
  }
};

/**
 * Handler for true solar-transit (sāṅkrānti) rules -- makar-sankranti,
 * baisakhi. Previously both were `solar_fixed` with a hand-maintained
 * Gregorian date, a stand-in for a real transit computation that drifts by
 * precession over centuries. This computes the actual moment the sun
 * crosses into the target rāśi via findSankrantisBetween (already used
 * internally for adhika/kshaya masa determination) and takes the IST
 * calendar date of that instant -- verified against known public dates,
 * including Makar Sankranti 2024's well-known shift to 15 Jan (the transit
 * fell at 2024-01-15 02:39 IST, after midnight), with no sunrise/sunset
 * cutoff needed. This is a single pan-India date, not location-dependent,
 * matching the behaviour of the solar_fixed rules it replaces.
 */
export const SolarSankrantiHandler = {
  evaluate(rule: ObservanceRule, year: number): string[] {
    if (rule.sankranti_rashi_index === undefined) return [];
    // Padding on both ends: a transit can fall in the very first or last
    // days of the Gregorian year (a late-Dec/early-Jan transit's IST civil
    // date can differ from its UTC search-window day).
    const start = new Date(Date.UTC(year - 1, 11, 20));
    const end = new Date(Date.UTC(year + 1, 0, 10));
    const sankrantis = findSankrantisBetween(start, end);
    const matches: string[] = [];
    for (const s of sankrantis) {
      if (s.rashi !== rule.sankranti_rashi_index) continue;
      const istInstant = new Date(s.at.getTime() + 5.5 * 60 * 60 * 1000);
      const dateStr = formatUtcDate(istInstant);
      if (Number(dateStr.slice(0, 4)) === year) matches.push(dateStr);
    }
    return matches;
  }
};

/**
 * Handler for regional solar-calendar month-day rules -- Tamil/Malayalam/
 * Bengali/Odia new-years and other day-N-of-a-solar-month observances (e.g.
 * Puthandu, Vishu, Poila Boishakh). Unlike SolarSankrantiHandler (a single
 * pan-India IST date), which civil day a Sankranti belongs to is genuinely
 * regional -- @sangam/panchang-engine's solar-month module implements all
 * four documented day-assignment rules (sunset/aparahna/midnight/same-day)
 * but nothing consumed it until this handler. `[S]`: unratified, same as
 * every result assignSankrantiToCivilDay/getSolarMonth themselves return.
 */
export const SolarMonthDayHandler = {
  evaluate(rule: ObservanceRule, year: number, location: LocationInput): string[] {
    if (!rule.solar_month_profile || rule.solar_month_target_rashi === undefined) return [];
    const assignmentRule = PROFILE_RULE[rule.solar_month_profile];
    const dayOfMonth = rule.solar_month_day_of_month ?? 1;
    // Padding on both ends, same reasoning as SolarSankrantiHandler: a
    // transit near a year boundary can assign to a civil day in the
    // adjacent Gregorian year once the regional rule's offset is applied.
    const start = new Date(Date.UTC(year - 1, 11, 1));
    const end = new Date(Date.UTC(year + 1, 0, 31));
    const sankrantis = findSankrantisBetween(start, end);
    const matches: string[] = [];
    for (const s of sankrantis) {
      if (s.rashi !== rule.solar_month_target_rashi) continue;
      const { civilDate: monthStart } = assignSankrantiToCivilDay(s.at, assignmentRule, location);
      const dateStr = offsetCivilDateStr(monthStart, dayOfMonth - 1);
      if (Number(dateStr.slice(0, 4)) === year) matches.push(dateStr);
    }
    return matches;
  }
};

export interface RegionalCalendarRule {
  evaluate(rule: ObservanceRule, year: number): RegionalCalendarDateResult[];
}

export interface ResolvedSpan {
  /** Map of tithi index (1..30) to observed civil date string (YYYY-MM-DD) */
  tithiDates: Map<number, string>;
  /** Map of sub-observance slug to observed civil date string */
  subObservanceDates: Map<string, string>;
  /** All unique dates included in this span */
  spanDates: string[];
  /** Primary start date (first tithi of the span) */
  startDate: string | null;
  /** End date (last tithi of the span) */
  endDate: string | null;
  /** Diagnostics for tithis that were kshaya (skipped) or vrddhi (extended) */
  diagnostics: Array<{ tithi: number; type: 'kshaya' | 'vrddhi'; dateStr: string }>;
}

/**
 * Handler for multi-day lunar-tithi spans (e.g. Sharad Navratri / Durga Puja,
 * Chaitra Navratri).
 *
 * Rather than approximating sub-observances or end-dates via naive `start + N days`
 * offsets, this handler walks the actual astronomical daily panchang array for the
 * target masa, mapping each tithi in `span_tithis` to its observed civil date.
 * It detects and handles both kṣaya (skipped) and vṛddhi (extended) tithis,
 * assigning every named sub-observance its true civil date.
 */
export const LunarTithiSpanHandler = {
  resolveSpan(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any }>, location: LocationInput = DEFAULT_LOCATION): ResolvedSpan {
    const isCorrected = rule.corrected_month_system !== undefined;
    const masa = (isCorrected ? rule.corrected_lunar_masa_name : null) ?? rule.lunar_masa_name;
    const spanTithis = rule.span_tithis ?? (rule.lunar_tithi_index !== undefined ? [rule.lunar_tithi_index] : []);
    const result: ResolvedSpan = {
      tithiDates: new Map(),
      subObservanceDates: new Map(),
      spanDates: [],
      startDate: null,
      endDate: null,
      diagnostics: [],
    };

    if (!masa || spanTithis.length === 0) return result;

    const policy = rule.skipped_tithi_policy ?? 'following_day';

    // 1. Scan for exact sunrise tithi matches in the target masa
    const sunriseTithiMap = new Map<number, string[]>();
    for (const d of days) {
      if (isMasaMatching(d.panchang.masaName, masa, rule.adhika_policy)) {
        const t = d.panchang.tithiIndex;
        if (spanTithis.includes(t)) {
          const list = sunriseTithiMap.get(t) ?? [];
          list.push(d.dateStr);
          sunriseTithiMap.set(t, list);
        }
      }
    }

    // 2. Scan for skipped (kṣaya) tithis within the span
    const skippedTithiMap = new Map<number, string>();
    for (let i = 1; i < days.length; i++) {
      const prev = days[i - 1].panchang;
      const curr = days[i].panchang;
      for (const target of spanTithis) {
        if (sunriseTithiMap.has(target) && sunriseTithiMap.get(target)!.length > 0) {
          continue; // Already matched at sunrise
        }
        let skipped = false;
        if (target === 1) {
          skipped = prev.tithiIndex === 30 && curr.tithiIndex === 2;
        } else if (isCorrected && target === 16) {
          skipped = prev.tithiIndex === 15 && curr.tithiIndex === 17;
        } else if (isCorrected && target === 30) {
          skipped = prev.tithiIndex === 29 && curr.tithiIndex === 1;
        } else {
          skipped = prev.tithiIndex === target - 1 && curr.tithiIndex === target + 1;
        }

        if (skipped) {
          // The rule's skipped-tithi policy decides where the festival STARTS (its first tithi). A skipped
          // later tithi keeps the following-day default, which is unchanged and has no source behind it.
          const tithiPolicy = target === spanTithis[0] ? policy : 'following_day';
          const targetDay = (tithiPolicy === 'previous_day' || tithiPolicy === 'day_before') ? days[i - 1] : days[i];
          const monthDay = isCorrected ? skippedTithiMonthDay(target, days[i], targetDay) : targetDay;
          if (isMasaMatching(monthDay.panchang.masaName, masa, rule.adhika_policy)) {
            skippedTithiMap.set(target, targetDay.dateStr);
            result.diagnostics.push({ tithi: target, type: 'kshaya', dateStr: targetDay.dateStr });
          }
        }
      }
    }

    // 3. For each tithi in the span, assign its civil date
    for (const t of spanTithis) {
      const matches = sunriseTithiMap.get(t);
      if (matches && matches.length > 0) {
        if (matches.length > 1) {
          result.diagnostics.push({ tithi: t, type: 'vrddhi', dateStr: matches[0] });
        }
        const selected = rule.prefer_last_match ? matches[matches.length - 1] : matches[0];
        result.tithiDates.set(t, selected);
      } else if (skippedTithiMap.has(t)) {
        result.tithiDates.set(t, skippedTithiMap.get(t)!);
      }
    }

    // 4. Populate sub-observances
    if (rule.sub_observances) {
      for (const sub of rule.sub_observances) {
        let d = result.tithiDates.get(sub.tithi);
        if (sub.date_selection) {
          const sunriseCandidate = d;
          const nearbyDates = new Set(
            sunriseCandidate
              ? [-2, -1, 0, 1, 2].map(offset => offsetCivilDateStr(sunriseCandidate, offset))
              : [],
          );
          const matchingWindowDates = days
            .filter(day => nearbyDates.has(day.dateStr) && isMasaMatching(day.panchang.masaName, masa, rule.adhika_policy))
            .filter(day => evaluateCondition({
              type: 'tithi_presence',
              tithi: sub.tithi <= 15 ? sub.tithi : sub.tithi - 15,
              paksha: sub.tithi <= 15 ? 'shukla' : 'krishna',
              period: sub.date_selection!.period,
              mode: sub.date_selection!.mode,
            }, day.dateStr, location).satisfied === true)
            .map(day => day.dateStr);
          d = matchingWindowDates[0] ?? null;
        }
        if (d) {
          result.subObservanceDates.set(sub.slug, d);
        }
      }
    }

    // 5. Populate start date, end date, and spanDates in chronological order
    const allDates = [...new Set(Array.from(result.tithiDates.values()))].sort();
    result.spanDates = allDates;
    if (spanTithis.length > 0) {
      result.startDate = result.tithiDates.get(spanTithis[0]) ?? (allDates[0] ?? null);
      result.endDate = result.tithiDates.get(spanTithis[spanTithis.length - 1]) ?? (allDates[allDates.length - 1] ?? null);
    }

    return result;
  },

  evaluate(rule: ObservanceRule, days: Array<{ dateStr: string; panchang: any }>): string[] {
    const span = LunarTithiSpanHandler.resolveSpan(rule, days, DEFAULT_LOCATION);
    return span.startDate ? [span.startDate] : [];
  }
};

function buildOccurrencesMap(
  year: number,
  opts: { applyPublicationGate?: boolean; location?: LocationInput } = {},
): Record<string, string[]> {
  // Gated BY DEFAULT. Callers that want raw candidates must ask for them
  // explicitly, so a new publishing call site cannot forget the gate.
  const gate = opts.applyPublicationGate !== false;
  const location = opts.location ?? DEFAULT_LOCATION;
  const days = precomputePanchangForYear(year, location);
  // Keyed by ruleIdentityKey(rule), NOT rule.slug.
  //
  // Using rule.slug as the key meant that two rules sharing a slug (same-slug
  // variants) overwrote each other in this map. Whether the included rule or
  // the deferred rule won depended entirely on their position in CANONICAL_RULES
  // — a publication gate that depended on array order, not on gating fields.
  const occurrencesMap: Record<string, string[]> = {};

  // slug → ruleIdentityKey[] — lets the relative-rule second pass look up a
  // base slug's dates without knowing its variant structure. Today all
  // relative_base_slug values point to single-row rules whose ruleKey equals
  // their slug, so this is currently a one-to-one map. When a base rule gains
  // same-slug variants, all their dates are collected for the derived rule.
  const slugIndex = new Map<string, string[]>();

  // 1. First Pass: Evaluate absolute rules
  for (const rule of CANONICAL_RULES) {
    const rk = ruleIdentityKey(rule);
    slugIndex.set(rule.slug, [...(slugIndex.get(rule.slug) ?? []), rk]);
    if (isSgpcOnlySikhRule(rule)) {
      // For Sikh rules the printed SGPC edition is the only authority (founder decisions 2026-11-25). Two consequences:
      //  1. A rule with no printed row in a loaded edition emits nothing. It never falls through to a calculated date, which would carry
      //     no SGPC provenance (commit 7ebdf70 let it fall through; sikh-sgpc-only-engine.test.ts exists to prevent that).
      //  2. A printed date is emitted even for a rule-year the rule lists in disputed_years: the dispute concerns the lunar calculation,
      //     which Sikh rules do not use. This runs BEFORE the publication gate below, as it did before 7ebdf70 moved the gate ahead of it.
      occurrencesMap[rk] = NanakshahiHandler.evaluate(rule, year).map(result => result.date);
      continue;
    }
    if (gate && !isPublishableForYear(rule, year)) { occurrencesMap[rk] = []; continue; }
    if (rule.rule_family === 'solar_fixed') {
      occurrencesMap[rk] = SolarFixedHandler.evaluate(rule, year);
    } else if (rule.rule_family === 'published_dates') {
      occurrencesMap[rk] = PublishedDatesHandler.evaluate(rule, year);
    } else if (rule.rule_family === 'lunar_tithi') {
      occurrencesMap[rk] = LunarTithiHandler.evaluate(rule, days);
    } else if (rule.rule_family === 'lunar_tithi_recurring') {
      occurrencesMap[rk] = RecurringLunarTithiHandler.evaluate(rule, days);
    } else if (rule.rule_family === 'weekday_recurring') {
      occurrencesMap[rk] = RecurringWeekdayHandler.evaluate(rule, days);
    } else if (rule.rule_family === 'nakshatra_based') {
      occurrencesMap[rk] = NakshatraBasedHandler.evaluate(rule, days, location);
    } else if (rule.rule_family === 'regional_calendar') {
      occurrencesMap[rk] = NanakshahiHandler.evaluate(rule, year).map(result => result.date);
    } else if (rule.rule_family === 'solar_sankranti') {
      occurrencesMap[rk] = SolarSankrantiHandler.evaluate(rule, year);
    } else if (rule.rule_family === 'solar_month_day') {
      occurrencesMap[rk] = SolarMonthDayHandler.evaluate(rule, year, location);
    } else if (rule.rule_family === 'lunar_tithi_span') {
      const span = LunarTithiSpanHandler.resolveSpan(rule, days, location);
      occurrencesMap[rk] = span.startDate ? [span.startDate] : [];
      if (rule.sub_observances) {
        for (const sub of rule.sub_observances) {
          if (gate && sub.launch_status === 'deferred') {
            occurrencesMap[sub.slug] = [];
          } else {
            const subDate = span.subObservanceDates.get(sub.slug);
            occurrencesMap[sub.slug] = subDate ? [subDate] : [];
          }
          slugIndex.set(sub.slug, [...(slugIndex.get(sub.slug) ?? []), sub.slug]);
        }
      }
    } else {
      occurrencesMap[rk] = [];
    }
  }

  // 2. Second Pass: Resolve relative rules
  const maxIterations = 3;
  for (let iter = 0; iter < maxIterations; iter++) {
    for (const rule of CANONICAL_RULES) {
      // The second pass iterates CANONICAL_RULES afresh, so it needs the same
      // publication gate as the first. Without it a deferred relative rule still
      // resolved -- its base was published, so the offset succeeded and the rule
      // appeared in output despite being suppressed. Seven rules leaked through
      // this way (mahalaya-amavasya, kartik-purnima, the Jain Diwali cluster,
      // sangha-day-loy-krathong, chintpurni-mata-sharad-navratri).
      if (gate && !isPublishableForYear(rule, year)) continue;
      if (rule.tradition === 'sikh' && rule.slug !== 'lohri') continue;
      if (rule.rule_family === 'relative_to_other_observance') {
        const baseSlug = rule.relation?.parent_slug ?? rule.relative_base_slug;
        const offset = rule.relation?.offset_days ?? rule.relative_offset_days ?? 0;
        if (!baseSlug) continue;

        // Collect dates from ALL identities that carry the base slug.
        // For single-row bases (today's only case) this is identical to the old
        // occurrencesMap[baseSlug] lookup. For future multi-variant bases it will
        // aggregate all variants' dates — consistent with relative rules being
        // anchored to the OBSERVANCE, not a specific variant of it.
        const baseKeys = slugIndex.get(baseSlug) ?? [];
        const baseDates = [...new Set(baseKeys.flatMap(k => occurrencesMap[k] ?? []))];
        const resolvedDates: string[] = [];

        for (const baseDate of baseDates) {
          const bd = new Date(founderDate(baseSlug, baseDate) + 'T00:00:00Z');
          const rd = new Date(bd.getTime() + offset * 24 * 60 * 60 * 1000);
          resolvedDates.push(formatUtcDate(rd));
        }

        occurrencesMap[ruleIdentityKey(rule)] = resolvedDates;
      }
    }
  }

  return occurrencesMap;
}

/**
 * Calculates all occurrences of observances for a target Gregorian year, using
 * the **legacy** masa path unconditionally — it ignores USE_CORRECTED_MASA.
 *
 * Diff and reconciliation scripts MUST call this, not `calculateObservancesForYear`,
 * whenever they need "the legacy answer". `calculateObservancesForYear` dispatches on
 * the gate, so once the gate is on it returns the *corrected* result and any script
 * diffing it against `calculateObservancesForYearCorrected` silently becomes a
 * self-comparison reporting zero movement.
 *
 * That is not hypothetical: `scripts/verify-masa-gate.ts` measures 74 differing
 * (slug@date) pairs for 2026 with the gate off, and 0 with it on.
 */
export function calculateObservancesForYearLegacy(
  year: number,
  location: LocationInput = DEFAULT_LOCATION,
): CalculatedOccurrence[] {
  const occurrencesMap = buildOccurrencesMap(year, { location });

  // 3. Assemble results — one occurrence per rule per year.
  // When multiple dates match (e.g. a dark-half tithi that spans two lunar months within
  // the same solar-rashi window), pick the first match by default, or the last match when
  // the rule explicitly sets `prefer_last_match: true`.
  const results: CalculatedOccurrence[] = [];
  for (const rule of CANONICAL_RULES) {
    const rk = ruleIdentityKey(rule);
    const allDates = (occurrencesMap[rk] || []).filter(
      d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
    );
    if (allDates.length === 0) continue;
    // Recurring vrats emit EVERY occurrence in the year, not just one.
    if (rule.rule_family === 'lunar_tithi_recurring' || rule.rule_family === 'weekday_recurring') {
      for (const date of allDates) {
        results.push({ slug: rule.slug, ruleKey: rk, date, year, recurring: true });
      }
      continue;
    }
    for (const date of selectOccurrenceDates(rule, allDates)) {
      results.push({ slug: rule.slug, ruleKey: rk, date, year,
        ...(rule.rule_family === 'lunar_tithi' && rule.occurrence_policy === 'per_lunar_cycle'
          ? { occurrencePolicy: rule.occurrence_policy } : {}),
      });
    }

    if (rule.rule_family === 'lunar_tithi_span' && rule.sub_observances) {
      for (const sub of rule.sub_observances) {
        if (sub.launch_status === 'deferred') continue;
        const subDates = (occurrencesMap[sub.slug] || []).filter(
          d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
        );
        if (subDates.length > 0) {
          const hasStandalone = CANONICAL_RULES.some(cr => cr.slug === sub.slug && cr.rule_family !== 'lunar_tithi_span');
          if (!hasStandalone) {
            results.push({ slug: sub.slug, ruleKey: sub.slug, date: subDates[0], year });
          }
        }
      }
    }
  }

  return results;
}

/**
 * The production entry point. Dispatches on USE_CORRECTED_MASA.
 *
 * Callers that want "whatever ships" use this. Callers that want a *specific*
 * path must name it — `calculateObservancesForYearLegacy` or
 * `calculateObservancesForYearCorrected` — so their meaning survives a gate flip.
 */
// Recurring tithi rules where the corrected engine reports many (11-23)
// candidate civil days per year with no real per-occurrence day-selection
// logic yet -- picking "the first candidate" isn't a considered answer, it's
// an artifact of how the diagnostic reports a single date for a recurring
// rule. Genuinely still needs USE_CONDITION_EVALUATOR's muhurta-window
// resolution (see docs/MASA_CORRECTION_DIFF_REPORT.md NEEDS_MUHURTA_EVAL).
// Kept on the legacy path in calculateObservancesForYearMasaGated (used
// directly when USE_CONDITION_EVALUATOR is off, AND as the baseline
// calculateOccurrencesWithEvaluator builds on when it's on) for any slug
// NOT covered by materialize.ts's own EVALUATOR_RULES -- pradosh-vrat IS
// covered there, so once the evaluator is on it gets a real per-occurrence
// answer instead of this fallback; purnima-vrat/amavasya-vrat are not yet
// covered, so they stay protected here regardless of which flag is on.
//
// The diff report also flags the whole Diwali cluster (diwali,
// bandhi-chhor-divas, dhanteras, govardhan-puja, bhai-dooj,
// guru-nanak-gurpurab) and krishna-janmashtami this way, but that's stale --
// all of those are single-annual-occurrence rules independently re-verified
// against real Tier-1 citations this session (see ratification_note / D33 /
// D35), or trivially derived via a fixed relative_offset_days from Diwali's
// already-verified anchor date. Not excluded.
export const LEGACY_ONLY_PENDING_MUHURTA_EVALUATOR = new Set(['pradosh-vrat', 'purnima-vrat', 'amavasya-vrat']);

/**
 * Masa-gated dispatch, WITHOUT the condition-evaluator branch: exactly
 * "legacy, or corrected-with-the-muhurta-pending-slugs-held-back." Exists as
 * its own function (not inlined in calculateObservancesForYear) so
 * materialize.ts's calculateOccurrencesWithEvaluator can use the SAME
 * baseline instead of independently reimplementing the USE_CORRECTED_MASA
 * ternary (which it did until 2026-08-17, and which meant
 * purnima-vrat/amavasya-vrat silently lost their legacy protection the
 * moment USE_CONDITION_EVALUATOR flipped on, since that code path never
 * saw LEGACY_ONLY_PENDING_MUHURTA_EVALUATOR at all).
 */
export function calculateObservancesForYearMasaGated(
  year: number,
  location?: LocationInput,
): CalculatedOccurrence[] {
  if (!USE_CORRECTED_MASA) {
    return calculateObservancesForYearLegacy(year, location);
  }
  const corrected = calculateObservancesForYearCorrected(year, location);
  const legacy = calculateObservancesForYearLegacy(year, location);
  // A vrat with a book day rule is dated by that rule, in the corrected map; the legacy hold-back ends for it.
  const heldBack = (slug: string) =>
    LEGACY_ONLY_PENDING_MUHURTA_EVALUATOR.has(slug) && !CANONICAL_RULES.some(r => r.slug === slug && r.book_rule);
  return [
    ...corrected.filter(o => !heldBack(o.slug)),
    ...legacy.filter(o => heldBack(o.slug)),
  ];
}

export function calculateObservancesForYear(
  year: number,
  location?: LocationInput,
): CalculatedOccurrence[] {
  if (USE_CONDITION_EVALUATOR) {
    const { resolved } = calculateOccurrencesWithEvaluator(year, location);
    return resolved.map(o => {
      const canonicalQualifier = o.variant_key
        ? evaluatorVariantToRuleQualifier(o.slug, o.variant_key)
        : null;
      return {
        slug: o.slug,
        ruleKey: canonicalQualifier ? `${o.slug}::${canonicalQualifier}` : o.slug,
        date: o.date,
        year: o.year,
        recurring: o.recurring,
        occurrencePolicy: o.occurrencePolicy,
        instanceAnchor: o.instance_anchor,
      };
    });
  }
  return calculateObservancesForYearMasaGated(year, location);
}

export function calculateObservanceCandidateDiagnosticsForYear(
  year: number,
  location?: LocationInput,
  // 'legacy' (default) is what production actually ships today
  // (USE_CORRECTED_MASA=false) -- integrity.ts diffs stored dates against
  // this because that's the engine that wrote them. 'corrected' is for
  // callers that explicitly want the new-engine candidate set instead (e.g.
  // fixture-engine-hint.ts, so admin reviewers aren't shown legacy output
  // while sourcing NEW-engine fixtures) -- it does NOT change what ships.
  enginePreference: 'legacy' | 'corrected' = 'legacy',
): ObservanceCandidateDiagnostic[] {
  // UNGATED on purpose. A review caught that routing this through the gated
  // builder made every withheld rule report zero candidates -- so the tool whose
  // entire job is explaining what the engine did was reporting that it did
  // nothing. Suppression is a publication decision, not an amnesia policy: the
  // candidate dates are the evidence a reviewer needs to resolve the dispute.
  // Publication is gated elsewhere; this surface reports and labels instead.
  //
  // One diagnostic entry is emitted PER RULE ROW (per ruleIdentityKey), not per
  // slug. Two same-slug variant rows each produce their own entry, so a reviewer
  // can distinguish which variant computed which candidate dates.
  // The non-preferred map is only ever consulted as a per-rule fallback (when
  // the preferred map has zero candidates for that rule), so it's computed
  // lazily -- most callers asking for 'corrected' never trigger the legacy
  // fallback at all, and legacy's own full-year computation is real, non-
  // trivial work (~3-4s/year) worth skipping when nothing needs it.
  let _legacyMap: Record<string, string[]> | null = null;
  const getLegacyMap = () => (_legacyMap ??= buildOccurrencesMap(year, { applyPublicationGate: false, location }));
  let _correctedMap: Record<string, string[]> | null = null;
  const getCorrectedMap = () => (_correctedMap ??= buildOccurrencesMapCorrected(year, { applyPublicationGate: false, location }));

  const mainDiagnostics: ObservanceCandidateDiagnostic[] = [];
  const subDiagnostics: ObservanceCandidateDiagnostic[] = [];

  // If USE_CONDITION_EVALUATOR is true and we want corrected engine, check evaluator resolved dates
  let evaluatorResolved: Map<string, string[]> | null = null;
  if (USE_CONDITION_EVALUATOR && enginePreference === 'corrected') {
    const { resolved } = calculateOccurrencesWithEvaluator(year, location);
    evaluatorResolved = new Map();
    for (const r of resolved) {
      const canonicalQualifier = r.variant_key && r.variant_key !== 'standard' && r.variant_key !== 'default'
        ? evaluatorVariantToRuleQualifier(r.slug, r.variant_key)
        : null;
      const key = canonicalQualifier ? `${r.slug}::${canonicalQualifier}` : r.slug;
      const existing = evaluatorResolved.get(key) ?? [];
      existing.push(r.date);
      evaluatorResolved.set(key, existing);
    }
  }

  for (const rule of CANONICAL_RULES) {
    const rk = ruleIdentityKey(rule);
    let rawDates: string[];
    if (evaluatorResolved && evaluatorResolved.has(rk)) {
      rawDates = evaluatorResolved.get(rk)!;
    } else {
      rawDates = enginePreference === 'corrected'
        ? (() => { const c = getCorrectedMap()[rk]; return (c && c.length > 0) ? c : (getLegacyMap()[rk] || []); })()
        : (() => { const l = getLegacyMap()[rk]; return (l && l.length > 0) ? l : (getCorrectedMap()[rk] || []); })();
    }

    const candidateDates = rawDates.filter(
      d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
    );
    const recurring = rule.rule_family === 'lunar_tithi_recurring' || rule.rule_family === 'weekday_recurring';
    const preferLast = rule.corrected_prefer_last_match ?? rule.prefer_last_match;
    const selectionPolicy: ObservanceCandidateDiagnostic['selectionPolicy'] = candidateDates.length === 0
      ? 'none'
      : rule.rule_family === 'lunar_tithi' && rule.occurrence_policy === 'per_lunar_cycle'
        ? 'per_lunar_cycle'
      : recurring
        ? 'all_recurring'
        : preferLast
          ? 'last_match'
          : 'first_match';
    const selectedDate = candidateDates.length === 0
      ? null
      : preferLast
        ? candidateDates[candidateDates.length - 1]
        : candidateDates[0];

    const withheldReason: ObservanceCandidateDiagnostic['withheldReason'] =
      rule.derivability !== undefined && rule.derivability !== 'computed' ? 'derivability'
      : rule.launch_status === 'deferred' ? 'deferred'
      : rule.disputed_years?.includes(year) ? 'disputed_year'
      : null;

    mainDiagnostics.push({
      slug: rule.slug,
      ruleKey: rk,
      year,
      ruleFamily: rule.rule_family,
      publicationWithheld: withheldReason !== null,
      withheldReason,
      candidateDates,
      candidateCount: candidateDates.length,
      selectedDate,
      selectedDates: selectOccurrenceDates({ ...rule, prefer_last_match: preferLast }, candidateDates),
      selectionPolicy,
      recurring,
    });

    if (rule.rule_family === 'lunar_tithi_span' && rule.sub_observances) {
      const occurrencesMap = enginePreference === 'corrected' ? getCorrectedMap() : getLegacyMap();
      for (const sub of rule.sub_observances) {
        const subRaw = occurrencesMap[sub.slug] || [];
        const subCandidateDates = subRaw.filter(
          d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
        );
        subDiagnostics.push({
          slug: sub.slug,
          ruleKey: sub.slug,
          year,
          ruleFamily: 'lunar_tithi',
          publicationWithheld: sub.launch_status === 'deferred',
          withheldReason: sub.launch_status === 'deferred' ? 'deferred' : null,
          candidateDates: subCandidateDates,
          candidateCount: subCandidateDates.length,
          selectedDate: subCandidateDates[0] ?? null,
          selectionPolicy: 'first_match',
          recurring: false,
        });
      }
    }
  }

  return [...mainDiagnostics, ...subDiagnostics];
}

// ---------------------------------------------------------------------------
// D1+D2 Stage 1: Corrected shadow evaluation path
// ---------------------------------------------------------------------------

/**
 * Adapts a rule to use its corrected fields for the corrected engine path.
 *
 * In the corrected path:
 *   - lunar_masa_name      → corrected_lunar_masa_name (if set, otherwise unchanged)
 *   - lunar_tithi_index    → corrected_lunar_tithi_index (if set, otherwise unchanged)
 *
 * This adapter is used ONLY by buildOccurrencesMapCorrected. It never touches
 * the legacy path. The original rule object is never mutated.
 */
export function toCorrectedRule(rule: ObservanceRule): ObservanceRule {
  return {
    ...rule,
    lunar_masa_name: rule.corrected_lunar_masa_name ?? rule.lunar_masa_name,
    lunar_tithi_index: rule.corrected_lunar_tithi_index ?? rule.lunar_tithi_index,
    prefer_last_match: rule.corrected_prefer_last_match !== undefined ? rule.corrected_prefer_last_match : rule.prefer_last_match,
    allow_skipped_tithi: rule.corrected_allow_skipped_tithi !== undefined ? rule.corrected_allow_skipped_tithi : rule.allow_skipped_tithi,
    skipped_tithi_policy: rule.corrected_skipped_tithi_policy ?? rule.skipped_tithi_policy,
  };
}

/**
 * D32 fixture-validation fix: what date would this rule select under an
 * EXPLICIT month system, regardless of what the rule itself declares?
 *
 * `corrected_month_system` lives on the rule, not the calendar_profile --
 * meaning today a single rule can only ever be checked against one system,
 * even though 7 of 13 ratified profiles declare amanta and 2 declare
 * purnimanta. For a kṛṣṇa-pakṣa rule (where the two systems genuinely
 * disagree, per D32's conversion law) that meant any approved golden
 * fixture citing a profile whose system differs from the rule's own could
 * never be validated at all -- evaluateApprovedFixture had no way to ask
 * "what would THIS profile's system have computed?", only "does the rule's
 * own declared system match?"
 *
 * This does NOT change what ships in production -- buildOccurrencesMapCorrected
 * and calculateObservancesForYear are untouched, so every user still sees the
 * date driven by the rule's own corrected_month_system exactly as before.
 * This is scoped to fixture verification only: given a specific profile's
 * declared system, compute the date THAT system would produce, so a fixture
 * citing e.g. diwali under gujarati_amanta can be checked against what
 * amanta actually gives, not silently rejected for disagreeing with
 * diwali's own (purnimanta) default. Widening this to affect real
 * materialization is the separate, deliberately-deferred 3.6 Phase B
 * decision (per-profile production dates) -- not made here.
 */
export function calculateObservanceSelectedDateForMonthSystem(
  rule: ObservanceRule,
  year: number,
  monthSystem: 'amanta' | 'purnimanta',
  location: LocationInput = DEFAULT_LOCATION,
  instanceDate?: string,
): string | null {
  if (USE_CONDITION_EVALUATOR) {
    const { resolved } = calculateOccurrencesWithEvaluator(year, location);
    const matching = resolved.filter(o => o.slug === rule.slug && (rule.occurrence_policy !== 'per_lunar_cycle' ||
      !(rule.variant_key ?? rule.sampradaya) ||
      evaluatorVariantToRuleQualifier(o.slug, o.variant_key) === (rule.variant_key ?? rule.sampradaya)));
    const match = rule.occurrence_policy === 'per_lunar_cycle' && instanceDate
      ? matching.find(o => o.date === instanceDate)
      : matching[0];
    if (match) {
      return match.date;
    }
  }

  if (rule.rule_family !== 'lunar_tithi' && rule.rule_family !== 'lunar_tithi_recurring') {
    return null;
  }
  const r = toCorrectedRule(rule);
  const ruleSystem = rule.corrected_month_system ?? 'amanta';
  const tithiIndex = rule.corrected_lunar_tithi_index ?? rule.lunar_tithi_index;
  const isKrishnaPaksha = tithiIndex !== undefined && tithiIndex > 15;

  // D32's conversion law shifts the MONTH NAME itself for kṛṣṇa-pakṣa
  // (purnimantaMonth = amantaMonth + 1) -- for śukla-pakṣa the two systems
  // name the month identically. r.lunar_masa_name is written for the rule's
  // OWN declared system; if the requested system differs and the occurrence
  // is kṛṣṇa-pakṣa, searching for that name unshifted in the other system's
  // day-array finds a different month's worth of days entirely (this is
  // exactly the ~1-month-off bug a naive swap produced before this shift).
  let targetMasaName = r.lunar_masa_name;
  if (isKrishnaPaksha && targetMasaName && monthSystem !== ruleSystem) {
    const idx = MONTH_NAMES.indexOf(targetMasaName);
    if (idx !== -1) {
      targetMasaName = monthSystem === 'purnimanta'
        ? MONTH_NAMES[nextMonthIndex(idx)]
        : MONTH_NAMES[(idx - 1 + MONTH_NAMES.length) % MONTH_NAMES.length];
    }
    // idx === -1 (e.g. an 'Adhika X' name): leave targetMasaName unshifted --
    // fails closed to "no match" rather than guessing at an adhika shift.
  }
  const rWithTarget = { ...r, lunar_masa_name: targetMasaName };

  const baseDays = r.corrected_tithi_reference_time === 'madhyahna'
    ? precomputeMadhyahnaPanchangForYear(year, location)
    : precomputePanchangCorrectedForYear(year, location);
  const days = monthSystem === 'purnimanta'
    ? baseDays.map(d => ({ ...d, panchang: { ...d.panchang, masaName: d.panchang.masaNamePurnimanta } }))
    : baseDays;
  const dates = rule.rule_family === 'lunar_tithi'
    ? LunarTithiHandler.evaluate(rWithTarget, days)
    : RecurringLunarTithiHandler.evaluate(rWithTarget, days);
  const candidateDates = dates.filter(d => Number(d.slice(0, 4)) === year);
  if (candidateDates.length === 0) return null;
  const selectedDates = selectOccurrenceDates(r, candidateDates);
  if (r.occurrence_policy === 'per_lunar_cycle' && instanceDate && selectedDates.includes(instanceDate)) {
    return instanceDate;
  }
  const preferLast = r.corrected_prefer_last_match ?? r.prefer_last_match;
  return preferLast ? selectedDates[selectedDates.length - 1] : selectedDates[0];
}

/**
 * Parallel to buildOccurrencesMap but uses:
 *   1. precomputePanchangCorrectedForYear (correct amanta masaName from getLunarMonth)
 *   2. corrected_lunar_masa_name / corrected_lunar_tithi_index from each rule
 *
 * Used exclusively by calculateObservancesForYearCorrected (Stage 1 shadow diff).
 * Does NOT affect calculateObservancesForYear (legacy path, flag OFF invariant).
 */
function buildOccurrencesMapCorrected(
  year: number,
  opts: { applyPublicationGate?: boolean; location?: LocationInput } = {},
): Record<string, string[]> {
  const gate = opts.applyPublicationGate !== false;
  const location = opts.location ?? DEFAULT_LOCATION;
  const days = precomputePanchangCorrectedForYear(year, location);
  // Keyed by ruleIdentityKey(rule) — same reasoning as buildOccurrencesMap.
  const occurrencesMap: Record<string, string[]> = {};
  // What the family handler gives for a rule that now has a book day. Days of other traditions that hang off such a
  // rule and declare parent_reading 'calculated' stay on it: a Hindu book does not move them.
  const calculatedMap: Record<string, string[]> = {};

  // slug → ruleIdentityKey[] for relative-rule resolution (same as legacy path).
  const slugIndex = new Map<string, string[]>();

  // D32: present each rule with the month name of ITS declared system. The
  // handlers all read `panchang.masaName`, so the swap happens here rather than
  // in every handler. Defaults to amanta, matching the previous behaviour, so a
  // rule that does not declare a system is evaluated exactly as before.
  const daysPurnimanta = days.map(d => ({
    ...d,
    panchang: { ...d.panchang, masaName: d.panchang.masaNamePurnimanta },
  }));

  // D34: lazy, since only a handful of rules ever declare
  // corrected_tithi_reference_time: 'madhyahna' -- most calls never touch
  // precomputeMadhyahnaPanchangForYear at all.
  let _daysMadhyahna: typeof days | null = null;
  let _daysMadhyahnaPurnimanta: typeof days | null = null;
  const getDaysMadhyahna = () => (_daysMadhyahna ??= precomputeMadhyahnaPanchangForYear(year, location));
  const getDaysMadhyahnaPurnimanta = () => (_daysMadhyahnaPurnimanta ??= getDaysMadhyahna().map(d => ({
    ...d,
    panchang: { ...d.panchang, masaName: d.panchang.masaNamePurnimanta },
  })));

  const daysFor = (r: ObservanceRule) => {
    if (r.corrected_tithi_reference_time === 'madhyahna') {
      return r.corrected_month_system === 'purnimanta' ? getDaysMadhyahnaPurnimanta() : getDaysMadhyahna();
    }
    return r.corrected_month_system === 'purnimanta' ? daysPurnimanta : days;
  };

  // 1. First Pass: Evaluate absolute rules using corrected rule fields
  for (const rule of CANONICAL_RULES) {
    const rk = ruleIdentityKey(rule);
    slugIndex.set(rule.slug, [...(slugIndex.get(rule.slug) ?? []), rk]);
    if (isSgpcOnlySikhRule(rule)) {
      // For Sikh rules the printed SGPC edition is the only authority (founder decisions 2026-11-25). Two consequences:
      //  1. A rule with no printed row in a loaded edition emits nothing. It never falls through to a calculated date, which would carry
      //     no SGPC provenance (commit 7ebdf70 let it fall through; sikh-sgpc-only-engine.test.ts exists to prevent that).
      //  2. A printed date is emitted even for a rule-year the rule lists in disputed_years: the dispute concerns the lunar calculation,
      //     which Sikh rules do not use. This runs BEFORE the publication gate below, as it did before 7ebdf70 moved the gate ahead of it.
      occurrencesMap[rk] = NanakshahiHandler.evaluate(rule, year).map(result => result.date);
      continue;
    }
    if (gate && !isPublishableForYear(rule, year)) { occurrencesMap[rk] = []; continue; }
    const r = toCorrectedRule(rule);
    const d = daysFor(r);
    if (r.rule_family === 'solar_fixed') {
      occurrencesMap[rk] = SolarFixedHandler.evaluate(r, year);
    } else if (r.rule_family === 'published_dates') {
      occurrencesMap[rk] = PublishedDatesHandler.evaluate(r, year);
    } else if (r.rule_family === 'lunar_tithi') {
      occurrencesMap[rk] = LunarTithiHandler.evaluate(r, d);
    } else if (r.rule_family === 'lunar_tithi_recurring') {
      occurrencesMap[rk] = RecurringLunarTithiHandler.evaluate(r, d);
    } else if (r.rule_family === 'weekday_recurring') {
      occurrencesMap[rk] = RecurringWeekdayHandler.evaluate(r, d);
    } else if (r.rule_family === 'nakshatra_based') {
      occurrencesMap[rk] = NakshatraBasedHandler.evaluate(r, d, location);
    } else if (r.rule_family === 'regional_calendar') {
      occurrencesMap[rk] = NanakshahiHandler.evaluate(r, year).map(result => result.date);
    } else if (r.rule_family === 'solar_sankranti') {
      occurrencesMap[rk] = SolarSankrantiHandler.evaluate(r, year);
    } else if (r.rule_family === 'solar_month_day') {
      occurrencesMap[rk] = SolarMonthDayHandler.evaluate(r, year, location);
    } else if (r.rule_family === 'lunar_tithi_span') {
      const span = LunarTithiSpanHandler.resolveSpan(r, d, location);
      occurrencesMap[rk] = span.startDate ? [span.startDate] : [];
      const bookStart = r.book_rule ? bookDays(r.book_rule, year, location).map(day => day.date) : null;
      if (r.sub_observances) {
        for (const sub of r.sub_observances) {
          if (gate && sub.launch_status === 'deferred') {
            occurrencesMap[sub.slug] = [];
          } else if (sub.book_rule) {
            occurrencesMap[sub.slug] = bookDays(sub.book_rule, year, location).map(day => day.date);
          } else if (bookStart && sub.tithi === r.span_tithis?.[0]) {
            occurrencesMap[sub.slug] = bookStart;
          } else {
            const subDate = span.subObservanceDates.get(sub.slug);
            occurrencesMap[sub.slug] = subDate ? [subDate] : [];
          }
          slugIndex.set(sub.slug, [...(slugIndex.get(sub.slug) ?? []), sub.slug]);
        }
      }
    } else {
      occurrencesMap[rk] = [];
    }
    if (r.book_rule) {
      calculatedMap[rk] = occurrencesMap[rk];
      occurrencesMap[rk] = bookDays(r.book_rule, year, location).map(day => day.date);
    }
  }

  // 2. Second Pass: Resolve relative rules (identical to legacy — relative rules
  //    are anchored to their base slugs which will already have corrected dates)
  const maxIterations = 3;
  for (let iter = 0; iter < maxIterations; iter++) {
    for (const rule of CANONICAL_RULES) {
      // The second pass iterates CANONICAL_RULES afresh, so it needs the same
      // publication gate as the first. Without it a deferred relative rule still
      // resolved -- its base was published, so the offset succeeded and the rule
      // appeared in output despite being suppressed. Seven rules leaked through
      // this way (mahalaya-amavasya, kartik-purnima, the Jain Diwali cluster,
      // sangha-day-loy-krathong, chintpurni-mata-sharad-navratri).
      if (gate && !isPublishableForYear(rule, year)) continue;
      if (rule.tradition === 'sikh' && rule.slug !== 'lohri') continue;
      if (rule.book_rule) continue; // Its own book day was set in the first pass.
      if (rule.rule_family === 'relative_to_other_observance') {
        const baseSlug = rule.relation?.parent_slug ?? rule.relative_base_slug;
        const offset = rule.relation?.offset_days ?? rule.relative_offset_days ?? 0;
        if (!baseSlug) continue;

        const baseKeys = slugIndex.get(baseSlug) ?? [];
        const calculated = rule.parent_reading === 'calculated';
        const baseDates = [...new Set(baseKeys.flatMap(k => (calculated ? calculatedMap[k] : undefined) ?? occurrencesMap[k] ?? []))];
        const resolvedDates: string[] = [];

        for (const baseDate of baseDates) {
          const bd = new Date(founderDate(baseSlug, baseDate) + 'T00:00:00Z');
          const rd = new Date(bd.getTime() + offset * 24 * 60 * 60 * 1000);
          resolvedDates.push(formatUtcDate(rd));
        }

        occurrencesMap[ruleIdentityKey(rule)] = resolvedDates;
      }
    }
  }

  return occurrencesMap;
}

/**
 * Select one qualified day per declared lunar-cycle instance. A Gregorian year
 * can contain two instances with the same lunar-month name near its ends; a
 * first/last preference breaks a repeated-tithi tie within EACH instance, not
 * a tie between distinct lunar cycles. Other rules retain their existing annual
 * selection semantics. Civil-date adjacency uses the canonical date helper,
 * not elapsed local-day milliseconds (which vary on DST transition days).
 */
export function selectOccurrenceDates(
  rule: Pick<ObservanceRule, 'rule_family' | 'occurrence_policy' | 'prefer_last_match'>,
  candidateDates: string[],
): string[] {
  if (candidateDates.length === 0) return [];
  if (rule.rule_family === 'lunar_tithi_recurring' || rule.rule_family === 'weekday_recurring') {
    return [...candidateDates];
  }
  if (rule.rule_family !== 'lunar_tithi' || rule.occurrence_policy !== 'per_lunar_cycle') {
    return [rule.prefer_last_match ? candidateDates[candidateDates.length - 1] : candidateDates[0]];
  }

  const sorted = [...new Set(candidateDates)].sort();
  const selected: string[] = [];
  let previous: string | undefined;
  for (const date of sorted) {
    if (!previous || offsetCivilDateStr(previous, 1) !== date) {
      selected.push(date);
    } else if (rule.prefer_last_match) {
      selected[selected.length - 1] = date;
    }
    previous = date;
  }
  return selected;
}

/**
 * Calculates all occurrences of observances for a target year using the CORRECTED engine.
 *
 * D1+D2 Stage 1 — Shadow evaluation path. Used by the diff script only.
 * Does not affect calculateObservancesForYear (legacy, flag OFF).
 *
 * Each rule's prefer_last_match applies as in the legacy path.
 */
export function calculateObservancesForYearCorrected(
  year: number,
  location: LocationInput = DEFAULT_LOCATION,
): CalculatedOccurrence[] {
  const occurrencesMap = buildOccurrencesMapCorrected(year, { location });

  const results: CalculatedOccurrence[] = [];
  for (const rule of CANONICAL_RULES) {
    const rk = ruleIdentityKey(rule);
    const r = toCorrectedRule(rule);
    const allDates = (occurrencesMap[rk] || []).filter(
      d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
    );
    if (allDates.length === 0) continue;
    if (r.rule_family === 'lunar_tithi_recurring' || r.rule_family === 'weekday_recurring') {
      for (const date of allDates) {
        results.push({ slug: r.slug, ruleKey: rk, date, year, recurring: true });
      }
      continue;
    }
    for (const date of selectOccurrenceDates(r, allDates)) {
      results.push({ slug: r.slug, ruleKey: rk, date, year,
        ...(r.rule_family === 'lunar_tithi' && r.occurrence_policy === 'per_lunar_cycle'
          ? { occurrencePolicy: r.occurrence_policy } : {}),
      });
    }

    if (r.rule_family === 'lunar_tithi_span' && r.sub_observances) {
      for (const sub of r.sub_observances) {
        if (sub.launch_status === 'deferred') continue;
        const subDates = (occurrencesMap[sub.slug] || []).filter(
          d => new Date(d + 'T00:00:00Z').getUTCFullYear() === year
        );
        if (subDates.length > 0) {
          const hasStandalone = CANONICAL_RULES.some(cr => cr.slug === sub.slug && cr.rule_family !== 'lunar_tithi_span');
          if (!hasStandalone) {
            results.push({ slug: sub.slug, ruleKey: sub.slug, date: subDates[0], year });
          }
        }
      }
    }
  }

  return results;
}
