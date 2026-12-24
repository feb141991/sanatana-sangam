/**
 * The daily date job against dates a person approved.
 *
 * Origin: 24 December 2026, found by reading the writer. A date approved on the admin festivals page is
 * stored with the engine's own writer name and date source, and no lock, so the job treated it as its own:
 * a later engine answer would have moved it and cleared the approval. Hindu dates have their own writer and tests
 * (save-hindu-calendar.test.ts).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import rules from '@sangam/dharma-rules/src/festivals/rules.json';
import { materializeOccurrencesForYears } from '../materialize';
import { ensureYearMaterialized } from '../resolve-occurrences';
import { isHinduObservance } from '../rules';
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
  beforeAll(async () => {
    const db = makeFakeCalendarDb({ observance_definitions: definitions });
    await run(db.client);
    firstRun = Object.fromEntries(TABLES.map(name => [name, db.rows(name)]));
  }, 600_000);

  it('keeps an admin approval when the engine now gives another day', async () => {
    const { db, engineDate, given, stored } = settled('mahavir-jayanti', adminApproval);
    await run(db.client);
    expect(stored()).toMatchObject({ date: given, verification_status: 'verified', review_status: 'reviewed' });
    expect(rowsOn(db, 'mahavir-jayanti', engineDate)).toEqual([]);
  }, 600_000);

  it('keeps a founder correction filed under the engine', async () => {
    const { db, engineDate, given, stored } = settled('mahavir-jayanti', founderCorrection);
    await run(db.client);
    expect(stored()).toMatchObject({ date: given, review_notes: founderCorrection.review_notes });
    expect(rowsOn(db, 'mahavir-jayanti', engineDate)).toEqual([]);
  }, 600_000);

  it('still moves a date nobody approved', async () => {
    const { db, engineDate, stored } = settled('mahavir-jayanti', { publication_status: 'published' });
    await run(db.client);
    expect(stored()).toMatchObject({ date: engineDate });
  }, 600_000);

  it('still recalculates a date that was withheld to be recalculated', async () => {
    const { db, engineDate, stored } = settled('mahavir-jayanti', {
      publication_status: 'withheld_disputed', review_notes: 'Withheld 2026-11-15: awaits regeneration.',
    });
    await run(db.client);
    expect(stored()).toMatchObject({ date: engineDate, publication_status: 'withheld_disputed' });
  }, 600_000);

});

const slugOf = (row: Row) => String(row.definition_id).slice('def-'.length);

describe('the per-place step of the daily job and the reference calendar', () => {
  const reference = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const london = { lat: 51.5, lon: 0, tz: 'Europe/London' };
  const approved: Row = {
    id: 'approved', definition_id: 'def-mahavir-jayanti', year: YEAR, calendar_profile: 'legacy-ujjain', variant_key: 'legacy-default',
    date: '2027-04-18', occurrence_date: '2027-04-18', computed_latitude: reference.lat, computed_longitude: reference.lon,
    computed_timezone: reference.tz, calculated_by: 'cron_job', ...adminApproval, final_date_source: 'manual_override',
  };

  async function materialise(location: typeof reference, stored: Row[]) {
    const db = makeFakeCalendarDb({ observance_definitions: definitions, observance_occurrences: stored });
    await ensureYearMaterialized({ supabase: db.client, year: YEAR, calendarProfile: 'legacy-ujjain', location });
    return db.rows('observance_occurrences');
  }

  it('leaves the other traditions\' dates of the reference calendar to the daily job once there are any', async () => {
    const rows = await materialise(reference, [approved]);
    expect(rows.filter(r => !isHinduObservance(slugOf(r)))).toEqual([approved]);
  }, 600_000);

  it('still fills another place', async () => {
    const there = (await materialise(london, [approved])).filter(r => r.computed_timezone === london.tz);
    expect(there.filter(r => isHinduObservance(slugOf(r))).length).toBeGreaterThan(200);
    expect(there.filter(r => !isHinduObservance(slugOf(r))).length).toBeGreaterThan(10);
  }, 600_000);

  it('still fills a year of the reference calendar that holds nothing', async () => {
    expect((await materialise(reference, [])).length).toBeGreaterThan(0);
  }, 600_000);
});
