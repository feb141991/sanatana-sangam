export const CONDITION_EVALUATOR_VERSION = '1.0.0';

export interface LocationInput {
  lat: number;
  lon: number;
  tz: string; // IANA timezone, e.g. 'Asia/Kolkata'
}

export type LocationInputWithTz = LocationInput;

export type PeriodType =
  | 'sunrise'
  | 'sunset'
  | 'midday'
  | 'moonrise'
  | 'moonset'
  | 'nishita'
  | 'pradosha'
  | 'purvahna'
  | 'madhyahna'
  | 'aparahna'
  | 'sayahna'
  | 'brahma_muhurta'
  | 'sunset_vedha'
  | 'night_moonrise'
  | 'abhijit'
  | 'arunodaya';

export type PresenceMode = 'at' | 'prevails' | 'touches' | 'majority';
export type KaranaPresenceMode = PresenceMode | 'absent';

export interface BaseCondition {
  type: string;
}

export interface LunarMonthCondition extends BaseCondition {
  type: 'lunar_month';
  value: string;
  monthSystem: 'purnimanta' | 'amanta';
}

export interface PakshaCondition extends BaseCondition {
  type: 'paksha';
  value: 'shukla' | 'krishna';
}

export interface TithiCondition extends BaseCondition {
  type: 'tithi';
  value: number; // 1..15 (canonical within-paksha index). absolute indices (1..30) are deprecated.
  paksha?: 'shukla' | 'krishna';
}

export interface NakshatraCondition extends BaseCondition {
  type: 'nakshatra';
  value: string;
}

export interface TithiPresenceCondition extends BaseCondition {
  type: 'tithi_presence';
  tithi: number;
  period: PeriodType;
  mode: PresenceMode;
}

export interface NakshatraPresenceCondition extends BaseCondition {
  type: 'nakshatra_presence';
  nakshatra: string;
  period: PeriodType;
  mode: PresenceMode;
}

export interface KaranaPresenceCondition extends BaseCondition {
  type: 'karana_presence';
  karana: string;
  period: PeriodType;
  mode: KaranaPresenceMode;
}

/**
 * Holika Dahan date (approved by Pt Prince Sharma 2026-11-11; founder approval, not council ratified):
 * Purnima prevailing at pradosha with no Bhadra (Vishti karana) in it. If Bhadra covers the pradosha,
 * use the Bhadra-puccha (tail) part. The puccha length is a PROPOSED parameter (default 72 minutes,
 * 3 ghatikas) until confirmed. Satisfied only on the civil date on which the Dahan falls.
 */
export interface HolikaDahanCondition extends BaseCondition {
  type: 'holika_dahan';
  pucchaMinutes?: number;
}

/**
 * Raksha Bandhan date (founder-approved 2026-11-26, from the founder's summary of Dharmasindhu; not council ratified).
 * Primary: Shravana Purnima touches aparahna with no Bhadra (Vishti) in it. If no day passes:
 *   A. Purnima is present at sunrise on Day 2 and lasts at least `minUdayaMinutes` (3 muhurtas, 144 min) after it: Day 2.
 *   B. Otherwise: Day 1, with the ritual window after Bhadra ends, or in the Bhadra-puccha (last `pucchaMinutes`
 *      of Bhadra, PROPOSED length, the same 72 minutes Holika Dahan uses) when Bhadra runs past midnight.
 * Satisfied only on the civil date it resolves to.
 */
export interface RakshaBandhanCondition extends BaseCondition {
  type: 'raksha_bandhan';
  minUdayaMinutes?: number;
  pucchaMinutes?: number;
}

/** Day rules read from the books (see book-days.ts). */
export type BookRuleId =
  | 'navratri_start'
  | 'ram_navami'
  | 'vinayaka'
  | 'bhai_dooj'
  | 'janmashtami_smarta'
  | 'maha_navami'
  | 'vijaya_dashami'
  | 'evening_tithi'
  | 'naraka_chaturdashi'
  | 'lakshmi_puja'
  | 'full_day_else_later'
  | 'vasant_panchami'
  | 'holika_dahan'
  | 'spring_pratipada'
  | 'shivaratri'
  | 'later_sunrise'
  | 'saptami_shashthi'
  | 'pradosh'
  | 'sarva_pitru'
  | 'ekadashi_smarta'
  | 'ekadashi_vaishnava'
  | 'ekadashi_vaishnava_distinct'
  | 'makar_sankranti'
  | 'tithi_window'
  | 'purva_viddha'
  | 'shraddha'
  | 'ekadashi_parana'
  | 'first_daytime'
  | 'akshaya_tritiya'
  | 'savitri'
  | 'vyasa_purnima'
  | 'naga_panchami'
  | 'rath_yatra'
  | 'vamana'
  | 'ganga_dashahara'
  | 'champa_shashthi'
  | 'surya_shashthi'
  | 'patrika'
  | 'bhishma_panchaka'
  | 'shravana_dvadashi'
  | 'kapila_shashthi'
  | 'saraswati'
  | 'upakarma_rig'
  | 'upakarma_yajur'
  | 'mahadvadashi'
  | 'sankranti'
  | 'lunar_eclipse'
  | 'solar_eclipse'
  | 'sunrise_first'
  | 'sunset_second'
  | 'anant_chaturdashi'
  | 'durga_ashtami'
  | 'raksha_bandhan'
  | 'moonrise_tithi';

/** A part of the day a text names. See book-occasions.ts for the exact spans. */
export type BookWindow = 'forenoon' | 'midday' | 'afternoon' | 'evening' | 'pradosha' | 'arunodaya' | 'first_watch' | 'nishitha';

export interface BookRule {
  id: BookRuleId;
  /** Amanta lunar month. Omitted for monthly vrats and for the solar Sankranti. */
  month?: string;
  /** Tithi numbers 1..30 (Shukla Pratipada 1, Amavasya 30). */
  tithis?: number[];
  /** 'both' includes the extra (adhika) month when a month is named. */
  adhika?: 'nija' | 'both';
  /** tithi_window: the part of the day, and what the text does when two days, or neither, have the tithi there. */
  window?: BookWindow;
  both?: 'earlier' | 'later';
  neither?: 'earlier' | 'later' | 'none';
  /** tithi_window: the text does not say what to do on two days, so the choice is provisional. */
  tieSilent?: boolean;
  /** sankranti: the sign the Sun enters, 0 Mesha to 11 Meena. */
  rashi?: number;
  /** saraswati: which of the four days. */
  step?: 'avahan' | 'puja' | 'balidan' | 'visarjan';
  /** mahadvadashi: which of the eight. */
  kind?: 'unmilani' | 'vyanjuli' | 'trisparsha' | 'pakshavardhini' | 'jaya' | 'vijaya' | 'jayanti' | 'papanashini';
}

export interface BookDayCondition extends BaseCondition {
  type: 'book_day';
  rule: BookRule;
}

export interface ViddhaCondition extends BaseCondition {
  type: 'viddha';
  piercedBy: number; // e.g. 10
  atPeriod: 'arunodaya' | 'sunrise';
  action: 'shift_next' | 'shift_prev' | 'disqualify';
}

export interface GenericCondition extends BaseCondition {
  type: string;
  [key: string]: any;
}

export type RuleCondition =
  | LunarMonthCondition
  | PakshaCondition
  | TithiCondition
  | NakshatraCondition
  | TithiPresenceCondition
  | NakshatraPresenceCondition
  | KaranaPresenceCondition
  | HolikaDahanCondition
  | RakshaBandhanCondition
  | BookDayCondition
  | ViddhaCondition
  | GenericCondition;

export interface EvaluationReason {
  code: string;
  text: string;
  details?: Record<string, any>;
}

export interface ConditionEvaluationResult {
  conditionType: string;
  satisfied: boolean | 'indeterminate';
  reasons: EvaluationReason[];
  diagnostics: string[];
  window?: {
    name: string;
    startUtc: string;
    endUtc: string;
    startLocal: string;
    endLocal: string;
  };
  astronomy?: {
    tithiIndex?: number;
    tithiName?: string;
    nakshatraName?: string;
    paksha?: string;
    masaName?: string;
  };
}

export interface VariantEvaluationResult {
  ruleId: string;
  festivalId: string;
  civilDate: string;
  location: LocationInput;
  traditionProfile?: string;
  qualified: boolean | 'indeterminate';
  conditionResults: ConditionEvaluationResult[];
  reasons: EvaluationReason[];
  diagnostics: string[];
}

export type SourceTier = 1 | 2 | 3 | 4 | 5 | 6;

export interface SourceReference {
  id?: string;
  sourceName: string;
  textName?: string | null;
  publisher?: string | null;
  edition?: string | null;
  pageOrSection?: string | null;
  tier: SourceTier;
  tradition?: string | null;
  region?: string | null;
  scholarNotes?: string | null;
  copyrightStatus?: string | null;
  usagePermitted?: string | null;
  url?: string | null;
}

export interface ObservanceResult {
  festivalId: string;
  status: 'resolved' | 'ambiguous' | 'unresolved';
  civilDate: string | null;
  vedicDay?: { start: string; end: string } | null;
  windows?: {
    observance?: { start: string; end: string } | null;
    puja?: { start: string; end: string; name?: string } | null;
    paran?: { start: string; end: string } | null;
  } | null;
  location: {
    label: string;
    lat: number;
    lon: number;
    tz: string;
  };
  profile: {
    calendar: string;
    tradition: string;
  };
  versions: {
    panchangaCore: string;
    calendarProfile: string;
    ruleEngine: string;
    rule: string;
  };
  reasons: EvaluationReason[];
  alternatives: Array<{
    profile: {
      calendar: string;
      tradition: string;
    };
    civilDate: string | null;
    monthLabel?: string | null;
    note?: string | null;
  }>;
  confidence: 'high' | 'medium' | 'low';
  diagnostics: string[];
  sourceRefs: SourceReference[];
  reviewStatus: 'draft' | 'technical_ok' | 'in_review' | 'approved' | 'disputed' | 'reviewed';
  isPrimary: boolean; // Evaluated dynamically at read-time, not baked in
}
