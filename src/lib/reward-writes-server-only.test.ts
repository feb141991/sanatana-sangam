import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NATIVE_NITYA_STEP_ORDER } from '@/lib/native-nitya-karma';

// Scores, karma and streaks are server-only in the database. A route that writes them with the person's own client is
// refused there, so each reward route must use the service-role client, and only for the signed-in person.

const USER = '00000000-0000-4000-8000-000000000001';
type Write = { by: 'user' | 'server'; target: string; op: string; values: Record<string, unknown> };
let writes: Write[] = [];
let rows: Record<string, unknown> = {};

function client(by: 'user' | 'server') {
  return {
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
    rpc: async (name: string, values: Record<string, unknown>) => {
      writes.push({ by, target: name, op: 'rpc', values });
      return { data: name === 'claim_perfect_day_bonus' ? true : 1, error: null };
    },
    from: (table: string) => {
      const result = () => ({ data: rows[table] ?? null, error: null });
      const query: any = {};
      for (const method of ['select', 'eq', 'gte', 'lt', 'gt', 'not', 'order', 'limit', 'in', 'is']) query[method] = () => query;
      for (const op of ['insert', 'update', 'upsert']) {
        query[op] = (values: Record<string, unknown>) => {
          writes.push({ by, target: table, op, values });
          return query;
        };
      }
      query.maybeSingle = async () => result();
      query.single = async () => result();
      query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(result()).then(resolve, reject);
      return query;
    },
  };
}

vi.mock('@/lib/api-auth', () => ({
  getApiUser: async () => ({ user: { id: USER }, error: null, supabase: client('user') }),
  getApiAuthFailureResponse: () => new Response(null, { status: 401 }),
}));
vi.mock('@/lib/api-guards', () => ({ assertNotBanned: async () => null }));
vi.mock('@/lib/supabase-server', () => ({ createServerSupabaseClient: async () => client('user') }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => client('server') }));

const SERVER_ONLY_COLUMNS = ['seva_score', 'weekly_seva', 'monthly_seva', 'karma_points', 'shloka_streak', 'last_shloka_date', 'streak_freeze_count', 'last_freeze_used'];
const SERVER_ONLY_FUNCTIONS = ['increment_karma', 'increment_period_seva', 'increment_streak_freeze'];

function refusedByDatabase(write: Write) {
  if (write.by !== 'user') return false;
  if (write.op === 'rpc') return SERVER_ONLY_FUNCTIONS.includes(write.target);
  if (write.target === 'karma_ledger' || write.target === 'nitya_karma_streaks') return true;
  return write.target === 'profiles' && Object.keys(write.values).some((key) => SERVER_ONLY_COLUMNS.includes(key));
}

const post = (body: unknown) => new Request('http://test.local/api', { method: 'POST', body: JSON.stringify(body) }) as any;
const serverWrites = () => writes.filter((write) => write.by === 'server').map((write) => write.target);

beforeEach(() => {
  writes = [];
  rows = {};
});

describe('reward routes write with the server client', () => {
  it('daily quiz answer', async () => {
    const { POST } = await import('@/app/api/quiz/save/route');
    const response = await POST(post({ question: 'q', chosen_index: 0, correct_index: 0, is_correct: true }));
    expect(response.status).toBe(200);
    expect(writes.filter(refusedByDatabase)).toEqual([]);
    expect(serverWrites()).toEqual(['increment_karma', 'karma_ledger']);
    expect(writes.find((write) => write.target === 'increment_karma')?.values.p_user_id).toBe(USER);
  });

  it('practice set', async () => {
    const { POST } = await import('@/app/api/quiz/practice/route');
    const response = await POST(post({ questions_correct: 5 }));
    expect(response.status).toBe(200);
    expect(writes.filter(refusedByDatabase)).toEqual([]);
    expect(serverWrites()).toEqual(['increment_karma', 'karma_ledger']);
    expect(writes.find((write) => write.target === 'increment_karma')?.values).toEqual({ p_user_id: USER, p_amount: 40 });
  });

  it.each([6, 1000, -1, 2.5, '5', undefined])('practice set refuses questions_correct = %s', async (value) => {
    const { POST } = await import('@/app/api/quiz/practice/route');
    const response = await POST(post({ questions_correct: value }));
    expect(response.status).toBe(400);
    expect(writes).toEqual([]);
  });

  it('completed sankalpa', async () => {
    rows = { sankalpas: { id: 's1', status: 'active', user_id: USER }, profiles: { karma_points: 10 } };
    const { POST } = await import('@/app/api/sankalpa/complete/route');
    const response = await POST(post({ sankalpa_id: 's1' }));
    expect(await response.json()).toMatchObject({ success: true, karmaAwarded: 50 });
    expect(writes.filter(refusedByDatabase)).toEqual([]);
    expect(writes.find((write) => write.by === 'server')).toMatchObject({ target: 'profiles', values: { karma_points: 60 } });
  });

  it('streak freeze', async () => {
    // One row serves both daily_sadhana reads: a streak to protect and nothing completed yesterday.
    rows = { profiles: { streak_freeze_count: 2, last_freeze_used: null }, daily_sadhana: { streak_count: 4 } };
    const { POST } = await import('@/app/api/sadhana/use-freeze/route');
    const response = await POST(post({ timeZone: 'UTC' }));
    expect(await response.json()).toMatchObject({ success: true, freezesRemaining: 1 });
    expect(writes.filter(refusedByDatabase)).toEqual([]);
    expect(serverWrites()).toEqual(['profiles']);
  });

  it('perfect day bonus', async () => {
    rows = {
      profiles: { streak_freeze_count: 0, is_banned: false },
      daily_sadhana: { id: 'd1', perfect_day_bonus_given: false },
      mala_sessions: [{ user_id: USER }],
      quiz_responses: [{ user_id: USER }],
      nitya_karma_log: NATIVE_NITYA_STEP_ORDER.map((step_id) => ({ step_id })),
      guided_path_progress: [{ updated_at: new Date().toISOString() }],
      dharm_veer_responses: [{ id: 'r1' }],
    };
    const { POST } = await import('@/app/api/sadhana/perfect-day/route');
    const response = await POST(post({ timeZone: 'UTC' }));
    expect(await response.json()).toMatchObject({ awarded: true });
    expect(writes.filter(refusedByDatabase)).toEqual([]);
    expect(serverWrites()).toEqual(['increment_karma', 'increment_period_seva', 'increment_streak_freeze']);
    // The claim itself stays on the person's own client: the database checks ownership there.
    expect(writes.find((write) => write.target === 'claim_perfect_day_bonus')?.by).toBe('user');
  });
});
