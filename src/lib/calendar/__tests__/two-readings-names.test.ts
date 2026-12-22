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
const names = (rows: ReturnType<typeof row>[]) =>
  formatOccurrencesToResults(rows, [], 'hindu', 'legacy-ujjain', null, '2027-01-01', '2027-12-31',
    resolveCalendarContext({ calendarProfile: 'legacy-ujjain', traditionProfile: 'smarta', ekadashiMethod: 'smarta' }))
    .map(result => `${result.civilDate} ${result.display_name}`);

describe('an Ekadashi listed on two days says whose each day is', () => {
  it('names the Smarta day and the Vaishnava day', () => {
    expect(names([row('2027-06-14', 'legacy-default'), row('2027-06-15', 'vaishnava_vidhava')])).toEqual([
      '2027-06-14 Nirjala Ekadashi (Smarta)',
      '2027-06-15 Nirjala Ekadashi (Vaishnava)',
    ]);
  });

  it('leaves a single shared day unlabelled, and labels a Vaishnava day listed alone', () => {
    expect(names([row('2027-06-14', 'legacy-default')])).toEqual(['2027-06-14 Nirjala Ekadashi']);
    expect(names([row('2027-06-15', 'vaishnava_vidhava')])).toEqual(['2027-06-15 Nirjala Ekadashi (Vaishnava)']);
  });
});
