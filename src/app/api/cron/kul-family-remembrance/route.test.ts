import { afterEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => createClient(...args) }));
// These tests count the Supabase clients the route creates; the duration record is not what they are about.
vi.mock('@/lib/monitoring/cron-telemetry', () => ({ recordCronTelemetry: vi.fn(async () => undefined) }));

import { GET } from './route';

const originalEnv = { ...process.env };

function cronRequest(token = 'test-secret') {
  return new Request('https://shoonaya.com/api/cron/kul-family-remembrance', {
    headers: { authorization: `Bearer ${token}` },
  });
}

// Returns only the columns a query asks for, so a column the route forgets to select is missing here too.
function projectingClient(tables: Record<string, Array<Record<string, unknown>>>, inserted: unknown[]) {
  return {
    from(table: string) {
      let columns: string[] = [];
      let written: Array<Record<string, unknown>> | null = null;
      const builder: Record<string, unknown> = {
        select(list: string) { columns = list.split(',').map((column) => column.trim()); return builder; },
        upsert(rows: Array<Record<string, unknown>>) { written = rows; inserted.push(...rows); return builder; },
        then(resolve: (value: unknown) => void) {
          const rows = written ?? tables[table] ?? [];
          resolve({ data: rows.map((row) => Object.fromEntries(columns.filter((c) => c in row || written).map((c) => [c, row[c]]))), error: null });
        },
      };
      for (const method of ['eq', 'in', 'or', 'not', 'gt', 'order', 'limit', 'range']) builder[method] = () => builder;
      return builder;
    },
  };
}

describe('KUL family remembrance cron gate', () => {
  afterEach(() => {
    vi.useRealTimers();
    process.env = { ...originalEnv };
    createClient.mockReset();
  });

  it('rejects requests without the cron secret before reading any data', async () => {
    process.env.CRON_SECRET = 'test-secret';
    const response = await GET(cronRequest('wrong-secret'));
    expect(response.status).toBe(401);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('reads the saved tithi rule, so a afternoon remembrance is queued on its afternoon day', async () => {
    process.env.CRON_SECRET = 'test-secret';
    process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
    process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_REMEMBRANCE = 'candidate';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-04-01T00:00:00.000Z'));
    const inserted: Array<{ local_date: string }> = [];
    createClient.mockReturnValue(projectingClient({
      profiles: [{ id: 'user-1', timezone: 'Asia/Kolkata', app_language: 'en', wants_family_remembrance_reminders: true, family_remembrance_time: '09:00', family_remembrance_opt_in_generation: 1, notification_quiet_hours_start: 22, notification_quiet_hours_end: 7 }],
      kul_members: [{ id: 'membership-1', user_id: 'user-1', kul_id: 'kul-1' }],
      kuls: [{ id: 'kul-1', remembrance_generation: 1, calendar_latitude: 23.1765, calendar_longitude: 75.7885, calendar_timezone: 'Asia/Kolkata', calendar_reference_label: 'Family calendar', calendar_month_system: 'amanta' }],
      // Chaitra Shukla Dashami 2027: the afternoon has it on 15 April, sunrise on the 16th.
      kul_events: [{ id: 'event-1', remembrance_generation: 1, kul_id: 'kul-1', member_id: 'member-1', event_date: '2027-04-15', recurring: true, date_system: 'tithi', masa: 1, paksha: 'shukla', tithi: 10, month_system: 'amanta', masa_is_adhika: false, tithi_resolution: 'afternoon' }],
      kul_family_members: [{ id: 'member-1', kul_id: 'kul-1', remembrance_generation: 1 }],
      notification_candidates: [],
    }, inserted));

    const response = await GET(cronRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ unresolvedCount: 0, candidatesCreated: 2 });
    // The yearly day, and the family's Pitru Paksha day for an unset tradition.
    expect(inserted.map((row) => row.local_date)).toEqual(['2027-04-15', '2027-09-25']);
  });

  // One lunar death anniversary on Chaitra Shukla Dashami, run on 1 April 2027: yearly on 15 April.
  async function produced(profile: Record<string, unknown>, eventExtra: Record<string, unknown> = {}) {
    process.env.CRON_SECRET = 'test-secret';
    process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
    process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_REMEMBRANCE = 'candidate';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-04-01T00:00:00.000Z'));
    const inserted: Array<{ local_date: string }> = [];
    createClient.mockReturnValue(projectingClient({
      profiles: [{ id: 'user-1', timezone: 'Asia/Kolkata', app_language: 'en', wants_family_remembrance_reminders: true, family_remembrance_time: '09:00', family_remembrance_opt_in_generation: 1, notification_quiet_hours_start: 22, notification_quiet_hours_end: 7, ...profile }],
      kul_members: [{ id: 'membership-1', user_id: 'user-1', kul_id: 'kul-1' }],
      kuls: [{ id: 'kul-1', remembrance_generation: 1, calendar_latitude: 23.1765, calendar_longitude: 75.7885, calendar_timezone: 'Asia/Kolkata', calendar_reference_label: 'Family calendar', calendar_month_system: 'amanta' }],
      kul_events: [{ id: 'event-1', remembrance_generation: 1, kul_id: 'kul-1', member_id: 'member-1', event_date: '2027-04-15', recurring: true, date_system: 'tithi', masa: 1, paksha: 'shukla', tithi: 10, month_system: 'amanta', masa_is_adhika: false, tithi_resolution: 'afternoon', ...eventExtra }],
      kul_family_members: [{ id: 'member-1', kul_id: 'kul-1', remembrance_generation: 1 }],
      notification_candidates: [],
    }, inserted));
    expect((await GET(cronRequest())).status).toBe(200);
    return inserted.map((row) => row.local_date);
  }

  it('reads the recipient tradition, so no Pitru Paksha day is queued for a Sikh profile', async () => {
    expect(await produced({ tradition: 'sikh' })).toEqual(['2027-04-15']);
  });

  it('queues the Pitru Paksha day the family chose', async () => {
    // Navami is a day before the Dashami the book gives.
    expect(await produced({ tradition: 'hindu' }, { pitru_paksha_day: 9 })).toEqual(['2027-04-15', '2027-09-24']);
  });

  it('keeps production candidate creation off until both rollout gates are enabled', async () => {
    process.env.CRON_SECRET = 'test-secret';
    process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
    delete process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_REMEMBRANCE;
    const response = await GET(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      skipped: true,
      reason: 'family_remembrance_candidate_pipeline_not_enabled',
      pipelineMode: 'disabled',
      resolverEnabled: true,
    });
    expect(createClient).not.toHaveBeenCalled();
  });

  it('does not read or create candidates when the global resolver gate is off', async () => {
    process.env.CRON_SECRET = 'test-secret';
    process.env.NOTIFICATION_RESOLVER_ENABLED = 'false';
    process.env.NOTIFICATION_CANDIDATE_MODE_FAMILY_REMEMBRANCE = 'candidate';
    const response = await GET(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      skipped: true,
      pipelineMode: 'candidate',
      resolverEnabled: false,
    });
    expect(createClient).not.toHaveBeenCalled();
  });
});
