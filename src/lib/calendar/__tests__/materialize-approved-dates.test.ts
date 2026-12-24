/**
 * The daily date job against dates a person approved.
 *
 * Origin: 24 December 2026, found by reading the writer. A date approved on the admin festivals page is
 * stored with the engine's own writer name and date source, and no lock, so the job treated it as its own:
 * a later engine answer would have moved it and cleared the approval.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import rules from '@sangam/dharma-rules/src/festivals/rules.json';
import { materializeOccurrencesForYears } from '../materialize';
import { ensureYearMaterialized } from '../resolve-occurrences';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const YEAR = 2027;
const list: Array<{ slug: string }> = Array.isArray(rules) ? rules : (rules as any).rules;
const definitions = [...new Set(list.map(rule => rule.slug))]
  .map(slug => ({ id: `def-${slug}`, slug, display_name: slug, kind: 'major', active: true }));

const TABLES = ['observance_definitions', 'observance_occurrences', 'observance_materialisation_batches', 'observance_review_queue'];
let firstRun: Record<string, Row[]>;

const run = (client: unknown) => materializeOccurrencesForYears({
  supabase: client, targetYears: [YEAR], calculatedBy: 'cron_job', commit: true,
});

const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** What the admin festivals page writes when someone approves the date already there. */
const adminApproval: Row = {
  final_date_source: 'calculation_engine_reviewed', verification_status: 'verified', review_status: 'reviewed',
  audit_status: 'completed', publication_status: 'published', review_notes: 'Reviewed from Shoonaya admin festival calendar',
  source_provenance: { reviewed_via: 'admin_festival_calendar' },
};

/** What a founder correction made straight in the database looks like. */
const founderCorrection: Row = {
  final_date_source: 'calculation_engine', calculated_by: 'manual_engine_run_v2', verification_status: 'not_checked',
  review_status: null, publication_status: 'published',
  review_notes: 'Date corrected 2026-11-27 by founder instruction: was one day later.',
};

/**
 * The stored database, with one row of `slug` moved a day earlier than the engine now says and marked
 * as given. That is a date settled before the engine's answer changed.
 */
function settled(slug: string, marks: Row) {
  const db = makeFakeCalendarDb(firstRun);
  const row = db.rows('observance_occurrences').find(r => r.definition_id === `def-${slug}`)!;
  const engineDate = row.date as string;
  Object.assign(row, marks, { date: dayBefore(engineDate), occurrence_date: dayBefore(engineDate) });
  const stored = () => db.rows('observance_occurrences').find(r => r.id === row.id);
  return { db, engineDate, given: row.date as string, stored };
}

const rowsOn = (db: ReturnType<typeof makeFakeCalendarDb>, slug: string, date: string) =>
  db.rows('observance_occurrences').filter(r => r.definition_id === `def-${slug}` && r.date === date);

describe('the daily date job and a date a person approved', () => {
  let recurring: string;

  beforeAll(async () => {
    const db = makeFakeCalendarDb({ observance_definitions: definitions });
    await run(db.client);
    firstRun = Object.fromEntries(TABLES.map(name => [name, db.rows(name)]));
    // A vrat the job approves by itself, whose stored dates it may rewrite.
    const auto = firstRun.observance_occurrences.find(r => r.final_date_source === 'calculation_engine_reviewed')!;
    recurring = String(auto.definition_id).slice('def-'.length);
  }, 600_000);

  it('keeps an admin approval when the engine now gives another day', async () => {
    const { db, engineDate, given, stored } = settled('diwali', adminApproval);
    await run(db.client);
    expect(stored()).toMatchObject({ date: given, verification_status: 'verified', review_status: 'reviewed' });
    expect(rowsOn(db, 'diwali', engineDate)).toEqual([]);
  }, 600_000);

  it('keeps a founder correction filed under the engine', async () => {
    const { db, engineDate, given, stored } = settled('diwali', founderCorrection);
    await run(db.client);
    expect(stored()).toMatchObject({ date: given, review_notes: founderCorrection.review_notes });
    expect(rowsOn(db, 'diwali', engineDate)).toEqual([]);
  }, 600_000);

  it('does not delete an approved vrat date the engine no longer gives', async () => {
    const { db, given, stored } = settled(recurring, adminApproval);
    await run(db.client);
    expect(stored()).toMatchObject({ date: given, verification_status: 'verified' });
  }, 600_000);

  it('writes nothing beside an approved vrat date filed before readings had names', async () => {
    const db = makeFakeCalendarDb(firstRun);
    // A vrat the engine now files under a named reading, stored under the old name.
    const row = db.rows('observance_occurrences').find(r => r.final_date_source === 'calculation_engine_reviewed'
      && ['standard', 'smarta'].includes(r.variant_key))!;
    const slug = String(row.definition_id).slice('def-'.length);
    Object.assign(row, adminApproval, { variant_key: 'legacy-default', batch_id: null });
    await run(db.client);
    expect(rowsOn(db, slug, row.date).filter(r => r.variant_key === 'legacy-default' || r.variant_key === 'standard' || r.variant_key === 'smarta')
      .map(r => r.variant_key)).toEqual(['legacy-default']);
  }, 600_000);

  it('still moves a date nobody approved', async () => {
    const { db, engineDate, stored } = settled('diwali', { publication_status: 'published' });
    await run(db.client);
    expect(stored()).toMatchObject({ date: engineDate });
  }, 600_000);

  it('still recalculates a date that was withheld to be recalculated', async () => {
    const { db, engineDate, stored } = settled('diwali', {
      publication_status: 'withheld_disputed', review_notes: 'Withheld 2026-11-15: awaits regeneration.',
    });
    await run(db.client);
    expect(stored()).toMatchObject({ date: engineDate, publication_status: 'withheld_disputed' });
  }, 600_000);

  it('still rewrites the vrat dates it approved by itself', async () => {
    const { db, stored } = settled(recurring, { publication_status: 'published' });
    await run(db.client);
    expect(stored()).toBeUndefined();
  }, 600_000);
});

describe('the per-place step of the daily job and the reference calendar', () => {
  const reference = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const london = { lat: 51.5, lon: 0, tz: 'Europe/London' };
  const approved: Row = {
    id: 'approved', definition_id: 'def-diwali', year: YEAR, calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default',
    date: '2027-10-28', occurrence_date: '2027-10-28', computed_latitude: reference.lat, computed_longitude: reference.lon,
    computed_timezone: reference.tz, calculated_by: 'cron_job', ...adminApproval, final_date_source: 'manual_override',
  };

  async function materialise(location: typeof reference, stored: Row[]) {
    const db = makeFakeCalendarDb({ observance_definitions: definitions, observance_occurrences: stored });
    await ensureYearMaterialized({ supabase: db.client, year: YEAR, calendarProfile: 'legacy-ujjain', location });
    return db.rows('observance_occurrences');
  }

  it('leaves a year of the reference calendar that already has dates exactly as it was', async () => {
    expect(await materialise(reference, [approved])).toEqual([approved]);
  }, 600_000);

  it('still fills another place', async () => {
    expect((await materialise(london, [approved])).length).toBeGreaterThan(1);
  }, 600_000);

  it('still fills a year of the reference calendar that holds nothing', async () => {
    expect((await materialise(reference, [])).length).toBeGreaterThan(0);
  }, 600_000);
});
