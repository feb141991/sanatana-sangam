/**
 * Reminders follow the town a member saved. The real jobs run against an in-memory calendar; only the series check and
 * the sending are replaced.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFakeCalendarDb, type Row } from './calendar/__tests__/fake-calendar-db';

const state = vi.hoisted(() => {
  process.env.CRON_SECRET = 'test-secret';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
  return { db: null as any, incomplete: new Set<string>(), pushes: [] as any[], failTowns: false };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const query = state.db.client.from(table);
      if (state.failTowns && table === 'observance_occurrences') {
        query.gte = ((gte) => (column: string, value: any) => {
          if (column === 'computed_latitude' && value > 30) {
            query.then = (resolve: any) => resolve({ data: null, error: { message: 'timeout' } });
          }
          return gte(column, value);
        })(query.gte);
      }
      return query;
    },
  }),
}));
vi.mock('@/lib/calendar/observance-series-eligibility', () => ({
  fetchIncompleteSeriesOccurrenceIds: async () => state.incomplete,
}));
vi.mock('@/lib/notification-safety', () => ({
  getNotificationSafetyState: () => ({ isDryRun: false, skipDelivery: false, disabledReason: null }),
  buildNotificationSafetyResponse: (_type: string, _state: unknown, data: unknown) => data,
}));
vi.mock('@/lib/push-server', () => ({
  sendPushNotification: async (message: any) => { state.pushes.push(message); return { sent: message.userIds.length }; },
}));

const { GET: vratJob } = await import('@/app/api/cron/vrat-reminder/route');
const { GET: festivalJob } = await import('@/app/api/cron/festival-reminder/route');
const { GET: scheduleJob } = await import('@/app/api/cron/observance-schedule/route');

const UJJAIN = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
/** Where the calendar keeps a member who saved 34.05, -118.24: rounded to half a degree. */
const LOS_ANGELES = { computed_latitude: 34, computed_longitude: -118, computed_timezone: 'America/Los_Angeles' };

/** The same for the members in India, who saved Ujjain itself. */
const INDIA = { computed_latitude: 23, computed_longitude: 76, computed_timezone: 'Asia/Kolkata' };

const APPROVED = { review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed' };
const NOT_APPROVED = { review_status: null, verification_status: 'not_checked', audit_status: 'not_run' };

function day(id: string, slug: string, date: string, place: Row = UJJAIN, extra: Row = {}): Row {
  const { kind, tradition, ...columns }: Row = { kind: 'vrat', tradition: 'hindu', ...extra };
  return {
    id, date, occurrence_date: date, year: 2027, definition_id: slug, calendar_profile: 'legacy-ujjain', variant_key: 'standard',
    manual_date_override: null, publication_status: 'published', final_date_source: 'calculation_engine_reviewed', ...APPROVED, ...place, ...columns,
    observance_definitions: { slug, display_name: slug, emoji: '', description: '', kind, tradition, active: true },
  };
}

const inLosAngeles = { timezone: 'America/Los_Angeles', latitude: 34.05, longitude: -118.24 };
const member = (id: string, extra: Row = {}): Row => ({
  id, tradition: 'hindu', sampradaya: null, gender_context: 'male', calendar_profile: null, is_deleting: false,
  timezone: 'Asia/Kolkata', latitude: 23.1765, longitude: 75.7885,
  wants_vrat_reminders: true, wants_festival_reminders: true, wants_tithi_reminders: true,
  notification_quiet_hours_start: null, notification_quiet_hours_end: null, ...extra,
});

const methods = [
  { slug: 'unspecified', ekadashi_method: 'smarta', janmashtami_method: 'smarta_nishita' },
  { slug: 'vaishnava', ekadashi_method: 'vaishnava_suddha', janmashtami_method: 'vaishnava_rohini' },
];
function store(observance_occurrences: Row[], profiles: Row[]) {
  state.db = makeFakeCalendarDb({ observance_occurrences, profiles, tradition_profiles: methods, notifications: [], notification_schedule: [] });
}

const request = (path: string) => new Request(`https://example.com${path}`, { headers: { authorization: 'Bearer test-secret' } });

/** Runs the job every hour, as the schedule does. Gives "person: local day and hour -> slug, days away". */
async function runHourly(job: (request: Request) => Promise<Response>, minute: string, from: string, hours: number) {
  for (let hour = 0; hour < hours; hour += 1) {
    vi.setSystemTime(new Date(Date.parse(`${from}T00:${minute}:00Z`) + hour * 3_600_000));
    const before = state.db.rows('notifications').length;
    const response = await job(request('/api/cron/job'));
    expect(response.status, JSON.stringify(await response.clone().json())).toBe(200);
    for (const row of state.db.rows('notifications').slice(before)) {
      row.sent_at_hour = new Intl.DateTimeFormat('en-GB', { timeZone: row.sent_timezone, hour: '2-digit' }).format(new Date());
    }
  }
  return state.db.rows('notifications').map((row: Row) => `${row.user_id}: ${row.local_date} ${row.sent_at_hour}h ${row.title}`);
}

describe('reminders follow the member\u2019s own town', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const name of ['', '_VRAT', '_FESTIVAL', '_TITHI']) delete process.env[`OBSERVANCE_PIPELINE_MODE${name}`];
    state.incomplete = new Set();
    state.pushes = [];
    state.failTowns = false;
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('reminds a member abroad of their town\u2019s day, once, in their own morning', async () => {
    store(
      [day('ujjain', 'saphala-ekadashi', '2027-01-03'), day('india', 'saphala-ekadashi', '2027-01-03', INDIA), day('la', 'saphala-ekadashi', '2027-01-02', LOS_ANGELES)],
      [member('india'), member('abroad', inLosAngeles)],
    );
    expect((await runHourly(vratJob, '20', '2026-12-31', 24 * 5)).sort()).toEqual([
      'abroad: 2027-01-01 09h 🪔 saphala-ekadashi Vrat \u2014 Tomorrow!',
      'abroad: 2027-01-02 09h 🪔 saphala-ekadashi Vrat \u2014 Today!',
      'india: 2027-01-02 09h 🪔 saphala-ekadashi Vrat \u2014 Tomorrow!',
      'india: 2027-01-03 09h 🪔 saphala-ekadashi Vrat \u2014 Today!',
    ]);
    expect(state.pushes).toHaveLength(4);
  });

  it('waits for the end of quiet hours inside the morning', async () => {
    store([day('ujjain', 'saphala-ekadashi', '2027-01-03'), day('india', 'saphala-ekadashi', '2027-01-03', INDIA)],
      [member('late', { notification_quiet_hours_start: 22, notification_quiet_hours_end: 10 })]);
    expect((await runHourly(vratJob, '20', '2027-01-03', 24)).map((line: string) => line.slice(0, 21))).toEqual(['late: 2027-01-03 10h ']);
  });

  it('does the same for festivals, with the calendar profile the member chose', async () => {
    const festival = { kind: 'major' };
    store([
      day('ujjain', 'maha-shivaratri', '2027-03-06', UJJAIN, festival),
      day('la-default', 'maha-shivaratri', '2027-03-06', LOS_ANGELES, festival),
      day('la-chosen', 'maha-shivaratri', '2027-03-05', LOS_ANGELES, { ...festival, calendar_profile: 'north_indian_purnimanta' }),
    ], [member('abroad', { ...inLosAngeles, calendar_profile: 'north_indian_purnimanta' })]);
    const sent = await runHourly(festivalJob, '30', '2027-03-03', 24 * 5);
    expect(sent.map((line: string) => line.slice(8, 22))).toEqual(['2027-03-04 09h', '2027-03-05 09h']);
  });

  it('sends the town\u2019s day without its own approval only when it is the very day that was approved', async () => {
    const town = (date: string) => [day('ujjain', 'saphala-ekadashi', '2027-01-03'), day('la', 'saphala-ekadashi', date, LOS_ANGELES, NOT_APPROVED)];
    store(town('2027-01-03'), [member('abroad', inLosAngeles)]);
    await runHourly(vratJob, '20', '2027-01-01', 24 * 4);
    expect(state.db.rows('notifications').map((row: Row) => row.notification_key)).toEqual([
      'observance:general:la:1:2027-01-02', 'observance:general:la:0:2027-01-03',
    ]);
    store(town('2027-01-02'), [member('abroad', inLosAngeles)]);
    expect(await runHourly(vratJob, '20', '2026-12-31', 24 * 5)).toEqual([]);
  });

  it('keeps a Vaishnava from the Smarta day also where the approval is borrowed', async () => {
    store([
      day('ujjain', 'saphala-ekadashi', '2027-01-03'),
      day('la', 'saphala-ekadashi', '2027-01-03', LOS_ANGELES, { ...NOT_APPROVED, variant_key: 'smarta' }),
    ], [member('vaishnava', { ...inLosAngeles, sampradaya: 'vaishnava' }), member('smarta', inLosAngeles)]);
    const sent = await runHourly(vratJob, '20', '2027-01-01', 24 * 4);
    expect(new Set(sent.map((line: string) => line.split(':')[0]))).toEqual(new Set(['smarta']));
  });

  it('sends nothing the reference calendar has not approved, holds, or whose series is incomplete', async () => {
    const town = day('la', 'saphala-ekadashi', '2027-01-02', LOS_ANGELES);
    const reference = day('ujjain', 'saphala-ekadashi', '2027-01-03');
    const abroad = [member('abroad', inLosAngeles)];
    for (const rows of [[town], [town, { ...reference, review_status: null }], [town, { ...reference, publication_status: 'withheld_disputed' }]]) {
      store(rows, abroad);
      expect(await runHourly(vratJob, '20', '2026-12-31', 24 * 5)).toEqual([]);
    }
    store([town, reference], abroad);
    state.incomplete = new Set(['ujjain']);
    expect(await runHourly(vratJob, '20', '2026-12-31', 24 * 5)).toEqual([]);
  });

  it('never fills in a Hindu day from another town, nor a day the town holds back', async () => {
    const abroad = [member('abroad', inLosAngeles)];
    const reference = day('ujjain', 'saphala-ekadashi', '2027-01-03');
    // A town with a calendar but not this day, a town with no calendar yet, and a day on hold in the town.
    for (const rows of [[reference, day('other', 'pradosh-vrat', '2027-01-04', LOS_ANGELES)], [reference],
      [reference, day('la', 'saphala-ekadashi', '2027-01-03', LOS_ANGELES, { publication_status: 'withheld_disputed' })]]) {
      store(rows, abroad);
      expect(await runHourly(vratJob, '20', '2026-12-31', 24 * 5)).toEqual([]);
    }
    vi.setSystemTime(new Date('2027-01-02T17:20:00Z'));
    store([reference], abroad);
    await vratJob(request('/api/cron/vrat-reminder'));
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('no stored calendar'));
  });

  it('gives everyone a day that is printed in a calendar and kept in the reference calendar only', async () => {
    store([
      day('losar', 'losar-tibetan-new-year', '2027-02-07', UJJAIN, { kind: 'regional', tradition: 'buddhist' }),
      day('other', 'maha-shivaratri', '2027-03-06', LOS_ANGELES, { kind: 'major' }),
      day('near', 'vasant-panchami', '2027-02-08', LOS_ANGELES, { kind: 'major' }),
    ], [member('abroad', { ...inLosAngeles, tradition: 'buddhist' })]);
    const sent = await runHourly(festivalJob, '30', '2027-02-05', 24 * 4);
    expect(sent.map((line: string) => line.slice(8, 18))).toEqual(['2027-02-06', '2027-02-07']);
  });

  it('stops with an error when a town cannot be read, and never takes that for "nothing today"', async () => {
    store([day('ujjain', 'saphala-ekadashi', '2027-01-03')], [member('abroad', inLosAngeles)]);
    state.failTowns = true;
    vi.setSystemTime(new Date('2027-01-02T17:20:00Z'));
    expect((await vratJob(request('/api/cron/vrat-reminder'))).status).toBe(500);
  });

  it('the scheduled pipeline uses the same days, also for a member who never chose a calendar', async () => {
    store(
      [day('ujjain', 'saphala-ekadashi', '2027-01-03'), day('india', 'saphala-ekadashi', '2027-01-03', INDIA), day('la', 'saphala-ekadashi', '2027-01-02', LOS_ANGELES)],
      [member('india'), member('abroad', inLosAngeles)],
    );
    vi.setSystemTime(new Date('2026-12-30T06:00:00Z'));
    const body = await (await scheduleJob(request('/api/cron/observance-schedule?preview=true'))).json();
    expect(body.candidatesSample.map((row: any) => `${row.user_id} ${row.send_at}`).sort()).toEqual([
      'abroad 2027-01-01T16:00:00.000Z', 'abroad 2027-01-02T16:00:00.000Z',
      'india 2027-01-02T02:30:00.000Z', 'india 2027-01-03T02:30:00.000Z',
    ]);
  });

  it('both jobs run every hour, or a member far from India is never reached', () => {
    const { crons } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons: Array<{ path: string; schedule: string }> };
    for (const path of ['/api/cron/vrat-reminder', '/api/cron/festival-reminder']) {
      expect(crons.find(cron => cron.path === path)?.schedule).toMatch(/^\d+ \* \* \* \*$/);
    }
  });
});
