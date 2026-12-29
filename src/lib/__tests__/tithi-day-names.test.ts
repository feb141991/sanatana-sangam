/**
 * 22 December 2026: Home said "Pradosh Today" because Trayodashi still ran at noon, while the calendar had
 * Pradosh on the 21st. Each test here runs the real handler at an instant where the tithi alone would name a
 * day the calendar does not hold.
 *
 * Instants (Ujjain, IST): Trayodashi runs 21 Dec 2026 17:37 to 22 Dec 14:25. Krishna Chaturdashi holds at
 * 08:00 on 6 Jan 2027 but not at the coming midnight. 22 Jan 2027 is the full moon at noon.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { calculatePanchang, getTodaySpiritualPulses } from '@/lib/panchang';
import { unscheduledHomePulse, unscheduledTithiReminder } from '@/lib/tithi-day-names';
import { produceMorningNityaCandidate } from '@/lib/nitya-candidate-producer';
import { GET as getHome } from '@/app/api/native/home-summary/route';
import { GET as getNitya } from '@/app/api/cron/nitya-reminder/route';
import { GET as getShloka } from '@/app/api/cron/shloka-reminder/route';
import { GET as getTithi } from '@/app/api/cron/tithi-reminder/route';

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown>,
  calendarRows: [] as unknown[],
  written: [] as unknown[],
}));

const client = vi.hoisted(() => {
  // Any query chain; only `profiles` returns a row, and every write is recorded.
  const query = (table: string): any => {
    let single = false;
    const chain: any = new Proxy({}, {
      get(_target, property: string) {
        if (property === 'then') {
          const rows = table === 'profiles' ? [state.profile] : [];
          return (resolve: (value: unknown) => void) =>
            resolve({ data: single ? rows[0] ?? null : rows, error: null, count: rows.length, status: 200 });
        }
        return (first: unknown) => {
          if (property === 'maybeSingle' || property === 'single') single = true;
          if (property === 'upsert' || property === 'insert') state.written.push(...[first].flat());
          return chain;
        };
      },
    });
    return chain;
  };
  return { from: (table: string) => query(table), rpc: (name: string) => query(name) };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: () => client }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => client }));
vi.mock('@/lib/api-auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/api-auth')>(),
  getApiUser: async () => ({ user: { id: 'devotee' }, supabase: client, error: null }),
}));
vi.mock('@/lib/calendar/resolve-occurrences', () => ({
  getOrMaterializeOccurrences: async () => ({ rows: state.calendarRows, materializationPending: false }),
}));
vi.mock('@/lib/push-server', () => ({ sendPushNotification: vi.fn().mockResolvedValue({ sent: 0, failed: 0 }) }));
// Each cron run also records its own duration; that row is not a message.
vi.mock('@/lib/monitoring/cron-telemetry', () => ({ recordCronTelemetry: vi.fn() }));
vi.mock('@/lib/notification-schedule-queue', () => ({
  enqueueNotificationSchedule: async (_supabase: unknown, rows: unknown[]) => {
    state.written.push(...rows);
    return { queued: rows.length, ignored: 0 };
  },
}));

const devotee = (tradition: string) => ({
  id: 'devotee', full_name: 'Devotee', tradition, timezone: 'Asia/Kolkata', latitude: 23.1765, longitude: 75.7885,
  wants_nitya_reminders: true, wants_shloka_reminders: true, wants_tithi_reminders: true,
  wants_festival_reminders: true, shloka_streak: 0, is_deleting: false,
  notification_quiet_hours_start: null, notification_quiet_hours_end: null,
});

const cron = () => new Request('https://www.shoonaya.com/api/cron/test', { headers: { authorization: 'Bearer secret' } });
const writtenText = () => JSON.stringify(state.written);
const originalEnv = { ...process.env };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  process.env = {
    ...originalEnv,
    CRON_SECRET: 'secret',
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  };
  state.profile = devotee('hindu');
  state.calendarRows = [];
  state.written = [];
});

afterEach(() => {
  vi.useRealTimers();
  process.env = { ...originalEnv };
});

describe('a day is named from the calendar, not from the tithi of one hour', () => {
  const home = async () => {
    const response = await getHome(new NextRequest('http://localhost/api/native/home-summary'));
    expect(response.status).toBe(200);
    return (await response.json()).panchang;
  };

  it('Home does not call 22 December Pradosh when the calendar has nothing that day', async () => {
    vi.setSystemTime(new Date('2026-12-22T05:00:00Z')); // 10:30 IST, still Trayodashi
    const panchang = await home();
    expect(panchang.observance).toBeNull();
    expect(panchang.festivalLabel).toBeNull();
  });

  it('Home names Pradosh on the date the calendar holds it', async () => {
    vi.setSystemTime(new Date('2026-12-21T05:00:00Z'));
    state.calendarRows = [{
      id: 'row', date: '2026-12-21', occurrence_date: '2026-12-21', calendar_profile: 'legacy-ujjain',
      publication_status: 'published', verification_status: 'not_checked', final_date_source: 'calculation_engine',
      observance_definitions: {
        slug: 'pradosh-vrat', display_name: 'Pradosh Vrat', emoji: '🕉️', kind: 'vrat', tradition: 'hindu',
        route_kind: 'vrat', route_slug: 'pradosh-vrat', active: true,
      },
    }];
    const panchang = await home();
    expect(panchang.observance?.label).toBe('Today is Pradosh Vrat');
  });

  it('keeps the full moon for a Sikh profile, which the calendar does not date', async () => {
    vi.setSystemTime(new Date('2027-01-22T05:00:00Z'));
    state.profile = devotee('sikh');
    expect((await home()).observance?.label).toBe('Puranmashi Today');
  });

  it('morning Nitya: no Pradosh line in the queued or the produced message', async () => {
    const now = new Date('2026-12-22T00:15:00Z'); // 05:45 IST
    vi.setSystemTime(now);
    const response = await getNitya(cron());
    expect(response.status).toBe(200);
    expect(state.written).toHaveLength(1);
    expect(writtenText()).toContain("Today's nakshatra is");
    expect(writtenText()).not.toMatch(/Pradosh|Today is /);

    const candidate = produceMorningNityaCandidate(devotee('hindu'), '2026-12-22', { now, skipPanchangCheck: true });
    expect(candidate?.body).toContain("Today's nakshatra is");
    expect(candidate?.body).not.toMatch(/Pradosh|Today is /);
  });

  it('shloka reminder: no special-day line', async () => {
    vi.setSystemTime(new Date('2026-12-21T14:00:00Z')); // next 08:00 IST is 22 December
    const response = await getShloka(cron());
    expect(response.status).toBe(200);
    expect(state.written).toHaveLength(1);
    expect(writtenText()).not.toMatch(/Today is |powerful evening/);
  });

  it('tithi reminder: no Masik Shivaratri from the morning tithi', async () => {
    vi.setSystemTime(new Date('2027-01-06T02:30:00Z')); // 08:00 IST
    const response = await getTithi(cron());
    expect(response.status).toBe(200);
    expect(state.written).toEqual([]);
  });

  it('keeps only each tradition\'s own day where the calendar has no dates', () => {
    const trayodashi = calculatePanchang(new Date('2026-12-22T06:30:00Z'), 23.1765, 75.7885, 'Asia/Kolkata');
    expect(trayodashi.tithiIndex).toBe(13);
    for (const tradition of ['hindu', 'vaishnava', 'shaiva', 'all', null]) {
      expect(unscheduledHomePulse(getTodaySpiritualPulses(13, tradition), tradition)).toBeNull();
      for (let tithi = 1; tithi <= 30; tithi += 1) expect(unscheduledTithiReminder(tithi, tradition)).toBeNull();
    }
    expect(unscheduledHomePulse(getTodaySpiritualPulses(15, 'all'), 'all')).toBeNull();
    expect(unscheduledHomePulse(getTodaySpiritualPulses(15, 'buddhist'), 'buddhist')?.label).toBe('Uposatha');
    expect(unscheduledHomePulse(getTodaySpiritualPulses(8, 'jain'), 'jain')?.label).toBe('Ashtami/Chaturdashi');
    expect(unscheduledTithiReminder(15, 'sikh')?.body).toContain('Puranmashi');
    // The Hindu lines these traditions used to be sent.
    for (const tithi of [4, 11, 19, 30]) expect(unscheduledTithiReminder(tithi, 'sikh')).toBeNull();
  });
});
