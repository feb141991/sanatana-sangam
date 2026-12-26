/**
 * Reads that take a few upcoming observances without a viewer place. Every place stores its own rows, so another town's
 * date used to sort ahead of the reference calendar's. Each test calls the real route or page.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const state = vi.hoisted(() => {
  process.env.MANDALI_PROMPT_AUTHOR_ID = 'prompt-author';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  process.env.SARVAM_API_KEY = 'test-key';
  return { db: null as any, after: [] as Array<Promise<unknown>> };
});

const client = () => ({
  from: (table: string) => state.db.client.from(table),
  rpc: async () => ({ data: { new_count: 1, was_allowed: true }, error: null }),
  auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
});

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: (task: () => Promise<unknown>) => { state.after.push(task()); },
}));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => client() }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => client() }));
vi.mock('@/lib/supabase-server', () => ({ createServerSupabaseClient: async () => client() }));
vi.mock('@/lib/auth-cache', () => ({
  getAuthUser: async () => ({ id: 'user-1', email: 'seeker@example.com', user_metadata: {} }),
  getSupabaseClient: async () => client(),
}));
vi.mock('@/lib/mandali-prompt-admin', () => ({ createMandaliPromptAdminClient: () => client() }));
vi.mock('@/lib/user-safety', () => ({
  getUserSafetyState: async () => ({}), filterAuthoredItems: (rows: unknown) => rows, filterProfileRows: (rows: unknown) => rows,
}));
vi.mock('@/lib/dharm-veer-db', () => ({ getDharmVeerRoster: async () => [], selectDharmVeerOfTheDayFromRoster: () => null }));
vi.mock('@/app/(main)/home/HomeDashboard', () => ({ default: () => null }));
vi.mock('@/app/(main)/discover/DiscoverClient', () => ({ default: () => null }));
vi.mock('@/lib/api-auth', async (original) => ({
  ...(await original<typeof import('@/lib/api-auth')>()),
  getApiUser: async () => ({ user: { id: 'user-1' }, error: null, supabase: client() }),
}));
vi.mock('@/lib/api-security', () => ({
  asBoundedString: (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null),
  rateLimitByIp: () => null, rejectLargeRequest: () => null,
}));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: vi.fn(), emitError: vi.fn() }));

const REFERENCE = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
const ANOTHER_TOWN = { computed_latitude: 22.5726, computed_longitude: 88.3639, computed_timezone: 'Asia/Kolkata' };

function occurrence(id: string, date: string, slug: string, name: string, place = REFERENCE, extra: Row = {}): Row {
  return {
    id, date, year: Number(date.slice(0, 4)), definition_id: slug, calendar_profile: 'legacy-ujjain', ...place,
    publication_status: 'published', review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed',
    final_date_source: 'calculation_engine_reviewed',
    observance_definitions: { slug, display_name: name, emoji: '🪔', description: '', kind: 'vrat', tradition: 'hindu', route_kind: 'vrat', route_slug: slug, active: true },
    ...extra,
  };
}

// Today is Tuesday 9 March 2027. Another town's purnima and a disputed row sort ahead of the reference calendar.
const ROWS = [
  occurrence('other-town', '2027-03-10', 'purnima-vrat', 'Other-town Purnima', ANOTHER_TOWN),
  occurrence('disputed', '2027-03-10', 'vinayaka-chaturthi', 'Disputed Chaturthi', REFERENCE, { publication_status: 'withheld_disputed' }),
  occurrence('reference', '2027-03-11', 'sankashti-chaturthi', 'Sankashti Chaturthi'),
  occurrence('reference-purnima', '2027-04-08', 'purnima-vrat', 'Purnima Vrat'),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-09T06:00:00Z'));
  state.after = [];
  state.db = makeFakeCalendarDb({ observance_occurrences: ROWS });
});
afterAll(() => { vi.useRealTimers(); });

describe('reads with no viewer place use the reference calendar', () => {
  it('vrat statistics give the reference calendar\u2019s next date', async () => {
    const { GET } = await import('@/app/api/vrat/stats/route');
    const next = async (slug: string) => (await (await GET(new NextRequest(`https://www.shoonaya.com/api/vrat/stats?vrat_id=${slug}`))).json()).next_date;
    expect(await next('purnima-vrat')).toBe('2027-04-08');
    expect(await next('vinayaka-chaturthi')).toBeNull();
  });

  it('the chat\u2019s list of upcoming vrats leaves out other towns and disputed dates', async () => {
    const { POST } = await import('@/app/api/ai/chat/route');
    const response = await POST(new NextRequest('https://www.shoonaya.com/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
      body: JSON.stringify({ message: 'What are the upcoming vrats?' }),
    }));
    const text = await response.text();
    expect(text).toContain('Sankashti Chaturthi');
    expect(text).not.toContain('Other-town Purnima');
    expect(text).not.toContain('Disputed Chaturthi');
  });

  it('the discover page names the reference calendar\u2019s next observance', async () => {
    const { default: Page } = await import('@/app/(main)/discover/mood/page');
    const element = await Page() as any;
    expect(element.props.nextObservance).toMatchObject({ name: 'Sankashti Chaturthi', daysAway: 2 });
  });

  it('the home page lists only the reference calendar', async () => {
    const { default: Page } = await import('@/app/(main)/home/page');
    const element = await Page() as any;
    expect(element.props.festivals.map((festival: { name: string }) => festival.name)).toEqual(['Sankashti Chaturthi']);
  });

  it('a social post is made for the reference calendar\u2019s day, never another town\u2019s', async () => {
    const { selectFestivalCandidate } = await import('@/lib/marketing/social/theme-selector');
    expect(await selectFestivalCandidate(state.db.client, '2027-03-10', null)).toBeNull();
    expect((await selectFestivalCandidate(state.db.client, '2027-03-11', null))?.sourceOccurrenceId).toBe('reference');
  });

  it('the weekly Mandali prompt follows the reference calendar, not another town\u2019s purnima', async () => {
    state.db = makeFakeCalendarDb({
      observance_occurrences: ROWS,
      profiles: [{ id: 'user-1', mandali_id: 'mandali-1' }],
      mandali_prompts: [
        { id: '1', text_en: 'A purnima question', observance_tag: 'purnima', active: true, tradition: null },
        { id: '2', text_en: 'A general question', observance_tag: null, active: true, tradition: null },
      ],
    });
    const { loadMandaliFeedPage } = await import('@/lib/mandali-data-server');
    // The prompt is written after the response; the rest of the feed is not what this test is about.
    await loadMandaliFeedPage('user-1').catch(() => undefined);
    await Promise.all(state.after);
    expect(JSON.stringify(state.db.rows('posts'))).toContain('A general question');
  });
});

describe('a read that takes only a few occurrences chooses a place', () => {
  // Reviewed rows exist only at the reference place, and this route narrows what it read to the viewer's place.
  const ALLOWED = new Set(['app/api/calendar/occurrence/route.ts']);
  const src = join(process.cwd(), 'src');
  const sources = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });

  it('has no limited or single read of the table without a place or an id', () => {
    const offenders: string[] = [];
    for (const path of sources(src)) {
      const file = relative(src, path).split('\\').join('/');
      const text = readFileSync(path, 'utf8');
      for (const match of text.matchAll(/\.from\(\s*['"]observance_occurrences['"]\s*\)/g)) {
        const statement = text.slice(match.index).split(/;\s*\n/)[0];
        const before = text.slice(Math.max(0, match.index - 200), match.index);
        const write = /\.(insert|update|upsert|delete)\(/.test(statement);
        const few = /\.limit\(|\.(maybeSingle|single)\(\)/.test(statement);
        const placed = /where(ReferenceCalendar|CalculationPlace)\(/.test(before) || statement.includes('computed_latitude');
        const oneRow = /\.(eq|in)\(\s*['"]id['"]/.test(statement);
        if (!write && few && !placed && !oneRow && !ALLOWED.has(file)) offenders.push(`${file}:${text.slice(0, match.index).split('\n').length}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
