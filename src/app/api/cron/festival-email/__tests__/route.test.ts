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
import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { makeFakeCalendarDb, type Row } from '@/lib/calendar/__tests__/fake-calendar-db';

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
let failTowns = false;
const incomplete = new Set<string>();
vi.mock('@/lib/calendar/observance-series-eligibility', () => ({ fetchIncompleteSeriesOccurrenceIds: async () => incomplete }));

// The place columns are where the member lives; Kolkata is the town of a member with an Indian time zone and no city.
const member = (id: string, extra: Row = {}): Row => ({
  id, full_name: 'Test User', tradition: 'hindu', sampradaya: null, unsubscribe_token: 'tok', email_festivals: true,
  calendar_profile: null, latitude: 22.5726, longitude: 88.3639, timezone: 'Asia/Kolkata', ...extra,
});
// profiles carries no email column -- only fields that actually exist there.
let profileRows: Row[] = [];
// Simulates auth.users, resolved only via the get_recipient_emails RPC.
const emailByUserId: Record<string, string> = { u1: 'user@example.com', abroad: 'abroad@example.com', vaishnava: 'v@example.com' };

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    const db = makeFakeCalendarDb({
      observance_occurrences: occurrenceRows,
      profiles: profileRows,
      tradition_profiles: [
        { slug: 'unspecified', ekadashi_method: 'smarta', janmashtami_method: 'smarta_nishita' },
        { slug: 'vaishnava', ekadashi_method: 'vaishnava_suddha', janmashtami_method: 'vaishnava_rohini' },
      ],
    });
    return {
      from: (table: string) => {
        const query = db.client.from(table);
        if (failTowns && table === 'observance_occurrences') query.then = (resolve: any) => resolve({ data: null, error: { message: 'timeout' } });
        if (table === 'profiles') {
          // Like the real database, a column that was not asked for is not there.
          query.select = (columns: string) => {
            const asked = columns.split(',').map(column => column.trim());
            const run = query.then;
            query.then = (resolve: any, reject: any) => run((result: any) => resolve({
              ...result, data: result.data.map((r: Row) => Object.fromEntries(asked.map(column => [column, r[column]]))),
            }), reject);
            return query;
          };
        }
        return query;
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
    };
  },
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

const NOW = '2027-01-10T07:00:00Z';
const targetDate = () => '2027-01-13';

const REFERENCE = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
/** Where 22.5726, 88.3639 is stored: rounded to half a degree. */
const TOWN = { computed_latitude: 22.5, computed_longitude: 88.5, computed_timezone: 'Asia/Kolkata' };
const LOS_ANGELES = { computed_latitude: 34, computed_longitude: -118, computed_timezone: 'America/Los_Angeles' };
const inLosAngeles = { latitude: 34.05, longitude: -118.24, timezone: 'America/Los_Angeles' };

/** Every field the query/filters touch, defaulted to the "should send" case at one place. */
function rowAt(place: Row, overrides: Row = {}): Row {
  const { slug = 'diwali', display_name = 'Diwali', description = null, kind = 'major', tradition, ...columns } = overrides;
  return {
    id: `occurrence-${Math.random().toString(36).slice(2)}`,
    date: targetDate(), occurrence_date: targetDate(), year: 2027, definition_id: slug, calendar_profile: 'legacy-ujjain',
    variant_key: 'standard', manual_date_override: null, publication_status: 'published', review_status: 'reviewed',
    verification_status: 'verified', audit_status: 'completed', final_date_source: 'calculation_engine_reviewed',
    ...place, ...columns,
    observance_definitions: { slug, display_name, description, emoji: null, kind, tradition: tradition ?? 'hindu', active: true },
  };
}
/** The same day in the reference calendar, which decides what may be sent, and in u1's town. */
const row = (overrides: Row = {}): Row[] => [
  rowAt(REFERENCE, overrides),
  rowAt(TOWN, overrides),
];
const sent = () => enqueueShoonayaEmail.mock.calls.map(([mail]) => `${mail.recipientUserId} ${mail.idempotencyKey.split(':')[2]}`).sort();

beforeEach(() => {
  enqueueShoonayaEmail.mockReset();
  enqueueShoonayaEmail.mockResolvedValue('queued');
  occurrenceRows = [];
  profileRows = [member('u1')];
  failTowns = false;
  incomplete.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); });

describe('GET /api/cron/festival-email — withheld filtering', () => {
  it('does not email users about a launch_status: deferred festival with a stray published row', async () => {
    // A real, currently-deferred rule (rules.json, looked up above) that can still have a stray published occurrence row.
    const deferred = requireDeferredRule();
    occurrenceRows = row({ slug: deferred.slug, display_name: deferred.display_name });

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
    occurrenceRows = row({ slug: 'gudi-padwa-ugadi', display_name: 'Gudi Padwa / Ugadi' });

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('does not email users about a row that is not publication_status: published', async () => {
    // A 'withheld_disputed' row for a slug whose RULE is otherwise fine
    // (diwali) must still never be emailed -- filterWithheldJoinedRows does
    // not check the row's own publication_status.
    occurrenceRows = row({ publication_status: 'withheld_disputed' });

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(body.queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('queues users for a real, publishable, published festival', async () => {
    occurrenceRows = row();

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    expect(body.queued).toBe(1);
    expect(body.failed).toBe(0);
  });

  it('sends one reminder for a festival that is stored for several places', async () => {
    occurrenceRows = [...row(), rowAt(LOS_ANGELES), rowAt({ ...TOWN, computed_latitude: 30 })];

    const res = await GET(makeRequest());

    expect((await res.json()).queued).toBe(1);
    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
  });

  it('does not send another town\u2019s day when the reference calendar has none', async () => {
    occurrenceRows = [rowAt(TOWN)];

    const res = await GET(makeRequest());

    expect((await res.json()).queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('reports an enqueue failure without claiming delivery', async () => {
    occurrenceRows = row();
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
      ...row({ slug: 'gudi-padwa-ugadi', display_name: 'Gudi Padwa / Ugadi' }), // no rule
      ...row({ slug: deferred.slug, display_name: deferred.display_name }), // deferred rule
      ...row({ slug: 'samvatsari', display_name: 'Samvatsari' }), // no rule
      ...row({ slug: 'diwali', display_name: 'Diwali' }), // the valid 4th
    ];

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    expect(body.queued).toBe(1);
    expect(enqueueShoonayaEmail.mock.calls[0][0].content.subject.toLowerCase()).toContain('diwali');
  });

  it('excludes a candidate profile with no resolvable email (auth.users has none) rather than emailing "undefined"', async () => {
    occurrenceRows = row();
    profileRows.push(member('u2'));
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

  it('writes only to members who opted in to festival e-mail', async () => {
    occurrenceRows = row();
    profileRows = [member('u1', { email_festivals: false })];
    expect((await (await GET(makeRequest())).json()).queued).toBe(0);
    expect(enqueueShoonayaEmail).not.toHaveBeenCalled();
  });

  it('uses display_name for the email subject instead of the non-existent name/theme fields', async () => {
    occurrenceRows = row({ slug: 'diwali', display_name: 'Diwali' });

    await GET(makeRequest());

    expect(enqueueShoonayaEmail).toHaveBeenCalledTimes(1);
    const call = enqueueShoonayaEmail.mock.calls[0][0].content;
    expect(call.subject).not.toContain('undefined');
    expect(call.subject.toLowerCase()).toContain('diwali');
    expect(enqueueShoonayaEmail.mock.calls[0][0].marketingCategory).toBe('festivals');
    expect(enqueueShoonayaEmail.mock.calls[0][0].idempotencyKey).toContain('occurrence-');
  });
});

describe('GET /api/cron/festival-email — what the e-mail says', () => {
  const content = () => enqueueShoonayaEmail.mock.calls[0][0].content as Record<string, string>;

  it('names the day in the subject, gives the sourced description and links to the page about it', async () => {
    occurrenceRows = row({ description: 'The festival of lights, celebrating the victory of light over darkness.' });

    await GET(makeRequest());

    expect(content()).toMatchObject({
      subject: 'Diwali is on Wednesday 13 January',
      title: 'Diwali is on Wednesday 13 January',
      body: 'The festival of lights, celebrating the victory of light over darkness.',
      ctaText: 'See the day',
      ctaUrl: 'https://www.shoonaya.com/festival/diwali',
    });
    expect(`${content().subject} ${content().body}`).not.toMatch(/in 3 days|https?:|Practice \d/);
  });

  it('adds no filler when the definition has no description', async () => {
    occurrenceRows = row({ description: null });

    await GET(makeRequest());

    expect(content().body).toBe('Open Shoonaya to see the day.');
  });

  it('opens Panchang for a day that has no page of its own', async () => {
    occurrenceRows = row({ slug: 'shani-jayanti', display_name: 'Shani Jayanti' });

    await GET(makeRequest());

    expect(content()).toMatchObject({ ctaText: 'Open Panchang', ctaUrl: 'https://www.shoonaya.com/panchang' });
  });
});

describe('GET /api/cron/festival-email — the member\u2019s own tradition', () => {
  const rows = [
    ...row({ slug: 'diwali', display_name: 'Diwali' }),
    ...row({ slug: 'holi', display_name: 'Holi' }),
    ...row({ slug: 'maha-shivaratri', display_name: 'Maha Shivaratri' }),
    ...row({ slug: 'vasant-panchami', display_name: 'Kept by all', tradition: 'all' }),
  ];

  it.each([
    ['sikh', ['Kept by all is on Wednesday 13 January']],
    ['jain', ['Kept by all is on Wednesday 13 January']],
    ['hindu', 3],
    [null, 3],
  ])('tells a %s member only their own days and the days kept by all', async (tradition, expected) => {
    profileRows = [member('u1', { tradition })];
    occurrenceRows = rows;

    await GET(makeRequest());

    const subjects = enqueueShoonayaEmail.mock.calls.map(([mail]) => mail.content.subject);
    if (typeof expected === 'number') expect(subjects).toHaveLength(expected);
    else expect(subjects).toEqual(expected);
  });
});

describe('GET /api/cron/festival-email — the day of the member\u2019s own town', () => {
  it('writes to each member three days before their own town\u2019s day', async () => {
    profileRows = [member('u1'), member('abroad', inLosAngeles)];
    // 07:00 UTC on the 10th is still the 9th in Los Angeles: three days ahead is the 12th there, the 13th in India.
    occurrenceRows = [rowAt(REFERENCE), rowAt(TOWN, { id: 'india' }), rowAt(LOS_ANGELES, { id: 'la', date: '2027-01-12' })];
    await GET(makeRequest());
    expect(sent()).toEqual(['abroad la', 'u1 india']);
  });

  it('counts the three days on the member\u2019s own date, not on the date in UTC', async () => {
    profileRows = [member('abroad', inLosAngeles)];
    occurrenceRows = [rowAt(REFERENCE), rowAt(LOS_ANGELES, { id: 'la' })];
    await GET(makeRequest());
    expect(sent()).toEqual([]);
    vi.setSystemTime(new Date('2027-01-11T07:00:00Z'));
    await GET(makeRequest());
    expect(sent()).toEqual(['abroad la']);
  });

  it('writes nothing about a day nobody approved, whose series is incomplete, or that the town does not have', async () => {
    const reference = rowAt(REFERENCE, { id: 'ref' });
    for (const rows of [row({ review_status: null }), [reference, rowAt(TOWN, { slug: 'holi' })], [reference]]) {
      occurrenceRows = rows;
      expect((await (await GET(makeRequest())).json()).queued).toBe(0);
    }
    occurrenceRows = [reference, rowAt(TOWN)];
    incomplete.add('ref');
    expect((await (await GET(makeRequest())).json()).queued).toBe(0);
  });

  it('gives a Vaishnava their own day only', async () => {
    profileRows = [member('u1'), member('vaishnava', { sampradaya: 'vaishnava' })];
    const smarta = { slug: 'krishna-janmashtami', variant_key: 'smarta' };
    const vaishnava = { slug: 'krishna-janmashtami', variant_key: 'vaishnava', date: '2027-01-14' };
    occurrenceRows = [rowAt(REFERENCE, smarta), rowAt(REFERENCE, vaishnava), rowAt(TOWN, { ...smarta, id: 's' }), rowAt(TOWN, { ...vaishnava, id: 'v' })];
    await GET(makeRequest());
    vi.setSystemTime(new Date('2027-01-11T07:00:00Z'));
    await GET(makeRequest());
    expect(sent()).toEqual(['u1 s', 'vaishnava v']);
  });

  it('writes at most three e-mails to one member in a run', async () => {
    occurrenceRows = ['diwali', 'holi', 'maha-shivaratri', 'vasant-panchami'].flatMap(slug => row({ slug, display_name: slug }));
    expect((await (await GET(makeRequest())).json()).queued).toBe(3);
  });

  it('stops with an error when the calendar cannot be read, and never takes that for "no festivals"', async () => {
    occurrenceRows = row();
    failTowns = true;
    expect((await GET(makeRequest())).status).toBe(500);
  });
});
