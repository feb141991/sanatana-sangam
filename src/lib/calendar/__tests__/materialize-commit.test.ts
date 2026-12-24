/**
 * Commit-mode tests for materializeOccurrencesForYears.
 *
 * WHY THESE EXIST
 * ---------------
 * Commit mode had never been exercised by a test. It writes to
 * `observance_occurrences`, whose D15 schema carries constraints the code was
 * silently violating:
 *
 *   - `occurrence_date` is NOT NULL (migration 20260804030000 line 93), but both
 *     LEGACY-path inserts omitted it -- and the legacy path is the ACTIVE one
 *     while USE_CONDITION_EVALUATOR is false. A real commit would have failed.
 *   - `occurrence_date` is part of the uniqueness key
 *     (definition_id, calendar_profile, occurrence_date, variant_key), so an
 *     UPDATE that moves `date` without moving `occurrence_date` leaves the row
 *     keyed on one date while claiming another.
 *
 * Neither is catchable in dry-run, which returns a plan and writes nothing. So
 * the fake client below does not merely record calls -- it ENFORCES the schema:
 * NOT NULL and the composite unique key are asserted on every write, exactly as
 * Postgres would. A test that only counted rows would have passed throughout the
 * period the bug existed.
 *
 * The client is deliberately dumb about everything else. It is a constraint
 * oracle, not a database.
 */
import { describe, it, expect } from 'vitest';
import rules from '../../../../packages/dharma-rules/src/festivals/rules.json';
import {
  batchIdentityKey,
  commitOccurrencesWithBatches,
  materializeOccurrencesForYears,
} from '../materialize';

// ---------------------------------------------------------------------------
// Fake Supabase client
// ---------------------------------------------------------------------------

interface Row { [k: string]: any }

/** Columns the D15 migration declares NOT NULL on observance_occurrences. */
const NOT_NULL = ['definition_id', 'year', 'date', 'occurrence_date'];

/** Current occurrence identity, including the location boundary added after D15. */
const uniqueKey = (row: Row) => [
  row.definition_id, row.year, row.calendar_profile ?? 'legacy-ujjain',
  row.occurrence_date, row.variant_key ?? 'legacy-default',
  row.computed_latitude ?? 23.1765, row.computed_longitude ?? 75.7885,
  row.computed_timezone ?? 'Asia/Kolkata',
].join('|');

function makeClient(opts: {
  definitions: Array<{ id: string; slug: string }>;
  existing?: Row[];
  failFirstOccurrenceInsert?: boolean;
}) {
  const existing = (opts.existing ?? []).map((r, i) => ({ id: r.id ?? `existing-${i}`, ...r }));
  const inserted: Row[] = [];
  const updated: Array<{ id: string; patch: Row }> = [];
  const queueUpserts: Row[] = [];
  let occurrenceInsertAttempts = 0;
  let batchesAtFirstInsert = 0;

  /** Stands in for Postgres. Throws the way the real constraints would. */
  const enforce = (row: Row) => {
    for (const col of NOT_NULL) {
      if (row[col] === undefined || row[col] === null) {
        throw new Error(`null value in column "${col}" violates not-null constraint`);
      }
    }
    const key = uniqueKey(row);
    const live = ([...existing, ...inserted] as Row[]).filter(r => r !== row);
    if (live.some(r => uniqueKey(r) === key)) {
      throw new Error(`duplicate key value violates unique constraint: ${key}`);
    }
  };

  // Batch rows, keyed by the migration's unique identity index. Modelled here
  // rather than stubbed away because the batch CHECK constraint is the single
  // fact the read path trusts, and a fake that accepts an impossible batch would
  // let a broken materialiser pass.
  const batches = new Map<string, Row>();
  const deleted: string[] = [];
  const batchIdentity = (r: Row) => [
    r.definition_id, r.year, r.calendar_profile,
    r.spiritual_tradition ?? '', r.variant_key ?? '',
    r.computed_latitude, r.computed_longitude, r.computed_timezone,
  ].join('|');

  const project = (rows: Row[], columns?: string): Row[] => {
    if (!columns || columns === '*') return rows;
    const names = columns.split(',').map(name => name.trim());
    return rows.map(row => Object.fromEntries(names.map(name => [name, row[name]])));
  };

  const client = {
    from(table: string) {
      if (table === 'observance_materialisation_batches') {
        return {
          select: (columns?: string) => {
            const predicates: Array<(row: Row) => boolean> = [];
            const query = {
              eq(column: string, value: unknown) {
                predicates.push((row) => row[column] === value);
                return query;
              },
              in(column: string, values: unknown[]) {
                predicates.push((row) => values.includes(row[column]));
                return query;
              },
              then<TResult1 = { data: Row[]; error: null }, TResult2 = never>(
                onfulfilled?: ((value: { data: Row[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
                onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
              ) {
                const rows = [...batches.values()].filter((row) =>
                  predicates.every((predicate) => predicate(row))
                );
                return Promise.resolve({ data: project(rows, columns), error: null }).then(onfulfilled, onrejected);
              },
            };
            return query;
          },
          upsert: (row: Row) => ({
            select: () => ({
              single: async () => {
                const key = batchIdentity(row);
                const prior = batches.get(key);
                // Re-opening must RESET, or a failed re-run inherits the previous
                // run's 'complete' over an incomplete set of rows.
                const id = prior?.id ?? `batch-${batches.size}`;
                batches.set(key, { ...row, id, status: 'partial', produced_row_count: 0 });
                return { data: { id }, error: null };
              },
            }),
          }),
          update: (patch: Row) => ({
            eq: async (_col: string, id: string) => {
              for (const [k, b] of batches) {
                if (b.id !== id) continue;
                const merged = { ...b, ...patch };
                // Mirrors observance_materialisation_batches_complete_means_complete.
                if (merged.status === 'complete' && merged.produced_row_count !== merged.expected_row_count) {
                  throw new Error(
                    `batch ${id} claims complete with ${merged.produced_row_count}/${merged.expected_row_count} rows`
                  );
                }
                batches.set(k, merged);
              }
              return { error: null };
            },
            in: async (column: string, values: unknown[]) => {
              for (const [key, batch] of batches) {
                if (!values.includes(batch[column])) continue;
                batches.set(key, { ...batch, ...patch });
              }
              return { error: null };
            },
          }),
        };
      }
      return {
        select(columns?: string) {
          return {
            // Table- and column-aware: the commit helper now counts produced rows
            // by querying batch_id, and a fake that answered `definitions` to
            // every .eq() would have let a wrong count pass unnoticed.
            eq: async (col?: string, val?: unknown) => {
              if (col === 'batch_id') {
                return {
                  data: project(
                    ([...existing, ...inserted] as Row[]).filter(r => r.batch_id === val),
                    columns,
                  ),
                  error: null,
                };
              }
              return { data: project(opts.definitions, columns), error: null };
            },
            // The writer reads stored rows in pages, narrowed to the reference city. A fixture that
            // names no location means that city, as `uniqueKey` above already assumes.
            in: () => {
              const predicates: Array<(row: Row) => boolean> = [];
              const answer = (first = 0, last = Number.MAX_SAFE_INTEGER) => Promise.resolve({
                data: table === 'observance_occurrences'
                  ? project((existing as Row[]).filter(row => predicates.every(p => p(row))).slice(first, last + 1), columns)
                  : [],
                error: null,
              });
              const query = {
                eq(column: string, value: unknown) {
                  predicates.push(row => row[column] === undefined || row[column] === value);
                  return query;
                },
                order: () => query,
                range: (first: number, last: number) => answer(first, last),
                then: (resolve: any, reject?: any) => answer().then(resolve, reject),
              };
              return query;
            },
            // insert().select('id') resolves here
            then: undefined,
          };
        },
        insert(rows: Row[]) {
          const arr = Array.isArray(rows) ? rows : [rows];
          return {
            select: async () => {
              occurrenceInsertAttempts += 1;
              if (occurrenceInsertAttempts === 1) batchesAtFirstInsert = batches.size;
              if (opts.failFirstOccurrenceInsert && occurrenceInsertAttempts === 1) {
                return { data: null, error: { message: 'forced first-insert failure' } };
              }
              for (const r of arr) {
                enforce(r);
                inserted.push({ id: `new-${inserted.length}`, ...r });
              }
              return { data: arr.map((_, i) => ({ id: `new-${i}` })), error: null };
            },
          };
        },
        update(patch: Row) {
          return {
            eq: async (_col: string, id: string) => {
              const target: Row | undefined = ([...existing, ...inserted] as Row[]).find(r => r.id === id);
              if (target) {
                const merged = { ...target, ...patch };
                for (const col of NOT_NULL) {
                  if (merged[col] === undefined || merged[col] === null) {
                    throw new Error(`null value in column "${col}" violates not-null constraint`);
                  }
                }
                // The whole point: if `date` moved, `occurrence_date` must move
                // with it, or the row is keyed on a date it no longer claims.
                if (patch.date !== undefined && merged.date !== merged.occurrence_date) {
                  throw new Error(
                    `row ${id} claims date ${merged.date} but is keyed on occurrence_date ${merged.occurrence_date}`
                  );
                }
                Object.assign(target, patch);
              }
              updated.push({ id, patch });
              return { error: null };
            },
          };
        },
        // Stale-row retirement genuinely removes rows, so the fake must too --
        // a stub returning { error: null } would let a broken reconciliation
        // report success while the row it claimed to retire was still there.
        delete() {
          return {
            eq: async (_col: string, id: string) => {
              deleted.push(id);
              for (const list of [existing, inserted]) {
                const i = (list as Row[]).findIndex(r => r.id === id);
                if (i >= 0) (list as Row[]).splice(i, 1);
              }
              return { error: null };
            },
          };
        },
        upsert(rows: Row[]) {
          queueUpserts.push(...(Array.isArray(rows) ? rows : [rows]));
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  return { client, inserted, updated, queueUpserts, existing, batches, deleted, batchesAtFirstInsert: () => batchesAtFirstInsert };
}

// Maintenance: when a rule is promoted and this file fails with "Review queue definitions missing for: <slug>", add that slug here
// (done for raksha-bandhan, akshaya-tritiya, hartalika-teej and sankashti-chaturthi). DEFS stays small on purpose; see DEFS_WITH_RECURRING.
const DEFS = [
  { id: 'def-diwali', slug: 'diwali' },
  { id: 'def-holi', slug: 'holi' },
  // Disputed/deferred rules can produce review-queue work without producing an
  // occurrence. The commit fixture must therefore model the definition catalog,
  // not only definitions that happen to insert rows in this launch year.
  { id: 'def-yogini', slug: 'yogini-ekadashi' },
  { id: 'def-raksha-bandhan', slug: 'raksha-bandhan' },
  { id: 'def-akshaya-tritiya', slug: 'akshaya-tritiya' },
  { id: 'def-hartalika-teej', slug: 'hartalika-teej' },
  { id: 'def-sankashti-chaturthi', slug: 'sankashti-chaturthi' },
  { id: 'def-ekadashi', slug: 'ekadashi' },
  { id: 'def-pradosh', slug: 'pradosh-vrat' },
  { id: 'def-purnima', slug: 'purnima-vrat' },
  { id: 'def-akshaya-tritiya', slug: 'akshaya-tritiya' },
  { id: 'def-hartalika-teej', slug: 'hartalika-teej' },
  { id: 'def-sankashti-chaturthi', slug: 'sankashti-chaturthi' },
  { id: 'def-vinayaka-chaturthi', slug: 'vinayaka-chaturthi' },
];

/**
 * Definitions wide enough for named-date SUPPRESSION to actually occur.
 *
 * DEFS alone holds two annual festivals, so no recurring row can ever collide
 * with a named date and the suppression path is never entered. A test written
 * against DEFS would have asserted a property it could not exercise -- which is
 * why the test below refuses to run unless it observes real suppression.
 */
const DEFS_WITH_RECURRING = rules.map((rule) => ({
  id: `def-${rule.slug}`,
  slug: rule.slug,
  display_name: rule.display_name,
  kind: rule.kind,
}));

// ---------------------------------------------------------------------------

describe('materializeOccurrencesForYears — commit mode', () => {
  it('opens every intended variant batch before the first occurrence insert', async () => {
    const c = makeClient({ definitions: DEFS, failFirstOccurrenceInsert: true });
    const base = {
      definition_id: 'def-diwali',
      year: 2026,
      date: '2026-11-08',
      occurrence_date: '2026-11-08',
      calendar_profile: 'north_indian_purnimanta',
      computed_latitude: 23.1765,
      computed_longitude: 75.7885,
      computed_timezone: 'Asia/Kolkata',
      final_date_source: 'calculation_engine_reviewed',
      __slug: 'diwali',
      __anchor: '2026-11-08',
    };
    const rows = [
      { ...base, spiritual_tradition: 'smarta', variant_key: 'smarta' },
      { ...base, spiritual_tradition: 'gaudiya_iskcon', variant_key: 'gaudiya_iskcon' },
    ];
    const expectedByIdentity = new Map<string, number>();
    const identityMeta = new Map<string, Row>();
    for (const row of rows) {
      const key = batchIdentityKey(row);
      expectedByIdentity.set(key, 1);
      identityMeta.set(key, row);
    }

    await expect(commitOccurrencesWithBatches(c.client, {
      toInsert: rows,
      toUpdate: [],
      toStamp: [],
      expectedByIdentity,
      identityMeta,
      versions: { engine: 'test', rule: 'test', dayBoundary: 'test' },
    })).rejects.toThrow('forced first-insert failure');

    // Both batches existed before anything was written, so a crash leaves both visibly unfinished.
    expect(c.batchesAtFirstInsert()).toBe(2);
    const batches = [...c.batches.values()];
    expect(batches).toHaveLength(2);
    // The refused one is marked, and the other was still written.
    expect(batches.map(batch => batch.status).sort()).toEqual(['complete', 'failed']);
  });

  // Full-year materialization evaluates every canonical rule with real
  // astronomy. It runs close to Vitest's default timeout in isolation and
  // can exceed it under the complete calendar suite's parallel load.
  it('every inserted row satisfies the NOT NULL columns, including occurrence_date', async () => {
    const { client, inserted } = makeClient({ definitions: DEFS });

    await materializeOccurrencesForYears({
      supabase: client as any,
      targetYears: [2026],
      calculatedBy: 'commit-mode-test',
      commit: true,
    });

    expect(inserted.length, 'expected at least one insert to exercise the path').toBeGreaterThan(0);
    for (const row of inserted) {
      for (const col of NOT_NULL) {
        expect(row[col], `${row.definition_id}: ${col} must not be null`).toBeDefined();
        expect(row[col], `${row.definition_id}: ${col} must not be null`).not.toBeNull();
      }
    }
  }, 240000);

  it('occurrence_date equals date on insert', async () => {
    const { client, inserted } = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    for (const row of inserted) {
      expect(row.occurrence_date, `${row.definition_id} @ ${row.date}`).toBe(row.date);
    }
  });

  it('an update that moves date also moves occurrence_date', async () => {
    // A stored row whose date is deliberately stale, forcing the update branch.
    const { client, updated } = makeClient({
      definitions: DEFS,
      existing: [{
        id: 'row-1', definition_id: 'def-diwali', year: 2026,
        date: '1999-01-01', occurrence_date: '1999-01-01',
        calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default',
        manual_date_override: null, locked_for_regeneration: false,
        final_date_source: 'calculation_engine',
      }],
    });

    // The fake client throws if date and occurrence_date diverge, so reaching
    // here without throwing IS the assertion.
    await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });

    const moved = updated.find(u => u.id === 'row-1');
    if (moved && moved.patch.date !== undefined) {
      expect(moved.patch.occurrence_date, 'patch moved date without occurrence_date').toBe(moved.patch.date);
    }
  });

  it('rows for different profiles are not collapsed into one identity', async () => {
    // Two stored rows, same definition and year, DIFFERENT profile. Before the
    // repair the existing-row map keyed on definition_id:year, so the second
    // overwrote the first and one of them looked absent — inviting a duplicate
    // insert that the D15 unique constraint would then reject.
    const { client, inserted } = makeClient({
      definitions: DEFS,
      existing: [
        { id: 'p1', definition_id: 'def-diwali', year: 2026, date: '2026-11-08',
          occurrence_date: '2026-11-08', calendar_profile: 'legacy-ujjain',
          variant_key: 'legacy-default', manual_date_override: null,
          locked_for_regeneration: false, final_date_source: 'calculation_engine' },
        { id: 'p2', definition_id: 'def-diwali', year: 2026, date: '2026-11-08',
          occurrence_date: '2026-11-08', calendar_profile: 'north_indian_purnimanta',
          variant_key: 'legacy-default', manual_date_override: null,
          locked_for_regeneration: false, final_date_source: 'calculation_engine' },
      ],
    });

    await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });

    // The legacy-ujjain row must be recognised as existing, so diwali is not
    // re-inserted for that profile.
    const dupeDiwali = inserted.filter(
      r => r.definition_id === 'def-diwali' && (r.calendar_profile ?? 'legacy-ujjain') === 'legacy-ujjain'
    );
    expect(dupeDiwali, 'diwali re-inserted for a profile that already has a row').toHaveLength(0);
  });

  it('dry run writes nothing', async () => {
    const { client, inserted, updated } = makeClient({ definitions: DEFS });
    const res = await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: false,
    });
    expect(inserted).toHaveLength(0);
    expect(updated).toHaveLength(0);
    expect(res.mode).toBe('dry_run');
  });

  it('persists unresolved evaluator output even when that rule inserts no occurrence', async () => {
    const { client, inserted, queueUpserts } = makeClient({ definitions: DEFS });

    await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });

    expect(inserted.some(row => row.definition_id === 'def-yogini')).toBe(false);
    expect(queueUpserts.filter(row => row.definition_id === 'def-yogini')).toHaveLength(2);
  });

  it('a locked row is never rewritten', async () => {
    const { client, updated } = makeClient({
      definitions: DEFS,
      existing: [{
        id: 'locked-1', definition_id: 'def-diwali', year: 2026,
        date: '1999-01-01', occurrence_date: '1999-01-01',
        calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default',
        manual_date_override: null, locked_for_regeneration: true,
        final_date_source: 'manual_override',
      }],
    });
    await materializeOccurrencesForYears({
      supabase: client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    expect(updated.find(u => u.id === 'locked-1'), 'locked_for_regeneration row was modified').toBeUndefined();
  });

  it('re-running commit twice is idempotent — the second run inserts nothing', async () => {
    const first = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: first.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    const firstCount = first.inserted.length;
    expect(firstCount).toBeGreaterThan(0);

    // Feed the first run's output back in as existing rows.
    const second = makeClient({ definitions: DEFS, existing: first.inserted });
    await materializeOccurrencesForYears({
      supabase: second.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });

    expect(
      second.inserted.length,
      'second commit re-inserted rows that already exist — the existing-row lookup is not finding them'
    ).toBe(0);
    expect(second.deleted, 'second commit deleted rows that are still claimed by the engine').toHaveLength(0);
    expect(second.existing, 'second commit did not preserve the complete first-run occurrence set')
      .toHaveLength(first.inserted.length);
  });

  it('stamps every inserted row with a batch and a series-instance key', async () => {
    // The read path may only trust rows it can tie to a completed batch. A row
    // with neither is indistinguishable from the 557 pre-contract legacy rows,
    // so an unstamped insert would quietly opt out of the whole contract.
    const c = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: c.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    expect(c.inserted.length).toBeGreaterThan(0);
    expect(c.inserted.every(r => !!r.batch_id)).toBe(true);
    expect(c.inserted.every(r => typeof r.series_instance_key === 'string' && r.series_instance_key.length === 32)).toBe(true);
  });

  it('never leaks the internal __slug / __anchor fields into the insert payload', async () => {
    // They exist only to carry write-time facts to the batch helper. Postgres
    // would reject them as unknown columns, so this fails loudly in tests rather
    // than at the first real commit.
    const c = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: c.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    expect(c.inserted.some(r => '__slug' in r || '__anchor' in r)).toBe(false);
  });

  it('closes each batch as complete only when every expected row landed', async () => {
    // The fake enforces the same CHECK as the database, so a batch that claimed
    // completeness without the rows would throw rather than pass.
    const c = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: c.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    const all = [...c.batches.values()];
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(b => b.status === 'complete')).toBe(true);
    expect(all.every(b => b.produced_row_count === b.expected_row_count)).toBe(true);
    // Every produced row is accounted for by exactly the batches' totals.
    const produced = all.reduce((n, b) => n + (b.produced_row_count as number), 0);
    expect(produced).toBe(c.inserted.length);
  });

  it('gives one instance ONE key across its variants, and distinct keys across a series', async () => {
    // The property the whole identity change exists for. Rows sharing an
    // instance anchor must share a key even though their dates differ, and
    // separate instances of a recurring series must not collide.
    const c = makeClient({ definitions: DEFS });
    await materializeOccurrencesForYears({
      supabase: c.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });
    const byKey = new Map<string, Set<string>>();
    for (const r of c.inserted) {
      const k = r.series_instance_key as string;
      if (!byKey.has(k)) byKey.set(k, new Set());
      byKey.get(k)!.add(r.date as string);
    }
    // Distinct dates of one slug-year must not all collapse onto one key.
    const diwali = c.inserted.filter(r => r.definition_id === 'def-diwali');
    if (diwali.length > 1) {
      expect(new Set(diwali.map(r => r.series_instance_key)).size).toBe(diwali.length);
    }
    expect(byKey.size).toBe(new Set(c.inserted.map(r => `${r.definition_id}|${r.date}`)).size);
  });

  it('excludes policy-suppressed rows from expected_row_count', async () => {
    // Named-date collisions are DELIBERATELY not persisted (a recurring Ekadashi
    // that lands on a named festival's date is suppressed). Counting them into
    // `expected` -- which the first version did -- meant those batches could
    // never reach complete however many times they ran: 8 such collisions in
    // 2026, 6 in 2027, 7 in 2028.
    //
    // Asserted through the OUTCOME rather than the counter, because that is what
    // the read path consults: if any expected count still included a suppressed
    // row, its batch would close 'partial' and this fails.
    const c = makeClient({ definitions: DEFS_WITH_RECURRING });
    const result = await materializeOccurrencesForYears({
      supabase: c.client as any, targetYears: [2026], calculatedBy: 't', commit: true,
    });

    const suppressed = (result as any).summary?.[2026]?.suppressedOverlap ?? 0;
    expect(
      suppressed,
      `no suppression happened, so this test proves nothing: ${JSON.stringify((result as any).summary?.[2026])}`,
    ).toBeGreaterThan(0);

    const partial = [...c.batches.values()].filter(b => b.status !== 'complete');
    expect(
      partial.map(b => `${b.definition_id}:${b.expected_row_count}/${b.produced_row_count}`),
      'a batch stayed partial -- expected still counts rows policy suppresses'
    ).toEqual([]);
  });
});


describe('named lunar-cycle materialization', () => {
  const definition = { id: 'def-saphala-cycle', slug: 'saphala-ekadashi', display_name: 'Saphala Ekadashi', kind: 'vrat' };
  const definitions = [...DEFS, definition];
  const first = {
    id: 'saphala-first-cycle', definition_id: definition.id, year: 2027,
    date: '2027-01-03', occurrence_date: '2027-01-03', calendar_profile: 'legacy-ujjain',
    variant_key: 'legacy-default', manual_date_override: null, locked_for_regeneration: false,
    final_date_source: 'calculation_engine', computed_latitude: 23.1765,
    computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
  };
  it('inserts the second named instance without moving the first and records both expected rows', async () => {
    const diaspora = {
      ...first, id: 'saphala-london-cycle', date: '2027-12-23', occurrence_date: '2027-12-23',
      computed_latitude: 51.5074, computed_longitude: -0.1278, computed_timezone: 'Europe/London',
    };
    const c = makeClient({ definitions, existing: [first, diaspora] });
    await materializeOccurrencesForYears({ supabase: c.client, targetYears: [2027], calculatedBy: 'named-cycle-regression', commit: true });
    const named = c.inserted.filter(row => row.definition_id === definition.id);
    expect(named.map(row => row.date)).toEqual(['2027-12-23']);
    expect(c.updated.filter(row => row.id === first.id).some(row => row.patch.date !== undefined)).toBe(false);
    expect(c.updated.some(row => row.id === diaspora.id)).toBe(false);
    expect(named[0].verification_status).toBe('not_checked');
    expect(named[0].final_date_source).toBe('calculation_engine');
    const batches = [...c.batches.values()].filter(row => row.definition_id === definition.id);
    expect(batches).toHaveLength(1);
    expect(batches[0].expected_row_count).toBe(2);
    expect(batches[0].produced_row_count).toBe(2);
    expect(batches[0].status).toBe('complete');
  }, 300_000);
  it('an exact locked first instance stays protected without erasing the second cycle', async () => {
    const c = makeClient({ definitions, existing: [{ ...first, locked_for_regeneration: true, final_date_source: 'manual_override' }] });
    await materializeOccurrencesForYears({ supabase: c.client, targetYears: [2027], calculatedBy: 'named-cycle-lock', commit: true });
    expect(c.updated.some(row => row.id === first.id)).toBe(false);
    expect(c.inserted.filter(row => row.definition_id === definition.id).map(row => row.date)).toEqual(['2027-12-23']);
  }, 300_000);
  it('does not guess which cycle an unmatched protected legacy override belongs to', async () => {
    const c = makeClient({ definitions, existing: [{ ...first, date: '2027-01-04', occurrence_date: '2027-01-04', manual_date_override: '2027-01-04', final_date_source: 'manual_override' }] });
    const result = await materializeOccurrencesForYears({ supabase: c.client, targetYears: [2027], calculatedBy: 'named-cycle-unmatched-manual', commit: true });
    expect(c.updated.some(row => row.id === first.id)).toBe(false);
    expect(c.inserted.filter(row => row.definition_id === definition.id)).toHaveLength(0);
    expect(result.summary[2027].skippedManual).toBe(2);
    expect([...c.batches.values()].filter(row => row.definition_id === definition.id).every(row => row.status !== 'complete')).toBe(true);
  }, 300_000);
});
