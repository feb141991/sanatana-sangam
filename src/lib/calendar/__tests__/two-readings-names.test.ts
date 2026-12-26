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

// Each person sees their own day only, with the other named beside it (founder decision, 24 December 2026).
describe('an Ekadashi kept on two days', () => {
  const both = [row('2027-06-14', 'legacy-default'), row('2027-06-15', 'vaishnava_vidhava')];

  it('shows a Smarta the main day, and names the Vaishnava day beside it', () => {
    expect(seenBy('smarta', both)).toEqual([
      { shown: '2027-06-14 Nirjala Ekadashi', others: ['2027-06-15 vaishnava'] },
    ]);
  });

  it('shows a Vaishnava their day, says it is the Vaishnava one, and names the main day beside it', () => {
    expect(seenBy('vaishnava_suddha', both)).toEqual([
      { shown: '2027-06-15 Nirjala Ekadashi (Vaishnava)', others: ['2027-06-14 smarta'] },
    ]);
  });

  it('leaves a single shared day unlabelled for both', () => {
    const shared = [{ shown: '2027-06-14 Nirjala Ekadashi', others: [] }];
    expect(seenBy('smarta', [row('2027-06-14', 'legacy-default')])).toEqual(shared);
    expect(seenBy('vaishnava_suddha', [row('2027-06-14', 'legacy-default')])).toEqual(shared);
  });
});
