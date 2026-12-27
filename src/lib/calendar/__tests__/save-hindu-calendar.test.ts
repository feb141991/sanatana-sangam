/**
 * Saving the Hindu calendar, against a database that behaves like the real one. The generator is stood in for by a
 * made-up year: hindu-calendar.*.test.ts check the real one.
 *
 * Origin: 24 December 2026. Two writers saved Hindu dates in different ways and neither removed what an earlier rule
 * had left, so old and new days stood side by side.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isFixedByPerson } from '../hand-decided';
import { CANONICAL_RULES, isHinduObservance } from '../rules';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const generator = vi.hoisted(() => ({ days: [] as any[], version: 'rules-1' }));
vi.mock('../hindu-calendar', () => ({
  buildHinduCalendar: () => generator.days,
  hinduCalendarVersion: () => generator.version,
}));

const { APPROVED_FESTIVALS, isApprovedForReminders, isHinduCalendarSaved, saveHinduCalendar, saveReferenceHinduCalendar } =
  await import('../save-hindu-calendar');

const NOW = new Date('2027-03-10T06:00:00Z');
const ujjain = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const day = (slug: string, date: string, more: object = {}) =>
  ({ slug, date, year: 2027, variant_key: 'standard', is_primary_variant: true, recurring: false, ...more });

/** Enough days to be a year. */
const filler = () => Array.from({ length: 200 }, (_, i) =>
  day('shravan-somvar', new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), { recurring: true }));

const SLUGS = ['shravan-somvar', 'diwali', 'holi', 'kamika-ekadashi', 'saphala-ekadashi', 'pradosh-vrat', 'ekadashi-shraddha',
  'krishna-janmashtami', 'mahavir-jayanti'];
const definitions = SLUGS.map(slug => ({ id: `def-${slug}`, slug, active: true }));

const stored = (slug: string, date: string, more: Row = {}): Row => ({
  id: `old-${slug}-${date}`, definition_id: `def-${slug}`, year: 2027, date, occurrence_date: date, calendar_profile: 'legacy-ujjain',
  variant_key: 'legacy-default', computed_latitude: ujjain.lat, computed_longitude: ujjain.lon, computed_timezone: ujjain.tz,
  calculated_by: 'cron_job', calculation_version: '2.1.0', final_date_source: 'calculation_engine', publication_status: 'published',
  locked_for_regeneration: false, manual_date_override: null, review_notes: null, batch_id: null, ...more,
});

function database(rows: Row[] = [], options: Parameters<typeof makeFakeCalendarDb>[1] = {}, batches: Row[] = []) {
  const db = makeFakeCalendarDb({
    observance_definitions: definitions, observance_occurrences: rows, observance_materialisation_batches: batches,
  }, options);
  return {
    ...db,
    save: (more: object = {}) => saveHinduCalendar({ supabase: db.client, year: 2027, now: NOW, ...more }),
    of: (slug: string) => db.rows('observance_occurrences').filter(row => row.definition_id === `def-${slug}`)
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
const dates = (rows: Row[]) => rows.map(row => row.date);

beforeEach(() => { generator.days = filler(); generator.version = 'rules-1'; });

describe('what is stored after a save', () => {
  it('is the generated year, for a place that had nothing', async () => {
    generator.days.push(day('diwali', '2027-10-29'), day('holi', '2027-03-01'));
    const db = database();
    const result = await db.save();
    expect(result).toMatchObject({ added: 202, kept: 0, removed: 0 });
    expect(db.of('holi')).toHaveLength(1); // the days already gone by too
    expect(db.of('diwali')[0]).toMatchObject({
      date: '2027-10-29', occurrence_date: '2027-10-29', calculated_by: 'hindu_calendar', calculation_version: 'rules-1',
      publication_status: 'published', final_date_source: 'calculation_engine_reviewed', spiritual_tradition: null,
    });
  });

  it('drops a day the rules no longer give, and one of another name an old rule left', async () => {
    generator.days.push(day('diwali', '2027-10-29'));
    const db = database([stored('diwali', '2027-10-28'), stored('krishna-janmashtami', '2027-07-27')]);
    await db.save();
    expect(dates(db.of('diwali'))).toEqual(['2027-10-29']);
    expect(db.of('krishna-janmashtami')).toEqual([]);
  });

  it('leaves days gone by, other years, other places and other traditions exactly as they were', async () => {
    generator.days.push(day('diwali', '2027-10-29'), day('holi', '2027-03-02'));
    const untouched = [
      stored('holi', '2027-03-01'),
      stored('diwali', '2028-10-17', { year: 2028 }),
      stored('diwali', '2027-10-28', { id: 'london', computed_latitude: 51.5, computed_longitude: 0, computed_timezone: 'Europe/London' }),
      stored('diwali', '2027-10-28', { id: 'north', calendar_profile: 'north_indian_purnimanta' }),
      stored('mahavir-jayanti', '2027-04-19'),
    ];
    const db = database(untouched);
    await db.save();
    for (const row of untouched) expect(db.rows('observance_occurrences')).toContainEqual(row);
    expect(dates(db.of('holi'))).toEqual(['2027-03-01']);
  });

  it('does not change when it is saved again', async () => {
    generator.days.push(day('diwali', '2027-10-29'), day('pradosh-vrat', '2027-05-05', { recurring: true }));
    const db = database([stored('diwali', '2027-10-28')]);
    await db.save();
    const first = structuredClone(db.rows('observance_occurrences'));
    expect(await db.save()).toMatchObject({ added: 0, removed: 0 });
    expect(db.rows('observance_occurrences')).toEqual(first);
  });

  it('keeps two of one name in a year, and gives the two readings of one day the same key', async () => {
    generator.days.push(
      day('saphala-ekadashi', '2027-04-03'), day('saphala-ekadashi', '2027-12-23'),
      day('kamika-ekadashi', '2027-07-29', { variant_key: 'smarta' }),
      day('kamika-ekadashi', '2027-07-30', { variant_key: 'vaishnava_vidhava', is_primary_variant: false }),
    );
    const db = database([stored('kamika-ekadashi', '2027-07-30')]);
    await db.save();
    const [first, second] = db.of('saphala-ekadashi');
    expect(first.series_instance_key).not.toBe(second.series_instance_key);
    const kamika = db.of('kamika-ekadashi');
    expect(kamika.map(row => [row.date, row.variant_key])).toEqual([['2027-07-29', 'smarta'], ['2027-07-30', 'vaishnava_vidhava']]);
    expect(kamika[0].series_instance_key).toBe(kamika[1].series_instance_key);
  });
});

describe('what a person decided', () => {
  const approved = {
    review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed', reviewed_at: '2026-11-01',
    verification_confidence: 'high', final_date_source: 'calculation_engine_reviewed',
  };

  it('an approval stays on the day it was given for, in the same row', async () => {
    generator.days.push(day('diwali', '2027-10-29'));
    const db = database([stored('diwali', '2027-10-29', { id: 'approved', ...approved })]);
    await db.save();
    expect(db.of('diwali')).toHaveLength(1);
    expect(db.of('diwali')[0]).toMatchObject({ id: 'approved', review_status: 'reviewed', reviewed_at: '2026-11-01', verification_confidence: 'high' });
  });

  it('an approval does not pass to another day', async () => {
    generator.days.push(day('ekadashi-shraddha', '2027-09-26'));
    const db = database([stored('ekadashi-shraddha', '2027-09-25', approved)]);
    await db.save();
    expect(db.of('ekadashi-shraddha').map(row => [row.date, row.review_status])).toEqual([['2027-09-26', null]]);
  });

  it.each([
    ['locked', { locked_for_regeneration: true }],
    ['moved on the admin page', { manual_date_override: '2027-10-28', final_date_source: 'manual_override' }],
    ['decided by the founder', { calculated_by: 'founder_instruction_20261221' }],
    ['approved with a note', { review_notes: 'Reviewed from Shoonaya admin festival calendar' }],
  ])('a day that is %s stays, and the generator\'s day is not put beside it', async (_name, marks) => {
    generator.days.push(day('diwali', '2027-10-29'));
    const given = stored('diwali', '2027-10-28', marks);
    const db = database([given]);
    expect(await db.save()).toMatchObject({ fixedByPerson: 1 });
    expect(db.of('diwali')).toEqual([given]);
  });

  it('a fixed fast stands for its own fortnight only', async () => {
    generator.days.push(day('pradosh-vrat', '2027-05-05', { recurring: true }), day('pradosh-vrat', '2027-05-19', { recurring: true }));
    const db = database([stored('pradosh-vrat', '2027-05-04', { locked_for_regeneration: true })]);
    await db.save();
    expect(dates(db.of('pradosh-vrat'))).toEqual(['2027-05-04', '2027-05-19']);
  });

  it('a day hidden because its date was in doubt is shown, unapproved, once the rules give it', async () => {
    generator.days.push(day('ekadashi-shraddha', '2027-09-26'));
    const db = database([stored('ekadashi-shraddha', '2027-09-26', {
      ...approved, publication_status: 'withheld_disputed', review_notes: 'Withheld by an old clean-up.',
    })]);
    await db.save();
    expect(db.of('ekadashi-shraddha')[0]).toMatchObject({ publication_status: 'published', review_status: null, review_notes: null });
  });
});

describe('which days may send a reminder', () => {
  const mayRemind = (row: Row) =>
    row.review_status === 'reviewed' && row.verification_status === 'verified' && row.audit_status === 'completed';

  it('the monthly fasts, every named Ekadashi and the approved festivals, both readings; no other name', async () => {
    generator.days.push(
      day('pradosh-vrat', '2027-05-05', { recurring: true }), day('diwali', '2027-10-29'), day('ekadashi-shraddha', '2027-09-26'),
      day('kamika-ekadashi', '2027-07-29', { variant_key: 'smarta' }),
      day('kamika-ekadashi', '2027-07-30', { variant_key: 'vaishnava_vidhava', is_primary_variant: false }),
    );
    const db = database();
    await db.save();
    expect(db.of('pradosh-vrat').every(mayRemind)).toBe(true);
    expect(db.of('kamika-ekadashi').map(mayRemind)).toEqual([true, true]);
    expect(db.of('diwali').map(mayRemind)).toEqual([true]);
    expect(db.of('ekadashi-shraddha').some(mayRemind)).toBe(false);
    expect(db.of('shravan-somvar').some(mayRemind)).toBe(false);
  });

  // 27 December 2026: an approval was one row of one year, so most big festivals sent no reminder at all.
  it('an approved festival follows the rules to another day, because the writer\'s own note does not hold it', async () => {
    generator.days.push(day('diwali', '2027-10-29'));
    const db = database();
    await db.save();
    const [before] = db.of('diwali');
    expect(isFixedByPerson(before)).toBe(false);
    generator.days = [...filler(), day('diwali', '2027-10-30')];
    await db.save();
    expect(db.of('diwali').map(row => [row.date, mayRemind(row)])).toEqual([['2027-10-30', true]]);
  });

  it('every approved festival is a Hindu name with one rule of its own', () => {
    expect(APPROVED_FESTIVALS.size).toBe(43);
    const names = new Set(CANONICAL_RULES.flatMap(rule => [rule.slug, ...(rule.sub_observances ?? []).map(sub => sub.slug)]));
    expect([...APPROVED_FESTIVALS].filter(slug => !names.has(slug) || !isHinduObservance(slug))).toEqual([]);
    expect(isApprovedForReminders('navratri-day-1-shailaputri')).toBe(false);
  });
});

describe('when something goes wrong', () => {
  it('saves nothing when the generator gives far too few days', async () => {
    generator.days = generator.days.slice(0, 20);
    const old = stored('diwali', '2027-10-28');
    const db = database([old]);
    await expect(db.save()).rejects.toThrow('nothing was saved');
    expect(db.rows('observance_occurrences')).toEqual([old]);
  });

  it('keeps the old days when the database refuses the new ones', async () => {
    generator.days.push(day('diwali', '2027-10-29'));
    const old = stored('diwali', '2027-10-28');
    const db = database([old], { refuse: (_table, row) => row.date === '2027-10-29' });
    await expect(db.save()).rejects.toMatchObject({ code: '23514' });
    expect(db.rows('observance_occurrences')).toEqual([old]);
  });

  it('writes nothing in a trial run, and says what it would do', async () => {
    generator.days.push(day('diwali', '2027-10-29'));
    const old = stored('diwali', '2027-10-28');
    const db = database([old]);
    expect(await db.save({ commit: false })).toMatchObject({ removed: 1 });
    expect(db.rows('observance_occurrences')).toEqual([old]);
  });

  it('goes on with the next year when one fails, and reports it', async () => {
    generator.days = generator.days.slice(0, 20);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = await saveReferenceHinduCalendar({ supabase: database().client, years: [2027, 2028], commit: true });
    expect(result.failures.map(failure => failure.year)).toEqual([2027, 2028]);
  });

  it('names what has no definition instead of losing it silently', async () => {
    generator.days.push(day('chaitra-navratri-day-1-shailaputri', '2027-04-07'));
    expect((await database().save()).noDefinition).toEqual(['chaitra-navratri-day-1-shailaputri']);
  });
});

describe('whether a year has to be worked out again', () => {
  beforeEach(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); return () => { vi.useRealTimers(); }; });
  const isSaved = (db: ReturnType<typeof database>) =>
    isHinduCalendarSaved({ supabase: db.client, year: 2027, calendarProfile: 'legacy-ujjain', place: ujjain });

  it('no after a save; yes when a rule changes', async () => {
    const db = database([stored('holi', '2027-03-01')]); // history does not count
    expect(await isSaved(database())).toBe(false);
    await db.save();
    expect(await isSaved(db)).toBe(true);
    generator.version = 'rules-2';
    expect(await isSaved(db)).toBe(false);
  });

  it('yes while a day of an older writer is left, but not for a day a person fixed', async () => {
    const db = database();
    await db.save();
    db.rows('observance_occurrences').push(stored('diwali', '2027-10-28', { locked_for_regeneration: true }));
    expect(await isSaved(db)).toBe(true);
    db.rows('observance_occurrences').push(stored('holi', '2027-03-23'));
    expect(await isSaved(db)).toBe(false);
  });

  it('yes when all a place holds is a day a person fixed', async () => {
    expect(await isSaved(database([stored('diwali', '2027-10-28', { locked_for_regeneration: true })]))).toBe(false);
  });
});

it('drops the batches an older writer opened for Hindu names, and no others', async () => {
  const batch = (id: string, slug: string) => ({
    id, definition_id: `def-${slug}`, year: 2027, calendar_profile: 'legacy-ujjain', computed_latitude: ujjain.lat,
    computed_longitude: ujjain.lon, computed_timezone: ujjain.tz, status: 'partial',
  });
  const db = database([], {}, [batch('hindu', 'diwali'), batch('jain', 'mahavir-jayanti')]);
  await db.save();
  expect(db.rows('observance_materialisation_batches').map(row => row.id)).toEqual(['jain']);
});
