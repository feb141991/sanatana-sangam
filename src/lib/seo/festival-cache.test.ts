import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Found 2026-12-23: /festivals/guru-purnima stayed on "2026, no date" after a release had made Guru Purnima
 * publishable. The answer had been cached under the release that rightly withheld it, and Next's data cache
 * outlives a deployment.
 */

// Next's data cache as it behaves on Vercel: entries survive a deployment (the modules being loaded again)
// and revalidateTag drops the ones carrying the tag.
const dataCache = vi.hoisted(() => new Map<string, { value: unknown; tags: string[] }>());
vi.mock('next/cache', () => ({
  unstable_cache: (
    load: (...args: unknown[]) => Promise<unknown>,
    keyParts: string[] = [],
    options: { tags?: string[] } = {},
  ) => async (...args: unknown[]) => {
    const key = JSON.stringify([keyParts, args]);
    const hit = dataCache.get(key);
    if (hit) return hit.value;
    const value = await load(...args);
    dataCache.set(key, { value, tags: options.tags ?? [] });
    return value;
  },
  revalidateTag: (tag: string) => {
    for (const [key, entry] of dataCache) if (entry.tags.includes(tag)) dataCache.delete(key);
  },
}));

const db = vi.hoisted(() => ({ occurrences: [] as unknown[] }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'eq', 'gte', 'lte', 'order']) builder[method] = () => builder;
      builder.in = () => (table === 'observance_definitions'
        ? Promise.resolve({ data: [{ id: 'd1', slug: 'guru-purnima', tradition: 'all' }], error: null })
        : builder);
      builder.range = () => Promise.resolve({ data: db.occurrences, error: null });
      return builder;
    },
  }),
}));

const PUBLISHED = {
  definition_id: 'd1',
  date: '2027-07-18',
  publication_status: 'published',
  calendar_profile: 'legacy-ujjain',
  computed_timezone: 'Asia/Kolkata',
  computed_latitude: 23.1765,
  computed_longitude: 75.7885,
  is_primary_variant: true,
  final_date_source: 'calculation_engine',
};

/** Load the pages' modules as a fresh deployment of `release` would; the data cache stays. */
async function deploy(release: string) {
  vi.resetModules();
  vi.stubEnv('VERCEL_GIT_COMMIT_SHA', release);
  const facts = await import('./festival-city-facts');
  const snapshot = await import('@/lib/calendar/public-calendar-snapshot');
  return { facts, snapshot };
}

/** What each of the three cached reads says about Guru Purnima 2027. */
async function answers({ facts }: Awaited<ReturnType<typeof deploy>>) {
  const upcoming = await facts.getUpcomingFestivals(['guru-purnima'], new Date('2026-12-23T12:00:00Z'));
  const city = await facts.getFestivalCityFacts('guru-purnima', 'london', 2027);
  return [
    upcoming['guru-purnima'].date,
    await facts.getCachedPublishedFestivalDate('guru-purnima', 2027),
    city?.festivalDate,
  ];
}

beforeEach(() => {
  dataCache.clear();
  db.occurrences = [];
  vi.unstubAllEnvs();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://database.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-key');
});

describe('the cached festival dates', () => {
  it('are read again by a new release, not answered from the last one', async () => {
    const before = await deploy('release-a');
    expect(await answers(before)).toEqual([null, null, null]);

    db.occurrences = [PUBLISHED];
    expect(await answers(before)).toEqual([null, null, null]); // one release keeps its cached answer

    expect(await answers(await deploy('release-b'))).toEqual(['2027-07-18', '2027-07-18', '2027-07-18']);
  });

  it('are cleared when a write changes a published date', async () => {
    db.occurrences = [PUBLISHED];
    const release = await deploy('release-a');
    expect(await answers(release)).toEqual(['2027-07-18', '2027-07-18', '2027-07-18']);

    db.occurrences = []; // withdrawn
    release.snapshot.invalidatePublicCalendarSnapshot();

    expect(await answers(release)).toEqual([null, null, null]);
  });
});
