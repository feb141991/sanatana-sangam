import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args: unknown[]) => createClient(...args) }));
// These tests count the Supabase clients the route creates; the duration record is not what they are about.
vi.mock('@/lib/monitoring/cron-telemetry', () => ({ recordCronTelemetry: vi.fn(async () => undefined) }));

import { GET } from './route';

const originalEnv = { ...process.env };
const SUB_A = '8a1f3c52-1b7e-4c0a-9d3e-5f6a7b8c9d01';
const SUB_B = '9c2e4a60-1111-4222-8333-abcdefabcdef';
const SUB_C = '7d3e5b71-2222-4333-8444-fedcbafedcba';
const ACCOUNT = '2b4d6f80-aaaa-4bbb-8ccc-0123456789ab';

function dueRow(subscription_id: string, overrides: Record<string, unknown> = {}) {
  // scheduled_for is a fixed offset from the real clock, so the 48-hour and end-of-day rules hold whenever the test runs.
  const scheduled = new Date(Date.now() + 2 * 60 * 60 * 1000);
  return {
    subscription_id,
    subscription_generation: 1,
    record_version: 1,
    profile_generation: 1,
    account_id: ACCOUNT,
    lead_days: 1,
    audience_variant: 'self',
    local_date: scheduled.toISOString().slice(0, 10),
    scheduled_for: scheduled.toISOString(),
    timezone: 'UTC',
    language: 'en',
    quiet_hours_start: null,
    quiet_hours_end: null,
    ...overrides,
  };
}

type InsertResult = { error: { code: string; message: string } | null };

function handoverRow(subject_id: string, overrides: Record<string, unknown> = {}) {
  const scheduled = new Date(Date.now() + 2 * 60 * 60 * 1000);
  return {
    subject_id,
    account_id: ACCOUNT,
    notice: 'open_30',
    audience_variant: 'manager',
    profile_generation: 1,
    local_date: scheduled.toISOString().slice(0, 10),
    scheduled_for: scheduled.toISOString(),
    timezone: 'UTC',
    language: 'en',
    quiet_hours_start: null,
    quiet_hours_end: null,
    ...overrides,
  };
}

function earlyRow(handover_id: string, overrides: Record<string, unknown> = {}) {
  const scheduled = new Date(Date.now() + 60 * 1000);
  return {
    handover_id,
    account_id: ACCOUNT,
    profile_generation: 1,
    local_date: scheduled.toISOString().slice(0, 10),
    scheduled_for: scheduled.toISOString(),
    timezone: 'UTC',
    language: 'en',
    quiet_hours_start: null,
    quiet_hours_end: null,
    ...overrides,
  };
}

type Failure = { code: string; message: string };

function mockDatabase(
  rows: unknown[],
  options: { rpcError?: Failure; inserts?: InsertResult[]; handoverRows?: unknown[]; handoverError?: Failure; earlyRows?: unknown[]; earlyError?: Failure; confirmRows?: unknown[]; confirmError?: Failure } = {},
) {
  const answers: Record<string, { data: unknown; error: Failure | null }> = {
    sanskara_reminders_due: options.rpcError ? { data: null, error: options.rpcError } : { data: rows, error: null },
    sanskara_handover_due: options.handoverError ? { data: null, error: options.handoverError } : { data: options.handoverRows ?? [], error: null },
    sanskara_early_approval_due: options.earlyError ? { data: null, error: options.earlyError } : { data: options.earlyRows ?? [], error: null },
    sanskara_early_confirm_due: options.confirmError ? { data: null, error: options.confirmError } : { data: options.confirmRows ?? [], error: null },
  };
  const limit = vi.fn().mockImplementation((_n: number) => Promise.resolve(answers[currentRpc]));
  let currentRpc = '';
  const rpc = vi.fn().mockImplementation((name: string) => { currentRpc = name; return { limit }; });
  const queue = [...(options.inserts ?? [])];
  const insert = vi.fn().mockImplementation(() => Promise.resolve(queue.shift() ?? { error: null }));
  const from = vi.fn().mockReturnValue({ insert });
  createClient.mockReturnValue({ rpc, from });
  return { rpc, limit, from, insert };
}

function request(token = 'test-secret', query = '') {
  return new Request(`https://shoonaya.com/api/cron/sanskara-reminders${query}`, { headers: { authorization: `Bearer ${token}` } });
}

function enable() {
  process.env.CRON_SECRET = 'test-secret';
  process.env.NOTIFICATION_RESOLVER_ENABLED = 'true';
  process.env.NOTIFICATION_CANDIDATE_MODE_SANSKAR_MILESTONE = 'candidate';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  delete process.env.NOTIFICATIONS_DRY_RUN;
  delete process.env.NOTIFICATIONS_DISABLED;
  delete process.env.NOTIFICATIONS_DISABLE_TYPES;
}

describe('Sanskara reminder producer cron', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    process.env = { ...originalEnv };
    createClient.mockReset();
    vi.restoreAllMocks();
  });

  describe('gates', () => {
    it('rejects a wrong secret before touching the database', async () => {
      process.env.CRON_SECRET = 'test-secret';
      const response = await GET(request('wrong'));
      expect(response.status).toBe(401);
      expect(createClient).not.toHaveBeenCalled();
    });

    it('is off by default: no per-type mode means no database access at all', async () => {
      enable();
      delete process.env.NOTIFICATION_CANDIDATE_MODE_SANSKAR_MILESTONE;
      const response = await GET(request());
      expect(await response.json()).toMatchObject({ skipped: true, reason: 'sanskara_candidate_pipeline_not_enabled', pipelineMode: 'disabled' });
      expect(createClient).not.toHaveBeenCalled();
    });

    it('stays off when the global resolver switch is off, even with the type switched on', async () => {
      enable();
      process.env.NOTIFICATION_RESOLVER_ENABLED = 'false';
      const response = await GET(request());
      expect(await response.json()).toMatchObject({ skipped: true, pipelineMode: 'candidate', resolverEnabled: false });
      expect(createClient).not.toHaveBeenCalled();
    });

    it.each(['legacy', 'disabled', 'yes'])('does not run for mode %s', async (mode) => {
      enable();
      process.env.NOTIFICATION_CANDIDATE_MODE_SANSKAR_MILESTONE = mode;
      const response = await GET(request());
      expect((await response.json()).skipped).toBe(true);
      expect(createClient).not.toHaveBeenCalled();
    });

    it('creates nothing in a dry run', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A), dueRow(SUB_B)]);
      const response = await GET(request('test-secret', '?dryRun=true'));
      expect(response.status).toBe(200);
      expect(db.insert).not.toHaveBeenCalled();
    });

    it('creates nothing when the type is listed in NOTIFICATIONS_DISABLE_TYPES', async () => {
      enable();
      process.env.NOTIFICATIONS_DISABLE_TYPES = 'sanskar_milestone';
      const db = mockDatabase([dueRow(SUB_A)]);
      await GET(request());
      expect(db.insert).not.toHaveBeenCalled();
    });

    it('creates nothing when all notifications are disabled', async () => {
      enable();
      process.env.NOTIFICATIONS_DISABLED = 'true';
      const db = mockDatabase([dueRow(SUB_A)]);
      await GET(request());
      expect(db.insert).not.toHaveBeenCalled();
    });
  });

  describe('selection', () => {
    it('asks the database selector with no arguments, so the server clock decides, and bounds the result', async () => {
      enable();
      const db = mockDatabase([]);
      await GET(request());
      expect(db.rpc).toHaveBeenCalledWith('sanskara_reminders_due');
      expect(db.limit).toHaveBeenCalledWith(1000);
    });

    it('inserts one candidate per due row into notification_candidates', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A), dueRow(SUB_B, { lead_days: 0 })]);
      const response = await GET(request());
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body).toMatchObject({ success: true, due: 2, created: 2, duplicates: 0, refused: 0, malformed: 0 });
      expect(db.from).toHaveBeenCalledWith('notification_candidates');
      expect(db.insert).toHaveBeenCalledTimes(2);
      expect(db.insert.mock.calls[0][0]).toMatchObject({ event_type: 'sanskar_milestone', event_id: SUB_A, event_instance: 'L1' });
      expect(db.insert.mock.calls[1][0]).toMatchObject({ event_type: 'sanskar_milestone', event_id: SUB_B, event_instance: 'L0' });
    });

    it('does nothing and succeeds when nothing is due', async () => {
      enable();
      const db = mockDatabase([]);
      const response = await GET(request());
      expect(await response.json()).toMatchObject({ success: true, due: 0, created: 0 });
      expect(db.insert).not.toHaveBeenCalled();
    });

    it('reports truncation when the selector hit its bound', async () => {
      enable();
      mockDatabase(Array.from({ length: 1000 }, (_, i) => dueRow(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)));
      const body = await (await GET(request())).json();
      expect(body.truncated).toBe(true);
    });

    it('skips a malformed row without stopping the others', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A), dueRow('not-a-uuid'), dueRow(SUB_B)]);
      const body = await (await GET(request())).json();
      expect(body).toMatchObject({ created: 2, malformed: 1 });
      expect(db.insert).toHaveBeenCalledTimes(2);
    });
  });

  describe('what the insert trigger may answer', () => {
    it('counts a refusal (23514) and carries on: a change made between selection and insert is expected', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A), dueRow(SUB_B), dueRow(SUB_C)], {
        inserts: [{ error: null }, { error: { code: '23514', message: 'sanskara_candidate_requires_current_subscription' } }, { error: null }],
      });
      const response = await GET(request());
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(db.insert).toHaveBeenCalledTimes(3);
      expect(body).toMatchObject({ created: 2, refused: 1, refusedReasons: { sanskara_candidate_requires_current_subscription: 1 } });
    });

    it('retries with the next wording when the trigger says the text repeats a name, and counts it as created', async () => {
      enable();
      const notDiscreet = { code: '23514', message: 'sanskara_candidate_not_discreet' };
      const db = mockDatabase([dueRow(SUB_A)], { inserts: [{ error: notDiscreet }, { error: null }] });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(2);
      const [first, second] = db.insert.mock.calls.map((c) => c[0]);
      expect(second.title).not.toBe(first.title);
      expect(second.metadata).toEqual(first.metadata);
      expect(second.event_id).toBe(first.event_id);
      expect(body).toMatchObject({ created: 1, reworded: 1, refused: 0 });
    });

    it('refuses the reminder, without looping, when every wording repeats the name', async () => {
      enable();
      const notDiscreet = { code: '23514', message: 'sanskara_candidate_not_discreet' };
      const db = mockDatabase([dueRow(SUB_A), dueRow(SUB_B)], { inserts: [{ error: notDiscreet }, { error: notDiscreet }, { error: null }] });
      const body = await (await GET(request())).json();
      // two wordings for SUB_A, then SUB_B on its first
      expect(db.insert).toHaveBeenCalledTimes(3);
      expect(body).toMatchObject({ created: 1, refused: 1, refusedReasons: { sanskara_candidate_not_discreet: 1 } });
    });

    it('does not reword for any other refusal', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { inserts: [{ error: { code: '23514', message: 'sanskara_candidate_requires_current_subscription' } }] });
      await GET(request());
      expect(db.insert).toHaveBeenCalledTimes(1);
    });

    it('counts a duplicate (23505) as already created, not a failure', async () => {
      enable();
      mockDatabase([dueRow(SUB_A)], { inserts: [{ error: { code: '23505', message: 'duplicate key value violates unique constraint "notification_candidates_one_live_sanskar"' } }] });
      const response = await GET(request());
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ created: 0, duplicates: 1, refused: 0 });
    });

    it('never echoes database text it did not write: an unknown 23514 message becomes a fixed reason', async () => {
      enable();
      mockDatabase([dueRow(SUB_A)], { inserts: [{ error: { code: '23514', message: 'new row for relation "notification_candidates" violates check constraint "x" Failing row contains (secret)' } }] });
      const body = await (await GET(request())).json();
      expect(body.refusedReasons).toEqual({ sanskara_candidate_refused: 1 });
      expect(JSON.stringify(body)).not.toContain('secret');
    });

    it('stops at any other database error and answers 503, leaving the rest for the next run', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A), dueRow(SUB_B), dueRow(SUB_C)], {
        inserts: [{ error: null }, { error: { code: '42501', message: 'permission denied for table notification_candidates' } }],
      });
      const response = await GET(request());
      expect(response.status).toBe(503);
      expect(db.insert).toHaveBeenCalledTimes(2);
      expect(JSON.stringify(await response.json())).not.toContain('permission denied');
    });

    it('answers 503 and creates nothing when the selector itself fails', async () => {
      enable();
      const db = mockDatabase([], { rpcError: { code: '57014', message: 'canceling statement due to statement timeout' } });
      const response = await GET(request());
      expect(response.status).toBe(503);
      expect(db.insert).not.toHaveBeenCalled();
      expect(JSON.stringify(await response.json())).not.toContain('statement timeout');
    });
  });

  describe('privacy of its own output', () => {
    it('puts no subscription id, account id or reminder text in the response or the logs', async () => {
      enable();
      mockDatabase([dueRow(SUB_A), dueRow(SUB_B)], {
        inserts: [{ error: null }, { error: { code: '23514', message: 'sanskara_candidate_not_discreet' } }],
      });
      const response = await GET(request());
      const out = JSON.stringify(await response.json());
      const logged = JSON.stringify([...(console.info as ReturnType<typeof vi.fn>).mock.calls, ...(console.warn as ReturnType<typeof vi.fn>).mock.calls]);
      for (const text of [out, logged]) {
        expect(text).not.toContain(SUB_A);
        expect(text).not.toContain(SUB_B);
        expect(text).not.toContain(ACCOUNT);
        expect(text).not.toContain('Open your timeline');
      }
    });
  });

  describe('hand-over notices', () => {
    const SUBJECT_A = 'aaaaaaaa-1111-4222-8333-000000000001';
    const SUBJECT_B = 'bbbbbbbb-1111-4222-8333-000000000002';

    it('asks the hand-over selector too, with no arguments, and bounds it', async () => {
      enable();
      const db = mockDatabase([], { handoverRows: [] });
      await GET(request());
      expect(db.rpc).toHaveBeenCalledWith('sanskara_handover_due');
      expect(db.limit.mock.calls).toEqual([[1000], [1000], [1000], [1000]]);
    });

    it('inserts a candidate in the H key space, keyed by the child\'s subject id, after the reminders', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { handoverRows: [handoverRow(SUBJECT_A), handoverRow(SUBJECT_B, { notice: 'closing_7', audience_variant: 'former_manager' })] });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(3);
      const inserted = db.insert.mock.calls.map((c) => c[0]);
      expect(inserted[0]).toMatchObject({ event_id: SUB_A, event_instance: 'L1' });
      expect(inserted[1]).toMatchObject({ event_id: SUBJECT_A, event_instance: 'Hopen_30', audience_variant: 'manager' });
      expect(inserted[2]).toMatchObject({ event_id: SUBJECT_B, event_instance: 'Hclosing_7', audience_variant: 'former_manager' });
      expect(body).toMatchObject({ created: 1, handover: { due: 2, created: 2, refused: 0, duplicates: 0 } });
    });

    it('keeps the two summaries apart: a hand-over refusal is not a reminder refusal', async () => {
      enable();
      mockDatabase([dueRow(SUB_A)], {
        handoverRows: [handoverRow(SUBJECT_A)],
        inserts: [{ error: null }, { error: { code: '23514', message: 'sanskara_candidate_requires_current_handover' } }],
      });
      const body = await (await GET(request())).json();
      expect(body).toMatchObject({ created: 1, refused: 0, handover: { created: 0, refused: 1, refusedReasons: { sanskara_candidate_requires_current_handover: 1 } } });
    });

    it('rewords a hand-over notice with the hand-over wordings, not the reminder ones', async () => {
      enable();
      const notDiscreet = { code: '23514', message: 'sanskara_candidate_not_discreet' };
      const db = mockDatabase([], { handoverRows: [handoverRow(SUBJECT_A)], inserts: [{ error: notDiscreet }, { error: null }] });
      const body = await (await GET(request())).json();
      const [first, second] = db.insert.mock.calls.map((c) => c[0]);
      expect(second.title).not.toBe(first.title);
      expect(second.event_instance).toBe('Hopen_30');
      expect(second.metadata).toEqual(first.metadata);
      expect(body.handover).toMatchObject({ created: 1, reworded: 1, refused: 0 });
    });

    it('skips a malformed hand-over row and carries on', async () => {
      enable();
      const db = mockDatabase([], { handoverRows: [handoverRow('nope'), handoverRow(SUBJECT_B)] });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(1);
      expect(body.handover).toMatchObject({ created: 1, malformed: 1 });
    });

    it.each(['PGRST202', '42883'])('keeps the reminders running when the hand-over function is not deployed yet (%s)', async (code) => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { handoverError: { code, message: 'Could not find the function public.sanskara_handover_due' } });
      const response = await GET(request());
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(db.insert).toHaveBeenCalledTimes(1);
      expect(body).toMatchObject({ created: 1, handover: { selectorDeployed: false, due: 0, created: 0 } });
    });

    it('reports the hand-over selector as deployed when it answers', async () => {
      enable();
      mockDatabase([], { handoverRows: [] });
      expect((await (await GET(request())).json()).handover.selectorDeployed).toBe(true);
    });

    it('answers 503 and creates nothing when the hand-over selector fails, even though reminders were selected', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { handoverError: { code: '57014', message: 'canceling statement due to statement timeout' } });
      const response = await GET(request());
      expect(response.status).toBe(503);
      expect(db.insert).not.toHaveBeenCalled();
      expect(JSON.stringify(await response.json())).not.toContain('statement timeout');
    });

    it('creates nothing in a dry run, and counts both kinds', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { handoverRows: [handoverRow(SUBJECT_A)] });
      const body = await (await GET(request('test-secret', '?dryRun=true'))).json();
      expect(db.insert).not.toHaveBeenCalled();
      expect(body).toMatchObject({ dryRun: true, eligibleCount: 2, wouldInsertCount: 2, wouldSendCount: 0 });
    });

    it('puts no subject id, account id or notice text in the response or the logs', async () => {
      enable();
      mockDatabase([], { handoverRows: [handoverRow(SUBJECT_A), handoverRow(SUBJECT_B)], inserts: [{ error: null }, { error: { code: '23514', message: 'sanskara_candidate_not_discreet' } }, { error: { code: '23514', message: 'sanskara_candidate_not_discreet' } }] });
      const out = JSON.stringify(await (await GET(request())).json());
      const logged = JSON.stringify([...(console.info as ReturnType<typeof vi.fn>).mock.calls, ...(console.warn as ReturnType<typeof vi.fn>).mock.calls]);
      for (const text of [out, logged]) {
        expect(text).not.toContain(SUBJECT_A);
        expect(text).not.toContain(SUBJECT_B);
        expect(text).not.toContain(ACCOUNT);
        expect(text).not.toContain('Open the app');
      }
    });
  });

  describe('early-hand-over approval notices', () => {
    const HANDOVER_A = 'bbbbbbbb-1111-4222-8333-000000000001';
    const HANDOVER_B = 'bbbbbbbb-1111-4222-8333-000000000002';

    it('asks for the approval selector and creates one E-key candidate per due manager', async () => {
      enable();
      const db = mockDatabase([], { earlyRows: [earlyRow(HANDOVER_A), earlyRow(HANDOVER_B)] });
      const body = await (await GET(request())).json();
      expect(db.rpc).toHaveBeenCalledWith('sanskara_early_approval_due');
      expect(db.insert).toHaveBeenCalledTimes(2);
      const first = db.insert.mock.calls[0][0];
      expect(first).toMatchObject({ event_type: 'sanskar_milestone', event_id: HANDOVER_A, event_instance: 'Eapproval', audience_variant: 'manager' });
      expect(Object.keys(first.metadata).sort()).toEqual(['handover_id', 'local_date', 'profile_generation', 'timezone']);
      expect(body).toMatchObject({ earlyApproval: { selectorDeployed: true, due: 2, created: 2, refused: 0, duplicates: 0 } });
    });

    it('counts a refusal by the insert trigger as an answer, not an error', async () => {
      enable();
      mockDatabase([], {
        earlyRows: [earlyRow(HANDOVER_A)],
        inserts: [{ error: { code: '23514', message: 'sanskara_candidate_requires_current_handover' } }],
      });
      const response = await GET(request());
      expect(response.status).toBe(200);
      expect((await response.json()).earlyApproval).toMatchObject({ created: 0, refused: 1, refusedReasons: { sanskara_candidate_requires_current_handover: 1 } });
    });

    it('tries the next generic wording only when the trigger says the text is not discreet', async () => {
      enable();
      const db = mockDatabase([], {
        earlyRows: [earlyRow(HANDOVER_A)],
        inserts: [{ error: { code: '23514', message: 'sanskara_candidate_not_discreet' } }, { error: null }],
      });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(2);
      expect(db.insert.mock.calls[1][0].title).not.toBe(db.insert.mock.calls[0][0].title);
      expect(body.earlyApproval).toMatchObject({ created: 1, reworded: 1 });
    });

    it('counts a malformed row and skips it', async () => {
      enable();
      const db = mockDatabase([], { earlyRows: [earlyRow('nope'), earlyRow(HANDOVER_B)] });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(1);
      expect(body.earlyApproval).toMatchObject({ created: 1, malformed: 1 });
    });

    it.each(['PGRST202', '42883'])('skips only this phase when the selector is not deployed yet (%s)', async (code) => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { earlyError: { code, message: 'Could not find the function public.sanskara_early_approval_due' } });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(1);
      expect(body).toMatchObject({ created: 1, earlyApproval: { selectorDeployed: false, due: 0, created: 0 } });
    });

    it('stops the run (503) on any other selector failure, without echoing the database text', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { earlyError: { code: '57014', message: 'canceling statement due to statement timeout' } });
      const response = await GET(request());
      expect(response.status).toBe(503);
      expect(db.insert).not.toHaveBeenCalled();
      expect(JSON.stringify(await response.json())).not.toContain('statement timeout');
    });

    it('creates nothing in a dry run, and counts it', async () => {
      enable();
      const db = mockDatabase([], { earlyRows: [earlyRow(HANDOVER_A)] });
      const body = await (await GET(request('test-secret', '?dryRun=true'))).json();
      expect(db.insert).not.toHaveBeenCalled();
      expect(body).toMatchObject({ dryRun: true, eligibleCount: 1, wouldInsertCount: 1, wouldSendCount: 0 });
    });

    it('counts a malformed approval row as skipped in a dry run', async () => {
      enable();
      mockDatabase([], { earlyRows: [earlyRow('nope'), earlyRow(HANDOVER_A)] });
      const body = await (await GET(request('test-secret', '?dryRun=true'))).json();
      expect(body).toMatchObject({ eligibleCount: 2, skippedCount: 1, wouldInsertCount: 1 });
    });

    it('puts no hand-over id or account id in the response or the logs', async () => {
      enable();
      mockDatabase([], { earlyRows: [earlyRow(HANDOVER_A), earlyRow(HANDOVER_B)], inserts: [{ error: null }, { error: { code: '23514', message: 'sanskara_candidate_requires_current_handover' } }] });
      const out = JSON.stringify(await (await GET(request())).json());
      const logged = JSON.stringify([...(console.info as ReturnType<typeof vi.fn>).mock.calls, ...(console.warn as ReturnType<typeof vi.fn>).mock.calls]);
      for (const text of [out, logged]) {
        expect(text).not.toContain(HANDOVER_A);
        expect(text).not.toContain(HANDOVER_B);
        expect(text).not.toContain(ACCOUNT);
      }
    });
  });

  describe('early-hand-over notice to the starter (the child has entered the code)', () => {
    const HANDOVER_A = 'cccccccc-1111-4222-8333-000000000001';

    it('asks for the confirm selector and creates one Econfirm candidate for the starter', async () => {
      enable();
      const db = mockDatabase([], { confirmRows: [earlyRow(HANDOVER_A)] });
      const body = await (await GET(request())).json();
      expect(db.rpc).toHaveBeenCalledWith('sanskara_early_confirm_due');
      expect(db.insert).toHaveBeenCalledTimes(1);
      const first = db.insert.mock.calls[0][0];
      expect(first).toMatchObject({ event_type: 'sanskar_milestone', event_id: HANDOVER_A, event_instance: 'Econfirm', audience_variant: 'starter' });
      expect(Object.keys(first.metadata).sort()).toEqual(['confirm_handover_id', 'local_date', 'profile_generation', 'timezone']);
      expect(body).toMatchObject({ earlyConfirm: { selectorDeployed: true, due: 1, created: 1, refused: 0 } });
    });

    it('keeps the two early notices apart in one run', async () => {
      enable();
      const db = mockDatabase([], { earlyRows: [earlyRow(HANDOVER_A)], confirmRows: [earlyRow(HANDOVER_A)] });
      const body = await (await GET(request())).json();
      expect(db.insert.mock.calls.map((c) => c[0].event_instance).sort()).toEqual(['Eapproval', 'Econfirm']);
      expect(body).toMatchObject({ earlyApproval: { created: 1 }, earlyConfirm: { created: 1 } });
    });

    it.each(['PGRST202', '42883'])('skips only this phase when the selector is not deployed yet (%s)', async (code) => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { confirmError: { code, message: 'Could not find the function public.sanskara_early_confirm_due' } });
      const body = await (await GET(request())).json();
      expect(db.insert).toHaveBeenCalledTimes(1);
      expect(body).toMatchObject({ created: 1, earlyConfirm: { selectorDeployed: false, due: 0, created: 0 } });
    });

    it('stops the run (503) on any other selector failure, without echoing the database text', async () => {
      enable();
      const db = mockDatabase([dueRow(SUB_A)], { confirmError: { code: '57014', message: 'canceling statement due to statement timeout' } });
      const response = await GET(request());
      expect(response.status).toBe(503);
      expect(db.insert).not.toHaveBeenCalled();
      expect(JSON.stringify(await response.json())).not.toContain('statement timeout');
    });

    it('counts a refusal by the insert trigger as an answer, and a malformed row as malformed', async () => {
      enable();
      mockDatabase([], {
        confirmRows: [earlyRow('nope'), earlyRow(HANDOVER_A)],
        inserts: [{ error: { code: '23514', message: 'sanskara_candidate_requires_current_handover' } }],
      });
      const response = await GET(request());
      expect(response.status).toBe(200);
      expect((await response.json()).earlyConfirm).toMatchObject({ created: 0, refused: 1, malformed: 1 });
    });

    it('creates nothing in a dry run, and counts a malformed row as skipped', async () => {
      enable();
      const db = mockDatabase([], { confirmRows: [earlyRow('nope'), earlyRow(HANDOVER_A)] });
      const body = await (await GET(request('test-secret', '?dryRun=true'))).json();
      expect(db.insert).not.toHaveBeenCalled();
      expect(body).toMatchObject({ dryRun: true, eligibleCount: 2, skippedCount: 1, wouldInsertCount: 1, wouldSendCount: 0 });
    });
  });
});
