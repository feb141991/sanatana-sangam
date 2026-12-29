/**
 * The lists people read must not show one fast twice. The database keeps older plain "Ekadashi" entries on days that
 * now carry the named one (23 days in 2027, found 2026-12-22), and the date writer never removes them.
 */
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ formatted: [] as any[] }));
vi.mock('../occurrence-reader', () => ({
  CALENDAR_OCCURRENCE_SELECT: '*', attachMaterialisationBatches: async (rows: unknown[]) => rows,
}));
vi.mock('../observance-formatter', () => ({ formatOccurrencesToResults: () => mocks.formatted }));
vi.mock('../observance-series', () => ({ buildObservanceSeries: () => [] }));
vi.mock('../regional-calendar-provenance', () => ({ isReviewedCalendarEligibility: () => true }));

import { deduplicateObservanceResults } from '../response-location';
import { loadSubscriptionEvents } from '../subscription-feed';
import { withoutRepeatedFasts } from '../same-fast';

const place = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const entry = (slug: string, date = '2027-06-14', more: object = {}) => ({
  id: `${slug}@${date}`, festivalId: slug, slug, display_name: slug, civilDate: date, reviewPlacementDate: null,
  status: 'resolved', isPrimary: true, confidence: 'high', location: place,
  profile: { calendar: 'legacy-ujjain', tradition: 'hindu' }, ...more,
});
const slugs = (rows: Array<{ slug: string }>) => rows.map(row => row.slug).sort();
const listed = (...rows: any[]) => slugs(deduplicateObservanceResults(rows as any, 'legacy-ujjain') as any);

describe('a calendar, day or month list', () => {
  it('shows a fast once, under its own name', () => {
    expect(listed(entry('ekadashi'), entry('nirjala-ekadashi'))).toEqual(['nirjala-ekadashi']);
    expect(listed(entry('vinayaka-chaturthi'), entry('ganesh-chaturthi'))).toEqual(['ganesh-chaturthi']);
  });

  it('keeps the plain entry when it is the only confirmed listing', () => {
    expect(listed(entry('ekadashi'))).toEqual(['ekadashi']);
    expect(listed(entry('ekadashi'), entry('nirjala-ekadashi', '2027-06-15'))).toEqual(['ekadashi', 'nirjala-ekadashi']);
    const underReview = entry('vaikunta-ekadashi', '2027-06-14', { status: 'under_review', civilDate: null, reviewPlacementDate: '2027-06-14' });
    expect(listed(entry('ekadashi'), underReview)).toEqual(['ekadashi', 'vaikunta-ekadashi']);
  });

  it('keeps a fast that only shares its date with another day', () => {
    expect(listed(entry('purnima-vrat'), entry('guru-purnima'))).toEqual(['guru-purnima', 'purnima-vrat']);
    expect(listed(entry('ekadashi'), entry('gita-jayanti'))).toEqual(['ekadashi', 'gita-jayanti']);
    expect(listed(entry('jaya-mahadvadashi'), entry('jaya-ekadashi'))).toEqual(['jaya-ekadashi', 'jaya-mahadvadashi']);
  });

  it('leaves order alone', () => {
    const rows = [entry('guru-purnima'), entry('ekadashi'), entry('nirjala-ekadashi'), entry('pradosh-vrat')];
    expect(withoutRepeatedFasts(rows, row => ({ slug: row.slug, date: row.civilDate })).map(row => row.slug))
      .toEqual(['guru-purnima', 'nirjala-ekadashi', 'pradosh-vrat']);
  });
});

describe('the calendar file people subscribe to', () => {
  it('shows a fast once, under its own name', async () => {
    mocks.formatted = [entry('ekadashi'), entry('nirjala-ekadashi'), entry('pradosh-vrat', '2027-06-16')];
    const stored = mocks.formatted.map(row => ({ ...row, publication_status: 'published' }));
    // One row a request, so each day above arrives on a page of its own. The feed stops only on an empty page: a
    // stand-in that ignores `range` is read for ever, so this one also gives up after a few requests.
    let requests = 0;
    const from = () => {
      let first = 0;
      const query: any = new Proxy({}, {
        get: (_target, method) => method === 'then'
          ? (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => ++requests > 10
            ? reject(new Error('the feed is not moving past its first page'))
            : resolve({ data: stored.slice(first, first + 1), error: null })
          : (start: number) => { if (method === 'range') first = start; return query; },
      });
      return query;
    };
    const rows = await loadSubscriptionEvents({ from } as any, {
      calendarProfile: 'legacy-ujjain', tradition: 'hindu', sampradaya: null, timezone: 'Asia/Kolkata',
      context: {
        calendarProfile: 'legacy-ujjain', locationSource: 'user_explicit',
        effectiveCalculationLocation: { latitude: place.lat, longitude: place.lon, timezone: place.tz },
        disclosureDiagnostics: { calendarProfileKnown: true, locationKnown: true, traditionKnown: true, resolutionStatus: 'resolved' },
      },
    } as any);
    expect(slugs(rows.events as any)).toEqual(['nirjala-ekadashi', 'pradosh-vrat']);
  });
});
