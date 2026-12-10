import { beforeEach, describe, expect, it, vi } from 'vitest';

// award_karma, deduct_karma and award_badge_if_earned are executable by the service role only. These routes called them
// with the person's own client, so every award was refused and nothing was ever written (found 2026-12-08). The fake
// user client below refuses them the way the database does.

const USER = '00000000-0000-4000-8000-000000000001';
const SERVER_ONLY = ['award_karma', 'deduct_karma', 'award_badge_if_earned'];

type Call = { by: 'user' | 'server'; name: string; values: any };
let calls: Call[] = [];
let rows: Record<string, any> = {};
let ledger: Array<Record<string, any>> = [];

function client(by: 'user' | 'server') {
  return {
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
    rpc: async (name: string, values: any) => {
      calls.push({ by, name, values });
      if (by === 'user' && SERVER_ONLY.includes(name)) {
        return { data: null, error: { code: '42501', message: 'permission denied for function' } };
      }
      if (name === 'award_karma') {
        ledger.push({ user_id: values.p_user_id, reason: values.p_reason, 'metadata->>event_id': values.p_metadata?.event_id });
        return { data: values.p_amount, error: null };
      }
      return { data: true, error: null };
    },
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      const result = () => {
        if (table === 'karma_ledger') {
          return { data: ledger.filter((row) => filters.every(([key, value]) => row[key] === value)), error: null };
        }
        return { data: rows[table] ?? null, error: null };
      };
      const query: any = {};
      for (const method of ['select', 'in', 'limit', 'order', 'upsert', 'insert', 'update']) query[method] = () => query;
      query.eq = (key: string, value: unknown) => {
        filters.push([key, value]);
        return query;
      };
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

const post = (body: unknown) => new Request('http://test.local/api', { method: 'POST', body: JSON.stringify(body) }) as any;
const rpcs = () => calls.filter((call) => SERVER_ONLY.includes(call.name));

beforeEach(() => {
  calls = [];
  rows = {};
  ledger = [];
});

describe('awards go through the server client', () => {
  it('pays a completed Pathshala lesson once, even if the progress row is removed and sent again', async () => {
    const { SEED_PATHS } = await import('@/lib/pathshala-paths');
    const { getPathLessons } = await import('@/lib/pathshala-lessons');
    const path = SEED_PATHS.find((candidate) => getPathLessons(candidate.id).length > 0);
    expect(path).toBeDefined();
    const { POST } = await import('@/app/api/pathshala/progress/route');
    const body = { pathId: path!.id, lessonIndex: 0, currentLesson: 0, completedLessons: [], completed: false };

    const first = await (await POST(post(body))).json();
    expect(first.karmaEarned).toBe(8);
    const again = await (await POST(post(body))).json();
    expect(again.karmaEarned).toBe(0);
    expect(rpcs().map((call) => [call.by, call.name])).toEqual([['server', 'award_karma']]);
    expect(rpcs()[0].values).toMatchObject({ p_user_id: USER, p_amount: 8, p_daily_cap: 8 });
  });

  it('pays a Satsang once for each event', async () => {
    rows = { kul_events: { kul_id: 'k1', created_by: USER, event_type: 'satsang' } };
    const { POST } = await import('@/app/api/kul/event/complete-satsang/route');
    expect((await POST(post({ event_id: 'e1' }))).status).toBe(200);
    expect((await POST(post({ event_id: 'e1' }))).status).toBe(429);
    expect((await POST(post({ event_id: 'e2' }))).status).toBe(200);
    expect(rpcs().map((call) => call.values.p_metadata)).toEqual([{ event_id: 'e1' }, { event_id: 'e2' }]);
    expect(rpcs().every((call) => call.by === 'server' && call.values.p_daily_cap === 50)).toBe(true);
  });

  it('pays a correct challenge answer, pack and month, and gives the badge', async () => {
    rows = {
      challenge_questions: { id: 'q1', pack_id: 'p1', correct_option_idx: 2, explanation: 'x' },
      challenge_packs: { id: 'p1', is_free: true, challenge_id: 'c1' },
    };
    // One row answers both the single-question read and the list read of the same table.
    rows.challenge_questions = Object.assign([{ id: 'q1' }], rows.challenge_questions);
    rows.challenge_packs = Object.assign([{ id: 'p1' }], rows.challenge_packs);
    rows.user_challenge_progress = Object.assign([{ pack_id: 'p1' }], { unlocked: true, completed: false, score: 0, answers: {} });
    const { POST } = await import('@/app/api/challenge/answer/route');
    const response = await (await POST(post({ question_id: 'q1', selected_idx: 2 }))).json();
    expect(response).toMatchObject({ karma_earned: 3 + 15 + 25 + 50, monthly_completed: true });
    expect(rpcs().every((call) => call.by === 'server')).toBe(true);
    expect(rpcs().map((call) => call.name)).toEqual(['award_karma', 'award_karma', 'award_karma', 'award_karma', 'award_badge_if_earned']);
  });

  it('takes the unlock price through the server client', async () => {
    rows = { challenge_packs: { id: 'p1', is_free: false } };
    const { POST } = await import('@/app/api/challenge/unlock/route');
    const response = await POST(post({ pack_id: 'p1', method: 'seva' }));
    expect(await response.json()).toMatchObject({ unlocked: true });
    expect(rpcs()).toEqual([{ by: 'server', name: 'deduct_karma', values: { p_user_id: USER, p_amount: 50 } }]);
  });
});
