import { describe, expect, it } from 'vitest';
import { resolveCalendarContext } from '../calendar-context';
import { formatOccurrencesToResults } from '../observance-formatter';

const row = (date: string, variant: 'legacy-default' | 'vaishnava_vidhava', slug = 'nirjala-ekadashi') => ({
  date, year: 2027, calendar_profile: 'legacy-ujjain', variant_key: variant, series_instance_key: 'one-cycle',
  review_status: 'reviewed', publication_status: 'published',
  batch: { status: 'complete', expected_row_count: 2, produced_row_count: 2 }, batch_family_complete: true,
  computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
  observance_definitions: { slug, display_name: 'Nirjala Ekadashi', kind: 'vrat', tradition: 'hindu', active: true },
});
const seenBy = (method: 'smarta' | 'vaishnava_suddha', rows: ReturnType<typeof row>[]) =>
  formatOccurrencesToResults(rows, [], 'hindu', 'legacy-ujjain', null, '2027-01-01', '2027-12-31',
    resolveCalendarContext({
      calendarProfile: 'legacy-ujjain',
      traditionProfile: method === 'smarta' ? 'smarta' : 'vaishnava',
      ekadashiMethod: method,
    }))
    .map(result => ({
      shown: `${result.civilDate} ${result.display_name}`,
      others: result.alternatives.map(other => `${other.civilDate} ${other.profile.tradition}`),
    }));

// Each person sees their own day only, and nothing of the other (founder decision, 27 December 2026).
describe('an Ekadashi kept on two days', () => {
  const both = [row('2027-06-14', 'legacy-default'), row('2027-06-15', 'vaishnava_vidhava')];

  it('shows a Smarta the main day only', () => {
    expect(seenBy('smarta', both)).toEqual([
      { shown: '2027-06-14 Nirjala Ekadashi', others: [] },
    ]);
  });

  it('shows a Vaishnava their day only, and says it is the Vaishnava one', () => {
    expect(seenBy('vaishnava_suddha', both)).toEqual([
      { shown: '2027-06-15 Nirjala Ekadashi (Vaishnava)', others: [] },
    ]);
  });

  it('shows the main day only to somebody who chose no sampradaya', () => {
    const results = formatOccurrencesToResults(both, [], 'hindu', 'legacy-ujjain', null, '2027-01-01', '2027-12-31',
      resolveCalendarContext({ calendarProfile: null, traditionProfile: null }));
    expect(results.map(r => [r.civilDate, r.display_name, r.alternatives])).toEqual([['2027-06-14', 'Nirjala Ekadashi', []]]);
  });

  it('does not show the other day while it is under review either', () => {
    const { date: _date, ...rest } = row('2027-06-15', 'vaishnava_vidhava');
    const inReview = { ...rest, candidate_dates: ['2027-06-15'], ambiguity_type: 'disputed_ratification', reasoning: '' };
    const seen = (method: 'smarta' | 'vaishnava_suddha', stored: unknown[]) =>
      formatOccurrencesToResults(stored, [inReview], 'hindu', 'legacy-ujjain', null, '2027-01-01', '2027-12-31',
        resolveCalendarContext({ calendarProfile: 'legacy-ujjain', traditionProfile: method === 'smarta' ? 'smarta' : 'vaishnava', ekadashiMethod: method }))
        .map(r => [r.variantKey, r.civilDate, r.alternatives.length]);
    expect(seen('smarta', [both[0]])).toEqual([['legacy-default', '2027-06-14', 0]]);
    expect(seen('smarta', [])).toEqual([]);
    // Their own day is not settled, so a Vaishnava keeps the main day as well as the notice about their own.
    expect(seen('vaishnava_suddha', [both[0]])).toEqual([['legacy-default', '2027-06-14', 0], ['vaishnava_vidhava', null, 0]]);
  });

  it('leaves a single shared day unlabelled for both', () => {
    const shared = [{ shown: '2027-06-14 Nirjala Ekadashi', others: [] }];
    expect(seenBy('smarta', [row('2027-06-14', 'legacy-default')])).toEqual(shared);
    expect(seenBy('vaishnava_suddha', [row('2027-06-14', 'legacy-default')])).toEqual(shared);
  });
});
