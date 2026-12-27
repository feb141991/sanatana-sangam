/**
 * What a signed-in member with a saved city sees in every calendar feed. Dates are stored at rounded towns; the feeds
 * asked for the exact saved point, so the lists were empty (2026-12-27). Runs the real routes on a stand-in database.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeFakeCalendarDb, type Row } from './__tests__/fake-calendar-db';

const state = vi.hoisted(() => ({ db: null as any }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => state.db.client }));
vi.mock('@/lib/supabase-server', () => ({ createServerSupabaseClient: async () => state.db.client }));
vi.mock('@/lib/api-auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api-auth')>()),
  getApiUser: async () => ({ user: { id: 'member' }, error: null, supabase: state.db.client }),
}));
vi.mock('@/lib/observance-content', () => ({ getPublishedObservanceStoryCards: async () => [] }));

const LUDHIANA = { latitude: 30.901, longitude: 75.8573, timezone: 'Asia/Kolkata', city: 'Ludhiana', country: 'India' };
const TOWN = { computed_latitude: 31, computed_longitude: 76, computed_timezone: 'Asia/Kolkata' };
const UJJAIN = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };

function occurrence(id: string, slug: string, tradition: string, date: string, extra: Row = {}): Row {
  return {
    id, definition_id: `def-${slug}`, year: Number(date.slice(0, 4)), date, occurrence_date: date,
    calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default', spiritual_tradition: null,
    review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed', publication_status: 'published',
    calculated_by: 'test', batch_id: null, locked_for_regeneration: false, manual_date_override: null,
    final_date_source: 'calculation_engine_reviewed', reasons: [], diagnostics: [], source_refs: [], source_provenance: {},
    ...TOWN,
    observance_definitions: { slug, display_name: slug, kind: 'major', tradition, active: true },
    ...extra,
  };
}

const ROWS = [
  occurrence('town-diwali', 'diwali', 'hindu', '2027-01-10'),
  occurrence('ref-diwali', 'diwali', 'hindu', '2027-01-11', UJJAIN),
  occurrence('ref-only-hindu', 'holi', 'hindu', '2027-01-12', UJJAIN),
  occurrence('ref-buddhist', 'bodhi-day', 'buddhist', '2027-01-13', UJJAIN),
  occurrence('town-buddhist', 'magha-puja', 'buddhist', '2027-01-14'),
  occurrence('ref-buddhist-held', 'magha-puja', 'buddhist', '2027-01-15', UJJAIN),
];

function member(profile: Row, rows: Row[] = ROWS) {
  state.db = makeFakeCalendarDb({
    profiles: [{ id: 'member', calendar_profile: 'legacy-ujjain', tradition: 'all', sampradaya: null, ...profile }],
    calendar_profiles: [{ slug: 'legacy-ujjain', month_system: 'purnimanta', era: 'vikram_north' }],
    tradition_profiles: [{ slug: 'unspecified', ekadashi_method: 'smarta', janmashtami_method: 'smarta_nishita' }],
    observance_definitions: [...new Map(rows.map(r => [r.definition_id, { id: r.definition_id, route_slug: null, ...r.observance_definitions }])).values()],
    observance_occurrences: rows,
  });
}
const request = (path: string) => new NextRequest(`http://localhost${path}`, { headers: { authorization: 'Bearer member' } });
const listed = (rows: Row[]) => rows.map(o => `${o.id} ${o.civilDate}`).sort();

async function upcoming() {
  const { GET } = await import('@/app/api/calendar/upcoming/route');
  const body = await (await GET(request('/api/calendar/upcoming?days=30&tz=Asia/Kolkata'))).json();
  return listed(body.observances);
}
async function month() {
  const { GET } = await import('@/app/api/calendar/month/route');
  const body = await (await GET(request('/api/calendar/month?year=2027&month=1'))).json();
  return listed(Object.values(body.byDate as Record<string, Row[]>).flat());
}
async function day(date: string) {
  const { GET } = await import('@/app/api/calendar/day/route');
  return listed((await (await GET(request(`/api/calendar/day?date=${date}`))).json()).observances);
}
async function festivalPage(slug: string) {
  const { GET } = await import('@/app/api/calendar/occurrence/route');
  const response = await GET(request(`/api/calendar/occurrence?slug=${slug}`));
  const body = await response.json();
  return `${response.status} ${body.occurrence?.id ?? null} ${body.occurrence?.civilDate ?? null}`;
}
async function calendarFile() {
  const { GET } = await import('@/app/api/calendar/export/route');
  const response = await GET(request('/api/calendar/export'));
  return `${response.status} ${[...(await response.text()).matchAll(/UID:festival-([\w-]+)@/g)].map(m => m[1]).sort()}`;
}

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2027-01-02T06:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

const EXPECTED = ['ref-buddhist 2027-01-13', 'town-buddhist 2027-01-14', 'town-diwali 2027-01-10'];

// Loading the routes is slow on a busy machine and is not what a test here measures.
beforeAll(async () => {
  await Promise.all([
    import('@/app/api/calendar/upcoming/route'), import('@/app/api/calendar/month/route'), import('@/app/api/calendar/day/route'),
    import('@/app/api/calendar/occurrence/route'), import('@/app/api/calendar/export/route'),
  ]);
}, 600_000);

describe('a member with a saved city', () => {
  beforeEach(() => member(LUDHIANA));

  it('sees the days of their own town in the upcoming and month lists, with the printed days the town lacks', async () => {
    expect(await upcoming()).toEqual(EXPECTED);
    expect(await month()).toEqual(EXPECTED);
  });

  it('sees the town\'s day, not Ujjain\'s, when they open a date', async () => {
    expect(await day('2027-01-10')).toEqual(['town-diwali 2027-01-10']);
    expect(await day('2027-01-11')).toEqual([]);
    expect(await day('2027-01-13')).toEqual(['ref-buddhist 2027-01-13']);
  });

  it('gets the town\'s date on a festival page, and nothing where only another town has a Hindu day', async () => {
    expect(await festivalPage('diwali')).toBe('200 town-diwali 2027-01-10');
    expect(await festivalPage('bodhi-day')).toBe('200 ref-buddhist 2027-01-13');
    expect(await festivalPage('holi')).toBe('200 null null');
  });

  it('opens a festival page however many other towns hold the festival', async () => {
    member(LUDHIANA, [...ROWS, ...Array.from({ length: 501 }, (_, i) => occurrence(`other-${i}`, 'diwali', 'hindu', '2027-01-10',
      { computed_latitude: 40 + i / 2 }))]);
    expect(await festivalPage('diwali')).toBe('200 town-diwali 2027-01-10');
  });

  it('gets a calendar file with their town\'s days', async () => {
    // Not Diwali: a day of a series with missing days is left out of the file.
    member({ ...LUDHIANA, tradition: 'hindu' }, [
      occurrence('town-day', 'akshaya-tritiya', 'hindu', '2027-01-10'),
      occurrence('ref-day', 'akshaya-tritiya', 'hindu', '2027-01-11', UJJAIN),
    ]);
    expect(await calendarFile()).toBe('200 town-day');
  });

  it('keeps the exact point they saved on their profile answer', async () => {
    const { resolveRequestProfile } = await import('./request-profile');
    const { context } = await resolveRequestProfile(request('/'), { tradition: 'all', calendarProfile: '' });
    expect(context.observanceLocation).toMatchObject({ latitude: 30.901, longitude: 75.8573, label: 'Ludhiana, India' });
    expect(context.effectiveCalculationLocation).toMatchObject({ latitude: 31, longitude: 76, label: 'Ludhiana, India' });
  });

  it('is told of a failed read, never shown an empty list', async () => {
    member({ ...LUDHIANA, tradition: 'hindu' });
    const from = state.db.client.from;
    state.db.client.from = (table: string) => {
      if (table !== 'observance_occurrences') return from(table);
      const failing: any = new Proxy({}, { get: (_t, key) => key === 'then'
        ? (resolve: any) => resolve({ data: null, error: { message: 'down' } }) : () => failing });
      return failing;
    };
    const { GET } = await import('@/app/api/calendar/month/route');
    expect((await GET(request('/api/calendar/month?year=2027&month=1'))).status).toBe(500);
    expect(await festivalPage('diwali')).toMatch(/^503/);
    expect(await calendarFile()).toMatch(/^503/);
  });
});

it('a member with no saved city still sees the reference calendar, each day once', async () => {
  member({ latitude: null, longitude: null, timezone: 'Asia/Kolkata' });
  const reference = ['ref-buddhist 2027-01-13', 'ref-buddhist-held 2027-01-15', 'ref-diwali 2027-01-11', 'ref-only-hindu 2027-01-12'];
  expect(await upcoming()).toEqual(reference);
  expect(await month()).toEqual(reference);
});
