import { describe, expect, it, vi } from 'vitest';
import type { CalendarIntegrityRow } from '../integrity';

const mocks = vi.hoisted(() => ({
  diagnostics: [{
    slug: 'synthetic-cycle-vrat', ruleKey: 'synthetic-cycle-vrat', year: 2027,
    ruleFamily: 'lunar_tithi', candidateDates: ['2027-01-03', '2027-12-23', '2027-12-24'],
    candidateCount: 3, selectedDate: '2027-01-03', selectedDates: ['2027-01-03', '2027-12-23'],
    selectionPolicy: 'per_lunar_cycle', recurring: false, publicationWithheld: false, withheldReason: null,
  }],
}));
vi.mock('../engine', () => ({
  calculateObservanceCandidateDiagnosticsForYear: () => mocks.diagnostics,
  calculateObservanceSelectedDateForMonthSystem: () => null,
  isMonthSystemInvariantForDate: () => true,
  ruleIdentityKey: (rule: {slug:string}) => rule.slug,
}));
vi.mock('../rules', () => ({
  CANONICAL_RULES: [{
    slug: 'synthetic-cycle-vrat', display_name: 'Synthetic mechanical fixture',
    rule_family: 'lunar_tithi', occurrence_policy: 'per_lunar_cycle', corrected_month_system: 'amanta',
  }],
  evaluatorVariantToRuleQualifier: () => null,
}));
import { buildCalendarIntegrityReport } from '../integrity';
import { evaluateApprovedFixture } from '../approved-fixture-engine';

const input = (date: string) => ({
  caseId: 'synthetic-cardinality-only', festivalId: 'synthetic-cycle-vrat', year: 2027,
  profile: { calendar: 'gujarati_amanta', tradition: 'unspecified' },
  expected: { civilDate: date }, approved: true,
});

describe('named-cycle consumers preserve distinct instances without approving extra dates', () => {
  it('accepts the second selected instance through the existing fixture checks', () => {
    expect(evaluateApprovedFixture(input('2027-12-23'), 'amanta').civilDate).toBe('2027-12-23');
  });
  it('rejects an unselected candidate and an unapproved fixture', () => {
    expect(() => evaluateApprovedFixture(input('2027-12-24'), 'amanta')).toThrow('engine selected');
    expect(() => evaluateApprovedFixture({ ...input('2027-12-23'), approved: false }, 'amanta')).toThrow('not an approved');
  });
  it('integrity accepts both selected instances and still flags an unselected date', () => {
    const rows: CalendarIntegrityRow[] = ['2027-01-03', '2027-12-23', '2027-12-24'].map((date,index) => ({
      id: String(index), date, year: 2027, final_date_source: 'curated', manual_date_override: null,
      locked_for_regeneration: false, source_provenance: { source_kind: 'curated' },
      review_status: 'reviewed', verification_status: 'verified', verification_confidence: 'high',
      observance_definitions: { slug: 'synthetic-cycle-vrat', kind: 'major', active: true },
    }));
    const result = buildCalendarIntegrityReport(rows, [2027]);
    expect(result.verifiedMatch).toBe(2);
    expect(result.engineCuratedMismatch.map(row => row.storedDate)).toEqual(['2027-12-24']);
    expect(result.multipleCandidatesNeedsReview).toEqual([]);
  });
});
