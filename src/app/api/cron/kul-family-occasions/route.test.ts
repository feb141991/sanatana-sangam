import { afterEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn();
// The run record has its own tests; here it would count as a database call.
vi.mock('@/lib/monitoring/cron-telemetry', () => ({ recordCronTelemetry: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => createClient(...args) }));

import { GET } from './route';

const originalEnv = { ...process.env };

function cronRequest(token = 'test-secret', query = '') {
  return new Request(`https://shoonaya.com/api/cron/kul-family-occasions${query}`, {
    headers: { authorization: `Bearer ${token}` },
  });
}

type Row = Record<string, unknown>;
type Failure = { table: string; code: string } | null;

// Returns only the columns a query asks for, so a column the route forgets to select is missing here too.
function client(tables: Record<string, Row[]>, inserted: Row[], options: { refuseUser?: string; failure?: Failure } = {}) {
  return {
    from(table: string) {
      let columns: string[] = [];
      let written: Row | null = null;
      const filters: Array<[string, unknown[]]> = [];
      const builder: Record<string, unknown> = {
        select(list: string) { columns = list.split(',').map((column) => column.trim()); return builder; },
        upsert(row: Row) { written = row; return builder; },
        in(column: string, values: unknown[]) { if (column === 'event_type') filters.push([column, values]); return builder; },
        then(resolve: (value: unknown) => void) {
          if (options.failure?.table === table) return resolve({ data: null, error: { code: options.failure.code, message: 'boom' } });
          if (written) {
            if (written.user_id === options.refuseUser) return resolve({ data: null, error: { code: '23514', message: 'changed' } });
            inserted.push(written);
            return resolve({ data: [{ id: `row-${inserted.length}` }], error: null });
          }
          const rows = (tables[table] ?? []).filter((row) => filters.every(([column, values]) => values.includes(row[column])));
          resolve({ data: rows.map((row) => Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))), error: null });
        },
      };
      for (const method of ['eq', 'or', 'gt', 'order', 'limit', 'range']) builder[method] = () => builder;
      return builder;
    },
  };
}

function enable() {
  process.env.CRON_SECRET = 'test-secret';
  process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
  process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_OCCASION = 'candidate';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-03T00:00:00.000Z'));
}

const profileRow = (id: string) => ({
  id, timezone: 'Asia/Kolkata', app_language: 'en', date_of_birth: null, wants_family_occasion_reminders: true,
  family_occasion_time: '09:00', family_occasion_opt_in_generation: 1,
  notification_quiet_hours_start: 22, notification_quiet_hours_end: 7,
});

const family = (): Record<string, Row[]> => ({
  profiles: [profileRow('user-1'), profileRow('user-2')],
  kul_members: [
    { id: 'membership-1', user_id: 'user-1', kul_id: 'kul-1' },
    { id: 'membership-2', user_id: 'user-2', kul_id: 'kul-1' },
  ],
  kuls: [{ id: 'kul-1', remembrance_generation: 0, calendar_latitude: 23.1, calendar_longitude: 75.7, calendar_timezone: 'Asia/Kolkata', calendar_month_system: 'amanta' }],
  kul_events: [
    { id: 'event-1', remembrance_generation: 0, kul_id: 'kul-1', member_id: null, event_type: 'birthday', event_date: '1990-01-05', recurring: true, date_system: 'gregorian', masa: null, paksha: null, tithi: null, month_system: null, masa_is_adhika: false, tithi_resolution: 'sunrise' },
    { id: 'event-2', remembrance_generation: 0, kul_id: 'kul-1', member_id: null, event_type: 'puja', event_date: '2027-01-05', recurring: false, date_system: 'gregorian', masa: null, paksha: null, tithi: null, month_system: null, masa_is_adhika: false, tithi_resolution: 'sunrise' },
  ],
  kul_family_members: [],
  notification_candidates: [],
});

describe('KUL family occasion cron', () => {
  afterEach(() => {
    vi.useRealTimers();
    process.env = { ...originalEnv };
    createClient.mockReset();
  });

  it('rejects requests without the cron secret before reading any data', async () => {
    process.env.CRON_SECRET = 'test-secret';
    expect((await GET(cronRequest('wrong'))).status).toBe(401);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('does nothing until both rollout settings are on', async () => {
    process.env.CRON_SECRET = 'test-secret';
    process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
    delete process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_OCCASION;
    expect(await (await GET(cronRequest())).json()).toMatchObject({ skipped: true, pipelineMode: 'disabled' });
    expect(createClient).not.toHaveBeenCalled();
  });

  it('queues the day before and the day for each opted-in member, for birthdays and anniversaries only', async () => {
    enable();
    const inserted: Row[] = [];
    createClient.mockReturnValue(client(family(), inserted));
    const response = await GET(cronRequest());
    expect(await response.json()).toMatchObject({ success: true, candidatesConsidered: 4, candidatesCreated: 4 });
    expect(inserted.map((row) => `${row.user_id} ${row.local_date}`).sort()).toEqual([
      'user-1 2027-01-04', 'user-1 2027-01-05', 'user-2 2027-01-04', 'user-2 2027-01-05',
    ]);
    // The puja on the same day is not a birthday: the text stays a single birthday.
    expect(inserted.every((row) => String(row.body).includes('has a birthday'))).toBe(true);
  });

  it('goes on to other people when the database refuses one changed reminder', async () => {
    enable();
    const inserted: Row[] = [];
    createClient.mockReturnValue(client(family(), inserted, { refuseUser: 'user-1' }));
    expect(await (await GET(cronRequest())).json()).toMatchObject({ candidatesCreated: 2, candidatesRefused: 2 });
    expect(inserted.every((row) => row.user_id === 'user-2')).toBe(true);
  });

  it('fails, and queues nothing, when family data cannot be read', async () => {
    for (const table of ['profiles', 'kul_family_members', 'kul_events', 'notification_candidates']) {
      enable();
      const inserted: Row[] = [];
      createClient.mockReturnValue(client(family(), inserted, { failure: { table, code: '57014' } }));
      expect((await GET(cronRequest())).status, table).toBe(503);
      expect(inserted, table).toEqual([]);
    }
  });

  it('writes nothing on a dry run', async () => {
    enable();
    const inserted: Row[] = [];
    createClient.mockReturnValue(client(family(), inserted));
    expect(await (await GET(cronRequest('test-secret', '?dryRun=true'))).json()).toMatchObject({ wouldInsertCount: 4 });
    expect(inserted).toEqual([]);
  });
});
