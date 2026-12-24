import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../route';
import { sendPushNotification } from '@/lib/push-server';

const mocks = vi.hoisted(() => ({
  claimedRows: [] as Array<Record<string, unknown>>,
  profiles: [] as Array<Record<string, unknown>>,
  profileError: null as { message: string; code?: string } | null,
  // Per-call profile errors, consumed in order before falling back to profileError.
  profileErrorQueue: [] as Array<{ message: string; code?: string } | null>,
  profileSelects: [] as string[],
  sadhanaResponse: { data: null, error: null } as { data: unknown[] | null; error: { message: string } | null },
  sadhanaDates: [] as string[],
  quizResponse: { data: null, error: null } as { data: unknown[] | null; error: { message: string } | null },
  quizDates: [] as string[],
  updates: [] as Array<{ table: string; update: unknown; ids?: string[] }>,
  // The database's send-time check for Sanskara reminders.
  sanskaraValid: true as boolean | null,
  sanskaraRpcError: null as { message: string } | null,
  rpcCalls: [] as Array<{ name: string; args: Record<string, unknown> }>,
}));

vi.mock('@/lib/push-server', () => ({
  sendPushNotification: vi.fn().mockResolvedValue({ sentUserIds: [], skippedUserIds: [] }),
}));
vi.mock('@/lib/notification-dispatch-audit', () => ({ recordNotificationDispatchBatch: vi.fn() }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: vi.fn(), emitError: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: vi.fn().mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name === 'sanskara_reminder_still_valid' || name === 'sanskara_handover_still_valid' || name === 'sanskara_early_approval_still_valid' || name === 'sanskara_early_confirm_still_valid') {
        mocks.rpcCalls.push({ name, args });
        return mocks.sanskaraRpcError ? { data: null, error: mocks.sanskaraRpcError } : { data: mocks.sanskaraValid, error: null };
      }
      return { data: mocks.claimedRows, error: null };
    }),
    from: (table: string) => {
      const response = () => {
        const profileError = table === 'profiles' && mocks.profileErrorQueue.length > 0
          ? mocks.profileErrorQueue.shift() ?? null
          : mocks.profileError;
        return {
          data: table === 'profiles' ? (profileError ? null : mocks.profiles) : table === 'quiz_responses' ? mocks.quizResponse.data : mocks.sadhanaResponse.data,
          error: table === 'profiles' ? profileError : table === 'daily_sadhana' ? mocks.sadhanaResponse.error : table === 'quiz_responses' ? mocks.quizResponse.error : null,
        };
      };
      return {
        select: vi.fn().mockImplementation((columns: string) => {
          if (table === 'profiles') mocks.profileSelects.push(columns);
          return {
          in: vi.fn().mockImplementation(() => table === 'profiles'
            ? Promise.resolve(response())
            : {
              eq: vi.fn().mockImplementation(async (_column: string, date: string) => {
                if (table === 'quiz_responses') mocks.quizDates.push(date);
                else mocks.sadhanaDates.push(date);
                return response();
              }),
              // The bell-notification id lookup chains a second .in() (user ids, then keys).
              in: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          };
        }),
        update: vi.fn().mockImplementation((update: unknown) => ({
          in: vi.fn().mockImplementation((_column: string, ids: string[]) => {
            mocks.updates.push({ table, update, ids });
            const result = { error: null };
            return {
              eq: vi.fn().mockResolvedValue(result),
              then: (resolve: (value: typeof result) => unknown) => resolve(result),
            };
          }),
        })),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      };
    },
  }),
}));

describe('GET /api/cron/notification-dispatch Japa completion guard', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-29T12:30:00.000Z'));
    process.env = {
      ...originalEnv,
      CRON_SECRET: 'dispatch-secret',
      INTERNAL_DISPATCH_SECRET: '',
      NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
    };
    mocks.claimedRows = [{
      id: 'schedule-1',
      user_id: 'user-1',
      notification_type: 'japa',
      notification_key: 'japa:2026-09-29',
      title: 'Japa reminder',
      body: 'Practice time',
      metadata: { local_date: '2026-09-29', timezone: 'Europe/London' },
      retry_count: 0,
    }];
    mocks.profiles = [{
      id: 'user-1',
      timezone: 'Europe/London',
      notification_quiet_hours_start: null,
      notification_quiet_hours_end: null,
      is_deleting: false,
      wants_family_notifications: true,
      wants_festival_reminders: true,
      wants_vrat_reminders: true,
      wants_tithi_reminders: true,
      wants_sankalpa_midpoint_reminders: true,
      japa_reminder_enabled: true,
      wants_shloka_reminders: true,
      last_shloka_date: '2026-09-28',
    }];
    mocks.sadhanaResponse = { data: [{ user_id: 'user-1', japa_done: true }], error: null };
    mocks.quizResponse = { data: [], error: null };
    mocks.profileError = null;
    mocks.profileErrorQueue = [];
    mocks.profileSelects = [];
    mocks.sadhanaDates = [];
    mocks.quizDates = [];
    mocks.updates = [];
    mocks.sanskaraValid = true;
    mocks.sanskaraRpcError = null;
    mocks.rpcCalls = [];
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.useRealTimers();
  });

  const request = () => new Request('https://shoonaya.com/api/cron/notification-dispatch', {
    headers: { authorization: 'Bearer dispatch-secret' },
  });

  it.each([
    ['sattvic', 'wants_sattvic_reminders'],
    ['mood', 'wants_mood_reminders'],
    ['nitya_sandhya', 'wants_evening_reminder'],
    ['nitya_madhyahn', 'wants_madhyahn_reminder'],
    ['dharm_veer', 'dharm_veer_reminder_enabled'],
  ])('suppresses queued %s after an opt-out, before bell or push delivery', async (type, field) => {
    mocks.claimedRows[0].notification_type = type;
    mocks.profiles[0].wants_nitya_reminders = true;
    mocks.profiles[0][field] = false;
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.profileSelects[0]).toContain(field);
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: `${type}_reminders_disabled` }, ids: ['schedule-1'],
    });
  });

  describe('family birthdays and anniversaries', () => {
    beforeEach(() => {
      mocks.claimedRows[0] = {
        ...mocks.claimedRows[0],
        notification_type: 'family_occasion',
        notification_key: 'family_occasion:kul-family-occasion:day-a:2026-09-29:general',
      };
    });

    it('sends to someone who has it on, reading the switch on its own', async () => {
      mocks.profiles[0].wants_family_occasion_reminders = true;
      await GET(request());
      expect(mocks.profileSelects).toContain('id, wants_family_occasion_reminders');
      expect(mocks.profileSelects[0]).not.toContain('wants_family_occasion_reminders');
      expect(sendPushNotification).toHaveBeenCalledTimes(1);
    });

    it('sends nothing while the column does not exist, and retries on any other read error', async () => {
      mocks.profileErrorQueue = [null, { message: 'column does not exist', code: '42703' }];
      await GET(request());
      expect(sendPushNotification).not.toHaveBeenCalled();
      expect(mocks.updates).toContainEqual({
        table: 'notification_schedule', update: { status: 'skipped', error: 'family_occasion_reminders_disabled' }, ids: ['schedule-1'],
      });

      mocks.updates = [];
      mocks.profileErrorQueue = [null, { message: 'timeout', code: '57014' }];
      expect((await GET(request())).status).toBe(503);
      expect(sendPushNotification).not.toHaveBeenCalled();
    });
  });

  it('fails closed for coverage-gap reminders before migration', async () => {
    mocks.claimedRows[0].notification_type = 'sattvic';
    mocks.profiles[0].wants_sattvic_reminders = true;
    mocks.profileErrorQueue = [{ message: 'column does not exist', code: '42703' }];
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(mocks.profileSelects).toHaveLength(2);
    expect(mocks.profileSelects[1]).not.toContain('wants_sattvic_reminders');
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sattvic_reminders_disabled' }, ids: ['schedule-1'],
    });
  });

  it('preserves Japa delivery when the newer coverage columns are absent', async () => {
    mocks.sadhanaResponse = { data: [], error: null };
    mocks.profileErrorQueue = [{ message: 'column does not exist', code: '42703' }];
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(sendPushNotification).toHaveBeenCalledTimes(1);
    expect(mocks.profileSelects).toHaveLength(2);
  });

  it('skips a Japa reminder completed before delivery', async () => {
    // London 03:00 is still part of the previous spiritual date (04:00 boundary).
    mocks.claimedRows[0].send_at = '2026-09-29T02:30:00.000Z';
    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.sadhanaDates).toContain('2026-09-28');
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'skipped', error: 'japa_completed_before_delivery' },
      ids: ['schedule-1'],
    });
  });

  it('requeues the claimed batch and returns retryable failure when completion is unknown', async () => {
    mocks.sadhanaResponse = { data: null, error: { message: 'database unavailable' } };

    const response = await GET(request());

    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'pending', claimed_at: null, error: 'japa_completion_lookup_retry' },
      ids: ['schedule-1'],
    });
  });

  it('requeues the claimed batch when profile eligibility cannot be verified', async () => {
    mocks.profileError = { message: 'database unavailable', code: '57P01' };

    const response = await GET(request());

    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'pending', claimed_at: null, error: 'profile_lookup_retry' },
      ids: ['schedule-1'],
    });
  });

  it('skips an already-scheduled Japa reminder after the user disables it', async () => {
    mocks.profiles[0].japa_reminder_enabled = false;
    mocks.sadhanaResponse = { data: [], error: null };

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'skipped', error: 'japa_reminders_disabled' },
      ids: ['schedule-1'],
    });
  });

  it('skips a Shloka reminder when the user has read that date after scheduling', async () => {
    mocks.claimedRows[0] = {
      id: 'schedule-shloka-1',
      user_id: 'user-1',
      notification_type: 'shloka',
      notification_key: 'candidate:shloka:2026-09-29',
      title: 'Shloka reminder',
      body: 'Read today’s verse',
      send_at: '2026-09-29T18:00:00.000Z',
      metadata: { local_date: '2026-09-29', timezone: 'Europe/London' },
      retry_count: 0,
    };
    mocks.profiles[0].last_shloka_date = '2026-09-29';

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'skipped', error: 'shloka_completed_before_delivery' },
      ids: ['schedule-shloka-1'],
    });
  });

  it('skips a queued Shloka reminder after the user disables it', async () => {
    mocks.claimedRows[0] = {
      id: 'schedule-shloka-2',
      user_id: 'user-1',
      notification_type: 'shloka',
      notification_key: 'candidate:shloka:2026-09-29',
      title: 'Shloka reminder',
      body: 'Read today’s verse',
      send_at: '2026-09-29T18:00:00.000Z',
      metadata: { local_date: '2026-09-29', timezone: 'Europe/London' },
      retry_count: 0,
    };
    mocks.profiles[0].wants_shloka_reminders = false;

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'skipped', error: 'shloka_reminders_disabled' },
      ids: ['schedule-shloka-2'],
    });
  });

  it('skips an opted-in quiz reminder when the quiz was completed after scheduling', async () => {
    mocks.claimedRows[0] = {
      id: 'schedule-quiz-1',
      user_id: 'user-1',
      notification_type: 'quiz',
      notification_key: 'quiz:daily-2026-09-29:available:2026-09-29:en',
      title: 'Today’s Daily Quiz is ready',
      body: 'Take a moment to explore today’s question.',
      send_at: '2026-09-29T07:00:00.000Z',
      metadata: { local_date: '2026-09-29', timezone: 'Europe/London', action_url: '/quiz' },
      retry_count: 0,
    };
    mocks.profiles[0].quiz_reminder_enabled = true;
    mocks.quizResponse = { data: [{ user_id: 'user-1' }], error: null };

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.quizDates).toContain('2026-09-29');
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'skipped', error: 'quiz_completed_before_delivery' },
      ids: ['schedule-quiz-1'],
    });
  });

  it('requeues rather than sending when quiz completion cannot be checked', async () => {
    mocks.claimedRows[0] = {
      id: 'schedule-quiz-2',
      user_id: 'user-1',
      notification_type: 'quiz',
      notification_key: 'quiz:daily-2026-09-29:evening_nudge:2026-09-29:en',
      title: 'A gentle quiz reminder',
      body: 'There is still time to try today’s quiz.',
      send_at: '2026-09-29T18:00:00.000Z',
      metadata: { local_date: '2026-09-29', timezone: 'Europe/London', action_url: '/quiz' },
      retry_count: 0,
    };
    mocks.profiles[0].quiz_reminder_enabled = true;
    mocks.quizResponse = { data: null, error: { message: 'database unavailable' } };

    const response = await GET(request());

    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule',
      update: { status: 'pending', claimed_at: null, error: 'quiz_completion_lookup_retry' },
      ids: ['schedule-quiz-2'],
    });
  });
  describe('night delivery', () => {
    // 23:30 in London (BST) on 2026-09-29.
    const nightUtc = '2026-09-29T22:30:00.000Z';

    beforeEach(() => {
      vi.setSystemTime(new Date(nightUtc));
    });

    it('skips an app-timed reminder at night when the user set no quiet hours', async () => {
      mocks.claimedRows[0] = {
        id: 'schedule-mood-night',
        user_id: 'user-1',
        notification_type: 'mood',
        notification_key: 'mood-evening:user-1:2026-09-29',
        title: 'Evening check-in',
        body: 'How was today?',
        send_at: nightUtc,
        metadata: { local_date: '2026-09-29', timezone: 'Europe/London' },
        retry_count: 0,
      };
      // A mood row is skipped unless the profile opted in, and that check runs before quiet hours. Opt in so this
      // test reaches the default-quiet-hours rule it is about.
      mocks.profiles[0].wants_mood_reminders = true;

      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
      expect(sendPushNotification).not.toHaveBeenCalled();
      expect(mocks.updates).toContainEqual({
        table: 'notification_schedule',
        update: { status: 'skipped', error: 'default_quiet_hours' },
        ids: ['schedule-mood-night'],
      });
    });

    it('still sends a Japa reminder at the night-time the user picked', async () => {
      mocks.claimedRows[0].send_at = nightUtc;
      mocks.sadhanaResponse = { data: [], error: null };

      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(sendPushNotification).toHaveBeenCalledTimes(1);
      expect(mocks.updates.some((entry) => (entry.update as { error?: string }).error === 'default_quiet_hours')).toBe(false);
    });

    it('applies the quiet window the user set, even to a picked Japa time', async () => {
      mocks.claimedRows[0].send_at = nightUtc;
      mocks.sadhanaResponse = { data: [], error: null };
      mocks.profiles[0].notification_quiet_hours_start = 23;
      mocks.profiles[0].notification_quiet_hours_end = 7;

      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(sendPushNotification).not.toHaveBeenCalled();
      expect(mocks.updates).toContainEqual({
        table: 'notification_schedule',
        update: { status: 'skipped', error: 'quiet_hours_active' },
        ids: ['schedule-1'],
      });
    });
  });

  describe('Brahma Muhurta opt-in', () => {
    const brahmaRow = () => ({
      id: 'schedule-brahma-1',
      user_id: 'user-1',
      notification_type: 'brahma_muhurta',
      notification_key: 'brahma_muhurta:user-1:2026-09-30',
      title: 'Brahma Muhurta',
      body: 'The sacred hour opens',
      send_at: '2026-09-30T03:40:00.000Z',
      metadata: { local_date: '2026-09-30', timezone: 'Europe/London' },
      retry_count: 0,
    });

    beforeEach(() => {
      // 04:40 in London, inside the default night window.
      vi.setSystemTime(new Date('2026-09-30T03:40:00.000Z'));
      mocks.claimedRows[0] = brahmaRow();
    });

    it('skips a queued Brahma Muhurta push for a user who opted out', async () => {
      mocks.profiles[0].wants_brahma_muhurta_reminders = false;
      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ claimed: 1, succeeded: 0, skipped: 1 });
      expect(sendPushNotification).not.toHaveBeenCalled();
      expect(mocks.updates).toContainEqual({
        table: 'notification_schedule',
        update: { status: 'skipped', error: 'brahma_muhurta_reminders_disabled' },
        ids: ['schedule-brahma-1'],
      });
      expect(mocks.profileSelects[0]).toContain('wants_brahma_muhurta_reminders');
    });

    it('sends pre-dawn to an opted-in user despite the default night window', async () => {
      mocks.profiles[0].wants_brahma_muhurta_reminders = true;

      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(sendPushNotification).toHaveBeenCalledTimes(1);
    });

    it('re-reads without the opt-in column before it is migrated and fails closed', async () => {
      mocks.profiles[0].wants_brahma_muhurta_reminders = undefined;
      mocks.profileErrorQueue = [
        { message: 'column does not exist', code: '42703' },
        { message: 'column does not exist', code: '42703' },
      ];

      const response = await GET(request());

      expect(response.status).toBe(200);
      expect(mocks.profileSelects).toHaveLength(3);
      expect(mocks.profileSelects[2]).not.toContain('wants_brahma_muhurta_reminders');
      expect(mocks.profileSelects[2]).toContain('wants_family_remembrance_reminders');
      expect(sendPushNotification).not.toHaveBeenCalled();
      expect(mocks.updates).toContainEqual({
        table: 'notification_schedule',
        update: { status: 'skipped', error: 'brahma_muhurta_reminders_disabled' },
        ids: ['schedule-brahma-1'],
      });
    });
  });
  // ── Sanskara reminders: the send-time gate ────────────────────────────────────────────────────────────────────────
  const sanskaraMetadata = (n: number) => ({
    subscription_id: `00000000-0000-4000-8000-00000000000${n}`,
    subscription_generation: 1, record_version: 2, profile_generation: 3,
    local_date: '2026-09-29', timezone: 'Europe/London',
  });
  const sanskaraRow = (n: number, patch: Record<string, unknown> = {}) => ({
    id: `schedule-s${n}`, user_id: `user-s${n}`, notification_type: 'sanskar_milestone',
    notification_key: `sanskar_milestone:${n}`, title: 'A reminder', body: 'You have a reminder.',
    metadata: sanskaraMetadata(n), retry_count: 0, ...patch,
  });
  const sanskaraProfile = (n: number, patch: Record<string, unknown> = {}) => ({
    ...mocks.profiles[0], id: `user-s${n}`, wants_sanskara_reminders: true, wants_family_notifications: true, ...patch,
  });

  // ── Sanskara hand-over notices: same type, the child's validity instead of a subscription's ───────────────────────
  const SUBJECT = '00000000-0000-4000-8000-0000000000a1';
  const handoverMetadata = (patch: Record<string, unknown> = {}) => ({
    subject_id: SUBJECT, notice: 'open_30', profile_generation: 3, local_date: '2026-11-04', timezone: 'Europe/London', ...patch,
  });
  const handoverRow = (n: number, metadata: Record<string, unknown> = handoverMetadata()) =>
    sanskaraRow(n, { notification_key: `sanskar_milestone:h${n}`, metadata });

  it('asks the database about the child and the ROW\'S OWN user, then sends one neutral push', async () => {
    mocks.claimedRows = [handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1'], skippedUserIds: [] } as never);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(mocks.rpcCalls).toEqual([
      { name: 'sanskara_handover_still_valid', args: { p_subject: SUBJECT, p_account: 'user-s1', p_notice: 'open_30', p_profile_generation: 3, p_local_date: '2026-11-04' } },
    ]);
    const [message, options] = vi.mocked(sendPushNotification).mock.calls[0];
    expect(message.data).toEqual({ type: 'reminder' });
    expect(message.url).toBe('https://shoonaya.com/kul/sanskara');
    expect(JSON.stringify(message)).not.toMatch(new RegExp(`${SUBJECT}|subject_id|notice|open_30`));
    expect(options?.type).toBe('sanskar_milestone');
  });

  it('never asks about an account named in the metadata: the account is the row\'s user', async () => {
    mocks.claimedRows = [handoverRow(1, { ...handoverMetadata(), account_id: 'someone-else' })];
    mocks.profiles = [sanskaraProfile(1)];
    await GET(request());
    expect(mocks.rpcCalls.every((c) => c.args.p_account === 'user-s1')).toBe(true);
  });

  it('skips a hand-over notice the database no longer vouches for, before any bell or push', async () => {
    mocks.claimedRows = [handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = false;
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_handover_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it.each([[null], ['true'], [undefined]])('treats an answer of %s for a hand-over notice as not valid', async (answer) => {
    mocks.claimedRows = [handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = answer as never;
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_handover_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it.each([
    ['a non-uuid subject', { subject_id: 'nope' }],
    ['an unknown notice', { notice: 'open_1' }],
    ['a reminder-style lead as the notice', { notice: 'L7' }],
    ['a fractional generation', { profile_generation: 1.5 }],
    ['a missing generation', { profile_generation: undefined }],
    ['a malformed date', { local_date: '04/11/2026' }],
    ['a missing date', { local_date: undefined }],
  ])('skips a hand-over notice with %s without asking the database', async (_label, patch) => {
    mocks.claimedRows = [handoverRow(1, handoverMetadata(patch))];
    mocks.profiles = [sanskaraProfile(1)];
    await GET(request());
    expect(mocks.rpcCalls).toHaveLength(0);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_handover_metadata_invalid' }, ids: ['schedule-s1'],
    });
  });

  it('requeues the whole batch and answers 503 when the hand-over check itself fails', async () => {
    // Only a hand-over row in the batch, so the failure can only come from the hand-over check.
    mocks.claimedRows = [handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraRpcError = { message: 'statement timeout' };
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'pending', claimed_at: null, error: 'sanskara_validity_lookup_retry' }, ids: ['schedule-s1'],
    });
  });

  it('requires the recipient\'s own Sanskara opt-in for the push, whatever the database says', async () => {
    mocks.claimedRows = [handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1, { wants_sanskara_reminders: false })];
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminders_disabled' }, ids: ['schedule-s1'],
    });
  });

  it('judges a mixed batch row by row: a reminder and a hand-over notice use their own check', async () => {
    mocks.claimedRows = [sanskaraRow(2), handoverRow(1)];
    mocks.profiles = [sanskaraProfile(1), sanskaraProfile(2)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1', 'user-s2'], skippedUserIds: [] } as never);
    await GET(request());
    expect(mocks.rpcCalls.map((c) => c.name).sort()).toEqual(['sanskara_handover_still_valid', 'sanskara_reminder_still_valid']);
  });

  // ── Sanskara early-hand-over approval notices: the hand-over's validity and the recipient's, not a subscription's or a child's ───────
  const HANDOVER = '00000000-0000-4000-8000-0000000000b1';
  const earlyMetadata = (patch: Record<string, unknown> = {}) => ({
    handover_id: HANDOVER, profile_generation: 3, local_date: '2026-11-04', timezone: 'Europe/London', ...patch,
  });
  const earlyRow = (n: number, metadata: Record<string, unknown> = earlyMetadata()) =>
    sanskaraRow(n, { notification_key: `sanskar_milestone:e${n}`, metadata });

  it('asks the database about the hand-over and the ROW\'S OWN user, then sends one neutral push', async () => {
    mocks.claimedRows = [earlyRow(1, { ...earlyMetadata(), account_id: 'someone-else' })];
    mocks.profiles = [sanskaraProfile(1)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1'], skippedUserIds: [] } as never);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(mocks.rpcCalls).toEqual([
      { name: 'sanskara_early_approval_still_valid', args: { p_handover: HANDOVER, p_account: 'user-s1', p_profile_generation: 3 } },
    ]);
    const [message, options] = vi.mocked(sendPushNotification).mock.calls[0];
    expect(message.data).toEqual({ type: 'reminder' });
    expect(JSON.stringify(message)).not.toMatch(new RegExp(`${HANDOVER}|handover_id|handover`, 'i'));
    expect(options?.type).toBe('sanskar_milestone');
  });

  it.each([[false], [null], ['true'], [undefined]])('skips an early-approval notice the database answers %s for, before any push', async (answer) => {
    mocks.claimedRows = [earlyRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = answer as never;
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_early_approval_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it.each([
    ['a non-uuid hand-over', { handover_id: 'nope' }],
    ['a fractional generation', { profile_generation: 1.5 }],
    ['a missing generation', { profile_generation: undefined }],
    ['a malformed date', { local_date: '04/11/2026' }],
    ['a missing date', { local_date: undefined }],
    ['a hand-over notice\'s `notice` as well', { notice: 'open_30' }],
  ])('skips an early-approval notice with %s without asking the database', async (_label, patch) => {
    mocks.claimedRows = [earlyRow(1, earlyMetadata(patch))];
    mocks.profiles = [sanskaraProfile(1)];
    await GET(request());
    expect(mocks.rpcCalls).toHaveLength(0);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_early_approval_metadata_invalid' }, ids: ['schedule-s1'],
    });
  });

  it('requeues the batch and answers 503 when the early-approval check itself fails', async () => {
    mocks.claimedRows = [earlyRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraRpcError = { message: 'statement timeout' };
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'pending', claimed_at: null, error: 'sanskara_validity_lookup_retry' }, ids: ['schedule-s1'],
    });
  });

  it('requires the recipient\'s own Sanskara opt-in for the push, whatever the database says', async () => {
    mocks.claimedRows = [earlyRow(1)];
    mocks.profiles = [sanskaraProfile(1, { wants_sanskara_reminders: false })];
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminders_disabled' }, ids: ['schedule-s1'],
    });
  });

  it('judges a mixed batch row by row: each kind of notice uses its own check', async () => {
    mocks.claimedRows = [sanskaraRow(3), handoverRow(2), earlyRow(1)];
    mocks.profiles = [sanskaraProfile(1), sanskaraProfile(2), sanskaraProfile(3)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1', 'user-s2', 'user-s3'], skippedUserIds: [] } as never);
    await GET(request());
    expect(mocks.rpcCalls.map((c) => c.name).sort()).toEqual(['sanskara_early_approval_still_valid', 'sanskara_handover_still_valid', 'sanskara_reminder_still_valid']);
  });

  // ── The starter's notice (the child has entered the code): `confirm_handover_id`, its own check ───────────────────────────────────
  const confirmMetadata = (patch: Record<string, unknown> = {}) => ({
    confirm_handover_id: HANDOVER, profile_generation: 3, local_date: '2026-11-04', timezone: 'Europe/London', ...patch,
  });
  const confirmRow = (n: number, metadata: Record<string, unknown> = confirmMetadata()) =>
    sanskaraRow(n, { notification_key: `sanskar_milestone:c${n}`, metadata });

  it('asks the CONFIRM check about the hand-over and the row\'s own user, never the approval check', async () => {
    mocks.claimedRows = [confirmRow(1, { ...confirmMetadata(), account_id: 'someone-else' })];
    mocks.profiles = [sanskaraProfile(1)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1'], skippedUserIds: [] } as never);
    await GET(request());
    expect(mocks.rpcCalls).toEqual([
      { name: 'sanskara_early_confirm_still_valid', args: { p_handover: HANDOVER, p_account: 'user-s1', p_profile_generation: 3 } },
    ]);
    const [message] = vi.mocked(sendPushNotification).mock.calls[0];
    expect(message.data).toEqual({ type: 'reminder' });
    expect(JSON.stringify(message)).not.toMatch(new RegExp(`${HANDOVER}|handover|confirm`, 'i'));
  });

  it.each([[false], [null], ['true'], [undefined]])('skips a starter notice the database answers %s for, before any push', async (answer) => {
    mocks.claimedRows = [confirmRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = answer as never;
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_early_confirm_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it.each([
    ['a non-uuid hand-over', { confirm_handover_id: 'nope' }],
    ['a fractional generation', { profile_generation: 1.5 }],
    ['a malformed date', { local_date: '04/11/2026' }],
    ['the approval key as well', { handover_id: HANDOVER }],
    ['a hand-over notice\'s `notice` as well', { notice: 'open_30' }],
  ])('skips a starter notice with %s without asking the database', async (_label, patch) => {
    mocks.claimedRows = [confirmRow(1, confirmMetadata(patch))];
    mocks.profiles = [sanskaraProfile(1)];
    await GET(request());
    expect(mocks.rpcCalls).toHaveLength(0);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_early_confirm_metadata_invalid' }, ids: ['schedule-s1'],
    });
  });

  it('requeues the batch and answers 503 when the confirm check itself fails', async () => {
    mocks.claimedRows = [confirmRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraRpcError = { message: 'statement timeout' };
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
  });

  it('requires the starter\'s own Sanskara opt-in for the push, whatever the database says', async () => {
    mocks.claimedRows = [confirmRow(1)];
    mocks.profiles = [sanskaraProfile(1, { wants_sanskara_reminders: false })];
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminders_disabled' }, ids: ['schedule-s1'],
    });
  });

  it('judges a mixed batch row by row: approval and confirm notices each use their own check', async () => {
    mocks.claimedRows = [earlyRow(1), confirmRow(2)];
    mocks.profiles = [sanskaraProfile(1), sanskaraProfile(2)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1', 'user-s2'], skippedUserIds: [] } as never);
    await GET(request());
    expect(mocks.rpcCalls.map((c) => c.name).sort()).toEqual(['sanskara_early_approval_still_valid', 'sanskara_early_confirm_still_valid']);
  });

  it('sends a still-valid Sanskara reminder in one grouped push with a neutral payload', async () => {
    mocks.claimedRows = [sanskaraRow(1), sanskaraRow(2)];
    mocks.profiles = [sanskaraProfile(1), sanskaraProfile(2)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1', 'user-s2'], skippedUserIds: [] } as never);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(mocks.rpcCalls).toEqual([
      { name: 'sanskara_reminder_still_valid', args: { p_subscription: '00000000-0000-4000-8000-000000000001', p_generation: 1, p_record_version: 2, p_profile_generation: 3 } },
      { name: 'sanskara_reminder_still_valid', args: { p_subscription: '00000000-0000-4000-8000-000000000002', p_generation: 1, p_record_version: 2, p_profile_generation: 3 } },
    ]);
    expect(sendPushNotification).toHaveBeenCalledTimes(1);
    const [message, options] = vi.mocked(sendPushNotification).mock.calls[0];
    expect(message.userIds).toEqual(['user-s1', 'user-s2']);
    expect(message.data).toEqual({ type: 'reminder' });
    expect(message.url).toBe('https://shoonaya.com/kul/sanskara');
    expect(JSON.stringify(message)).not.toMatch(/sanskara_id|kul_member_id|subscription|00000000-0000/);
    expect(options?.type).toBe('sanskar_milestone');
    expect(mocks.updates).toContainEqual({ table: 'notification_schedule', update: expect.objectContaining({ status: 'sent' }), ids: ['schedule-s1', 'schedule-s2'] });
  });

  it('skips a Sanskara reminder the database no longer vouches for, before any bell or push', async () => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = false;
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminder_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it.each([[null], ['true'], [undefined]])('treats an answer of %s from the check as not valid', async (answer) => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraValid = answer as never;
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminder_no_longer_valid' }, ids: ['schedule-s1'],
    });
  });

  it('retries the whole claimed batch, and sends nothing, when the check cannot be made', async () => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.sanskaraRpcError = { message: 'statement timeout' };
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'pending', claimed_at: null, error: 'sanskara_validity_lookup_retry' }, ids: ['schedule-s1'],
    });
  });

  it.each([
    ['no metadata', {}],
    ['a subscription id that is not a uuid', { ...sanskaraMetadata(1), subscription_id: 'abc' }],
    ['a missing generation', { ...sanskaraMetadata(1), subscription_generation: undefined }],
    ['a generation that is not an integer', { ...sanskaraMetadata(1), record_version: '2' }],
    ['a fractional profile generation', { ...sanskaraMetadata(1), profile_generation: 1.5 }],
  ])('skips, without asking the database, a Sanskara reminder with %s', async (_label, metadata) => {
    mocks.claimedRows = [sanskaraRow(1, { metadata })];
    mocks.profiles = [sanskaraProfile(1)];
    await GET(request());
    expect(mocks.rpcCalls).toHaveLength(0);
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminder_metadata_invalid' }, ids: ['schedule-s1'],
    });
  });

  it('gates a Sanskara reminder on its own opt-in, not on the Family toggle', async () => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1, { wants_sanskara_reminders: false, wants_family_notifications: true })];
    await GET(request());
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.profileSelects[0]).toContain('wants_sanskara_reminders');
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminders_disabled' }, ids: ['schedule-s1'],
    });
  });

  it('delivers a Sanskara reminder to a person who opted in even with Family notifications off', async () => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1, { wants_family_notifications: false })];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1'], skippedUserIds: [] } as never);
    await GET(request());
    expect(sendPushNotification).toHaveBeenCalledTimes(1);
  });

  it('fails closed for Sanskara reminders while the opt-in column does not exist', async () => {
    mocks.claimedRows = [sanskaraRow(1)];
    mocks.profiles = [sanskaraProfile(1)];
    mocks.profileErrorQueue = [{ message: 'column does not exist', code: '42703' }];
    await GET(request());
    expect(mocks.profileSelects).toHaveLength(2);
    expect(mocks.profileSelects[1]).not.toContain('wants_sanskara_reminders');
    expect(sendPushNotification).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual({
      table: 'notification_schedule', update: { status: 'skipped', error: 'sanskara_reminders_disabled' }, ids: ['schedule-s1'],
    });
  });

  it('ignores a producer-supplied link and never puts one in the push', async () => {
    mocks.claimedRows = [sanskaraRow(1, { metadata: { ...sanskaraMetadata(1), action_url: '/kul/sanskara/some-record' } })];
    mocks.profiles = [sanskaraProfile(1)];
    vi.mocked(sendPushNotification).mockResolvedValueOnce({ sentUserIds: ['user-s1'], skippedUserIds: [] } as never);
    await GET(request());
    expect(vi.mocked(sendPushNotification).mock.calls[0][0].url).toBe('https://shoonaya.com/kul/sanskara');
  });
});
