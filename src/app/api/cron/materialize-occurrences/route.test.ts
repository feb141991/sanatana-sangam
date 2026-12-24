/** A run with a refused write must still finish its other steps, and must not look like a good one. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeFakeCalendarDb } from '@/lib/calendar/__tests__/fake-calendar-db';

const writer = vi.fn();
const extend = vi.fn(async () => undefined);
const snapshot = vi.fn();
let db = makeFakeCalendarDb();

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => db.client }));
vi.mock('@/lib/calendar/materialize', () => ({ materializeOccurrencesForYears: writer }));
vi.mock('@/lib/calendar/resolve-occurrences', () => ({ ensureYearMaterialized: extend }));
vi.mock('@/lib/calendar/public-calendar-snapshot', () => ({ invalidatePublicCalendarSnapshot: snapshot }));

const call = async () => {
  const { GET } = await import('./route');
  return GET(new NextRequest('https://x.test/api/cron/materialize-occurrences?year=2027', { headers: { authorization: 'Bearer s' } }));
};
const outcome = (failures: unknown[]) => ({ mode: 'commit', years: [2027], totalInserted: 0, totalUpdated: 0, summary: {}, failures });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 's');
  vi.stubEnv('ENABLE_OBSERVANCE_MATERIALIZATION', 'true');
  // 1,200 batch rows: the second place appears only after the first page.
  const place = (lat: number) => ({ calendar_profile: 'north_indian_purnimanta', computed_latitude: lat, computed_longitude: 0, computed_timezone: 'UTC' });
  db = makeFakeCalendarDb({
    observance_materialisation_batches: [
      ...Array.from({ length: 1199 }, (_, i) => ({ id: `a-${String(i).padStart(5, '0')}`, ...place(10) })),
      { id: 'z-last', ...place(20) },
    ],
  });
});

describe('daily date job route', () => {
  it('reports success when every write went through', async () => {
    writer.mockResolvedValue(outcome([]));
    const response = await call();
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
  });

  it('answers 500 for a refused write, after still extending places and refreshing the homepage', async () => {
    writer.mockResolvedValue(outcome([{ slug: 'ram-navami', year: 2027, reason: '23505 duplicate' }]));
    const response = await call();
    expect(response.status).toBe(500);
    expect((await response.json()).success).toBe(false);
    expect(snapshot).toHaveBeenCalledTimes(1);
    expect(extend.mock.calls.map((c: any) => c[0].location.lat).sort()).toEqual([10, 20]);
  });
});
