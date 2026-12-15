import { describe, expect, it } from 'vitest';
import { calculateObservancesForYearCorrected, selectOccurrenceDates } from '../engine';
import { CANONICAL_RULES } from '../rules';
import { formatOccurrencesToResults } from '../observance-formatter';

const policy = { rule_family: 'lunar_tithi', occurrence_policy: 'per_lunar_cycle' } as const;

describe('explicit named lunar-cycle cardinality', () => {
  it('keeps distinct cycles, orders appended skipped-tithi matches, and deduplicates scans', () => {
    expect(selectOccurrenceDates(policy, ['2027-12-23', '2027-01-03', '2027-12-23']))
      .toEqual(['2027-01-03', '2027-12-23']);
  });
  it('selects the first qualified date within each repeated-tithi instance by default', () => {
    expect(selectOccurrenceDates(policy, ['2027-12-24', '2027-01-04', '2027-01-03', '2027-12-23']))
      .toEqual(['2027-01-03', '2027-12-23']);
  });
  it('applies last-match preference inside each instance, never across the whole year', () => {
    expect(selectOccurrenceDates({ ...policy, prefer_last_match: true }, ['2027-12-24', '2027-01-04', '2027-01-03', '2027-12-23']))
      .toEqual(['2027-01-04', '2027-12-24']);
  });
  it('handles adjacent civil dates across year-end and leap-day without merging separate cycles', () => {
    expect(selectOccurrenceDates(policy, ['2028-01-01', '2027-12-31', '2028-02-28', '2028-02-29', '2028-03-01']))
      .toEqual(['2027-12-31', '2028-02-28']);
  });
  it('does not manufacture an instance for empty input', () => {
    expect(selectOccurrenceDates(policy, [])).toEqual([]);
  });
  it('leaves ordinary annual rules and genuine recurring rules on their existing semantics', () => {
    expect(selectOccurrenceDates({ rule_family: 'lunar_tithi' }, ['2027-01-03', '2027-12-23'])).toEqual(['2027-01-03']);
    expect(selectOccurrenceDates({ rule_family: 'lunar_tithi', prefer_last_match: true }, ['2027-01-03', '2027-12-23'])).toEqual(['2027-12-23']);
    expect(selectOccurrenceDates({ rule_family: 'solar_fixed', occurrence_policy: 'per_lunar_cycle' }, ['2027-01-03', '2027-12-23'])).toEqual(['2027-01-03']);
    expect(selectOccurrenceDates({ rule_family: 'lunar_tithi_recurring' }, ['2027-01-03', '2027-12-23'])).toEqual(['2027-01-03', '2027-12-23']);
  });

  // Regression snapshots of existing rule candidates, NOT external date-authority fixtures.
  it.each([
    // The December 2025 instance has two days since 2026-12-15: Smarta 30th, Vaishnava 31st.
    [2025, 'pausha-putrada-ekadashi', ['2025-01-10', '2025-12-30', '2025-12-31']],
    [2027, 'saphala-ekadashi', ['2027-01-03', '2027-12-23']],
    [2028, 'pausha-putrada-ekadashi', ['2028-01-08', '2028-12-27']],
    [2032, 'saphala-ekadashi', ['2032-01-09', '2032-12-28']],
    [2035, 'saphala-ekadashi', ['2035-01-05', '2035-12-25']],
  ] as const)('preserves all existing candidates for %s %s without generic autoapproval metadata', (year, slug, expected) => {
    const rule = CANONICAL_RULES.find(candidate => candidate.slug === slug)!;
    expect(rule.occurrence_policy).toBe('per_lunar_cycle');
    const occurrences = calculateObservancesForYearCorrected(year).filter(row => row.slug === slug);
    expect(occurrences.map(row => row.date)).toEqual(expected);
    expect(occurrences.every(row => row.occurrencePolicy === 'per_lunar_cycle')).toBe(true);
    expect(occurrences.some(row => row.recurring)).toBe(false);
  }, 300_000);

  it('presents two legacy stored named instances as separate primary observations', () => {
    const slug = 'saphala-ekadashi';
    expect(CANONICAL_RULES.find(candidate => candidate.slug === slug)?.occurrence_policy).toBe('per_lunar_cycle');
    const rows = ['2027-01-03', '2027-12-23'].map(date => ({
      date, year: 2027, calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default',
      review_status: 'reviewed', publication_status: 'published',
      batch: { status: 'complete', expected_row_count: 2, produced_row_count: 2 },
      batch_family_complete: true,
      computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
      observance_definitions: { slug, display_name: 'Saphala Ekadashi', kind: 'vrat', tradition: 'hindu', active: true },
    }));
    const results = formatOccurrencesToResults(rows, [], 'hindu', 'legacy-ujjain', 'smarta', '2027-01-01', '2027-12-31');
    expect(results.map(row => row.civilDate)).toEqual(['2027-01-03', '2027-12-23']);
    expect(results.every(row => row.isPrimary && row.alternatives.length === 0)).toBe(true);
  });
});
