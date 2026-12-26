/**
 * This route was the only calendar-facing read path querying
 * observance_occurrences with no withheld-filtering at all -- unlike every
 * screen (home-summary, calendar/month, /upcoming, /day, /export), which
 * applies filterWithheldJoinedRows or formatOccurrencesToResults internally.
 * An unfiltered read here is worse than an unfiltered screen: this route
 * PUSHES an email, which can't be un-sent.
 *
 * Two rounds of review found three distinct gaps, all covered below:
 * 1. filterWithheldJoinedRows returns `false` (not withheld) for a slug with
 *    ZERO rules.json rows (withheld.ts:87) -- it has nothing to check. A
 *    first fix here added the filter but claimed, incorrectly, that it also
 *    covered the 7 manual-seed slugs (das-lakshana-dharma, gudi-padwa-ugadi,
 *    paryushana-parva, pavarana, samvatsari, sangha-day, vassa-begins) that
 *    have no rule at all. It did not -- the route now also fails closed on
 *    any slug absent from CANONICAL_RULES.
 * 2. The query itself never restricted to publication_status: 'published',
 *    so a 'draft' or 'withheld_disputed' row whose slug still has a
 *    currently-publishable rule could reach filterWithheldJoinedRows and
 *    pass, since that function checks the RULE, never the row's own
 *    publication_status (outside one narrow bypass this route's rows never
 *    qualify for).
 * 3. Email content read def.name/def.theme, neither of which has ever
 *    existed as an observance_definitions column (only display_name does) --
 *    every subject silently fell back to a generic "Festival is in 3 days."
 * 4. `profiles` (and its public_profiles projection) carry no `email` column
 *    at all -- verified directly against the live schema -- so the route's
 *    original `.select('id, email, ...')` would 400 or, worse, silently
 *    return every row with email undefined. Email now comes only from
 *    public.get_recipient_emails (a service-role-only RPC reading
 *    auth.users), resolved via src/lib/server/recipient-emails.ts.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

import festivalRules from '@sangam/dharma-rules/src/festivals/rules.json';

/**
 * A rule that is deferred TODAY, read from the rules themselves. These tests used Onam as "the deferred example" until its rule
 * was promoted (the route then correctly started emailing it), so the example is looked up, never named: promoting another rule
 * cannot make the test stale again. If no rule is deferred any more the test says so instead of passing on nothing.
 */
const deferredRule = (festivalRules as Array<{ slug: string; display_name: string; launch_status: string }>)
  .find((rule) => rule.launch_status === 'deferred');
function requireDeferredRule() {
  if (!deferredRule) throw new Error('No rule in rules.json is launch_status: deferred, so there is no withheld example to test with. Add one.');
  return deferredRule;
}

const enqueueShoonayaEmail = vi.fn().mockResolvedValue('queued');
vi.mock('@/lib/email-outbox', () => ({ enqueueShoonayaEmail: (...a: unknown[]) => enqueueShoonayaEmail(...a) }));

let occurrenceRows: any[] = [];
// profiles carries no email column -- only fields that actually exist there.
const profileRows = [
  { id: 'u1', full_name: 'Test User', tradition: 'hindu', unsubscribe_token: 'tok' },
];
// Simulates auth.users, resolved only via the get_recipient_emails RPC.
const emailByUserId: Record<string, string> = { u1: 'user@example.com' };

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table === 'observance_occurrences') {
        // Generic .eq() chain: each call filters the current working set by
        // whatever column/value it's given, so the test can prove
        // publication_status is actually enforced at the query level, not
        // just downstream.
        const builder = (rows: any[]) => ({
          eq: (col: string, val: unknown) => builder(rows.filter(r => r[col] === val)),
          gte: (col: string, val: number) => builder(rows.filter(r => r[col] >= val)),
          lte: (col: string, val: number) => builder(rows.filter(r => r[col] <= val)),
          // The only .or() here is ONLY_MAIN_READING: everything but the Vaishnava labels.
          or: () => builder(rows.filter(r => !/^(vaishnava|gaudiya)/.test(r.variant_key ?? ''))),
          order: async (_col: string) => ({ data: rows, error: null }),
        });
        return { select: () => builder(occurrenceRows) };
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: async () => ({ data: profileRows, error: null }),
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
    rpc: async (fn: string, params: { p_user_ids: string[] }) => {
      if (fn === 'get_recipient_emails') {
        return {
          data: params.p_user_ids.map(id => ({ id, email: emailByUserId[id] ?? null })),
          error: null,
        };
      }
      throw new Error(`unexpected rpc ${fn}`);
    },
  }),
}));

process.env.CRON_SECRET = 'test-secret';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

const { GET } = await import('../route');

function makeRequest() {
  return new Request('https://example.com/api/cron/festival-email', {
    headers: { authorization: 'Bearer test-secret' },
  });
}

// The route computes its own target date as "today + 3 days" at call time
// (there is no way to inject a fixed date), so every test row must match
// that same computation -- a hardcoded far-future date would never match
// and every test would pass for the wrong reason (zero rows from the date
// filter, not from the behavior under test).
function targetDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
}

const REFERENCE = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
const ANOTHER_TOWN = { computed_latitude: 22.5726, computed_longitude: 88.3639, computed_timezone: 'Asia/Kolkata' };

/** Every field the query/filters touch, defaulted to the "should send" case. */
function row(overrides: Partial<{ id: string; date: string; publication_status: string; slug: string; display_name: string; description: string | null; place: typeof REFERENCE }> = {}) {
  return {
    ...(overrides.place ?? REFERENCE),
    calendar_profile: 'legacy-ujjain',
    id: overrides.id ?? `occurrence-${Math.random().toString(36).slice(2)}`,
    date: overrides.date ?? targetDate(),
    publication_status: overrides.publication_status ?? 'published',
    observance_definitions: {
      slug: overrides.slug ?? 'diwali',
      display_name: overrides.display_name ?? 'Diwali',
      description: overrides.description ?? null,
    },
  };
}

beforeEach(() => {
  enqueueShoonayaEmail.mockReset();
  enqueueShoonayaEmail.mockResolvedValue('queued');
  occurrenceRows = [];
});

describe('GET /api/cron/festival-email — withheld filtering', () => {
  it('does not email users about a launch_status: deferred festival with a stray published row', async () => {
    // A real, currently-deferred rule (rules.json, looked up above) that can still have a stray published occurrence row.
    const deferred = requireDeferredRule();
    occurrenceRows = [row({ slug: deferred.slug, display_name: deferred.display_name })];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('does not email users about a manual-seed slug with NO rules.json entry at all', async () => {
    // gudi-padwa-ugadi: a real slug with a live published row (legacy_sync)
    // but zero rules.json rows. filterWithheldJoinedRows alone returns
    // `false` (not withheld) for this shape -- confirmed the gap a first
    // version of this fix missed. Must be blocked by the separate
    // existence check, not the rule-based one.
    occurrenceRows = [row({ slug: 'gudi-padwa-ugadi', display_name: 'Gudi Padwa / Ugadi' })];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('does not email users about a row that is not publication_status: published', async () => {
    // A 'withheld_disputed' row for a slug whose RULE is otherwise fine
    // (diwali) must still never be emailed -- filterWithheldJoinedRows does
    // not check the row's own publication_status.
    occurrenceRows = [row({ publication_status: 'withheld_disputed' })];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('queues users for a real, publishable, published festival', async () => {
    occurrenceRows = [row()];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    expect(body.queued).toBe(1);
    expect(body.failed).toBe(0);
  });

  it('sends one reminder for a festival that is stored for several places', async () => {
    occurrenceRows = [row({ id: 'a', place: ANOTHER_TOWN }), row({ id: 'b' }), row({ id: 'c', place: ANOTHER_TOWN })];

    const res = await GET(makeRequest());

    expect((await res.json()).queued).toBe(1);
    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
  });

  it('does not send another town\u2019s day when the reference calendar has none', async () => {
    occurrenceRows = [row({ place: ANOTHER_TOWN })];

    const res = await GET(makeRequest());

    expect((await res.json()).queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('reports an enqueue failure without claiming delivery', async () => {
    occurrenceRows = [row()];
    enqueueShoonayaEmail.mockRejectedValueOnce(new Error('queue unavailable'));

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(body.failed).toBe(1);
  });

  it('a valid 4th festival is not crowded out by 3 withheld ones sharing its date', async () => {
    // The cap on how many festivals one email run covers must apply AFTER
    // policy filtering, not on the raw query -- otherwise up to 3
    // withheld/unruled rows can occupy the entire result set and a real,
    // publishable 4th festival for the same date never gets considered at
    // all. This is the exact shape a naive `.limit(3)` on the raw query
    // would have hidden.
    const deferred = requireDeferredRule();
    occurrenceRows = [
      row({ slug: 'gudi-padwa-ugadi', display_name: 'Gudi Padwa / Ugadi' }), // no rule
      row({ slug: deferred.slug, display_name: deferred.display_name }), // deferred rule
      row({ slug: 'samvatsari', display_name: 'Samvatsari' }), // no rule
      row({ slug: 'diwali', display_name: 'Diwali' }), // the valid 4th
    ];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    expect(body.queued).toBe(1);
    expect(enqueueShoonayaEmail.mock.calls[0][0].content.subject.toLowerCase()).toContain('diwali');
  });

  it('excludes a candidate profile with no resolvable email (auth.users has none) rather than emailing "undefined"', async () => {
    occurrenceRows = [row()];
    profileRows.push({ id: 'u2', full_name: 'No Email User', tradition: 'hindu', unsubscribe_token: 'tok2' });
    // u2 deliberately absent from emailByUserId -- get_recipient_emails returns null.

    try {
      const res = await GET(makeRequest());
      const body = await res.json();

      expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
      expect(body.queued).toBe(1);
      expect(enqueueShoonayaEmail.mock.calls[0][0].to).toBe('user@example.com');
    } finally {
      profileRows.pop();
    }
  });

  it('uses display_name for the email subject instead of the non-existent name/theme fields', async () => {
    occurrenceRows = [row({ slug: 'diwali', display_name: 'Diwali' })];

    await GET(makeRequest());

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    const call = enqueueShoonayaEmail.mock.calls[0][0].content;
    expect(call.subject).not.toContain('undefined');
    expect(call.subject.toLowerCase()).toContain('diwali');
    expect(enqueueShoonayaEmail.mock.calls[0][0].marketingCategory).toBe('festivals');
    expect(enqueueShoonayaEmail.mock.calls[0][0].idempotencyKey).toContain('occurrence-');
  });
});

describe('GET /api/cron/festival-email — body content', () => {
  it('queues the sourced description and CTA, and no placeholder practice lines', async () => {
    occurrenceRows = [row({ description: 'The festival of lights, celebrating the victory of light over darkness.' })];

    await GET(makeRequest());

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    const { body } = enqueueShoonayaEmail.mock.calls[0][0].content as { body: string };
    expect(body).toBe('The festival of lights, celebrating the victory of light over darkness.\n\nSet your reminder in Shoonaya → https://www.shoonaya.com/panchang');
    expect(body).not.toMatch(/Practice \d related to/);
  });

  it('queues only the CTA when the definition has no description, never filler', async () => {
    occurrenceRows = [row({ description: null })];

    await GET(makeRequest());

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    const { body } = enqueueShoonayaEmail.mock.calls[0][0].content as { body: string };
    expect(body).toBe('Set your reminder in Shoonaya → https://www.shoonaya.com/panchang');
  });
});
