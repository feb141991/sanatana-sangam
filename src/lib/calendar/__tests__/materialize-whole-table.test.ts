/**
 * The daily date job, run against a database that behaves like the real one.
 *
 * Origin: 24 December 2026, 07:30 IST. The job read the dates already stored with one request,
 * which returns 1000 rows at most; there were 6,019. It took the rest for missing, inserted a
 * reviewed Hanuman Jayanti date a second time, and the refusal ended the whole run: no 2027 dates.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import rules from '@sangam/dharma-rules/src/festivals/rules.json';
import { materializeOccurrencesForYears } from '../materialize';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const ujjain = { computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
const london = { computed_latitude: 51.5, computed_longitude: -0.1, computed_timezone: 'Europe/London' };

const list: Array<{ slug: string }> = Array.isArray(rules) ? rules : (rules as any).rules;
const definitions = [...new Set(list.map(rule => rule.slug))]
  .map(slug => ({ id: `def-${slug}`, slug, display_name: slug, kind: 'major', active: true }));

/** Another place's dates, enough to fill the first page on their own. */
const elsewhere = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({
  id: `aaa-${String(i).padStart(6, '0')}`, definition_id: 'def-mahavir-jayanti', year: 2026, calendar_profile: 'legacy-ujjain',
  variant_key: 'legacy-default', date: `elsewhere-${i}`, occurrence_date: `elsewhere-${i}`,
  final_date_source: 'calculation_engine', locked_for_regeneration: false, batch_id: null, ...london,
}));

const run = (client: unknown) => materializeOccurrencesForYears({
  supabase: client, targetYears: [2026, 2027], calculatedBy: 'cron_job', commit: true,
});
const at = (rows: Row[], slug: string, year: number) =>
  rows.filter(r => r.definition_id === `def-${slug}` && r.year === year && r.computed_latitude === ujjain.computed_latitude);

const TABLES = ['observance_definitions', 'observance_occurrences', 'observance_materialisation_batches', 'observance_review_queue'];
let firstRun: Promise<Record<string, Row[]>> | undefined;

/** A database the job has already filled once, behind more than a page of other places' rows. */
async function filled(options?: Parameters<typeof makeFakeCalendarDb>[1]) {
  firstRun ??= (async () => {
    const db = makeFakeCalendarDb({ observance_definitions: definitions, observance_occurrences: elsewhere(1200) });
    await run(db.client);
    return Object.fromEntries(TABLES.map(name => [name, db.rows(name)]));
  })();
  return makeFakeCalendarDb(await firstRun, options);
}

describe('the daily date job against a table larger than one page', () => {
  // The engine works out both years on the first run and keeps them: minutes on a busy machine.
  beforeAll(async () => { await filled(); }, 600_000);

  it('a second run finds every stored date and inserts nothing', async () => {
    const db = await filled();
    const before = db.rows('observance_occurrences').length;
    const second = await run(db.client);
    expect(second.failures).toEqual([]);
    expect(second.totalInserted).toBe(0);
    expect(db.rows('observance_occurrences').length).toBe(before);
  });

  it('leaves every other place exactly as it was', async () => {
    const db = await filled();
    await run(db.client);
    const others = db.rows('observance_occurrences').filter(r => r.computed_latitude === london.computed_latitude);
    expect(others).toEqual(elsewhere(1200));
  });

  it('keeps a reviewed, locked date and removes the engine row written beside it', async () => {
    const db = await filled();
    const [engine] = at(db.rows('observance_occurrences'), 'mahavir-jayanti', 2026);
    const reviewed = {
      ...engine, id: 'zzz-reviewed', date: '2026-03-30', occurrence_date: '2026-03-30', batch_id: null,
      final_date_source: 'calculation_engine_reviewed', locked_for_regeneration: true,
    };
    db.rows('observance_occurrences').push({ ...reviewed });
    const result = await run(db.client);
    expect(result.failures).toEqual([]);
    expect(at(db.rows('observance_occurrences'), 'mahavir-jayanti', 2026)).toEqual([reviewed]);
  });

  it.each([
    ['a locked date filed under the old reading name', 'jain-diwali-nirvana-ladnun', { locked_for_regeneration: true, final_date_source: 'calculation_engine_reviewed' }],
    ['a date the founder gave, though it is not locked', 'kartik-purnima-jain', { calculated_by: 'founder_instruction_20261221', final_date_source: 'calculation_engine' }],
  ])('writes no rival beside %s', async (_name, slug, decision) => {
    const db = await filled();
    const [engine] = at(db.rows('observance_occurrences'), slug, 2027);
    expect(engine.variant_key).toBe('standard');
    const decided = {
      ...engine, variant_key: 'legacy-default', date: '2027-01-01', occurrence_date: '2027-01-01',
      locked_for_regeneration: false, batch_id: null, ...decision,
    };
    const rows = db.rows('observance_occurrences');
    rows.splice(rows.findIndex(r => r.id === engine.id), 1, { ...decided });
    const result = await run(db.client);
    expect(result.failures).toEqual([]);
    expect(at(db.rows('observance_occurrences'), slug, 2027)).toEqual([decided]);
  });

  it('keeps the row already on the computed date when an older one stands beside it', async () => {
    const db = await filled();
    const [right] = at(db.rows('observance_occurrences'), 'vesak-buddha-purnima', 2027);
    db.rows('observance_occurrences').push({ ...right, id: 'zzz-old', date: '2027-01-01', occurrence_date: '2027-01-01' });
    const result = await run(db.client);
    expect(result.failures).toEqual([]);
    expect(at(db.rows('observance_occurrences'), 'vesak-buddha-purnima', 2027).map(r => r.date)).toEqual([right.date]);
  });

  it('one refused date costs only itself: the rest are written and the old date stays', async () => {
    let refuse = false;
    const db = await filled(
      { refuse: (table, row) => refuse && table === 'observance_occurrences' && row.definition_id === 'def-akshaya-tritiya-jain' && row.year === 2026 },
    );
    // As after a rule change: every stored date is a day off, so all of them have to move.
    for (const row of db.rows('observance_occurrences').filter(r => r.computed_latitude === ujjain.computed_latitude)) {
      row.date = `was-${row.date}`; row.occurrence_date = row.date;
    }
    const held = at(db.rows('observance_occurrences'), 'akshaya-tritiya-jain', 2026)[0].date;
    refuse = true;

    const result = await run(db.client);

    expect(result.failures).toEqual([{ slug: 'akshaya-tritiya-jain', year: 2026, reason: '23514 refused by the test' }]);
    expect(at(db.rows('observance_occurrences'), 'akshaya-tritiya-jain', 2026).map(r => r.date)).toEqual([held]);
    expect(at(db.rows('observance_occurrences'), 'akshaya-tritiya-jain', 2027)[0].date).not.toMatch(/^was-/);
    expect(at(db.rows('observance_occurrences'), 'mahavir-jayanti', 2026)[0].date).not.toMatch(/^was-/);
    const batch = db.rows('observance_materialisation_batches')
      .find(b => b.definition_id === 'def-akshaya-tritiya-jain' && b.year === 2026);
    expect(batch?.status).toBe('failed');
  });
});
