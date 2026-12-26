/**
 * A Supabase request returns at most 1000 rows and does not say that it stopped, and stored dates
 * for many places passed that in December 2026. Every test here gives a reader more than 1000 rows,
 * with the row that matters beyond the first 1000 the old single request would have returned.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const state = vi.hoisted(() => ({ db: null as any }));
const ai = vi.hoisted(() => ({ seen: [] as Array<{ id: string }> }));

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => state.db.client }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => state.db.client }));
vi.mock('@/lib/admin-auth', () => ({
  ADMIN_COOKIE: 'admin_token',
  verifyAdminCookieAuth: async () => null,
  verifyAdminToken: async () => ({ username: 'reviewer' }),
}));
vi.mock('@/lib/admin', () => ({ requireAdminAccess: async () => ({ supabase: state.db.client, user: { id: 'admin' } }) }));
vi.mock('@/lib/calendar/public-calendar-snapshot', () => ({ invalidatePublicCalendarSnapshot: () => undefined }));
vi.mock('@/lib/observance-content', () => ({ getPublishedObservanceStoryCards: async () => [] }));
vi.mock('@/lib/push-server', () => ({ sendPushNotification: async () => undefined }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: () => undefined, emitError: () => undefined }));
vi.mock('@/lib/calendar/integrity', () => ({
  buildCalendarIntegrityReport: () => ({
    issueCount: 0, missingExternalSource: [], engineCuratedMismatch: [],
    multipleCandidatesNeedsReview: [], unreviewedOrNotVerified: [],
  }),
}));
vi.mock('@/lib/festival-verify', () => ({
  verifyFestivalDatesWithAI: async (festivals: Array<{ id: string; name: string; date: string }>) => {
    ai.seen = festivals;
    return { runAt: '2026-12-24T00:00:00.000Z', results: festivals.map(f => ({ id: f.id, name: f.name, storedDate: f.date, status: 'uncertain' })) };
  },
  buildAIUpdatePayload: () => ({ verification_status: 'uncertain' }),
}));
// No observance is entered by hand today, so the date register's second read is tested with a stand-in.
vi.mock('@/lib/calendar/external-curation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../external-curation')>()),
  EXTERNALLY_CURATED_SLUGS: ['guru-purnima'],
  allExternallyCuratedReadiness: () => [],
}));
const UJJAIN = { latitude: 23.1765, longitude: 75.7885, timezone: 'Asia/Kolkata' };
vi.mock('@/lib/calendar/request-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../request-profile')>()),
  resolveRequestProfile: async () => ({
    supabase: state.db.client, calendarProfile: 'legacy-ujjain', tradition: 'all', sampradaya: null,
    timezone: 'Asia/Kolkata', isAuthenticated: false, invalidCredentials: false, profileError: null,
    context: { effectiveCalculationLocation: UJJAIN },
  }),
}));

const AT_UJJAIN = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
const ELSEWHERE = { computed_latitude: 31.5, computed_longitude: 75.5, computed_timezone: 'Asia/Kolkata' };

function occurrence(id: string, slug: string, date: string, extra: Row = {}): Row {
  return {
    id, definition_id: `def-${slug}`, year: Number(date.slice(0, 4)), date, occurrence_date: date,
    calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default', spiritual_tradition: null,
    review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed',
    publication_status: 'published', calculated_by: 'test', batch_id: null,
    locked_for_regeneration: false, manual_date_override: null, final_date_source: 'calculation_engine',
    reasons: [], diagnostics: [], source_refs: [], source_provenance: {},
    ...AT_UJJAIN,
    observance_definitions: { slug, display_name: slug, kind: 'major', tradition: 'hindu', active: true },
    ...extra,
  };
}

/** Rows stored for another place, listed first so an unordered or date-ordered first page is all of them. */
const elsewhere = (count: number, date: string) => Array.from({ length: count }, (_, index) =>
  occurrence(`a-${String(index).padStart(5, '0')}`, 'ekadashi', date, ELSEWHERE));

const seed = (occurrences: Row[], tables: Record<string, Row[]> = {}) => {
  state.db = makeFakeCalendarDb({ observance_occurrences: occurrences, ...tables });
};

const request = (url: string, body?: unknown) => new NextRequest(`http://localhost${url}`, {
  headers: { authorization: 'Bearer cron-secret', 'content-type': 'application/json' },
  ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
});

const dayFromToday = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  ai.seen = [];
  process.env.CRON_SECRET = 'cron-secret';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
});

describe('public calendar lists', () => {
  const stored = (date: string) => [...elsewhere(1100, date), occurrence('z-ref', 'diwali', date)];

  it('day shows the reference date that sits behind 1100 rows of another place', async () => {
    seed(stored('2026-09-04'));
    const { GET } = await import('@/app/api/calendar/day/route');
    const body = await (await GET(request('/api/calendar/day?date=2026-09-04'))).json();
    expect(body.observances.map((o: Row) => o.festivalId)).toEqual(['diwali']);
  });

  it('month does the same', async () => {
    seed(stored('2026-09-04'));
    const { GET } = await import('@/app/api/calendar/month/route');
    const body = await (await GET(request('/api/calendar/month?year=2026&month=9'))).json();
    expect(body.byDate['2026-09-04'].map((o: Row) => o.festivalId)).toEqual(['diwali']);
  });

  it('upcoming does the same, although the other place has earlier dates', async () => {
    seed([...elsewhere(1100, dayFromToday(2)), occurrence('z-ref', 'diwali', dayFromToday(9))]);
    const { GET } = await import('@/app/api/calendar/upcoming/route');
    const body = await (await GET(request('/api/calendar/upcoming?days=14'))).json();
    expect(body.observances.map((o: Row) => o.festivalId)).toEqual(['diwali']);
  });

  it('upcoming reads past 1000 rows of one place too', async () => {
    seed(Array.from({ length: 1100 }, (_, index) =>
      occurrence(`r-${String(index).padStart(5, '0')}`, `observance-${index}`, dayFromToday(3))));
    const { GET } = await import('@/app/api/calendar/upcoming/route');
    const body = await (await GET(request('/api/calendar/upcoming?days=14'))).json();
    expect(body.observances).toHaveLength(1100);
  });
});

describe('admin and scheduled readers of stored dates', () => {
  const stored = () => [...elsewhere(1100, '2026-01-05'), occurrence('z-ref', 'diwali', '2026-11-08')];
  const year = new Date().getFullYear();

  it('the festival list holds the whole reference year, and offers a year stored far outside the usual range', async () => {
    seed([...stored(), occurrence('z-far', 'holi', `${year + 30}-03-01`)]);
    const { GET } = await import('@/app/api/admin/festivals/route');
    const body = await (await GET(request('/api/admin/festivals?year=2026'))).json();
    expect(body.festivals.map((f: Row) => f.id)).toEqual(['z-ref']);
    expect(body.availableYears).toContain(year + 30);
  });

  it('the admin date check reads the reference year and writes to no other place', async () => {
    // Not yet verified: the check writes nothing onto a date a person has settled.
    seed(stored().map(r => ({ ...r, verification_status: 'not_checked' })));
    const { POST } = await import('@/app/api/admin/verify-festivals/route');
    await POST(request('/api/admin/verify-festivals', { year: 2026 }));
    expect(ai.seen.map(f => f.id)).toEqual(['z-ref']);
    const written = state.db.rows('observance_occurrences').filter((r: Row) => r.verification_status === 'uncertain');
    expect(written.map((r: Row) => r.id)).toEqual(['z-ref']);
  });

  it('the scheduled date check does the same for the current year', async () => {
    seed([...elsewhere(1100, `${year}-01-05`), occurrence('z-ref', 'diwali', `${year}-11-08`)]);
    const { GET } = await import('@/app/api/cron/verify-festival-dates/route');
    const response = await GET(request('/api/cron/verify-festival-dates'));
    expect(response.status).toBe(200);
    expect(ai.seen.map(f => f.id)).toEqual(['z-ref']);
  });

  it('the health check counts the upcoming reference dates, not the first 1000 rows', async () => {
    seed([
      ...elsewhere(1100, '2020-01-05'),
      ...Array.from({ length: 80 }, (_, index) => occurrence(`z-${index}`, `observance-${index}`, '2099-03-01')),
    ], { calendar_integrity_findings: [] });
    const { GET } = await import('@/app/api/cron/calendar-health/route');
    const body = await (await GET(request('/api/cron/calendar-health'))).json();
    expect(body.upcoming_festivals).toBe(80);
    expect(body.needs_refresh).toBe(false);
  });

  it('the date register reads every row of a hand-entered observance', async () => {
    seed(Array.from({ length: 1100 }, (_, index) =>
      occurrence(`g-${String(index).padStart(5, '0')}`, 'guru-purnima', '2026-07-29')));
    const { GET } = await import('@/app/api/admin/calendar-dates/route');
    const body = await (await GET(request('/api/admin/calendar-dates?year=2026&view=all'))).json();
    expect(body.authorityRows).toHaveLength(1100);
  });

  it('the content matrix sees a published date behind 1100 earlier ones', async () => {
    const date = dayFromToday(20);
    seed(
      [...elsewhere(1100, dayFromToday(1)), occurrence('z-ref', 'diwali', date)],
      {
        observance_definitions: [{ id: 'def-diwali', slug: 'diwali', display_name: 'Diwali', active: true }],
        observance_story_versions: [], observance_content_sources: [], observance_artwork: [], observance_share_templates: [],
      },
    );
    const { GET } = await import('@/app/api/admin/observance-content/route');
    const body = await (await GET(request('/api/admin/observance-content'))).json();
    expect(body.rows[0].nextOccurrence).toBe(date);
  });
});

describe('completeness lookups', () => {
  const batch = (id: string, definition: string, extra: Row = {}): Row => ({
    id, definition_id: definition, year: 2026, calendar_profile: 'north_indian_purnimanta',
    spiritual_tradition: null, variant_key: null, status: 'complete', expected_row_count: 1, produced_row_count: 1,
    ...AT_UJJAIN, ...extra,
  });
  const profileRow = (id: string, definition: string, batchId: string | null): Row => ({
    id, definition_id: definition, year: 2026, calendar_profile: 'north_indian_purnimanta',
    spiritual_tradition: null, variant_key: null, batch_id: batchId, ...AT_UJJAIN,
  });

  it('finds a date\'s batch beyond the first 1000 batches', async () => {
    seed([], {
      observance_materialisation_batches: [
        ...Array.from({ length: 1100 }, (_, index) => batch(`a-${String(index).padStart(5, '0')}`, 'def-x', ELSEWHERE)),
        batch('z-batch', 'def-x'),
      ],
    });
    const { attachMaterialisationBatches } = await import('../occurrence-reader');
    const [row] = await attachMaterialisationBatches(
      [profileRow('o1', 'def-x', 'z-batch')], state.db.client, 'north_indian_purnimanta', UJJAIN);
    expect(row.batch?.id).toBe('z-batch');
    expect(row.batch_family_complete).toBe(true);
  });

  it('checks the requested profile for a definition whose own profile row was never written', async () => {
    seed([], {
      observance_materialisation_batches: [
        batch('b-written', 'def-written'),
        batch('b-failed', 'def-failed', { status: 'failed', produced_row_count: 0 }),
      ],
    });
    const { attachMaterialisationBatches } = await import('../occurrence-reader');
    const rows = await attachMaterialisationBatches([
      profileRow('o1', 'def-written', 'b-written'),
      { ...profileRow('o2', 'def-failed', null), calendar_profile: 'legacy-ujjain' },
    ], state.db.client, 'north_indian_purnimanta', UJJAIN);
    expect(rows.find(r => r.id === 'o2')?.requested_profile_family_incomplete).toBe(true);
  });

  it('reads a whole series family past 1000 rows', async () => {
    const { SERIES_DEFINITIONS } = await import('../observance-series');
    const slug = SERIES_DEFINITIONS[0].children[0].slug;
    seed(Array.from({ length: 1100 }, (_, index) =>
      occurrence(`s-${String(index).padStart(5, '0')}`, slug, '2026-09-10')));
    const { fetchSeriesSiblingRows } = await import('../observance-series-eligibility');
    const rows = await fetchSeriesSiblingRows(state.db.client, [slug], ['2026-09-10']);
    expect(rows).toHaveLength(1100);
  });
});
