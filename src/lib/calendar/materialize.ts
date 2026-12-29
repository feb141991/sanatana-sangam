import { RULE_ENGINE_VERSION, calculateObservancesForYearMasaGated } from './engine';
import { readAllRows } from './read-all-rows';
import { openBatch, closeBatch, buildSeriesInstanceKey, retireObsoleteBatchesForCompleteFamily, canonicalMaterializationIdentityKey, currentMaterializationProvenance } from './materialisation-batch';
import {
  evaluateVariant,
  type BookRule,
  type EvaluationReason,
  type RuleCondition,
  type SourceReference,
} from '@sangam/dharma-rules';
import { type LocationInput } from '@sangam/panchang-engine';
import { CANONICAL_RULES, isHinduObservance } from './rules';
import { regionalCalendarProvenanceFor, sgpcProofToAdd } from './regional-calendar-provenance';
import { HAND_DECIDED_WRITER, hasPersonReviewNote, WRITER_JAIN_BUDDHIST_NOTE } from './hand-decided';
import { founderDate } from './founder-dates';


type MaterializeOccurrenceRow = {
  id: string;
  definition_id: string;
  year: number;
  date: string;
  manual_date_override?: string | null;
  locked_for_regeneration?: boolean | null;
  final_date_source?: string | null;
  computed_latitude?: number | null;
  computed_longitude?: number | null;
  computed_timezone?: string | null;
  calendar_profile?: string | null;
  variant_key?: string | null;
  calculated_by?: string | null;
  review_notes?: string | null;
  publication_status?: string | null;
  review_status?: string | null;
  verification_status?: string | null;
  audit_status?: string | null;
};

type MaterializeMode = 'dry_run' | 'commit';

export type MaterializeYearSummary = {
  calculated: number;
  insertable: number;
  inserted: number;
  updated: number;
  skippedLocked: number;
  skippedManual: number;
  skippedProtected: number;
  missingDefinition: number;
};

export type MaterializeResult = {
  mode: MaterializeMode;
  years: number[];
  totalInserted: number;
  totalUpdated: number;
  summary: Record<number, MaterializeYearSummary>;
  /** Identities the database refused. Anything here means the run was not clean. */
  failures: OccurrenceWriteFailure[];
};

export type OccurrenceWriteFailure = { slug: string; year: number | null; reason: string };

export class OccurrenceWriteError extends Error {
  constructor(
    readonly failures: OccurrenceWriteFailure[],
    readonly inserted: number,
    readonly updated: number,
  ) {
    super(`${failures.length} observance write(s) failed: ${failures.map(f => `${f.slug} ${f.year}: ${f.reason}`).join('; ')}`);
    this.name = 'OccurrenceWriteError';
  }
}

// A database error is a plain object, not an Error: String() of it is "[object Object]".
function describeWriteError(error: unknown): string {
  if (error instanceof Error) return error.message;
  const e = error as { code?: string; message?: string; details?: string } | null;
  return e?.message ? [e.code, e.message, e.details].filter(Boolean).join(' ') : JSON.stringify(error);
}

function makeYearSummary(): MaterializeYearSummary {
  return {
    calculated: 0,
    insertable: 0,
    inserted: 0,
    updated: 0,
    skippedLocked: 0,
    skippedManual: 0,
    skippedProtected: 0,
    missingDefinition: 0,
  };
}

function canUpdateGeneratedRow(row: MaterializeOccurrenceRow): boolean {
  if (row.calculated_by && HAND_DECIDED_WRITER.test(row.calculated_by)) return false;
  if (hasPersonReviewNote(row)) return false;
  const source = row.final_date_source ?? 'legacy_seed';
  return source === 'calculation_engine' || source === 'calculation_engine_reviewed';
}

/** A generated date waits for a person's approval, unless its name is in APPROVED_JAIN_BUDDHIST. */
const NOT_YET_REVIEWED = {
  final_date_source: 'calculation_engine',
  audit_status: 'not_run',
  audit_failure_reason: null,
  last_audited_at: null,
  audit_retry_count: 0,
  verification_status: 'not_checked',
  verification_note: null,
  verification_confidence: null,
  verification_run_at: null,
  review_status: null,
  reviewed_at: null,
  review_notes: null,
};

/**
 * The Jain and Buddhist days approved for reminders in every year (founder, 30 December 2026): the ones that already
 * had reminders in 2027 and 2028. Only the founder adds a name. The Hindu ones are in save-hindu-calendar.ts; a Sikh day is final only with its printed SGPC date. Paryushana days 2 to 7 are shown without a
 * reminder, and Kathina has no date.
 */
export const APPROVED_JAIN_BUDDHIST: ReadonlySet<string> = new Set([
  'mahavir-jayanti', 'akshaya-tritiya-jain', 'paryushana-parva-begins', 'samvatsari-paryushana-ends',
  'das-lakshana-dharma-begins', 'jain-diwali-nirvana-ladnun', 'jain-new-year-pratipada', 'kartik-purnima-jain',
  'parinirvana-day', 'losar-tibetan-new-year', 'magha-puja', 'vesak-buddha-purnima', 'asalha-puja',
  'vassa-begins-rains-retreat', 'ullambana-ancestor-day', 'pavarana-end-of-vassa', 'sangha-day-loy-krathong', 'bodhi-day',
]);

/** The writer's own note does not hold the date (hasPersonReviewNote), so the day still follows its rule. */
const approvedEveryYear = (now: string) => ({
  ...NOT_YET_REVIEWED,
  final_date_source: 'calculation_engine_reviewed',
  audit_status: 'completed',
  last_audited_at: now,
  verification_status: 'verified',
  verification_note: 'Day from the calendar rules, for a festival the founder approved for every year.',
  verification_confidence: 'medium',
  verification_run_at: now,
  review_status: 'reviewed',
  reviewed_at: now,
  review_notes: WRITER_JAIN_BUDDHIST_NOTE,
});

const mayRemind = (row: MaterializeOccurrenceRow) =>
  row.review_status === 'reviewed' && row.verification_status === 'verified' && row.audit_status === 'completed';

type EvaluatorVariantDefinition = {
  variantId: string;
  spiritualTradition: string | null;
  isPrimary: boolean;
  sourceRefs?: SourceReference[];
  conditions: RuleCondition[];
};

export type EvaluatorRuleDefinition = {
  slug: string;
  windowDays: number;
  isRecurring?: boolean;
  variants: EvaluatorVariantDefinition[];
};

/** An evaluator replaces only the canonical reading it actually evaluates. */
export function baselineUsesEvaluator(occurrence: { slug: string; ruleKey?: string }): boolean {
  return EVALUATOR_RULES.some(evaluator => evaluator.slug === occurrence.slug && evaluator.variants.some(variant => {
    const canonical = resolveCanonicalEvaluatorVariant(evaluator, variant);
    if (!canonical) return true; // Existing evaluator-only variants retain their slug-level dispatch.
    const qualifier = canonical.variant_key ?? canonical.sampradaya;
    const key = qualifier ? `${canonical.slug}::${qualifier}` : canonical.slug;
    return occurrence.ruleKey === key;
  }));
}

function resolveCanonicalEvaluatorVariant(
  eRule: EvaluatorRuleDefinition,
  variant: EvaluatorVariantDefinition,
) {
  const candidates = CANONICAL_RULES.filter((rule) => rule.slug === eRule.slug);
  return candidates.find((rule) =>
    (variant.spiritualTradition !== null && rule.sampradaya === variant.spiritualTradition) ||
    rule.variant_key === variant.variantId,
  ) ?? (variant.variantId === 'smarta'
    ? candidates.find((rule) => rule.sampradaya?.startsWith('smarta'))
    : undefined) ?? (variant.variantId === 'standard'
    ? candidates.find((rule) => !rule.variant_key && !rule.sampradaya)
    : undefined) ?? (candidates.length === 1 ? candidates[0] : undefined);
}

function resolveEvaluatorConditions(
  eRule: EvaluatorRuleDefinition,
  variant: EvaluatorVariantDefinition,
): RuleCondition[] {
  const canonical = resolveCanonicalEvaluatorVariant(eRule, variant);
  if (canonical?.book_rule) return [{ type: 'book_day', rule: canonical.book_rule }];
  const conditions = canonical?.evaluator_conditions ?? variant.conditions;
  if (!conditions) {
    throw new Error(`Missing evaluator_conditions for ${eRule.slug}/${variant.variantId}`);
  }
  return conditions;
}

/** The book a day rule was read from, for rows dated by it. */
function bookSourceRefs(rule: BookRule): SourceReference[] {
  const sourceName = rule.id.startsWith('ekadashi_vaishnava') ? 'Hari Bhakti Vilasa' : 'Dharmasindhu';
  return [{ sourceName, tier: 2, copyrightStatus: 'public_domain', usagePermitted: 'academic_citation' }];
}

export const EVALUATOR_RULES: EvaluatorRuleDefinition[] = [
  {
    slug: 'maha-shivaratri',
    windowDays: 15,
    variants: [
      {
        variantId: 'smarta',
        spiritualTradition: 'smarta',
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Dharma Sindhu',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'Maha Shivaratri Vrata Nirnaya'
          }
        ],
        conditions: [
          { type: 'lunar_month', value: 'Magha', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 14, period: 'nishita', mode: 'prevails' },
        ],
      },
    ],
  },
  {
    slug: 'krishna-janmashtami',
    windowDays: 15,
    variants: [
      {
        variantId: 'smarta',
        spiritualTradition: 'smarta',
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Nirnaya Sindhu',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'Krishna Janmashtami Nirnaya'
          }
        ],
        conditions: [
          { type: 'lunar_month', value: 'Shravana', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 8, period: 'nishita', mode: 'touches' },
        ],
      },
      {
        variantId: 'vaishnava',
        // Must match a tradition_profiles.slug — observance_occurrences has a FK
        // on spiritual_tradition (migration 20260805195000). Use the persisted
        // Gaudiya profile slug rather than an evaluator-only alias.
        spiritualTradition: 'gaudiya_iskcon',
        isPrimary: false,
        sourceRefs: [
          {
            sourceName: 'Hari Bhakti Vilasa',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'Krishna Janmashtami Rohini Vrata'
          }
        ],
        conditions: [
          { type: 'lunar_month', value: 'Shravana', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          // Founder decision 2026-11-26: Ashtami at sunrise decides; Rohini is only the vrddhi preference
          // (rules.json evaluator_vrddhi_preference), never a gate that pushes the vrata onto Navami.
          { type: 'tithi_presence', tithi: 8, period: 'sunrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    // Moonrise of the night (Dharma Sindhu karma-kala; rite time from Narada Purana). Conditions and the
    // family-custom alternative date live in rules.json.
    slug: 'ahoi-ashtami',
    windowDays: 15,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Dharma Sindhu',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'General rule: the tithi present when the rite is done (the text does not name Ahoi)'
          }
        ],
        conditions: [
          { type: 'lunar_month', value: 'Ashwin', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 8, period: 'night_moonrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    slug: 'karva-chauth',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        // Generic rules are not a sampradaya. NULL satisfies the profile FK
        // without inventing a tradition_profiles row; variant_key still carries
        // the evaluator's "standard" reading identity.
        spiritualTradition: null,
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Dharma Sindhu',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'Karva Chauth Vrata'
          }
        ],
        conditions: [
          { type: 'lunar_month', value: 'Ashwin', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 4, period: 'moonrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    slug: 'sankashti-chaturthi',
    windowDays: 5,
    isRecurring: true,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Dharma Sindhu',
            tier: 2,
            copyrightStatus: 'public_domain',
            usagePermitted: 'academic_citation',
            pageOrSection: 'Sankashti Chaturthi Vrata'
          }
        ],
        conditions: [
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 4, period: 'moonrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    slug: 'pradosh-vrat',
    windowDays: 5,
    isRecurring: true,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          // Pradosh is selected when Trayodashi overlaps the Pradosha window;
          // requiring it to last through the *end* of the window incorrectly
          // drops valid days where Trayodashi ends during Pradosha.
          { type: 'tithi_presence', tithi: 13, period: 'pradosha', mode: 'touches' },
        ],
      },
    ],
  },
  {
    // Fortnightly (~24/year), both pakshas -- paksha-ambiguous by design
    // (rules.json's recurring_tithi_indices: [11, 26] is the same tithi in
    // both pakshas), matching the exact case evaluator.ts's own docstring
    // names as the paksha-ambiguous example: no `paksha` condition, so
    // isTithiMatching accepts either. No citation/dispute to model.
    slug: 'ekadashi',
    windowDays: 5,
    isRecurring: true,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'tithi_presence', tithi: 11, period: 'sunrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    // Purnima Vrat is selected from the Purnima tithi at Madhyahna, not only
    // at sunrise. When the tithi spans two Madhyahna windows, retain its first
    // qualifying civil date below. This matches the Drik convention that
    // shifts Purnima fasting to the preceding Chaturdashi when the tithi is
    // present during that day's Madhyahna.
    slug: 'purnima-vrat',
    windowDays: 5,
    isRecurring: true,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'paksha', value: 'shukla' },
          { type: 'tithi_presence', tithi: 15, period: 'madhyahna', mode: 'touches' },
        ],
      },
    ],
  },
  {
    slug: 'amavasya-vrat',
    windowDays: 5,
    isRecurring: true,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 15, period: 'sunrise', mode: 'at' },
        ],
      },
    ],
  },
  {
    slug: 'diwali',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'lunar_month', value: 'Ashwin', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 15, period: 'pradosha', mode: 'touches' },
        ],
      },
    ],
  },
  {
    slug: 'dhanteras',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'lunar_month', value: 'Ashwin', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 13, period: 'pradosha', mode: 'touches' },
        ],
      },
    ],
  },
  {
    slug: 'narasimha-jayanti',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'lunar_month', value: 'Vaishakha', monthSystem: 'amanta' },
          { type: 'paksha', value: 'shukla' },
          { type: 'tithi_presence', tithi: 14, period: 'sayahna', mode: 'majority' },
        ],
      },
    ],
  },
  {
    slug: 'holi',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        conditions: [
          { type: 'lunar_month', value: 'Phalguna', monthSystem: 'amanta' },
          // Holika Dahan (founder-approved 2026-11-11): Purnima at pradosha with no Bhadra; if Bhadra covers
          // the pradosha, the Bhadra-puccha (last 72 minutes of Bhadra, PROPOSED length). The condition is
          // satisfied only on the civil date the Dahan falls, which may be the pre-dawn after the Purnima evening.
          { type: 'holika_dahan', pucchaMinutes: 72 },
        ],
      },
    ],
  },
  {
    // Naraka Chaturdashi (Purvarunodaya) — COUNCIL RATIFIED 2026-08-23
    //
    // Sourced Fact:
    //   Rashtriya Panchang Saka 1948, Index #55 (p.7, English edition):
    //   "Naraka Chaturdasi (Purvarunodaya), Dipavali (S.India), Kali Puja, Dipavali" → 2026-11-08.
    //   Distinct canonical identity from diwali; not a deduplication target.
    //
    // Ratified Convention & Evaluator Representation:
    //   - Arunodaya window: defined as (local sunrise − 96 minutes) through local sunrise.
    //   - Month System Conversion Law: The rule record specifies Kartika purnimanta.
    //     Under the standard astronomical conversion law, Kartika Krishna paksha (purnimanta)
    //     corresponds to Ashwin Krishna paksha (amanta). The evaluator condition below
    //     uses Ashwin amanta to target this exact astronomical fortnight.
    //
    // Council Decision:
    //   Krishna Chaturdashi must prevail throughout the full 96-minute
    //   Arunodaya window. The user calculation location owns the civil date;
    //   Ujjain remains a labelled reference, never a silent fallback.
    //
    // Retirement gate: once the generic condition-evaluator path reads conditions
    //   directly from versioned rule data (D6 resolution), this hardcoded entry
    //   can be removed and replaced by the rule data record alone.
    slug: 'naraka-chaturdashi',
    windowDays: 35,
    variants: [
      {
        variantId: 'standard',
        spiritualTradition: null,
        isPrimary: true,
        sourceRefs: [
          {
            sourceName: 'Rashtriya Panchang Saka 1948',
            tier: 1 as const,
            copyrightStatus: 'government_publication' as const,
            usagePermitted: 'academic_citation' as const,
            pageOrSection: 'Index #55 (p.7, English edition) — "Naraka Chaturdasi (Purvarunodaya)" at 2026-11-08',
          },
        ],
        conditions: [
          { type: 'lunar_month', value: 'Ashwin', monthSystem: 'amanta' },
          { type: 'paksha', value: 'krishna' },
          { type: 'tithi_presence', tithi: 14, period: 'arunodaya', mode: 'prevails' },
        ],
      },
    ],
  },
  {
    slug: 'raksha-bandhan',
    windowDays: 35,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Shravana', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        // Founder-approved 2026-11-26 (not council ratified): Purnima at aparahna with no Bhadra; when no
        // day passes, Day 2 if Purnima lasts 3 muhurtas after its sunrise, else Day 1 after Bhadra (or its puccha).
        { type: 'raksha_bandhan', minUdayaMinutes: 144, pucchaMinutes: 72 },
      ],
    }],
  },
  {
    slug: 'yogini-ekadashi',
    windowDays: 3,
    variants: [{
      variantId: 'vaishnava_vidhava',
      spiritualTradition: null,
      isPrimary: false,
      conditions: [
        { type: 'lunar_month', value: 'Ashadha', monthSystem: 'purnimanta' },
        { type: 'paksha', value: 'krishna' },
        { type: 'tithi_presence', tithi: 11, period: 'arunodaya', mode: 'prevails' },
      ],
    }],
  },
  {
    slug: 'chhath-puja',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Kartika', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        { type: 'tithi_presence', tithi: 6, period: 'sayahna', mode: 'touches' },
      ],
    }],
  },
  {
    slug: 'vinayaka-chaturthi',
    windowDays: 5,
    isRecurring: true,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'paksha', value: 'shukla' },
        { type: 'tithi_presence', tithi: 4, period: 'madhyahna', mode: 'touches' },
      ],
    }],
  },
  {
    slug: 'vasant-panchami',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Magha', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        { type: 'tithi_presence', tithi: 5, period: 'purvahna', mode: 'touches' },
      ],
    }],
  },
  {
    slug: 'akshaya-tritiya',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Vaishakha', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        // Founder ruling 2026-11-26: Tritiya at sunrise (Udaya); rules.json evaluator_tie_break takes the first of two.
        { type: 'tithi_presence', tithi: 3, period: 'sunrise', mode: 'at' },
      ],
    }],
  },
  {
    slug: 'hartalika-teej',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Bhadrapada', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        // Founder ruling 2026-11-26: Tritiya at sunrise (Udaya); rules.json evaluator_tie_break takes the first of two.
        { type: 'tithi_presence', tithi: 3, period: 'sunrise', mode: 'at' },
      ],
    }],
  },
  {
    slug: 'anant-chaturdashi-ganesh-visarjan',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Bhadrapada', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        { type: 'tithi_presence', tithi: 14, period: 'purvahna', mode: 'touches' },
      ],
    }],
  },
  {
    slug: 'kartik-purnima',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Kartika', monthSystem: 'amanta' },
        { type: 'paksha', value: 'shukla' },
        { type: 'tithi_presence', tithi: 15, period: 'pradosha', mode: 'touches' },
      ],
    }],
  },
  {
    slug: 'mahalaya-amavasya',
    windowDays: 15,
    variants: [{
      variantId: 'standard',
      spiritualTradition: null,
      isPrimary: true,
      conditions: [
        { type: 'lunar_month', value: 'Bhadrapada', monthSystem: 'amanta' },
        { type: 'paksha', value: 'krishna' },
        { type: 'tithi_presence', tithi: 15, period: 'aparahna', mode: 'touches' },
      ],
    }],
  },
];

function offsetDateStr(dateStr: string, offsetDays: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * If one recurring observance's tithi overlaps two consecutive ritual windows,
 * use the first qualifying civil date. For Purnima this is the first Madhyahna
 * overlap; for Pradosh it is the first evening overlap. Both are location-aware
 * because qualification uses the local ritual window.
 */
function selectFirstOfConsecutiveDates<T extends { date: string }>(items: T[]): T[] {
  const sorted = [...new Map(items.map(item => [item.date, item])).values()]
    .sort((a, b) => a.date.localeCompare(b.date));
  const dates = new Set(sorted.map(item => item.date));
  return sorted.filter(item => !dates.has(offsetDateStr(item.date, -1)));
}

const evaluatorRunCache = new Map<string, {
  resolved: EvaluatorResolvedOccurrence[];
  unresolved: ReviewQueueItem[];
}>();

export function clearEvaluatorRunCache(): void {
  evaluatorRunCache.clear();
}

type EvaluatorDayMatch = { date: string; reasoning: EvaluationReason[]; diagnostics: string[] };

/**
 * Picks the one resolved day for an evaluator variant, or null for review.
 * 1. Exactly one primary-qualified day and no vrddhi candidate: that day.
 * 2. No primary-qualified day, two or more vrddhi candidates and a preference (rules.json
 *    evaluator_vrddhi_preference): the one candidate that also satisfies it, if exactly one does.
 * 3. No primary-qualified day, no vrddhi candidate and a fallback (rules.json
 *    evaluator_fallback_conditions): the one window day that satisfies it, if exactly one does and it is not vrddhi.
 * 0. A tie-break (rules.json evaluator_tie_break) is checked first: when the qualifying days, vrddhi candidates
 *    included, form one unbroken run of consecutive civil days, the first or last of them. A broken run stays
 *    unresolved; no qualifying day goes on to the fallback.
 * Afterwards, with rules.json evaluator_kshaya_day "previous_day", a day chosen for a tithi present at no sunrise
 * (kshaya) moves back to the civil day in which that tithi runs. Then, if the chosen day satisfies rules.json evaluator_viddha_shift_conditions, it moves to the next civil day.
 * Anything else stays unresolved: this never chooses between two days on its own.
 */
export function selectEvaluatorMatch(input: Parameters<typeof selectEvaluatorDay>[0]): EvaluatorDayMatch | null {
  let match = selectEvaluatorDay(input);
  if (match && input.kshayaDay === 'previous_day' && match.diagnostics.includes('kshaya_tithi')) {
    // A tithi present at no sunrise runs inside the previous civil day (sunrise to sunrise); observe it there.
    match = { ...match, date: offsetDateStr(match.date, -1), diagnostics: [...match.diagnostics, 'kshaya_previous_day'] };
  }
  if (!match || !input.shiftConditions?.length) return match;
  if (input.evaluate(input.shiftConditions, match.date).qualified !== true) return match;
  return { ...match, date: offsetDateStr(match.date, 1), diagnostics: [...match.diagnostics, 'arunodaya_viddha_shift'] };
}

function selectEvaluatorDay(input: {
  qualified: EvaluatorDayMatch[];
  vrddhiDates: EvaluatorDayMatch[];
  vrddhiPreference?: RuleCondition[];
  fallbackConditions?: RuleCondition[];
  tieBreak?: 'first_qualifying_day' | 'last_qualifying_day';
  shiftConditions?: RuleCondition[];
  kshayaDay?: 'previous_day';
  windowDates: string[];
  evaluate: (conditions: RuleCondition[], date: string) => { qualified: boolean | 'indeterminate'; reasoning: EvaluationReason[]; diagnostics: string[] };
}): EvaluatorDayMatch | null {
  const { qualified, vrddhiDates, vrddhiPreference, fallbackConditions, tieBreak, windowDates, evaluate } = input;
  if (tieBreak) {
    const run = [...qualified, ...vrddhiDates].sort((a, b) => a.date.localeCompare(b.date));
    if (run.length === 1) return run[0];
    if (run.length > 1) {
      const unbroken = run.every((day, i) => i === 0 || offsetDateStr(run[i - 1].date, 1) === day.date);
      if (!unbroken) return null;
      const picked = tieBreak === 'first_qualifying_day' ? run[0] : run[run.length - 1];
      return { ...picked, diagnostics: [...picked.diagnostics, tieBreak === 'first_qualifying_day' ? 'tie_break_first' : 'tie_break_last'] };
    }
  }
  if (qualified.length === 1 && vrddhiDates.length === 0) return qualified[0];
  if (qualified.length > 0) return null;

  if (vrddhiDates.length > 1 && vrddhiPreference?.length) {
    const preferred = vrddhiDates.filter(v => evaluate(vrddhiPreference, v.date).qualified === true);
    return preferred.length === 1 ? { ...preferred[0], diagnostics: [...preferred[0].diagnostics, 'vrddhi_preference'] } : null;
  }

  if (vrddhiDates.length === 0 && fallbackConditions?.length) {
    const hits: EvaluatorDayMatch[] = [];
    for (const date of windowDates) {
      const res = evaluate(fallbackConditions, date);
      if (res.qualified === true && !res.diagnostics.includes('vrddhi_tithi')) {
        hits.push({ date, reasoning: res.reasoning, diagnostics: res.diagnostics });
      }
    }
    return hits.length === 1 ? { ...hits[0], diagnostics: [...hits[0].diagnostics, 'fallback_conditions'] } : null;
  }
  return null;
}

export function calculateOccurrencesWithEvaluator(
  year: number,
  location: LocationInput = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' },
): {
  resolved: Array<{
    slug: string;
    date: string;
    year: number;
    /**
     * The instance this row is a reading OF -- the baseline occurrence's date.
     *
     * Not the published date. A variant may resolve days away from its anchor;
     * that is exactly what makes it a variant, and why the published date cannot
     * serve as identity. Two rows sharing an anchor are the same observance seen
     * two ways; two rows with different anchors are different observances.
     */
    instance_anchor: string;
    recurring?: boolean;
    occurrencePolicy?: 'per_lunar_cycle';
    variant_key?: string;
    spiritual_tradition?: string | null;
    is_primary_variant?: boolean;
    reasons?: EvaluationReason[] | null;
    diagnostics?: string[] | null;
    source_refs?: SourceReference[];
  }>;
  unresolved: ReviewQueueItem[];
} {
  const cacheKey = `${year}:${location.lat.toFixed(4)}:${location.lon.toFixed(4)}:${location.tz}`;
  const cached = evaluatorRunCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  // Shared with calculateObservancesForYear's non-evaluator branch -- see
  // LEGACY_ONLY_PENDING_MUHURTA_EVALUATOR in engine.ts. Using the same
  // function here (rather than re-deriving USE_CORRECTED_MASA locally, as
  // this used to) means a slug the evaluator doesn't cover yet (e.g.
  // purnima-vrat/amavasya-vrat) still gets the same legacy protection it
  // gets when the evaluator is off, instead of silently falling back to
  // raw corrected-engine output the moment USE_CONDITION_EVALUATOR flips on.
  const baseline = calculateObservancesForYearMasaGated(year, location);
  const finalOccurrences: EvaluatorResolvedOccurrence[] = [];
  const unresolved: ReviewQueueItem[] = [];

  for (const occ of baseline) {
    if (!baselineUsesEvaluator(occ)) {
      const rule = CANONICAL_RULES.find(candidate => {
        const qualifier = candidate.variant_key ?? candidate.sampradaya;
        const key = qualifier ? `${candidate.slug}::${qualifier}` : candidate.slug;
        return key === occ.ruleKey;
      });
      // A Vaishnava Ekadashi row exists only when its day differs from the Smarta one, a day or two earlier.
      const isVaishnavaDay = rule?.book_rule?.id === 'ekadashi_vaishnava_distinct';
      const smartaDate = isVaishnavaDay
        ? baseline.find(item => item.slug === occ.slug && item.ruleKey !== occ.ruleKey &&
            item.date >= offsetDateStr(occ.date, -2) && item.date <= offsetDateStr(occ.date, 2))?.date
        : undefined;
      finalOccurrences.push({
        slug: occ.slug,
        date: occ.date,
        year: occ.year,
        // A rule with no variants is its own instance; a Vaishnava day is a reading of the Smarta one.
        instance_anchor: smartaDate ?? occ.date,
        recurring: occ.recurring,
        occurrencePolicy: occ.occurrencePolicy,
        variant_key: rule?.variant_key ?? rule?.sampradaya ?? 'legacy-default',
        spiritual_tradition: rule?.spiritual_tradition ?? null,
        is_primary_variant: !isVaishnavaDay,
        reasons: null,
        diagnostics: null,
      });
    }
  }

  for (const eRule of EVALUATOR_RULES) {
    for (const variant of eRule.variants) {
      const canonicalVariant = resolveCanonicalEvaluatorVariant(eRule, variant);
      const canonicalIdentity = canonicalVariant
        ? (canonicalVariant.variant_key || canonicalVariant.sampradaya
          ? `${canonicalVariant.slug}::${canonicalVariant.variant_key ?? canonicalVariant.sampradaya}`
          : canonicalVariant.slug)
        : null;
      const candidates = baseline.filter((occ: { slug: string; ruleKey?: string }) =>
        occ.slug === eRule.slug && (!canonicalIdentity || occ.ruleKey === canonicalIdentity),
      );
      if (candidates.length === 0) continue;

      for (const candidate of candidates) {
        const windowSize = eRule.windowDays;
        const conditions = resolveEvaluatorConditions(eRule, variant);
        const qualified: Array<{ date: string; reasoning: EvaluationReason[]; diagnostics: string[] }> = [];
        const vrddhiDates: Array<{ date: string; reasoning: EvaluationReason[]; diagnostics: string[] }> = [];
        const allEvaluationResults: Array<{
          date: string;
          qualified: boolean | 'indeterminate';
          reasons: EvaluationReason[];
          diagnostics: string[];
        }> = [];

        for (let offset = -windowSize; offset <= windowSize; offset++) {
          const checkDate = offsetDateStr(candidate.date, offset);
          const res = evaluateVariant(
            {
              ruleId: variant.variantId,
              festivalId: eRule.slug,
              traditionProfile: variant.spiritualTradition ?? undefined,
              conditions,
            },
            checkDate,
            location
          );

          allEvaluationResults.push({
            date: checkDate,
            qualified: res.qualified,
            reasons: res.reasons,
            diagnostics: res.diagnostics,
          });

          if (res.qualified === true) {
            const hasVrddhi = res.diagnostics.includes('vrddhi_tithi');
            const item = {
              date: checkDate,
              reasoning: res.reasons,
              diagnostics: res.diagnostics,
            };
            if (hasVrddhi) {
              vrddhiDates.push(item);
            } else {
              qualified.push(item);
            }
          }
        }

        const selectedQualified = eRule.slug === 'purnima-vrat' || eRule.slug === 'pradosh-vrat'
          ? selectFirstOfConsecutiveDates(qualified)
          : qualified;

        const evaluateWith = (ruleConditions: RuleCondition[], checkDate: string) => evaluateVariant(
          {
            ruleId: variant.variantId,
            festivalId: eRule.slug,
            traditionProfile: variant.spiritualTradition ?? undefined,
            conditions: ruleConditions,
          },
          checkDate,
          location,
        );
        const match = selectEvaluatorMatch({
          qualified: selectedQualified,
          vrddhiDates,
          vrddhiPreference: canonicalVariant?.evaluator_vrddhi_preference,
          fallbackConditions: canonicalVariant?.evaluator_fallback_conditions,
          tieBreak: canonicalVariant?.evaluator_tie_break,
          shiftConditions: canonicalVariant?.evaluator_viddha_shift_conditions,
          kshayaDay: canonicalVariant?.evaluator_kshaya_day,
          windowDates: Array.from({ length: windowSize * 2 + 1 }, (_, i) => offsetDateStr(candidate.date, i - windowSize)),
          evaluate: (ruleConditions, checkDate) => {
            const res = evaluateWith(ruleConditions, checkDate);
            return { qualified: res.qualified, reasoning: res.reasons, diagnostics: res.diagnostics };
          },
        });

        const alternative = canonicalVariant?.evaluator_alternative_date;
        if (match && alternative) {
          const windowDates = Array.from({ length: windowSize * 2 + 1 }, (_, i) => offsetDateStr(candidate.date, i - windowSize));
          const days = windowDates.map(date => ({ date, res: evaluateWith(alternative.conditions, date) }))
            .filter(day => day.res.qualified === true)
            .map(day => ({ date: day.date, reasoning: day.res.reasons, diagnostics: day.res.diagnostics }));
          const other = selectEvaluatorMatch({
            qualified: days.filter(day => !day.diagnostics.includes('vrddhi_tithi')),
            vrddhiDates: days.filter(day => day.diagnostics.includes('vrddhi_tithi')),
            fallbackConditions: alternative.fallback_conditions,
            tieBreak: alternative.tie_break,
            windowDates,
            evaluate: (ruleConditions, checkDate) => {
              const res = evaluateWith(ruleConditions, checkDate);
              return { qualified: res.qualified, reasoning: res.reasons, diagnostics: res.diagnostics };
            },
          });
          if (other && other.date !== match.date) {
            match.reasoning = [...match.reasoning, {
              code: 'alternative_date',
              text: alternative.note,
              details: { date: other.date, label: alternative.label },
            }];
          }
        }

        if (match) {
          finalOccurrences.push({
            slug: eRule.slug,
            date: match.date,
            year: year,
            instance_anchor: eRule.slug === 'yogini-ekadashi'
              ? baseline.find(item => item.ruleKey === 'yogini-ekadashi::smarta' &&
                  item.date >= offsetDateStr(candidate.date, -2) &&
                  item.date <= offsetDateStr(candidate.date, 2))?.date ?? candidate.date
              : candidate.date,
            recurring: eRule.isRecurring,
            occurrencePolicy: candidate.occurrencePolicy,
            variant_key: variant.variantId,
            spiritual_tradition: variant.spiritualTradition,
            is_primary_variant: variant.isPrimary,
            reasons: match.reasoning,
            diagnostics: match.diagnostics,
            source_refs: canonicalVariant?.book_rule ? bookSourceRefs(canonicalVariant.book_rule) : variant.sourceRefs ?? [],
          });
        } else {
          let ambiguity_type: ReviewQueueAmbiguityType;
          let reasoning: string;
          let candidate_dates: string[];

          if (vrddhiDates.length > 0) {
            ambiguity_type = 'vrddhi_tithi';
            reasoning = `Scholar review pending: Vrddhi tithi spans two sunrises (qualified on ${vrddhiDates.map(v => v.date).join(', ')}).`;
            candidate_dates = vrddhiDates.map(v => v.date);
          } else if (selectedQualified.length > 1) {
            ambiguity_type = 'multiple_qualified_dates';
            reasoning = `Ambiguous: multiple dates qualified (${selectedQualified.map(q => q.date).join(', ')}).`;
            candidate_dates = selectedQualified.map(q => q.date);
          } else {
            ambiguity_type = 'no_qualified_date';
            reasoning = 'No qualified date found in window.';
            candidate_dates = [];
          }

          unresolved.push({
            slug: eRule.slug,
            year: year,
            variant_key: variant.variantId,
            spiritual_tradition: variant.spiritualTradition,
            calendar_profile: 'legacy-ujjain',
            ambiguity_type,
            reasoning,
            candidate_dates,
            source_refs: variant.sourceRefs ?? [],
            evaluator_details: {
              ruleId: variant.variantId,
              festivalId: eRule.slug,
              windowSize,
              allEvaluations: allEvaluationResults,
              diagnostics: vrddhiDates.length > 0 ? ['vrddhi_tithi'] : (selectedQualified.length > 1 ? ['multiple_candidates'] : ['zero_candidates']),
            },
          });
        }
      }
    }
  }

  const resolvedOccurrences: EvaluatorResolvedOccurrence[] = [];
  for (const occ of finalOccurrences) {
    const rule = CANONICAL_RULES.find(r => r.slug === occ.slug);
    if (rule && rule.rule_family === 'relative_to_other_observance') {
      const baseSlug = rule.relation?.parent_slug ?? rule.relative_base_slug;
      const baseOccs = baseSlug ? finalOccurrences.filter(o => o.slug === baseSlug) : [];
      if (rule.book_rule || rule.parent_reading === 'calculated') {
        // It has its own date already; it only takes the parent's variant identity.
        const parent = baseOccs[0];
        resolvedOccurrences.push(parent ? {
          ...occ,
          variant_key: parent.variant_key,
          spiritual_tradition: parent.spiritual_tradition,
          is_primary_variant: parent.is_primary_variant,
          source_refs: rule.book_rule && rule.tradition === 'hindu' ? bookSourceRefs(rule.book_rule) : parent.source_refs ?? [],
        } : occ);
      } else if (baseSlug) {
        for (const baseOcc of baseOccs) {
          const bd = new Date(founderDate(baseSlug, baseOcc.date) + 'T00:00:00Z');
          const offset = rule.relation?.offset_days ?? rule.relative_offset_days ?? 0;
          const rd = new Date(bd.getTime() + offset * 24 * 60 * 60 * 1000);
          const y = rd.getUTCFullYear();
          const m = String(rd.getUTCMonth() + 1).padStart(2, '0');
          const day = String(rd.getUTCDate()).padStart(2, '0');
          resolvedOccurrences.push({
            ...occ,
            date: `${y}-${m}-${day}`,
            variant_key: baseOcc.variant_key,
            spiritual_tradition: baseOcc.spiritual_tradition,
            is_primary_variant: baseOcc.is_primary_variant,
            source_refs: baseOcc.source_refs ?? [],
          });
        }
      }
    } else {
      resolvedOccurrences.push(occ);
    }
  }

  const disputedItems = collectDisputedUnresolvedItems(year);
  for (const dItem of disputedItems) {
    const exists = unresolved.some(
      u => u.slug === dItem.slug && u.year === dItem.year &&
        u.variant_key === dItem.variant_key &&
        u.spiritual_tradition === dItem.spiritual_tradition,
    );
    if (!exists) {
      unresolved.push(dItem);
    }
  }

  const result = { resolved: resolvedOccurrences, unresolved };
  evaluatorRunCache.set(cacheKey, result);
  return result;
}

export type ReviewQueueAmbiguityType =
  | 'no_qualified_date'
  | 'multiple_qualified_dates'
  | 'vrddhi_tithi'
  | 'disputed_ratification'
  | 'engine_error';

export type ReviewQueueItem = {
  definition_id?: string;
  slug: string;
  year: number;
  variant_key: string;
  spiritual_tradition: string | null;
  calendar_profile: string;
  /**
   * Why this occurrence could not be published.
   *
   * The first three are things the ENGINE noticed about the sky or the rule:
   * no date qualified, several did, or a vrddhi tithi spans two sunrises.
   * Each is a legitimate "we cannot tell yet".
   *
   * `engine_error` is different in kind: it means a REVIEWER has determined
   * that we are wrong -- typically by comparing against an authority, which
   * is what the 4.3 Tier-1 harness now makes possible. It is never set by the
   * engine, because an engine cannot know it is wrong; that is the whole
   * reason external validation exists.
   *
   * It is deliberately NOT a fourth user-facing state. To a user, "we are
   * uncertain", "your location moved it" and "we got it wrong" all mean the
   * same thing -- this date is not confirmed -- and inviting them to compare
   * our confessions would be noise. What differs is operational: an
   * engine_error must WITHHOLD the date (it is known wrong, and the contract
   * already forbids showing a guessed date with a caveat) and should reach a
   * person, where the others are ordinary queue items.
   */
  ambiguity_type: ReviewQueueAmbiguityType;
  reasoning: string;
  candidate_dates: string[];
  evaluator_details: Record<string, unknown>;
  source_refs: SourceReference[];
};

type EvaluatorResolvedOccurrence = {
  slug: string;
  date: string;
  year: number;
  instance_anchor: string;
  recurring?: boolean;
  occurrencePolicy?: 'per_lunar_cycle';
  variant_key: string;
  spiritual_tradition: string | null;
  is_primary_variant: boolean;
  reasons: EvaluationReason[] | null;
  diagnostics: string[] | null;
  source_refs?: SourceReference[];
};

type ReviewQueueRow = {
  definition_id: string;
  year: number;
  calendar_profile: string;
  spiritual_tradition: string | null;
  variant_key: string;
  location_label: string;
  computed_latitude: number;
  computed_longitude: number;
  computed_timezone: string;
  ambiguity_type: ReviewQueueAmbiguityType;
  reasoning: string;
  candidate_dates: string[];
  evaluator_details: Record<string, unknown>;
  source_refs: SourceReference[];
  review_status: 'pending_review';
};

export type ReviewQueuePersistenceClient = {
  from(table: 'observance_review_queue'): {
    upsert(
      rows: ReviewQueueRow[],
      options: { onConflict: string },
    ): PromiseLike<{ error: unknown | null }>;
  };
};

/**
 * Matches "<sourceName>, <publisher>, <edition>, <pageOrSection>[ -- <note>]" --
 * the structural shape every citation/source_ref in rules.json follows today.
 * `publisher` is pinned to Positional Astronomy Centre because that is the only
 * Tier-1 publisher this codebase has sourced citations from so far (see
 * docs/sources/rashtriya-panchang-saka-1948.manifest.md); a new Tier-1 source
 * needs its own publisher pattern added here deliberately, not a silent match.
 */
const RASHTRIYA_PANCHANG_CITATION_RE =
  /^(.*?),\s*(Positional Astronomy Centre[^,]*\([^)]*\))\s*,\s*(English edition)\s*,\s*(.*?)(?:\s+--\s+|$)/;

export function parseTypedSourceRefs(sourceRefStr?: string, ruleCitation?: string): SourceReference[] {
  const text = sourceRefStr || ruleCitation;
  if (!text) return [];

  const match = text.match(RASHTRIYA_PANCHANG_CITATION_RE);
  if (match) {
    const [, sourceName, publisher, edition, pageOrSection] = match;
    return [{
      sourceName,
      publisher,
      edition,
      pageOrSection,
      tier: 1,
    }];
  }

  // Fail closed: if source tier cannot be verified, throw observable error
  throw new Error(`[Calendar Governance] Unverified source reference tier for: "${text}"`);
}

export function collectDisputedUnresolvedItems(year: number): ReviewQueueItem[] {
  const items: ReviewQueueItem[] = [];
  const seenKeys = new Set<string>();

  for (const rule of CANONICAL_RULES) {
    if (!rule.disputed_variants || rule.disputed_variants.length === 0) continue;

    // A disputed variant may be emitted ONLY when the requested year is explicitly in disputed_years.
    // launch_status = 'deferred' must NEVER replicate dated variants into every year!
    const isExplicitlyDisputedForYear = Array.isArray(rule.disputed_years) && rule.disputed_years.includes(year);
    if (!isExplicitlyDisputedForYear) continue;

    for (const dv of rule.disputed_variants) {
      if (!dv.civil_date || typeof dv.civil_date !== 'string') {
        throw new Error(`[Calendar Governance] Malformed civil_date on disputed variant for ${rule.slug}`);
      }

      // Validate civil_date format YYYY-MM-DD
      const dateMatch = /^\d{4}-\d{2}-\d{2}$/.test(dv.civil_date);
      const dateYear = parseInt(dv.civil_date.slice(0, 4), 10);
      if (!dateMatch || Number.isNaN(dateYear)) {
        throw new Error(`[Calendar Governance] Invalid civil_date format "${dv.civil_date}" on disputed variant for ${rule.slug}`);
      }

      // Validate civil_date belongs to requested year
      if (dateYear !== year || !dv.civil_date.startsWith(`${year}-`)) {
        // Mismatched year — fail closed: do not emit into this year's queue
        continue;
      }

      const spiritualTradition = dv.spiritual_tradition ?? rule.spiritual_tradition ?? null;
      const key = `${rule.slug}|${year}|legacy-ujjain|23.1765,75.7885|${spiritualTradition ?? ''}|${dv.variant_key}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      // Typed source references with verified Tier
      const sourceRefs = parseTypedSourceRefs(dv.source_ref, rule.citation);

      items.push({
        slug: rule.slug,
        year: year,
        variant_key: dv.variant_key,
        spiritual_tradition: spiritualTradition,
        calendar_profile: 'legacy-ujjain',
        ambiguity_type: 'disputed_ratification',
        reasoning: dv.source_ref ? `Disputed variant pending council ratification: ${dv.source_ref}` : 'Disputed variant pending council ratification.',
        candidate_dates: [dv.civil_date],
        source_refs: sourceRefs,
        evaluator_details: {
          ruleId: dv.variant_key,
          festivalId: rule.slug,
          source_refs: sourceRefs,
          diagnostics: ['disputed_ratification'],
        },
      });
    }
  }

  return items;
}

export async function persistReviewQueueItems(
  supabase: ReviewQueuePersistenceClient,
  items: ReviewQueueItem[],
  definitionsBySlug: Map<string, string>,
): Promise<{ count: number }> {
  if (items.length === 0) return { count: 0 };

  const queueRows: ReviewQueueRow[] = [];
  const missingDefinitions = new Set<string>();
  for (const item of items) {
    const defId = item.definition_id || definitionsBySlug.get(item.slug);
    if (!defId) {
      missingDefinitions.add(item.slug);
      continue;
    }
    queueRows.push({
      definition_id: defId,
      year: item.year,
      calendar_profile: item.calendar_profile || 'legacy-ujjain',
      spiritual_tradition: item.spiritual_tradition || null,
      variant_key: item.variant_key,
      location_label: 'Ujjain, India',
      computed_latitude: 23.1765,
      computed_longitude: 75.7885,
      computed_timezone: 'Asia/Kolkata',
      ambiguity_type: item.ambiguity_type,
      reasoning: item.reasoning,
      candidate_dates: item.candidate_dates,
      evaluator_details: item.evaluator_details,
      source_refs: item.source_refs || [],
      review_status: 'pending_review',
    });
  }

  if (missingDefinitions.size > 0) {
    throw new Error(
      `[Calendar Governance] Review queue definitions missing for: ${[...missingDefinitions].sort().join(', ')}`,
    );
  }

  const { error: queueError } = await supabase
    .from('observance_review_queue')
    .upsert(queueRows, {
      onConflict: 'definition_id,year,calendar_profile,computed_latitude,computed_longitude,spiritual_tradition,variant_key',
    });

  if (queueError) {
    console.error('[Materialize Review Queue] Upsert error:', queueError);
    throw queueError;
  }

  return { count: queueRows.length };
}

/**
 * Commits occurrence rows under a materialisation batch.
 *
 * Everything the read path needs but cannot infer is recorded here, at the only
 * moment it is known: a stable `series_instance_key` derived from the instance
 * ANCHOR (never the published date, which two variants of one instance disagree
 * on by definition), and a batch carrying expected against produced.
 *
 * THREE CORRECTIONS OVER THE FIRST VERSION, ALL FROM REVIEW
 *
 * 1. EXPECTED comes from the engine's COMPLETE output for the identity, not from
 *    `toInsert.length`. Those differ on every incremental run -- toInsert has
 *    already had existing, locked and duplicate rows filtered out of it, so it
 *    means "rows still to write", and a rerun that inserted nothing would have
 *    recorded a proud 0/0 complete.
 *
 * 2. UPDATES are stamped too. Only inserts passed through here before, so a row
 *    whose date moved kept a NULL batch and NULL key and silently opted out of
 *    the contract it was supposed to be governed by.
 *
 * 3. PRODUCED is COUNTED FROM THE DATABASE, not from the payload length. The
 *    payload counts what this run wrote; the batch is a claim about every row
 *    that belongs to the identity. A moved date that inserts a new row while an
 *    older row survives would otherwise let the batch report 1/1 complete with
 *    two rows present.
 */
/** The yearly pass: note what failed and go on, so one refusal does not cost the next year. */
async function commitKeepingGoing(
  supabase: any,
  failures: OccurrenceWriteFailure[],
  args: Parameters<typeof commitOccurrencesWithBatches>[1],
): Promise<{ inserted: number; updated: number }> {
  try {
    return await commitOccurrencesWithBatches(supabase, args);
  } catch (error) {
    if (!(error instanceof OccurrenceWriteError)) throw error;
    failures.push(...error.failures);
    return { inserted: error.inserted, updated: error.updated };
  }
}

// Exported for the same reason as batchIdentityKey above -- lets a scoped
// script commit real, engine-computed occurrences for specific rules through
// the exact reviewed batch contract (completeness tracking, series_instance_key,
// stale-row retirement) without going through materializeOccurrencesForYears's
// USE_CORRECTED_MASA-gated dispatch.
export async function commitOccurrencesWithBatches(
  supabase: any,
  args: {
    toInsert: any[];
    toUpdate: Array<{ id: string; patch: Record<string, unknown> }>;
    /** Rows the engine still owns whose date did not move; stamped, not rewritten. `approval` is for a day not approved yet. */
    toStamp: Array<{ id: string; slug: string; anchor: string; date: string; identityKey: string; approval?: Record<string, unknown> }>;
    /** Expected row count per batch identity, from the engine's full output. */
    expectedByIdentity: Map<string, number>;
    /** Identity metadata per key, so a batch can be opened for it. */
    identityMeta: Map<string, any>;
    versions: { engine: string; rule: string; astronomy?: string; dayBoundary: string };
  },
): Promise<{ inserted: number; updated: number }> {
  const { toInsert, toUpdate, toStamp, expectedByIdentity, identityMeta, versions } = args;

  const groups = new Map<string, any[]>();
  for (const row of toInsert) {
    const key = batchIdentityKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  // Every identity the engine produced for this year opens a batch, including
  // those with nothing left to insert -- otherwise a rerun leaves last run's
  // batch standing while rows have since changed underneath it.
  const identities = new Set<string>([...groups.keys(), ...expectedByIdentity.keys()]);

  let inserted = 0;
  const batchByIdentity = new Map<string, string>();

  // One row the database refuses used to end the whole run. It now costs its own identity: that
  // batch is closed as failed, nothing of it is retired, and the others are written. The failures
  // are thrown together at the end, so no caller can mistake a partial run for a good one.
  const failed = new Map<string, OccurrenceWriteFailure>();
  const recordFailure = (key: string, error: unknown) => {
    if (failed.has(key)) return;
    const meta = identityMeta.get(key) ?? groups.get(key)?.[0];
    const failure = { slug: meta?.__slug ?? key, year: meta?.year ?? null, reason: describeWriteError(error) };
    failed.set(key, failure);
    console.error('[materialize] write failed', failure);
  };

  // Open EVERY intended identity before inserting ANY occurrence. If the first
  // insert fails while later identities have not even opened a batch, the read
  // path has no persisted evidence that those variants were expected. Opening
  // the whole family first means a crash leaves the not-yet-written identities
  // visibly partial, so the profile set fails closed instead of looking
  // complete merely because the missing variant has no row to reference.
  for (const key of identities) {
    const meta = identityMeta.get(key) ?? groups.get(key)?.[0];
    if (!meta) continue;
    const expected = expectedByIdentity.get(key) ?? (groups.get(key)?.length ?? 0);

    const batchId = await openBatch(
      supabase,
      {
        definitionId: meta.definition_id,
        slug: meta.__slug,
        year: meta.year,
        calendarProfile: meta.calendar_profile,
        spiritualTradition: meta.spiritual_tradition ?? null,
        variantKey: meta.variant_key ?? null,
        lat: meta.computed_latitude,
        lon: meta.computed_longitude,
        tz: meta.computed_timezone,
      },
      expected,
      versions,
    );
    batchByIdentity.set(key, batchId);
  }

  for (const key of identities) {
    const batchId = batchByIdentity.get(key);
    if (!batchId) continue;
    const expected = expectedByIdentity.get(key) ?? (groups.get(key)?.length ?? 0);
    const group = groups.get(key) ?? [];
    if (group.length > 0) {
      const payload = group.map(({ __slug, __anchor, ...rest }) => ({
        ...rest,
        batch_id: batchId,
        series_instance_key: buildSeriesInstanceKey({
          slug: __slug,
          year: rest.year,
          calendarProfile: rest.calendar_profile,
          lat: rest.computed_latitude,
          lon: rest.computed_longitude,
          tz: rest.computed_timezone,
          instanceAnchor: __anchor,
        }),
      }));

      try {
        const { data, error } = await supabase
          .from('observance_occurrences')
          .insert(payload)
          .select('id');
        if (error) throw error;
        inserted += data?.length ?? 0;
      } catch (err) {
        recordFailure(key, err);
        await closeBatch(supabase, batchId, 0, expected, describeWriteError(err));
      }
    }
  }

  // Updates carry the same stamps as inserts. A row the engine still owns must
  // belong to the current batch whether it was written now or moved now.
  let updated = 0;
  for (const item of toUpdate) {
    const key = item.patch.__identityKey as string | undefined;
    const batchId = key ? batchByIdentity.get(key) : undefined;
    const { __identityKey, __slug, __anchor, ...patch } = item.patch as any;
    const stamped = batchId
      ? {
          ...patch,
          batch_id: batchId,
          series_instance_key: buildSeriesInstanceKey({
            slug: __slug,
            year: patch.year ?? (identityMeta.get(key!)?.year),
            calendarProfile: identityMeta.get(key!)?.calendar_profile,
            lat: identityMeta.get(key!)?.computed_latitude,
            lon: identityMeta.get(key!)?.computed_longitude,
            tz: identityMeta.get(key!)?.computed_timezone,
            instanceAnchor: __anchor ?? patch.date,
          }),
        }
      : patch;

    const { error } = await supabase
      .from('observance_occurrences')
      .update(stamped)
      .eq('id', item.id);
    if (error) {
      recordFailure(key ?? item.id, error);
      continue;
    }
    updated += 1;
  }

  // A row whose date did not move is only version-stamped below, so a Sikh row saved without its SGPC proof would stay
  // hidden for good. Read what those rows carry now and add the proof where it is missing.
  const sourceProvenanceById = new Map<string, Record<string, unknown>>();
  const printed = toStamp.filter(item => sgpcProofToAdd(item.slug, item.date, null));
  if (printed.length > 0) {
    const { data, error } = await supabase
      .from('observance_occurrences')
      .select('id, source_provenance')
      .in('id', printed.map(item => item.id));
    if (error) {
      for (const item of printed) recordFailure(item.identityKey, error);
    }
    for (const stored of (data ?? []) as Array<{ id: string; source_provenance: unknown }>) {
      const item = printed.find(candidate => candidate.id === stored.id);
      const sourceProvenance = item ? sgpcProofToAdd(item.slug, item.date, stored.source_provenance) : null;
      if (sourceProvenance) sourceProvenanceById.set(stored.id, sourceProvenance);
    }
  }

  // Stamp rows the engine still owns whose date did not change. Without this a
  // pre-contract row, or one written by an older engine, keeps NULL stamps and
  // never joins the set its batch claims to describe.
  for (const item of toStamp) {
    // Exact identity, not "first thing sharing this slug". Multiple identities
    // (different profiles, sampradayas, or variants) can share one slug in the
    // same commit, and picking by slug alone could stamp a row into a batch that
    // does not describe it.
    const key = item.identityKey;
    const batchId = batchByIdentity.get(key);
    const meta = identityMeta.get(key);
    if (!batchId || !meta) continue;
    const { error } = await supabase
      .from('observance_occurrences')
      .update({
        batch_id: batchId,
        series_instance_key: buildSeriesInstanceKey({
          slug: item.slug,
          year: meta.year,
          calendarProfile: meta.calendar_profile,
          lat: meta.computed_latitude,
          lon: meta.computed_longitude,
          tz: meta.computed_timezone,
          instanceAnchor: item.anchor,
        }),
        calculation_version: versions.engine,
        rule_version: versions.rule,
        astronomy_version: versions.astronomy ?? null,
        ...(sourceProvenanceById.has(item.id) ? { source_provenance: sourceProvenanceById.get(item.id) } : {}),
        ...item.approval,
      })
      .eq('id', item.id);
    if (error) recordFailure(key, error);
  }

  // RETIRE stale generated rows.
  //
  // Counting from the database made a leftover row produce a permanently partial
  // batch -- fail-safe, but stuck: nothing removed the row, so every later rerun
  // stayed partial forever. Detection is not reconciliation.
  //
  // A row is stale when it belongs to this batch's identity, the engine did not
  // claim it this run, and it is engine-generated. Locked rows, manual overrides
  // and non-engine sources are left alone: the engine does not own those, and
  // deleting a curator's decision to satisfy a counter would be the worst kind of
  // fix. They are unlinked from the batch instead, so the count stays honest
  // without destroying anything.
  for (const [key, batchId] of batchByIdentity) {
    const meta = identityMeta.get(key);
    // A failed identity keeps its old rows: the new one may not have been written.
    if (!meta || failed.has(key)) continue;

    // Scoped to THIS identity's own stamps and updates, not the whole commit's.
    // Mixing every toStamp/toUpdate date into every batch's claimed set let a
    // date belonging to a DIFFERENT definition or profile incorrectly preserve
    // a stale row here -- two identities can land on the same calendar date in
    // a given year (a Diwali date coinciding with an Ekadashi date, say) with
    // no relationship to each other at all.
    const claimed = new Set<string>([
      ...(groups.get(key) ?? []).map(r => r.date),
      ...toStamp.filter(t => t.identityKey === key).map(t => t.date),
      ...toUpdate
        .filter(u => (u.patch as any).__identityKey === key)
        .map(u => String((u.patch as any).date ?? '')),
    ]);

    // Every field the loop below inspects, not just `id`. Selecting `id` alone
    // and then reading `.date`, `.locked_for_regeneration`,
    // `.manual_date_override` and `.final_date_source` off the result made every
    // one of those undefined, so every branch fell through to the final
    // unconditional `.delete()` -- every row linked to a batch, deleted, on any
    // rerun. Caught in review; verified by reproducing it against the shadow.
    const { data: linked, error: linkErr } = await supabase
      .from('observance_occurrences')
      .select('id, date, locked_for_regeneration, manual_date_override, final_date_source, calculated_by, review_notes, publication_status')
      .eq('batch_id', batchId);
    if (linkErr) throw linkErr;

    for (const row of linked ?? []) {
      const r = row as any;
      if (r.date && claimed.has(r.date)) continue;

      if (r.locked_for_regeneration || r.manual_date_override) {
        // Not ours to remove -- unlink so it stops counting against the batch,
        // but leave the row itself untouched.
        const { error } = await supabase
          .from('observance_occurrences')
          .update({ batch_id: null })
          .eq('id', r.id);
        if (error) throw error;
        continue;
      }
      if (!canUpdateGeneratedRow(r)) {
        // Same reasoning, different signal: a manual/reviewed source the engine
        // does not own, caught even without locked_for_regeneration being set.
        const { error } = await supabase
          .from('observance_occurrences')
          .update({ batch_id: null })
          .eq('id', r.id);
        if (error) throw error;
        continue;
      }

      const { error } = await supabase.from('observance_occurrences').delete().eq('id', r.id);
      if (error) throw error;
    }
  }

  // Close each batch against what the DATABASE holds for it, not what this run
  // happened to write.
  for (const [key, batchId] of batchByIdentity) {
    const expected = expectedByIdentity.get(key) ?? (groups.get(key)?.length ?? 0);
    const { data, error } = await supabase
      .from('observance_occurrences')
      .select('id')
      .eq('batch_id', batchId);
    if (error) throw error;
    await closeBatch(supabase, batchId, data?.length ?? 0, expected, failed.get(key)?.reason);
  }

  // RETIRE stale/obsolete batches for complete families reconciled in this run.
  const activeFamiliesMap = new Map<string, {
    family: {
      definitionId: string;
      year: number;
      calendarProfile: string;
      lat: number;
      lon: number;
      tz: string;
    };
    activeIdentities: Array<{ spiritualTradition: string | null; variantKey: string | null }>;
    slugYear: string;
  }>();

  for (const key of identities) {
    const meta = identityMeta.get(key) ?? groups.get(key)?.[0];
    if (!meta) continue;
    const famKey = [
      meta.definition_id,
      meta.year,
      meta.calendar_profile,
      meta.computed_latitude,
      meta.computed_longitude,
      meta.computed_timezone,
    ].join('|');

    if (!activeFamiliesMap.has(famKey)) {
      activeFamiliesMap.set(famKey, {
        family: {
          definitionId: meta.definition_id,
          year: meta.year,
          calendarProfile: meta.calendar_profile,
          lat: meta.computed_latitude,
          lon: meta.computed_longitude,
          tz: meta.computed_timezone,
        },
        activeIdentities: [],
        slugYear: `${meta.__slug}|${meta.year}`,
      });
    }

    const fam = activeFamiliesMap.get(famKey)!;
    const variantIdKey = `${meta.spiritual_tradition ?? ''}|${meta.variant_key ?? ''}`;
    if (!fam.activeIdentities.some(i => `${i.spiritualTradition ?? ''}|${i.variantKey ?? ''}` === variantIdKey)) {
      fam.activeIdentities.push({
        spiritualTradition: meta.spiritual_tradition ?? null,
        variantKey: meta.variant_key ?? null,
      });
    }
  }

  const failedSlugYears = new Set([...failed.values()].map(f => `${f.slug}|${f.year}`));
  for (const { family, activeIdentities, slugYear } of activeFamiliesMap.values()) {
    if (failedSlugYears.has(slugYear)) continue;
    try {
      await retireObsoleteBatchesForCompleteFamily(supabase, {
        scope: 'complete_family',
        family,
        activeIdentities,
        reason: 'Variant identity no longer present in rule set during complete family materialisation reconciliation.',
      });
    } catch (retireErr) {
      const { data: obsoleteBatches } = await supabase
        .from('observance_materialisation_batches')
        .select('id, spiritual_tradition, variant_key')
        .eq('definition_id', family.definitionId)
        .eq('year', family.year)
        .eq('calendar_profile', family.calendarProfile)
        .eq('computed_latitude', family.lat)
        .eq('computed_longitude', family.lon)
        .eq('computed_timezone', family.tz);

      const activeSet = new Set(activeIdentities.map(i => `${i.spiritualTradition ?? ''}|${i.variantKey ?? ''}`));
      const obsoleteIds = (obsoleteBatches ?? [])
        .filter((b: any) => !activeSet.has(`${b.spiritual_tradition ?? ''}|${b.variant_key ?? ''}`))
        .map((b: any) => b.id);

      if (obsoleteIds.length > 0) {
        const { data: linkedStale } = await supabase
          .from('observance_occurrences')
          .select('id, locked_for_regeneration, manual_date_override, final_date_source, calculated_by, review_notes, publication_status')
          .in('batch_id', obsoleteIds);

        for (const row of linkedStale ?? []) {
          const r = row as any;
          if (r.locked_for_regeneration || r.manual_date_override || !canUpdateGeneratedRow(r)) {
            await supabase.from('observance_occurrences').update({ batch_id: null }).eq('id', r.id);
          } else {
            await supabase.from('observance_occurrences').delete().eq('id', r.id);
          }
        }

        await retireObsoleteBatchesForCompleteFamily(supabase, {
          scope: 'complete_family',
          family,
          activeIdentities,
          reason: 'Variant identity no longer present in rule set during complete family materialisation reconciliation.',
        }).catch(() => null);
      }
    }
  }

  if (failed.size > 0) throw new OccurrenceWriteError([...failed.values()], inserted, updated);
  return { inserted, updated };
}

/** The batch identity a row belongs to. One definition, shared by every caller. */
// Exported so a scoped, non-USE_CORRECTED_MASA materialization run (e.g.
// committing corrected-engine dates for specific rules the legacy path can't
// compute at all, without flipping the global flag) can reuse the exact
// reviewed batch/commit contract instead of hand-rolling inserts.
export function batchIdentityKey(row: any): string {
  // Delegates to the ONE canonical identity serializer (materialisation-batch.ts)
  // rather than keeping its own implementation -- fixed after review, which
  // found the raw-interpolated lat/lon here had no numeric normalization
  // (unlike buildSeriesInstanceKey's existing .toFixed(4) convention in the
  // same file), and that resolve-occurrences.ts's lazy path was about to grow
  // a second, independent reimplementation of this same concept.
  return canonicalMaterializationIdentityKey({
    definitionId: row.definition_id,
    year: row.year,
    calendarProfile: row.calendar_profile,
    spiritualTradition: row.spiritual_tradition ?? null,
    variantKey: row.variant_key ?? null,
    lat: row.computed_latitude,
    lon: row.computed_longitude,
    tz: row.computed_timezone,
  });
}

/** One stored row per name, year and reading. Other traditions' names come once a year. */
const readingKey = (definitionId: string, variant: string | null | undefined) =>
  `${definitionId}:${variant ?? 'legacy-default'}`;

const UJJAIN_PLACE = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };

/**
 * Saves the reference calendar (Ujjain) of every tradition but the Hindu one, which has its own generator and writer
 * (save-hindu-calendar.ts). These names come once a year: a stored row moves with its date, and a row a person holds
 * speaks for its name, so nothing is written beside it.
 */
export async function materializeOccurrencesForYears({
  supabase,
  targetYears,
  calculatedBy,
  commit,
  now = new Date(),
}: {
  supabase: any;
  targetYears: number[];
  calculatedBy: string;
  commit: boolean;
  now?: Date;
}): Promise<MaterializeResult> {
  const { data: definitions, error: defsError } = await supabase
    .from('observance_definitions')
    .select('id, slug')
    .eq('active', true);
  if (defsError) throw defsError;
  const definitionMap = new Map<string, string>((definitions ?? []).map((def: any) => [def.slug, def.id]));

  // This writer calculates for Ujjain only, so only Ujjain's rows can be "the existing row". Every
  // other location's rows share the legacy profile and would otherwise stand in for it. And every
  // page: a first page of 1000 once passed for the whole table, and the job inserted dates that
  // were already there (24 December 2026).
  const existingRows = await readAllRows<any>((from, to) => supabase
    .from('observance_occurrences')
    .select('id, definition_id, year, date, calendar_profile, variant_key, occurrence_date, manual_date_override, locked_for_regeneration, final_date_source, calculated_by, review_notes, publication_status, review_status, verification_status, audit_status, computed_latitude, computed_longitude, computed_timezone')
    .in('year', targetYears)
    .eq('calendar_profile', 'legacy-ujjain')
    .eq('computed_latitude', UJJAIN_PLACE.computed_latitude)
    .eq('computed_longitude', UJJAIN_PLACE.computed_longitude)
    .eq('computed_timezone', UJJAIN_PLACE.computed_timezone)
    .order('id')
    .range(from, to));

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: UJJAIN_PLACE.computed_timezone }).format(now);
  const summary: Record<number, MaterializeYearSummary> = {};
  let totalInserted = 0;
  let totalUpdated = 0;
  const failures: OccurrenceWriteFailure[] = [];

  for (const year of targetYears) {
    summary[year] = makeYearSummary();
    const evaluated = calculateOccurrencesWithEvaluator(year);
    const calculated = evaluated.resolved.filter(occ => !isHinduObservance(occ.slug));
    summary[year].calculated = calculated.length;

    const byReading = new Map<string, any>();
    const byReadingAndDate = new Map<string, any>();
    // A row the engine may not move. Where one exists it speaks for its name and reading, so the writer
    // neither moves a second row onto a new date nor writes a rival beside it.
    const held = new Map<string, any>();
    for (const row of existingRows) {
      if (row.year !== year) continue;
      const key = readingKey(row.definition_id, row.variant_key);
      byReading.set(key, row);
      byReadingAndDate.set(`${key}:${row.date}`, row);
      if (row.locked_for_regeneration || row.manual_date_override || !canUpdateGeneratedRow(row)) held.set(key, row);
    }

    const toInsert: any[] = [];
    const toUpdate: Array<{ id: string; patch: Record<string, unknown> }> = [];
    // Rows whose date did not change. They still join this run's batch, or they would keep an older run's stamp.
    const toStamp: Parameters<typeof commitOccurrencesWithBatches>[1]['toStamp'] = [];
    // What SHOULD exist, not what is left to write: a rerun with nothing to insert must not call itself 0 of 0.
    const expectedByIdentity = new Map<string, number>();
    const identityMeta = new Map<string, any>();
    const seen = new Set<string>();

    for (const occ of calculated) {
      const definitionId = definitionMap.get(occ.slug);
      if (!definitionId) {
        summary[year].missingDefinition += 1;
        continue;
      }
      const variant = occ.variant_key || 'legacy-default';
      const key = readingKey(definitionId, variant);
      if (seen.has(`${key}:${occ.date}`)) continue;
      seen.add(`${key}:${occ.date}`);

      const identity = {
        definition_id: definitionId, year, calendar_profile: 'legacy-ujjain',
        spiritual_tradition: occ.spiritual_tradition ?? null, variant_key: variant, ...UJJAIN_PLACE,
      };
      const identityKey = batchIdentityKey(identity);
      expectedByIdentity.set(identityKey, (expectedByIdentity.get(identityKey) ?? 0) + 1);
      if (!identityMeta.has(identityKey)) identityMeta.set(identityKey, { ...identity, __slug: occ.slug });

      const existing = held.get(key)
        ?? byReadingAndDate.get(`${key}:${occ.date}`)
        ?? byReading.get(key)
        // Rows written before readings had names are filed as 'legacy-default'. Where the main reading has no row of
        // its own, a held one of those speaks for it. It comes last on purpose: it never costs a row already stored.
        ?? (variant === 'standard' ? held.get(readingKey(definitionId, null)) : undefined);
      // A hidden day waits for a person, also when its name is approved. A day gone by is not approved afterwards.
      const approval = APPROVED_JAIN_BUDDHIST.has(occ.slug) && occ.date >= today && (!existing || existing.publication_status === 'published')
        ? approvedEveryYear(now.toISOString()) : null;

      const anchor = occ.instance_anchor ?? occ.date;
      const columns = {
        ...identity,
        date: occ.date,
        occurrence_date: occ.date, // moves with `date`: it is the half of the pair the unique key reads
        spiritual_tradition: occ.spiritual_tradition || null,
        is_primary_variant: occ.is_primary_variant ?? true,
        rule_version: '1.0.0',
        astronomy_version: '1.0.0',
        day_boundary_version: '1.0.0',
        reasons: occ.reasons || null,
        diagnostics: occ.diagnostics || null,
        source_refs: occ.source_refs || null,
        calculation_version: RULE_ENGINE_VERSION,
        calculated_by: calculatedBy,
        ...(approval ?? NOT_YET_REVIEWED),
        source_provenance: {
          source_name: 'condition_evaluator',
          source_kind: 'curated',
          ...regionalCalendarProvenanceFor(occ.slug, occ.date),
        },
      };

      if (!existing) {
        summary[year].insertable += 1;
        // The two __ facts are for the batch, which strips them before the insert.
        toInsert.push({ __slug: occ.slug, __anchor: anchor, ...columns });
      } else if (existing.locked_for_regeneration) {
        summary[year].skippedLocked += 1;
      } else if (existing.manual_date_override) {
        summary[year].skippedManual += 1;
      } else if (!canUpdateGeneratedRow(existing)) {
        summary[year].skippedProtected += 1;
      } else if (existing.date !== occ.date) {
        toUpdate.push({
          id: existing.id,
          patch: { __identityKey: identityKey, __slug: occ.slug, __anchor: anchor, ...columns, suggested_date: null },
        });
      } else {
        const joinsApproval = approval && !mayRemind(existing);
        toStamp.push({ id: existing.id, slug: occ.slug, anchor, date: occ.date, identityKey, ...(joinsApproval ? { approval } : {}) });
      }
    }

    if (!commit) continue;

    const provenance = currentMaterializationProvenance(RULE_ENGINE_VERSION);
    const committed = await commitKeepingGoing(supabase, failures, {
      toInsert,
      toUpdate,
      toStamp,
      expectedByIdentity,
      identityMeta,
      versions: { engine: provenance.engineVersion, rule: provenance.ruleVersion, astronomy: provenance.astronomyVersion, dayBoundary: provenance.dayBoundaryVersion },
    });
    summary[year].inserted = committed.inserted;
    summary[year].updated = committed.updated;
    totalInserted += committed.inserted;
    totalUpdated += committed.updated;

    // Days the rules could not settle, for a person to look at.
    if (evaluated.unresolved.length > 0) await persistReviewQueueItems(supabase, evaluated.unresolved, definitionMap);
  }

  return {
    mode: commit ? 'commit' : 'dry_run',
    years: targetYears,
    totalInserted,
    totalUpdated,
    summary,
    failures,
  };
}
