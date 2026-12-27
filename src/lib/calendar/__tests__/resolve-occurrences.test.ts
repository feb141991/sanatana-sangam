/**
 * Home's calendar rows for a person's place, and the writer that fills a place.
 *
 * The other traditions' completeness is judged against a manifest (isYearMaterialized): a batch that was never opened
 * leaves nothing to look at, so rows and batches alone cannot show that one is missing. Hindu dates are the generator's
 * (save-hindu-calendar.test.ts); here only that they are handed to it.
 */
import { beforeEach, describe, it, expect, vi } from 'vitest';

const hinduSaver = vi.hoisted(() => ({ isHinduCalendarSaved: vi.fn(), saveHinduCalendar: vi.fn() }));
vi.mock('../save-hindu-calendar', () => hinduSaver);
vi.mock('../hindu-calendar', () => ({ hinduCalendarVersion: () => 'rules-now' }));
const later = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock('next/server', () => ({ after: (work: () => unknown) => { later.push(work); } }));

beforeEach(() => {
  vi.clearAllMocks();
  later.length = 0;
  hinduSaver.isHinduCalendarSaved.mockResolvedValue(true);
});

vi.mock('../engine', () => ({
  calculateObservancesForYear: vi.fn(),
  RULE_ENGINE_VERSION: '2.0.0',
}));

const { calculateObservancesForYear } = await import('../engine') as unknown as {
  calculateObservancesForYear: ReturnType<typeof vi.fn>;
};
const { ensureYearMaterialized, getOrMaterializeOccurrences, isYearMaterialized } = await import('../resolve-occurrences');
const { currentMaterializationProvenance } = await import('../materialisation-batch');

const CURRENT_PROVENANCE = currentMaterializationProvenance('2.0.0');

const nothingStored: any = {
  eq: () => nothingStored, gte: () => nothingStored, lte: () => nothingStored,
  in: () => nothingStored, filter: () => nothingStored, order: () => nothingStored,
  limit: async () => ({ data: [], error: null }),
  range: async () => ({ data: [], error: null }),
};

/**
 * A minimal, in-memory fake covering exactly the tables/methods
 * ensureYearMaterialized and isYearMaterialized use: observance_definitions,
 * tradition_profiles, observance_occurrences (upsert only), and the two
 * materialisation tables (manifest + batches), each keyed by their real
 * unique identity so a re-run behaves like a real upsert would.
 */
function makeSupabase({
  definitions,
  traditionSlugs,
  manifests = [],
  batches = [],
}: {
  definitions: Array<{ id: string; slug: string; display_name: string; kind: string }>;
  traditionSlugs: string[];
  manifests?: any[];
  batches?: any[];
}) {
  const upserted: any[] = [];
  const manifestStore = new Map<string, any>(
    manifests.map((m) => [`${m.year}|${m.calendar_profile}|${m.computed_latitude}|${m.computed_longitude}|${m.computed_timezone}`, { ...m }]),
  );
  const batchStore = new Map<string, any>(
    batches.map((b, i) => [
      b.id ?? `seed-batch-${i}`,
      { id: b.id ?? `seed-batch-${i}`, ...b },
    ]),
  );
  let batchCounter = batchStore.size;

  const manifestKey = (r: any) => `${r.year}|${r.calendar_profile}|${r.computed_latitude}|${r.computed_longitude}|${r.computed_timezone}`;

  return {
    upserted,
    manifestStore,
    batchStore,
    from(table: string) {
      if (table === 'observance_occurrences') {
        return {
          // These cases start from an empty calendar: nothing is stored for the daily writer to keep.
          select: () => nothingStored,
          upsert: async (rows: any[]) => {
            upserted.push(...rows);
            return { error: null };
          },
        };
      }
      if (table === 'observance_definitions') {
        return { select: () => ({ eq: async () => ({ data: definitions, error: null }) }) };
      }
      if (table === 'tradition_profiles') {
        return { select: async () => ({ data: traditionSlugs.map((slug) => ({ slug })), error: null }) };
      }
      if (table === 'observance_materialisation_manifests') {
        return {
          select: () => {
            const filters: Record<string, unknown> = {};
            const chain: any = {
              eq(col: string, val: unknown) {
                filters[col] = val;
                return chain;
              },
              maybeSingle: async () => {
                const key = `${filters.year}|${filters.calendar_profile}|${filters.computed_latitude}|${filters.computed_longitude}|${filters.computed_timezone}`;
                return { data: manifestStore.get(key) ?? null, error: null };
              },
            };
            return chain;
          },
          upsert: async (row: any) => {
            manifestStore.set(manifestKey(row), { ...row });
            return { error: null };
          },
          update: (patch: any) => {
            const filters: Record<string, unknown> = {};
            const chain: any = {
              eq(col: string, val: unknown) {
                filters[col] = val;
                if (Object.keys(filters).length === 5) {
                  const key = `${filters.year}|${filters.calendar_profile}|${filters.computed_latitude}|${filters.computed_longitude}|${filters.computed_timezone}`;
                  const existing = manifestStore.get(key);
                  if (existing) manifestStore.set(key, { ...existing, ...patch });
                  return Promise.resolve({ error: null });
                }
                return chain;
              },
            };
            return chain;
          },
        };
      }
      if (table === 'observance_materialisation_batches') {
        return {
          select: () => {
            const filters: Record<string, unknown> = {};
            const chain: any = {
              eq(col: string, val: unknown) {
                filters[col] = val;
                return chain;
              },
              then: (resolve: (v: { data: any[]; error: null }) => void) => {
                const rows = [...batchStore.values()].filter((b) =>
                  Object.entries(filters).every(([k, v]) => b[k] === v),
                );
                resolve({ data: rows, error: null });
              },
            };
            return chain;
          },
          upsert: (row: any) => ({
            select: () => ({
              single: async () => {
                const identityKey = `${row.definition_id}|${row.year}|${row.calendar_profile}|${row.spiritual_tradition ?? ''}|${row.variant_key ?? ''}|${row.computed_latitude}|${row.computed_longitude}|${row.computed_timezone}`;
                const existing = [...batchStore.entries()].find(([, b]) => `${b.definition_id}|${b.year}|${b.calendar_profile}|${b.spiritual_tradition ?? ''}|${b.variant_key ?? ''}|${b.computed_latitude}|${b.computed_longitude}|${b.computed_timezone}` === identityKey);
                const id = existing?.[0] ?? `batch-${batchCounter++}`;
                batchStore.set(id, { ...row, id });
                return { data: { id }, error: null };
              },
            }),
          }),
          update: (patch: any) => ({
            eq: async (_col: string, id: string) => {
              const existing = batchStore.get(id);
              if (existing) batchStore.set(id, { ...existing, ...patch });
              return { error: null };
            },
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
}

const location = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const mahavir = { id: 'def-mahavir', slug: 'mahavir-jayanti', display_name: 'Mahavir Jayanti', kind: 'major' };
const diwali = { id: 'def-diwali', slug: 'diwali', display_name: 'Diwali', kind: 'major' };
const traditionSlugs = ['smarta', 'gaudiya_iskcon', 'unspecified'];

describe('ensureYearMaterialized — who writes which name', () => {
  const run = () => {
    calculateObservancesForYear.mockReturnValue([
      { slug: 'diwali', date: '2026-11-08', ruleKey: 'diwali::standard' },
      { slug: 'mahavir-jayanti', date: '2026-03-31', ruleKey: 'mahavir-jayanti' },
    ]);
    const supabase = makeSupabase({ definitions: [diwali, mahavir], traditionSlugs });
    return ensureYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location }).then(() => supabase);
  };

  it('writes the other traditions here and leaves every Hindu name to the generator', async () => {
    hinduSaver.isHinduCalendarSaved.mockResolvedValue(false);
    const supabase = await run();
    expect(supabase.upserted.map(row => row.definition_id)).toEqual(['def-mahavir']);
    expect(supabase.upserted[0]).toMatchObject({ final_date_source: 'calculation_engine', spiritual_tradition: null });
    expect(hinduSaver.saveHinduCalendar).toHaveBeenCalledWith(
      expect.objectContaining({ year: 2026, calendarProfile: 'legacy-ujjain', place: location }));
  });

  it('does not work a saved Hindu year out again', async () => {
    await run();
    expect(hinduSaver.saveHinduCalendar).not.toHaveBeenCalled();
  });
});

describe('ensureYearMaterialized — manifest + batch ledger (round-trip)', () => {
  it('opens a batch and records a matching manifest on a successful run', async () => {
    calculateObservancesForYear.mockReturnValue([
      { slug: 'mahavir-jayanti', date: '2026-03-31', ruleKey: 'mahavir-jayanti' },
    ]);
    const supabase = makeSupabase({ definitions: [mahavir], traditionSlugs });

    await ensureYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location });

    const manifest = [...supabase.manifestStore.values()][0];
    expect(manifest.status).toBe('complete');
    expect(manifest.expected_identity_count).toBe(1);
    expect(manifest.engine_version).toBe(CURRENT_PROVENANCE.engineVersion);
    expect(manifest.day_boundary_version).toBe(CURRENT_PROVENANCE.dayBoundaryVersion);

    const batch = [...supabase.batchStore.values()][0];
    expect(batch.status).toBe('complete');
    expect(batch.produced_row_count).toBe(1);
    expect(batch.expected_row_count).toBe(1);
    expect(batch.day_boundary_version).toBe(CURRENT_PROVENANCE.dayBoundaryVersion);
  });

  it('closes the batch and marks the manifest failed when the occurrence write throws', async () => {
    calculateObservancesForYear.mockReturnValue([
      { slug: 'mahavir-jayanti', date: '2026-03-31', ruleKey: 'mahavir-jayanti' },
    ]);
    const supabase = makeSupabase({ definitions: [mahavir], traditionSlugs });
    const originalFrom = supabase.from.bind(supabase);
    (supabase as any).from = (table: string): any => {
      if (table === 'observance_occurrences') {
        return { select: () => nothingStored, upsert: async () => ({ error: { message: 'forced failure' } }) };
      }
      return originalFrom(table);
    };

    await expect(
      ensureYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location }),
    ).rejects.toBeTruthy();

    const manifest = [...supabase.manifestStore.values()][0];
    expect(manifest.status).toBe('failed');
    const batch = [...supabase.batchStore.values()][0];
    expect(batch.status).toBe('failed');
  });

  it('does not recompute when isYearMaterialized already reports complete', async () => {
    // Shared mock across the whole file -- clear the call count accumulated
    // by earlier tests so this assertion reflects only THIS test's call.
    calculateObservancesForYear.mockClear();
    const expectedIdentity = {
      definitionId: 'def-mahavir',
      slug: 'mahavir-jayanti',
      year: 2026,
      calendarProfile: 'legacy-ujjain',
      spiritualTradition: null,
      variantKey: 'legacy-default',
      lat: location.lat,
      lon: location.lon,
      tz: location.tz,
    };
    const { canonicalMaterializationIdentitySetHash } = await import('../materialisation-batch');
    const supabase = makeSupabase({
      definitions: [mahavir],
      traditionSlugs,
      manifests: [{
        year: 2026, calendar_profile: 'legacy-ujjain',
        computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz,
        expected_identity_count: 1,
        expected_identity_hash: canonicalMaterializationIdentitySetHash([expectedIdentity]),
        ...CURRENT_PROVENANCE_COLUMNS(),
        status: 'complete',
      }],
      batches: [{
        definition_id: 'def-mahavir', year: 2026, calendar_profile: 'legacy-ujjain',
        spiritual_tradition: null, variant_key: 'legacy-default',
        computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz,
        status: 'complete', expected_row_count: 1, produced_row_count: 1,
      }],
    });

    await ensureYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location });

    expect(calculateObservancesForYear).not.toHaveBeenCalled();
    expect(supabase.upserted).toHaveLength(0);
  });
});

function CURRENT_PROVENANCE_COLUMNS() {
  return {
    engine_version: CURRENT_PROVENANCE.engineVersion,
    rule_version: CURRENT_PROVENANCE.ruleVersion,
    astronomy_version: CURRENT_PROVENANCE.astronomyVersion,
    day_boundary_version: CURRENT_PROVENANCE.dayBoundaryVersion,
  };
}

function makeOccurrenceReadSupabase(rows: any[]) {
  return {
    from(table: string) {
      if (table !== 'observance_occurrences') throw new Error(`unexpected table ${table}`);
      const filters: Array<(row: any) => boolean> = [];
      const chain: any = {
        select: () => chain,
        gte: (column: string, value: string) => {
          filters.push((row) => String(row[column]) >= value);
          return chain;
        },
        lte: (column: string, value: string) => {
          filters.push((row) => String(row[column]) <= value);
          return chain;
        },
        eq: (column: string, value: unknown) => {
          filters.push((row) => {
            if (column.startsWith('observance_definitions.')) {
              return row.observance_definitions?.[column.split('.')[1]] === value;
            }
            return row[column] === value;
          });
          return chain;
        },
        in: (column: string, values: unknown[]) => {
          filters.push((row) => {
            if (column.startsWith('observance_definitions.')) {
              return values.includes(row.observance_definitions?.[column.split('.')[1]]);
            }
            return values.includes(row[column]);
          });
          return chain;
        },
        order: (column: string) => ({
          limit: async (limit: number) => ({
            data: rows
              .filter((row) => filters.every((filter) => filter(row)))
              .sort((a, b) => String(a[column]).localeCompare(String(b[column])))
              .slice(0, limit),
            error: null,
          }),
        }),
      };
      return chain;
    },
  };
}

function occurrenceRow({
  slug,
  name,
  date,
  profile,
  lat,
  lon,
  tz,
  source = 'legacy_seed',
  review = null,
  verification = null,
  version = 'rules-now',
}: {
  slug: string;
  name: string;
  date: string;
  profile: string;
  lat: number;
  lon: number;
  tz: string;
  source?: string;
  review?: string | null;
  verification?: string | null;
  version?: string;
}) {
  return {
    date,
    occurrence_date: date,
    calendar_profile: profile,
    computed_latitude: lat,
    computed_longitude: lon,
    computed_timezone: tz,
    publication_status: 'published',
    review_status: review,
    verification_status: verification,
    final_date_source: source,
    calculation_version: version,
    observance_definitions: {
      slug,
      display_name: name,
      emoji: null,
      description: null,
      kind: 'vrat',
      tradition: 'hindu',
      route_kind: 'vrat',
      route_slug: slug,
      active: true,
    },
  };
}

describe('getOrMaterializeOccurrences — canonical fallback merge', () => {
  it('keeps canonical sacred days when a sparse exact-location bucket has some rows', async () => {
    const userLocation = { lat: 52, lon: -0.5, tz: 'Europe/London' };
    const supabase = makeOccurrenceReadSupabase([
      occurrenceRow({
        slug: 'pradosh-vrat',
        name: 'Pradosh Vrat',
        date: '2026-09-08',
        profile: 'north_indian_purnimanta',
        ...userLocation,
      }),
      occurrenceRow({
        slug: 'aja-ekadashi',
        name: 'Aja Ekadashi',
        date: '2026-09-07',
        profile: 'legacy-ujjain',
        lat: 23.1765,
        lon: 75.7885,
        tz: 'Asia/Kolkata',
        source: 'calculation_engine_reviewed',
        review: 'reviewed',
        verification: 'verified',
      }),
      occurrenceRow({
        slug: 'pradosh-vrat',
        name: 'Pradosh Vrat',
        date: '2026-09-09',
        profile: 'legacy-ujjain',
        lat: 23.1765,
        lon: 75.7885,
        tz: 'Asia/Kolkata',
        source: 'calculation_engine_reviewed',
        review: 'reviewed',
        verification: 'verified',
      }),
    ]);

    const result = await getOrMaterializeOccurrences({
      supabase,
      fromDate: '2026-09-07',
      toDate: '2026-09-14',
      tradition: 'hindu',
      calendarScope: 'all_observances',
      calendarProfile: 'north_indian_purnimanta',
      location: userLocation,
    });

    expect(result.materializationPending).toBe(false);
    expect(result.rows.map((row) => `${row.observance_definitions.slug}:${row.date}`)).toEqual([
      'aja-ekadashi:2026-09-07',
      // The viewer's own place has its own Pradosh day, so the reference calendar's is not used.
      'pradosh-vrat:2026-09-08',
    ]);
  });
});

describe('getOrMaterializeOccurrences — only the viewer\u2019s place and the reference calendar', () => {
  const reference = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const kolkata = { lat: 22.5726, lon: 88.3639, tz: 'Asia/Kolkata' };
  const london = { lat: 51.5, lon: -0.12, tz: 'Europe/London' };
  const reviewed = { source: 'calculation_engine_reviewed', review: 'reviewed', verification: 'verified' };
  const shown = async (rows: any[], viewer: typeof reference) => {
    const result = await getOrMaterializeOccurrences({
      supabase: makeOccurrenceReadSupabase(rows), fromDate: '2026-12-24', toDate: '2027-03-23',
      tradition: 'hindu', calendarScope: 'all_observances', calendarProfile: 'legacy-ujjain', location: viewer,
    });
    return result.rows.map((row) => `${row.observance_definitions.slug}:${row.date}`);
  };

  it('never shows a third town\u2019s date', async () => {
    const rows = [
      occurrenceRow({ slug: 'purnima-vrat', name: 'Purnima', date: '2026-12-24', profile: 'legacy-ujjain', ...kolkata }),
      occurrenceRow({ slug: 'sankashti-chaturthi', name: 'Sankashti', date: '2026-12-26', profile: 'legacy-ujjain', ...reference, ...reviewed }),
      occurrenceRow({ slug: 'pradosh-vrat', name: 'Pradosh', date: '2027-01-05', profile: 'legacy-ujjain', ...london }),
    ];
    expect(await shown(rows, london)).toEqual(['sankashti-chaturthi:2026-12-26', 'pradosh-vrat:2027-01-05']);
  });

  it('keeps the viewer\u2019s date today over a reviewed reference date next month', async () => {
    const rows = [
      occurrenceRow({ slug: 'purnima-vrat', name: 'Purnima', date: '2026-12-24', profile: 'legacy-ujjain', ...kolkata }),
      occurrenceRow({ slug: 'purnima-vrat', name: 'Purnima', date: '2027-01-22', profile: 'legacy-ujjain', ...reference, ...reviewed }),
    ];
    expect(await shown(rows, kolkata)).toEqual(['purnima-vrat:2026-12-24']);
  });
});

describe('getOrMaterializeOccurrences — a place whose Hindu dates come from older rules', () => {
  const london = { lat: 51.5, lon: -0.12, tz: 'Europe/London' };
  const open = async (version: string) => {
    const rows = [occurrenceRow({ slug: 'pradosh-vrat', name: 'Pradosh', date: '2027-01-05', profile: 'legacy-ujjain', ...london, version })];
    const reader = makeOccurrenceReadSupabase(rows);
    const ledger = makeSupabase({ definitions: [], traditionSlugs });
    const supabase = { from: (table: string) => (table === 'observance_occurrences' ? reader : ledger).from(table) };
    return getOrMaterializeOccurrences({
      supabase, fromDate: '2027-01-01', toDate: '2027-01-30', tradition: 'hindu', calendarScope: 'all_observances',
      calendarProfile: 'legacy-ujjain', location: london,
    });
  };

  it('shows them at once and has the year worked out again afterwards', async () => {
    const result = await open('rules-before');
    expect(result.rows).toHaveLength(1);
    expect(result.materializationPending).toBe(false);
    expect(later).toHaveLength(1);
  });

  it('asks for nothing when they are up to date', async () => {
    await open('rules-now');
    expect(later).toHaveLength(0);
    expect(hinduSaver.isHinduCalendarSaved).not.toHaveBeenCalled();
  });
});

describe('isYearMaterialized — completeness against the manifest, not batch existence alone', () => {
  const baseManifest = {
    year: 2026, calendar_profile: 'legacy-ujjain',
    computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz,
    status: 'complete',
    ...CURRENT_PROVENANCE_COLUMNS(),
  };

  it('reports false when no manifest exists at all', async () => {
    const supabase = makeSupabase({ definitions: [], traditionSlugs });
    expect(await isYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location })).toBe(false);
  });

  it('reports false — a batch is missing entirely despite the manifest expecting it (the case a batch-only design could not detect)', async () => {
    const { canonicalMaterializationIdentitySetHash } = await import('../materialisation-batch');
    const identityA = { definitionId: 'def-a', slug: 'a', year: 2026, calendarProfile: 'legacy-ujjain', spiritualTradition: null, variantKey: null, lat: location.lat, lon: location.lon, tz: location.tz };
    const identityB = { definitionId: 'def-b', slug: 'b', year: 2026, calendarProfile: 'legacy-ujjain', spiritualTradition: null, variantKey: null, lat: location.lat, lon: location.lon, tz: location.tz };
    const supabase = makeSupabase({
      definitions: [], traditionSlugs,
      manifests: [{ ...baseManifest, expected_identity_count: 2, expected_identity_hash: canonicalMaterializationIdentitySetHash([identityA, identityB]) }],
      // Only ONE of the two expected identities has a batch row -- the other was never opened.
      batches: [{ definition_id: 'def-a', year: 2026, calendar_profile: 'legacy-ujjain', spiritual_tradition: null, variant_key: null, computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz, status: 'complete' }],
    });
    expect(await isYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location })).toBe(false);
  });

  it('reports false when the manifest was recorded under a stale provenance version (tested for each of the four fields)', async () => {
    for (const field of ['engine_version', 'rule_version', 'astronomy_version', 'day_boundary_version'] as const) {
      const supabase = makeSupabase({
        definitions: [], traditionSlugs,
        manifests: [{ ...baseManifest, expected_identity_count: 0, expected_identity_hash: 'irrelevant-for-this-check', [field]: 'stale-version' }],
        batches: [],
      });
      expect(await isYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location })).toBe(false);
    }
  });

  it('reports false when the count matches but the identity hash does not (a rule change swapped one identity for another, count unchanged)', async () => {
    const { canonicalMaterializationIdentitySetHash } = await import('../materialisation-batch');
    const identityA = { definitionId: 'def-a', slug: 'a', year: 2026, calendarProfile: 'legacy-ujjain', spiritualTradition: null, variantKey: null, lat: location.lat, lon: location.lon, tz: location.tz };
    const identityC = { definitionId: 'def-c', slug: 'c', year: 2026, calendarProfile: 'legacy-ujjain', spiritualTradition: null, variantKey: null, lat: location.lat, lon: location.lon, tz: location.tz };
    const supabase = makeSupabase({
      definitions: [], traditionSlugs,
      // Manifest recorded expecting identity A, but the live complete batch is for a DIFFERENT identity, C -- same count (1).
      manifests: [{ ...baseManifest, expected_identity_count: 1, expected_identity_hash: canonicalMaterializationIdentitySetHash([identityA]) }],
      batches: [{ definition_id: identityC.definitionId, year: 2026, calendar_profile: 'legacy-ujjain', spiritual_tradition: null, variant_key: null, computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz, status: 'complete' }],
    });
    expect(await isYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location })).toBe(false);
  });

  it('reports true when the manifest is complete, provenance matches, and the live complete-batch set matches both count and hash', async () => {
    const { canonicalMaterializationIdentitySetHash } = await import('../materialisation-batch');
    const identityA = { definitionId: 'def-a', slug: 'a', year: 2026, calendarProfile: 'legacy-ujjain', spiritualTradition: null, variantKey: null, lat: location.lat, lon: location.lon, tz: location.tz };
    const supabase = makeSupabase({
      definitions: [], traditionSlugs,
      manifests: [{ ...baseManifest, expected_identity_count: 1, expected_identity_hash: canonicalMaterializationIdentitySetHash([identityA]) }],
      batches: [{ definition_id: identityA.definitionId, year: 2026, calendar_profile: 'legacy-ujjain', spiritual_tradition: null, variant_key: null, computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz, status: 'complete' }],
    });
    expect(await isYearMaterialized({ supabase, year: 2026, calendarProfile: 'legacy-ujjain', location })).toBe(true);
  });
});
