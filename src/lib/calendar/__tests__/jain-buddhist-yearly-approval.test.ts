/**
 * The Jain and Buddhist days the founder approved for reminders in every year (30 December 2026). The daily job approves
 * them on the day the rules give; it never shows a hidden day, approves a day gone by, or touches a person's date.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import rules from '@sangam/dharma-rules/src/festivals/rules.json';
import { APPROVED_JAIN_BUDDHIST, materializeOccurrencesForYears } from '../materialize';
import { WRITER_JAIN_BUDDHIST_NOTE } from '../hand-decided';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const YEAR = 2029;
const BEFORE = new Date('2028-12-01T06:00:00Z');
const list: Array<{ slug: string; tradition?: string }> = Array.isArray(rules) ? rules : (rules as any).rules;
const definitions = [...new Set(list.map(rule => rule.slug))]
  .map(slug => ({ id: `def-${slug}`, slug, display_name: slug, kind: 'major', active: true }));
const TABLES = ['observance_definitions', 'observance_occurrences', 'observance_materialisation_batches', 'observance_review_queue'];

const run = (client: unknown, now = BEFORE) => materializeOccurrencesForYears({
  supabase: client, targetYears: [YEAR], calculatedBy: 'cron_job', commit: true, now,
});
const APPROVED = { review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed' };
const PLAIN: Row = {
  final_date_source: 'calculation_engine', review_status: null, reviewed_at: null, review_notes: null,
  verification_status: 'not_checked', audit_status: 'not_run',
};
const isApproved = (row: Row) => Object.entries(APPROVED).every(([column, value]) => row[column] === value);
const slugOf = (row: Row) => String(row.definition_id).slice('def-'.length);

let firstRun: Record<string, Row[]>;
/** The database after the first run, with every row of `slug` changed. */
function stored(slug: string, marks: Row) {
  const db = makeFakeCalendarDb(structuredClone(firstRun));
  const rows = () => db.rows('observance_occurrences').filter(row => slugOf(row) === slug);
  expect(rows().length).toBeGreaterThan(0);
  rows().forEach(row => Object.assign(row, marks));
  return { db, rows };
}

describe('Jain and Buddhist days approved for every year', () => {
  beforeAll(async () => {
    const db = makeFakeCalendarDb({ observance_definitions: definitions });
    await run(db.client);
    firstRun = Object.fromEntries(TABLES.map(name => [name, db.rows(name)]));
    // The real column is 'published' unless told otherwise; the stand-in database has no defaults.
    firstRun.observance_occurrences.forEach(row => { row.publication_status ??= 'published'; });
  }, 600_000);

  it('names every Jain and Buddhist day except Kathina and Paryushana days 2 to 7', () => {
    const shownOnly = /^(kathina|paryushana-day-[2-7])$/;
    const expected = new Set(list.filter(rule => /^(jain|buddhist)$/.test(rule.tradition ?? '') && !shownOnly.test(rule.slug)).map(rule => rule.slug));
    expect([...APPROVED_JAIN_BUDDHIST].sort()).toEqual([...expected].sort());
    expect(APPROVED_JAIN_BUDDHIST.size).toBe(18);
  });

  it('approves those days and no other in a new year', () => {
    const rows = firstRun.observance_occurrences;
    const approved = new Set(rows.filter(isApproved).map(slugOf));
    expect([...approved].sort()).toEqual([...APPROVED_JAIN_BUDDHIST].sort());
    expect(rows.filter(row => APPROVED_JAIN_BUDDHIST.has(slugOf(row)) && !isApproved(row))).toEqual([]);
    expect(rows.find(row => slugOf(row) === 'paryushana-day-3')).toMatchObject({ audit_status: 'not_run' });
  });

  it('approves a stored day that was waiting, without moving it', async () => {
    const { db, rows } = stored('mahavir-jayanti', PLAIN);
    const dates = rows().map(row => row.date);
    await run(db.client);
    expect(rows().map(row => row.date)).toEqual(dates);
    rows().forEach(row => expect(row).toMatchObject({ ...APPROVED, review_notes: WRITER_JAIN_BUDDHIST_NOTE }));
  }, 600_000);

  it('does not approve a day gone by', async () => {
    const { db, rows } = stored('mahavir-jayanti', PLAIN);
    await run(db.client, new Date(`${YEAR}-12-01T06:00:00Z`));
    expect(rows().some(isApproved)).toBe(false);
  }, 600_000);

  it('leaves a hidden day hidden and not approved', async () => {
    const { db, rows } = stored('vesak-buddha-purnima', { ...PLAIN, publication_status: 'withheld_disputed' });
    await run(db.client);
    rows().forEach(row => expect(row.publication_status).toBe('withheld_disputed'));
    expect(rows().some(isApproved)).toBe(false);
  }, 600_000);

  it('still follows the rules when a day it approved itself has another date', async () => {
    const given = firstRun.observance_occurrences.find(row => slugOf(row) === 'bodhi-day')!.date;
    const { db, rows } = stored('bodhi-day', { date: '2029-12-01', occurrence_date: '2029-12-01' });
    await run(db.client);
    expect(rows().map(row => row.date)).toContain(given);
    expect(rows().filter(row => row.date === given).every(isApproved)).toBe(true);
  }, 600_000);

  it('keeps a date a person corrected', async () => {
    const note = 'Date corrected by founder instruction.';
    const { db, rows } = stored('bodhi-day', { ...PLAIN, date: '2029-12-07', occurrence_date: '2029-12-07', review_notes: note });
    await run(db.client);
    rows().forEach(row => expect(row).toMatchObject({ date: '2029-12-07', review_notes: note }));
  }, 600_000);
});
