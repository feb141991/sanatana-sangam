export * from './variant-qualifier';
import rulesJson from '../../../packages/dharma-rules/src/festivals/rules.json';
import type { BookRule, RuleCondition } from '@sangam/dharma-rules';

export interface DisputedVariant {
  variant_key: string;
  spiritual_tradition?: string;
  civil_date: string;
  source_ref: string;
  review_status: string;
}

export interface WindowSource {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  source_name: string;
  location_in_source: string;
  read_by_human: boolean;
  status: 'proposed' | 'unsourced' | 'reviewed' | 'ratified' | 'disputed';
}

export type SkippedTithiPolicy = 'previous_day' | 'following_day' | 'day_before' | 'day_after';

export interface SubObservance {
  tithi: number; // 1-15 within paksha or 1-30 absolute
  slug: string;
  display_name: string;
  emoji?: string;
  description?: string;
  devi_form?: string;
  rituals?: string[];
  kind?: 'major' | 'vrat' | 'regional';
  launch_status?: 'included' | 'deferred';
  citation?: string;
  /** Day rule read from the books. When present it decides this sub-observance's civil date. */
  book_rule?: BookRule;
  /** Optional tithi-at-ritual-window rule that selects this sub-observance's civil date. */
  date_selection?: {
    period: 'aparahna' | 'madhyahna' | 'pradosha' | 'nishita' | 'arunodaya' | 'sunrise';
    mode: 'at' | 'prevails' | 'touches' | 'majority';
  };
}

export interface ObservanceRule {
  slug: string;
  display_name: string;
  // Hindi (Devanagari) / Punjabi (Gurmukhi) renderings of display_name and
  // description, matching the dharm_veers *_local/*_pa convention. Optional
  // because most of the 97 rules don't have these yet -- backfilled per-slug
  // as translations land, not required for a rule to publish.
  display_name_local?: string;
  display_name_pa?: string;
  emoji: string;
  description: string;
  description_local?: string;
  description_pa?: string;
  kind: 'major' | 'vrat' | 'regional';
  tradition: 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'all';
  rule_family: 'solar_fixed' | 'lunar_tithi' | 'lunar_tithi_recurring' | 'weekday_recurring' | 'relative_to_other_observance' | 'nakshatra_based' | 'regional_calendar' | 'solar_sankranti' | 'solar_month_day' | 'lunar_tithi_span' | 'published_dates';
  verification_type: 'solar_fixed' | 'lunar_tithi' | 'nakshatra_based' | 'regional_calendar' | 'historical_commemoration' | 'solar_sankranti' | 'solar_month_day' | 'lunar_tithi_span';
  solar_month?: number; // 1-12
  solar_day?: number;   // 1-31
  // 0=Mesha..11=Meena (sidereal rashi index, Math.floor(sunSidereal/30)%12).
  // The observed civil date is the IST calendar date of the sankranti
  // transit instant -- verified against known public dates (Makar Sankranti
  // 2024's well-known shift to Jan 15, 2025/2026 both on Jan 14) with no
  // sunrise/sunset cutoff needed. See SolarSankrantiHandler in engine.ts.
  sankranti_rashi_index?: number;
  // solar_month_day rules (Tamil/Malayalam/Bengali/Odia regional solar new
  // years and month-day observances -- e.g. Puthandu, Vishu, Poila Boishakh).
  // Unlike solar_sankranti (a single pan-India IST date), which CIVIL DAY a
  // Sankranti belongs to is a regional convention -- see
  // @sangam/panchang-engine's solar-month module. `[S]`: the four
  // day-assignment rules are documented but not council-ratified, so every
  // result these produce also carries `ratified: false`. See
  // SolarMonthDayHandler in engine.ts.
  solar_month_profile?: 'tamil' | 'malayalam' | 'bengali' | 'odia';
  // Target rashi (0=Mesha..11=Meena) of the solar month this rule falls in.
  solar_month_target_rashi?: number;
  // 1-based day within that solar month (1 = new year / month-start day).
  solar_month_day_of_month?: number;
  // lunar_tithi_span fields (multi-day observance clusters such as Sharad/Chaitra Navratri)
  span_tithis?: number[];
  sub_observances?: SubObservance[];
  cluster_slug?: string;
  lunar_tithi_index?: number; // 1-30
  lunar_masa_name?: string;   // IMPORTANT: must match panchang.ts masaName output (shifted 2 months behind traditional)
  nanakshahi_month?: string;  // e.g. 'Vaisakh'
  nanakshahi_day?: number;    // 1-based day within the Nanakshahi month
  /**
   * published_dates rules: days read off another calendar's own published dates (Tibetan, Chinese, Thai), the same date
   * everywhere. A year that is not loaded gives no day: a Hindu month must never stand in for it.
   */
  published_dates?: { calendar: string; source: string; read_on: string; dates: string[] };
  relative_base_slug?: string;
  relative_offset_days?: number;
  nakshatra_name?: string;
  /** Preserve distinct lunar-cycle instances in the same civil year. This does
   * not make a named observance a generic recurring/auto-reviewed vrat. */
  occurrence_policy?: 'per_lunar_cycle';
  prefer_last_match?: boolean;
  allow_skipped_tithi?: boolean;
  skipped_tithi_policy?: SkippedTithiPolicy;
  recurring_tithi_indices?: number[];
  recurring_weekday?: number;
  route_kind?: 'vrat' | 'festival' | null;
  route_slug?: string | null;
  region?: string | null;
  /** Explicit profile applicability metadata; descriptive unless profile_scope is engine_enforced. */
  calendar_profiles?: string[];
  profile_scope?: 'descriptive' | 'engine_enforced';
  /** Day rule read from the books (dharma-rules/conditions/book-days.ts). When present it decides the date. */
  book_rule?: BookRule;
  /** A relative day that stays on its parent's calculated date although the parent now follows a book rule. */
  parent_reading?: 'calculated';
  /** Canonical conditions consumed by the condition-based evaluator. */
  evaluator_conditions?: RuleCondition[];
  /** Used only when no day satisfies evaluator_conditions; exactly one qualifying day is required. */
  evaluator_fallback_conditions?: RuleCondition[];
  /** Picks the one vrddhi candidate day that also satisfies these; otherwise scholar review. */
  evaluator_vrddhi_preference?: RuleCondition[];
  /** Pick the first or last day of a consecutive run that satisfies evaluator_conditions (vrddhi included). */
  evaluator_tie_break?: 'first_qualifying_day' | 'last_qualifying_day';
  /** If the selected day also satisfies these, the observance moves to the next civil day (Ekadashi: Dashami at Arunodaya). */
  evaluator_viddha_shift_conditions?: RuleCondition[];
  /**
   * A second day some families keep, shown beside the observance when it differs. It never becomes a second
   * occurrence row: two rows would read as a tradition dispute and put the observance under review.
   */
  evaluator_alternative_date?: {
    label: string;
    note: string;
    conditions: RuleCondition[];
    fallback_conditions?: RuleCondition[];
    tie_break?: 'first_qualifying_day' | 'last_qualifying_day';
  };
  /** previous_day: a tithi present at no sunrise (kshaya) is observed on the civil day it runs in. */
  evaluator_kshaya_day?: 'previous_day';
  relation?: {
    kind: 'series_child' | 'independent_offset' | 'alias' | 'convention';
    parent_slug?: string;
    offset_days?: number;
    status: 'declared' | 'proposed';
  };
  date_assignment?: {
    status: 'proposed' | 'founder_approved' | 'ratified';
    basis: 'lunar_tithi';
    tithi: number;
    // 'both' = a recurring observance that runs in both pakshas (ekadashi, pradosh-vrat): the tithi is the
    // within-paksha number and recurring_tithi_indices holds it twice (t and t + 15).
    paksha: 'shukla' | 'krishna' | 'both';
    lunar_month: string;
    month_system: 'amanta' | 'purnimanta';
    period: 'sunrise' | 'purvahna' | 'madhyahna' | 'aparahna' | 'pradosha' | 'nishita' | 'arunodaya' | 'moonrise' | 'sunset_vedha' | 'night_moonrise';
    mode: 'at' | 'touches' | 'prevails' | 'majority';
    skipped_tithi: 'previous_day' | 'following_day' | 'first_qualifying_date';
    tie_break: 'first_qualifying_date' | 'last_qualifying_date' | 'human_review';
  };
  window_source?: WindowSource;

  // ── Variant identity ──────────────────────────────────────────────────────
  // These fields exist in rules.json for rules that have per-tradition variants
  // (e.g. the two krishna-janmashtami rows). They are intentionally absent from
  // single-row rules, which carry no qualifier.
  //
  // `variant_key` is the canonical identity qualifier and takes precedence.
  // `sampradaya` is the older field on the janmashtami rows; used as fallback
  // when variant_key is absent. See ruleIdentityKey() in engine.ts.
  variant_key?: string;
  sampradaya?: string;
  spiritual_tradition?: string;

  // ── D1+D2 Corrected engine fields (Tracker 3.7, Stage 2) ─────────────────
  corrected_lunar_masa_name?: string;
  corrected_lunar_tithi_index?: number;
  corrected_month_system?: 'amanta' | 'purnimanta';
  /** Sidereal solar sign at local sunrise for a solar-month-qualified recurring tithi. */
  sunrise_solar_rashi?: number;
  adhika_policy?: 'nija' | 'adhika' | 'both';
  corrected_prefer_last_match?: boolean;
  /** Corrected engine: keep the second of two consecutive sunrises holding the tithi (Ekadashi, founder ruling 2026-11-26). */
  corrected_vrddhi_day?: 'second_sunrise';
  /** Corrected engine: Dashami at Arunodaya (96 min before sunrise) moves the day to the next civil day (Ekadashi, founder ruling 2026-11-26). */
  corrected_arunodaya_viddha?: 'next_day';
  corrected_allow_skipped_tithi?: boolean;
  corrected_skipped_tithi_policy?: SkippedTithiPolicy;
  // D34: which instant of the civil day determines the prevailing tithi.
  // Undefined/'sunrise' (default) matches every other lunar_tithi rule.
  // 'madhyahna' (solar noon) is a real, separately-documented dharma-śāstra
  // convention a handful of rules use instead -- see
  // docs/CALENDAR_ENGINE_ASSESSMENT.md D34. Corrected-engine only, matching
  // every other corrected_* field's scope.
  corrected_tithi_reference_time?: 'sunrise' | 'madhyahna';

  // ── Publication gating ────────────────────────────────────────────────────
  // These three decide whether a rule reaches a user, so they belong in the
  // type rather than behind `as` casts at each read site. They were cast-only
  // until a review pointed out that a gate the compiler cannot see is a gate
  // that silently accepts a typo -- `disputed_year: [2027]` would have parsed,
  // validated, and published the very date it was meant to withhold.

  /** Can we compute this honestly at all? Non-'computed' never publishes. */
  derivability?: 'computed' | 'requires_tradition_profile' | 'externally_curated';
  derivability_note?: string;
  /** Do we ship it now? A scheduling decision, distinct from derivability. */
  launch_status?: 'included' | 'deferred';
  ratification_note?: string;
  /** Tier-1..4 source citation for the rule's own (non-disputed) date. */
  citation?: string;
  /**
   * Years whose computed date is contested and must not be published.
   * Per-year because a rule can be sound in one year and disputed in the next.
   */
  disputed_years?: number[];
  disputed_variants?: DisputedVariant[];
}

export const CANONICAL_RULES: ObservanceRule[] = rulesJson as ObservanceRule[];

/** The names the Hindu calendar holds (hindu-calendar.ts), with the shared ones ('all'): Diwali and Guru Purnima. */
const HINDU_NAMES = new Set(
  CANONICAL_RULES
    .filter(rule => rule.tradition === 'hindu' || rule.tradition === 'all')
    .flatMap(rule => [rule.slug, ...(rule.sub_observances ?? []).map(part => part.slug)]),
);
export const isHinduObservance = (slug: string) => HINDU_NAMES.has(slug);
