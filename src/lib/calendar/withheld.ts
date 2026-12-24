/**
 * Publication withholding for occurrences ALREADY STORED IN THE DATABASE.
 *
 * WHY THIS EXISTS SEPARATELY FROM `isPublishableForYear`
 * -----------------------------------------------------
 * That function gates CALCULATION. This one gates READS. They are not the same
 * gate and the difference is not academic: when the disputed-years gate landed,
 * five contested occurrences were already sitting in `observance_occurrences`,
 * written before the gate existed. Gating the calculator stopped new ones being
 * produced and did nothing whatsoever about the rows already there, which every
 * calendar endpoint went on serving.
 *
 * The lesson generalises. A gate at write time protects only the future; a gate
 * at read time protects what is already stored. Anything derived from rules.json
 * that decides whether a user may see something needs both, because the database
 * is older than the rule that governs it.
 *
 * DEFENCE IN DEPTH, NOT A REPLACEMENT FOR CLEANUP
 * -----------------------------------------------
 * The stored rows should also be quarantined at the database level. This filter
 * is the layer that holds regardless -- it keeps working if a quarantine misses
 * a row, if a row is re-materialised by an older deployment, or if an admin
 * approves a disputed row by hand (the database has no knowledge of
 * `disputed_years`, so nothing there would stop them).
 */
import { CANONICAL_RULES, ObservanceRule } from './rules';
import { isPublishable, isPublishableForYear, ruleIdentityKey } from './engine';
import { APPROVED_FIXTURE_WRITER } from './approved-fixture-governance';
import { isApprovedPitruConclusion } from './pitru-paksha-publication';
import { isSgpcPrintedRow } from './regional-calendar-provenance';

/** ruleIdentityKey -> rule, for variant-qualified O(1) lookup. */
const BY_RULE_KEY = new Map<string, ObservanceRule>(
  CANONICAL_RULES.map(r => [ruleIdentityKey(r), r]),
);

/** slug -> list of rules sharing that slug. */
const BY_SLUG_VARIANTS = new Map<string, ObservanceRule[]>();
for (const rule of CANONICAL_RULES) {
  const existing = BY_SLUG_VARIANTS.get(rule.slug) ?? [];
  existing.push(rule);
  BY_SLUG_VARIANTS.set(rule.slug, existing);
}

/**
 * Whether a stored occurrence must be withheld from public output.
 *
 * Checks variant_key first, then spiritual_tradition/sampradaya. For legacy rows
 * without variant identity, fails conservatively if ANY same-slug rule is withheld.
 */
export function isWithheldOccurrence(
  slug: string | null | undefined,
  date: string | null | undefined,
  variantKey?: string | null | undefined,
  spiritualTradition?: string | null | undefined,
  customRuleList?: ObservanceRule[],
  outDiagnostics?: string[],
  /**
   * SGPC prints this date, so a disputed year does not hold it: the dispute is about the lunar calculation, which Sikh
   * rules do not use (founder decision 2026-11-25). A deferred or not-computable rule still does.
   */
  printedBySgpc = false,
): boolean {
  if (!slug || !date) return false;
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year)) return false;
  const held = (rule: ObservanceRule) => printedBySgpc ? !isPublishable(rule) : !isPublishableForYear(rule, year);

  let ruleKeyMap = BY_RULE_KEY;
  let slugVariantsMap = BY_SLUG_VARIANTS;

  if (customRuleList) {
    ruleKeyMap = new Map(customRuleList.map(r => [ruleIdentityKey(r), r]));
    slugVariantsMap = new Map();
    for (const rule of customRuleList) {
      const existing = slugVariantsMap.get(rule.slug) ?? [];
      existing.push(rule);
      slugVariantsMap.set(rule.slug, existing);
    }
  }

  let matchedRule: ObservanceRule | undefined;
  if (variantKey) {
    matchedRule = ruleKeyMap.get(`${slug}::${variantKey}`);
  }
  if (!matchedRule && spiritualTradition) {
    matchedRule = ruleKeyMap.get(`${slug}::${spiritualTradition}`);
  }

  if (matchedRule) {
    return held(matchedRule);
  }

  const rulesForSlug = slugVariantsMap.get(slug) ?? [];
  if (rulesForSlug.length === 0) return false;
  if (rulesForSlug.length === 1) {
    return held(rulesForSlug[0]);
  }

  // Legacy row without variant_key or spiritual_tradition when multiple rules exist.
  // Fail conservatively: if ANY rule for this slug is withheld in this year, return true.
  if (outDiagnostics && !outDiagnostics.includes('legacy-insufficient-identity')) {
    outDiagnostics.push('legacy-insufficient-identity');
  }

  return rulesForSlug.some(held);
}

/**
 * Filters stored occurrence rows, dropping withheld ones.
 */
export function filterWithheldOccurrences<T>(
  rows: T[],
  getSlug: (row: T) => string | null | undefined,
  getDate: (row: T) => string | null | undefined,
  getVariantKey?: (row: T) => string | null | undefined,
  getSpiritualTradition?: (row: T) => string | null | undefined,
): T[] {
  return rows.filter(row => {
    const identity = row as {
      variant_key?: string | null;
      spiritual_tradition?: string | null;
    };
    return !isWithheldOccurrence(
      getSlug(row),
      getDate(row),
      getVariantKey ? getVariantKey(row) : identity.variant_key,
      getSpiritualTradition ? getSpiritualTradition(row) : identity.spiritual_tradition,
    );
  });
}

/**
 * Convenience for the common `{ date, observance_definitions: { slug } }` shape.
 */
export function filterWithheldJoinedRows<T>(rows: T[]): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => {
    const r = row as {
      date?: string | null;
      occurrence_date?: string | null;
      variant_key?: string | null;
      spiritual_tradition?: string | null;
      review_status?: string | null;
      verification_status?: string | null;
      audit_status?: string | null;
      publication_status?: string | null;
      calculated_by?: string | null;
      final_date_source?: string | null;
      batch_family_complete?: boolean;
      fixture_approval_complete?: boolean;
      source_provenance?: { caseId?: string | null } | null;
      diagnostics?: unknown;
      source_refs?: unknown;
      observance_definitions?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
    };
    const def = Array.isArray(r.observance_definitions)
      ? r.observance_definitions[0]
      : r.observance_definitions;

    // Some completeness readers intentionally load unpublished siblings.
    // They must become missing children, never resolved public occurrences.
    if (r.publication_status && r.publication_status !== 'published') return false;

    // An exact fixture decision may override a GENERAL rule gate without
    // changing that rule for every year/profile/location. This is deliberately
    // strict: all persisted governance signals must agree, including a typed
    // Tier-1 source and a current database-backed fixture/profile decision.
    const fixtureScopedApproval =
      r.calculated_by === APPROVED_FIXTURE_WRITER
      && r.final_date_source === 'calculation_engine_reviewed'
      && r.review_status === 'reviewed'
      && r.verification_status === 'verified'
      && r.audit_status === 'completed'
      && r.publication_status === 'published'
      && r.batch_family_complete === true
      && r.fixture_approval_complete === true
      && typeof r.source_provenance?.caseId === 'string'
      && Array.isArray(r.diagnostics)
      && r.diagnostics.includes('fixture_scoped_approval')
      && Array.isArray(r.source_refs)
      && r.source_refs.some(source =>
        !!source && typeof source === 'object' && 'tier' in source && source.tier === 1
      );
    if (r.calculated_by === APPROVED_FIXTURE_WRITER) return fixtureScopedApproval;

    // The founder approved this specific 2026 Ujjain conclusion. The generic
    // deferred calculation rule remains closed for every other context/year.
    if (isApprovedPitruConclusion(def?.slug, row)) return true;

    return !isWithheldOccurrence(
      def?.slug,
      r.date ?? r.occurrence_date,
      r.variant_key,
      r.spiritual_tradition,
      undefined,
      undefined,
      isSgpcPrintedRow(row),
    );
  });
}
