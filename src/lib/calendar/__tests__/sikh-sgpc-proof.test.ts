/**
 * Dates SGPC prints must not be hidden by our own read gates.
 *
 * Origin 2026-12-24: the on-demand writer saved Sikh rows with no source_provenance, the daily writer never added it to
 * a row whose date had not moved, and the read gate still held back Guru Ravidas Jayanti 20 February 2027 as disputed
 * although the founder had ruled that a printed SGPC date wins (2026-11-25).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));
// Hindu dates have their own writer, which these cases are not about.
vi.mock('../save-hindu-calendar', () => ({ isHinduCalendarSaved: async () => true, saveHinduCalendar: async () => {} }));
vi.mock('../engine', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  calculateObservancesForYear: vi.fn(),
  RULE_ENGINE_VERSION: '2.0.0',
}));

const promptAdmin = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/mandali-prompt-admin', () => ({ createMandaliPromptAdminClient: () => promptAdmin.client }));
vi.hoisted(() => { process.env.MANDALI_PROMPT_AUTHOR_ID = 'author-1'; });

const { calculateObservancesForYear } = await import('../engine') as unknown as {
  calculateObservancesForYear: ReturnType<typeof vi.fn>;
};
const { ensureYearMaterialized } = await import('../resolve-occurrences');
const { commitOccurrencesWithBatches, batchIdentityKey } = await import('../materialize');
const { filterFinalCalendarOccurrences, sgpcProofToAdd } = await import('../regional-calendar-provenance');
const { filterWithheldJoinedRows, isWithheldOccurrence } = await import('../withheld');

const PROOF = { provenance: 'sgpc_edition', edition: 558 };
const ravidas = { id: 'def-ravidas', slug: 'guru-ravidas-jayanti', display_name: 'Guru Ravidas Jayanti', kind: 'major' };
const ramDas = { id: 'def-ram-das', slug: 'guru-ram-das-gurpurab', display_name: 'Guru Ram Das Gurpurab', kind: 'major' };
const mahavir = { id: 'def-mahavir', slug: 'mahavir-jayanti', display_name: 'Mahavir Jayanti', kind: 'major' };

/** Stored rows plus just enough of the client for both writers. Upserts merge on the identity, as Postgres would. */
function makeDb(definitions: Array<Record<string, string>>, seed: any[] = []) {
  const rows: any[] = seed.map(row => ({ ...row }));
  let nextId = 0;
  const identity = (r: any) => [r.definition_id, r.year, r.calendar_profile, r.occurrence_date, r.variant_key, r.computed_latitude, r.computed_longitude, r.computed_timezone].join('|');
  const occurrences = {
    upsert: async (incoming: any[]) => {
      for (const row of incoming) {
        const existing = rows.find(r => identity(r) === identity(row));
        if (existing) Object.assign(existing, row);
        else rows.push({ id: `row-${nextId++}`, source_provenance: {}, locked_for_regeneration: false, manual_date_override: null, ...row });
      }
      return { error: null };
    },
    select: () => {
      const tests: Array<(r: any) => boolean> = [];
      const chain: any = {
        eq: (col: string, value: unknown) => { tests.push(r => r[col] === value); return chain; },
        in: (col: string, values: unknown[]) => { tests.push(r => values.includes(r[col])); return chain; },
        // The read of the main calendar's holds; these cases store nothing in the main calendar.
        gte: () => chain, lte: () => chain, filter: () => chain, order: () => chain,
        range: async () => ({ data: [], error: null }),
        then: (resolve: any) => resolve({ data: rows.filter(r => tests.every(t => t(r))).map(r => ({ ...r })), error: null }),
      };
      return chain;
    },
    update: (patch: any) => ({
      eq: async (col: string, value: unknown) => {
        for (const row of rows.filter(r => r[col] === value)) Object.assign(row, patch);
        return { error: null };
      },
    }),
  };
  const anyChain: any = {
    eq: () => anyChain,
    maybeSingle: async () => ({ data: null, error: null }),
    single: async () => ({ data: { id: 'batch-1' }, error: null }),
    then: (resolve: any) => resolve({ data: [], error: null }),
  };
  return {
    rows,
    from(table: string) {
      if (table === 'observance_occurrences') return occurrences;
      if (table === 'observance_definitions') return { select: () => ({ eq: async () => ({ data: definitions, error: null }) }) };
      if (table === 'tradition_profiles') return { select: async () => ({ data: [], error: null }) };
      return { select: () => anyChain, upsert: () => ({ select: () => anyChain, then: anyChain.then }), update: () => anyChain };
    },
  };
}

const location = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const materialise = (db: ReturnType<typeof makeDb>, year: number) =>
  ensureYearMaterialized({ supabase: db as any, year, calendarProfile: 'north_indian_purnimanta', location });
const shown = (row: any, definition: { slug: string }) => filterFinalCalendarOccurrences([
  { ...row, observance_definitions: { slug: definition.slug, tradition: definition === mahavir ? 'jain' : 'sikh' } },
]).length === 1;

describe('sgpcProofToAdd', () => {
  it('adds proof only to a printed date, keeps other keys, and never rewrites existing proof', () => {
    expect(sgpcProofToAdd(ramDas.slug, '2026-10-27', { source_name: 'x' })).toEqual({ source_name: 'x', calendar_provenance: PROOF });
    expect(sgpcProofToAdd(ramDas.slug, '2026-10-09', {})).toBeNull();
    expect(sgpcProofToAdd(ramDas.slug, '2026-10-27', { calendar_provenance: { provenance: 'other' } })).toBeNull();
    expect(sgpcProofToAdd(mahavir.slug, '2026-03-31', {})).toBeNull();
  });
});

describe('on-demand writer', () => {
  it('saves a printed Sikh date so that the read check shows it', async () => {
    calculateObservancesForYear.mockReturnValue([
      { slug: ramDas.slug, date: '2026-10-27', ruleKey: ramDas.slug },
      { slug: mahavir.slug, date: '2026-03-31', ruleKey: mahavir.slug },
    ]);
    const db = makeDb([ramDas, mahavir]);
    await materialise(db, 2026);
    const sikh = db.rows.find(r => r.definition_id === ramDas.id);
    expect(sikh.source_provenance).toEqual({ calendar_provenance: PROOF });
    expect(shown(sikh, ramDas)).toBe(true);
    expect(db.rows.find(r => r.definition_id === mahavir.id).source_provenance).toEqual({});
  });

  it('keeps what a stored row carries, and leaves locked and overridden rows alone', async () => {
    const stored = (extra: Record<string, unknown>) => ({
      id: 'seed', definition_id: ramDas.id, year: 2026, date: '2026-10-27', occurrence_date: '2026-10-27',
      calendar_profile: 'north_indian_purnimanta', variant_key: 'legacy-default', computed_latitude: location.lat,
      computed_longitude: location.lon, computed_timezone: location.tz, source_provenance: { source_name: 'reviewed' },
      locked_for_regeneration: false, manual_date_override: null, ...extra,
    });
    calculateObservancesForYear.mockReturnValue([{ slug: ramDas.slug, date: '2026-10-27', ruleKey: ramDas.slug }]);

    const open = makeDb([ramDas], [stored({})]);
    await materialise(open, 2026);
    expect(open.rows[0].source_provenance).toEqual({ source_name: 'reviewed', calendar_provenance: PROOF });

    for (const guard of [{ locked_for_regeneration: true }, { manual_date_override: '2026-10-28' }]) {
      const db = makeDb([ramDas], [stored(guard)]);
      await materialise(db, 2026);
      expect(db.rows[0].source_provenance).toEqual({ source_name: 'reviewed' });
    }
  });
});

describe('daily writer', () => {
  it('adds the proof to a row whose date did not move', async () => {
    const identity = {
      definition_id: ramDas.id, year: 2026, calendar_profile: 'legacy-ujjain', spiritual_tradition: null,
      variant_key: 'legacy-default', computed_latitude: location.lat, computed_longitude: location.lon, computed_timezone: location.tz,
    };
    const identityKey = batchIdentityKey(identity);
    const db = makeDb([ramDas], [{ id: 'kept', ...identity, date: '2026-10-27', source_provenance: {} }]);
    await commitOccurrencesWithBatches(db as any, {
      toInsert: [],
      toUpdate: [],
      toStamp: [{ id: 'kept', slug: ramDas.slug, anchor: '2026-10-27', date: '2026-10-27', identityKey }],
      expectedByIdentity: new Map([[identityKey, 1]]),
      identityMeta: new Map([[identityKey, { ...identity, __slug: ramDas.slug }]]),
      versions: { engine: '2.0.0', rule: '1', dayBoundary: '1' },
    });
    expect(db.rows[0].source_provenance).toEqual({ calendar_provenance: PROOF });
  });
});

describe('read gate: a printed SGPC date wins over a disputed year', () => {
  const row = (date: string, source_provenance: unknown) => ({
    date, publication_status: 'published', source_provenance,
    observance_definitions: { slug: ravidas.slug, tradition: 'sikh' },
  });

  it('shows the printed 20 February 2027', () => {
    expect(filterWithheldJoinedRows([row('2027-02-20', { calendar_provenance: PROOF })])).toHaveLength(1);
  });

  it('lifts only the disputed year: a deferred rule stays held even with a printed date', () => {
    const rule = { slug: ravidas.slug, disputed_years: [2027] };
    const held = (extra: Record<string, unknown>, printed: boolean) => isWithheldOccurrence(
      ravidas.slug, '2027-02-20', null, null, [{ ...rule, ...extra }] as any, undefined, printed,
    );
    expect(held({}, false)).toBe(true);
    expect(held({}, true)).toBe(false);
    expect(held({ launch_status: 'deferred' }, true)).toBe(true);
  });

  it('still holds back an unproven date and a date SGPC does not print', () => {
    expect(filterWithheldJoinedRows([row('2027-02-20', {})])).toHaveLength(0);
    expect(filterWithheldJoinedRows([row('2027-01-22', { calendar_provenance: PROOF })])).toHaveLength(0);
  });
});

describe('weekly Mandali prompt', () => {
  const chosenPrompt = async (source_provenance: unknown) => {
    const { getMandaliPromptDate } = await import('@/lib/mandali-prompts');
    const saved: any[] = [];
    const list = (data: unknown) => {
      const chain: any = new Proxy({}, {
        get: (_target, key) => key === 'then'
          ? (resolve: any) => resolve({ data, error: null })
          : key === 'maybeSingle' ? async () => ({ data: null, error: null })
          : key === 'single' ? async () => ({ data: { id: 'post-1' }, error: null })
          : () => chain,
      });
      return chain;
    };
    promptAdmin.client = {
      from(table: string) {
        if (table === 'observance_occurrences') {
          return list([{ date: getMandaliPromptDate(), manual_date_override: null, source_provenance,
            observance_definitions: { slug: 'baisakhi', kind: 'major', display_name: 'Baisakhi', tradition: 'sikh' } }]);
        }
        if (table === 'mandali_prompts') {
          return list([{ id: 'plain', text_en: 'Plain', observance_tag: null }, { id: 'baisakhi', text_en: 'Baisakhi', observance_tag: 'baisakhi' }]);
        }
        const chain = list(null);
        return new Proxy({}, { get: (_t, key) => key === 'upsert' ? async (post: any) => { saved.push(post); return { error: null }; } : chain[key] });
      },
    };
    const { ensureTodaysMandaliPrompt } = await import('@/lib/mandali-data-server');
    await ensureTodaysMandaliPrompt('mandali-1');
    return saved[0]?.mandali_prompt_id;
  };

  it('does not tag the prompt from a Sikh row without proof', async () => {
    expect(await chosenPrompt({})).toBe('plain');
  });
});
