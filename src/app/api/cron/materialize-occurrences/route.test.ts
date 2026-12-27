/** A run with a refused write must still finish its other steps, and must not look like a good one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeFakeCalendarDb } from '@/lib/calendar/__tests__/fake-calendar-db';

const others = vi.fn();
const hindu = vi.fn();
const place = vi.fn(async (_args: { year: number; location: { lat: number } }) => undefined);
const snapshot = vi.fn();
let db = makeFakeCalendarDb();

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => db.client }));
vi.mock('@/lib/calendar/materialize', () => ({ materializeOccurrencesForYears: others }));
vi.mock('@/lib/calendar/save-hindu-calendar', () => ({ saveReferenceHinduCalendar: hindu }));
vi.mock('@/lib/calendar/resolve-occurrences', () => ({ ensureYearMaterialized: place }));
vi.mock('@/lib/calendar/public-calendar-snapshot', () => ({ invalidatePublicCalendarSnapshot: snapshot }));

const call = async (query = '') => {
  const { GET } = await import('./route');
  return GET(new NextRequest(`https://x.test/api/cron/materialize-occurrences${query}`, { headers: { authorization: 'Bearer s' } }));
};
const outcome = (failures: unknown[]) => ({ mode: 'commit', years: [2027], totalInserted: 0, totalUpdated: 0, summary: {}, failures });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 's');
  vi.stubEnv('ENABLE_OBSERVANCE_MATERIALIZATION', 'true');
  hindu.mockResolvedValue({ saved: [], failures: [] });
  others.mockResolvedValue(outcome([]));
  db = makeFakeCalendarDb({
    profiles: [
      { id: 'a', calendar_profile: 'legacy-ujjain', latitude: 22.57, longitude: 88.36, timezone: 'Asia/Kolkata' },
      { id: 'b', calendar_profile: 'north_indian_purnimanta', latitude: 51.5, longitude: -0.12, timezone: 'Europe/London' },
      { id: 'c', calendar_profile: 'north_indian_purnimanta', latitude: 51.5, longitude: -0.12, timezone: 'Europe/London' },
    ],
  });
});
afterEach(() => { vi.useRealTimers(); });

describe('daily date job route', () => {
  it('saves both calendars and every place people have saved, once each', async () => {
    const response = await call('?year=2027');
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
    expect(hindu).toHaveBeenCalledWith(expect.objectContaining({ years: [2027], commit: true }));
    expect(others).toHaveBeenCalledWith(expect.objectContaining({ targetYears: [2027], commit: true }));
    expect(place).toHaveBeenCalledTimes(2);
  });

  it('works out the Hindu reference calendar one year further than the places', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-26T02:00:00Z'), toFake: ['Date'] });
    await call();
    expect(hindu.mock.calls[0][0].years).toEqual([2026, 2027, 2028]);
    expect(new Set(place.mock.calls.map(([args]) => args.year))).toEqual(new Set([2026, 2027]));
  });

  it.each(['the Hindu calendar', 'another tradition'])('answers 500 when %s was refused, after finishing the other steps', async (which) => {
    const failure = { slug: 'x', year: 2027, reason: '23505 duplicate' };
    if (which === 'the Hindu calendar') hindu.mockResolvedValue({ saved: [], failures: [failure] });
    else others.mockResolvedValue(outcome([failure]));
    const response = await call('?year=2027');
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ success: false, failures: [failure] });
    expect(others).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledTimes(2);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  it('starts no new place when time is nearly up, and says how many wait', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-05T02:00:00Z'), toFake: ['Date'] });
    others.mockImplementation(async () => { vi.setSystemTime(Date.now() + 201_000); return outcome([]); });
    const body = await (await call('?year=2027')).json();
    expect(place).not.toHaveBeenCalled();
    expect(body.profilePlaces).toMatchObject({ places: 2, attempted: 0, deferred: 2 });
  });

  it('copies the main calendar\'s holds even when no time is left for the places', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-05T02:00:00Z'), toFake: ['Date'] });
    others.mockImplementation(async () => { vi.setSystemTime(Date.now() + 201_000); return outcome([]); });
    const losar = { definition_id: 'losar', year: 2027, date: '2027-03-09', observance_definitions: { slug: 'losar-tibetan-new-year', tradition: 'buddhist' } };
    db.rows('observance_occurrences').push(
      { ...losar, id: 'main', publication_status: 'withheld_disputed', calendar_profile: 'legacy-ujjain', computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' },
      { ...losar, id: 'town', publication_status: 'published', calendar_profile: 'legacy-ujjain', computed_latitude: 51.5, computed_longitude: -0.12, computed_timezone: 'Europe/London' },
    );
    expect(await (await call('?year=2027')).json()).toMatchObject({ holds: { held: 1, released: 0 } });
    expect(db.rows('observance_occurrences').find(row => row.id === 'town')?.publication_status).toBe('withheld_disputed');
  });

  it('writes nothing while the job is switched off', async () => {
    vi.stubEnv('ENABLE_OBSERVANCE_MATERIALIZATION', '');
    await call('?year=2027');
    expect(hindu).toHaveBeenCalledWith(expect.objectContaining({ commit: false }));
    expect(place).not.toHaveBeenCalled();
  });
});
