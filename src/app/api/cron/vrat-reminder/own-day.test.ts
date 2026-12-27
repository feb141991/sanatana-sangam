/**
 * The reminder job against Pausha Putrada Ekadashi, January 2027: the Smarta day is 18 January, the Vaishnava day 19.
 * Only the Supabase client is faked; the job's own reads and filters run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ tables: {} as Record<string, unknown[]>, failing: new Set<string>() }));

process.env.CRON_SECRET = 'test-secret';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const filters: Array<(row: any) => boolean> = [];
      let page: [number, number] = [0, 999];
      const query: Record<string, unknown> = {
        range: (from: number, to: number) => { page = [from, to]; return query; },
        eq: (column: string, value: unknown) => { filters.push((row) => row[column] === value); return query; },
        gte: (column: string, value: number) => { filters.push((row) => row[column] >= value); return query; },
        lte: (column: string, value: number) => { filters.push((row) => row[column] <= value); return query; },
        then: (resolve: (value: unknown) => unknown) => resolve(db.failing.has(table)
          ? { data: null, error: { message: `${table} unavailable` } }
          : { data: (db.tables[table] ?? []).filter((row) => filters.every((keep) => keep(row))).slice(page[0], page[1] + 1), error: null }),
      };
      for (const step of ['select', 'neq', 'or', 'order']) query[step] = () => query;
      return query;
    },
  }),
}));

vi.mock('@/lib/notification-safety', () => ({
  getNotificationSafetyState: () => ({ isDryRun: true, skipDelivery: false, disabledReason: null }),
  buildNotificationSafetyResponse: (_type: string, _state: unknown, data: unknown) => data,
}));

vi.mock('@/lib/calendar/observance-series-eligibility', () => ({
  fetchIncompleteSeriesOccurrenceIds: async () => new Set(),
}));

const { GET } = await import('./route');

const UJJAIN = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
/** The town the calendar keeps for a member there: rounded to half a degree. */
const TOWN = { computed_latitude: 23, computed_longitude: 76, computed_timezone: 'Asia/Kolkata' };
const LONDON = { computed_latitude: 51.5, computed_longitude: 0, computed_timezone: 'Europe/London' };

const occurrence = (id: string, date: string, variant: string, place = UJJAIN, reviewed = true) => ({
  id, date, year: 2027, variant_key: variant, ...place, calendar_profile: 'legacy-ujjain', publication_status: 'published',
  final_date_source: 'calculation_engine_reviewed',
  review_status: reviewed ? 'reviewed' : null,
  verification_status: reviewed ? 'verified' : null,
  audit_status: reviewed ? 'completed' : 'not_run',
  observance_definitions: { slug: 'putrada-ekadashi', kind: 'vrat', active: true, display_name: 'Putrada Ekadashi', emoji: '🌙', tradition: 'hindu' },
});

const methods = [
  { slug: 'unspecified', ekadashi_method: 'smarta', janmashtami_method: 'smarta_nishita' },
  { slug: 'smarta', ekadashi_method: 'smarta', janmashtami_method: 'smarta_nishita' },
  { slug: 'vaishnava', ekadashi_method: 'vaishnava_suddha', janmashtami_method: 'vaishnava_rohini' },
  { slug: 'gaudiya_iskcon', ekadashi_method: 'vaishnava_suddha', janmashtami_method: 'vaishnava_rohini' },
];

async function run(day: string) {
  // The member's town keeps the same days as the reference calendar.
  const rows = db.tables.observance_occurrences as ReturnType<typeof occurrence>[];
  const town = rows.filter((row) => row.computed_latitude === UJJAIN.computed_latitude).map((row) => ({ ...row, ...TOWN, id: `${row.id}-town` }));
  db.tables.observance_occurrences = [...rows, ...town];
  try {
    return await runAt(day);
  } finally {
    db.tables.observance_occurrences = rows;
  }
}

async function runAt(day: string) {
  vi.setSystemTime(new Date(`${day}T04:20:00Z`)); // 09:50 in India
  return GET(new Request('https://example.com/api/cron/vrat-reminder', { headers: { authorization: 'Bearer test-secret' } }));
}

/** "run day -> fast day" for one person, over three mornings. */
async function remindersFor(sampradaya: string | null) {
  db.tables.profiles = [{
    id: 'person', tradition: 'hindu', sampradaya, gender_context: 'male', timezone: 'Asia/Kolkata',
    latitude: 23.1765, longitude: 75.7885,
    wants_vrat_reminders: true, notification_quiet_hours_start: null, notification_quiet_hours_end: null,
  }];
  const sent: string[] = [];
  for (const day of ['2027-01-17', '2027-01-18', '2027-01-19']) {
    const body = await (await run(day)).json();
    for (const row of body.preview ?? []) sent.push(`${day.slice(8)} -> ${row.date.slice(8)}`);
  }
  return sent;
}

describe('vrat reminders where Smartas and Vaishnavas fast on different days', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    delete process.env.OBSERVANCE_PIPELINE_MODE;
    delete process.env.OBSERVANCE_PIPELINE_MODE_VRAT;
    db.failing.clear();
    db.tables = {
      observance_occurrences: [occurrence('smarta', '2027-01-18', 'smarta'), occurrence('vaishnava', '2027-01-19', 'vaishnava_vidhava')],
      tradition_profiles: methods,
    };
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('reminds a Smarta, and a person who chose no sampradaya, of the 18th only', async () => {
    expect(await remindersFor('smarta')).toEqual(['17 -> 18', '18 -> 18']);
    expect(await remindersFor(null)).toEqual(['17 -> 18', '18 -> 18']);
  });

  it('reminds a Vaishnava of the 19th only, also under the saved name "iskcon"', async () => {
    expect(await remindersFor('vaishnava')).toEqual(['18 -> 19', '19 -> 19']);
    expect(await remindersFor('iskcon')).toEqual(['18 -> 19', '19 -> 19']);
  });

  it('never sends the other day when a person\u2019s own is not approved', async () => {
    const [smarta, vaishnava] = db.tables.observance_occurrences as ReturnType<typeof occurrence>[];
    db.tables.observance_occurrences = [{ ...smarta, review_status: null }, vaishnava];
    expect(await remindersFor('smarta')).toEqual([]);
    db.tables.observance_occurrences = [smarta, { ...vaishnava, review_status: null }];
    expect(await remindersFor('vaishnava')).toEqual([]);
  });

  it('sends one reminder for a fast that is stored for several places', async () => {
    (db.tables.observance_occurrences as unknown[]).push(occurrence('london', '2027-01-19', 'standard', LONDON));
    expect(await remindersFor('smarta')).toEqual(['17 -> 18', '18 -> 18']);
  });

  it('stops with an error, not a guess, when the sampradaya methods cannot be read', async () => {
    await remindersFor('vaishnava');
    db.failing.add('tradition_profiles');
    expect((await run('2027-01-18')).status).toBe(500);
  });
});
