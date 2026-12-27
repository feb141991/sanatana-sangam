/**
 * A day on hold in the main calendar is not shown at any other place.
 *
 * Origin 2026-12-27: eleven Buddhist and Jain days of 2027 were on hold in the main calendar and published at another
 * place, among them Losar on 9 March (it is 7 February) and Ullambana on 17 August (it is the 16th).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: vi.fn() }));
// Hindu dates have their own writer, which these cases are not about.
vi.mock('../save-hindu-calendar', () => ({ isHinduCalendarSaved: async () => true, saveHinduCalendar: async () => {} }));
vi.mock('../engine', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  calculateObservancesForYear: vi.fn(),
}));

const { calculateObservancesForYear } = await import('../engine') as unknown as { calculateObservancesForYear: ReturnType<typeof vi.fn> };
const { ensureYearMaterialized } = await import('../resolve-occurrences');
const { copyMainCalendarHolds, COPIED_HOLD_NOTE } = await import('../main-calendar-holds');

const DEFINITIONS: Row[] = [
  { id: 'losar', slug: 'losar-tibetan-new-year', tradition: 'buddhist', active: true },
  { id: 'vesak', slug: 'vesak-buddha-purnima', tradition: 'buddhist', active: true },
  { id: 'loy', slug: 'sangha-day-loy-krathong', tradition: 'buddhist', active: true },
  { id: 'mahavir', slug: 'mahavir-jayanti', tradition: 'jain', active: true },
  { id: 'ravidas', slug: 'guru-ravidas-jayanti', tradition: 'sikh', active: true },
  { id: 'diwali', slug: 'diwali', tradition: 'hindu', active: true },
];
const TOWN = { lat: 51.5, lon: -0.12, tz: 'Europe/London' };
const PROFILE = 'north_indian_purnimanta';
const HELD = 'withheld_disputed';

const row = (id: string, date: string, publication_status: string, more: Row = {}): Row => ({
  id: `${id}@${date}`, definition_id: id, year: 2027, date, occurrence_date: date, publication_status,
  calendar_profile: 'legacy-ujjain', computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
  variant_key: 'legacy-default', locked_for_regeneration: false,
  observance_definitions: DEFINITIONS.find(d => d.id === id), ...more,
});
const inTown = (id: string, date: string, publication_status: string, more: Row = {}) => row(id, date, publication_status, {
  id: `town ${id}@${date}`, calendar_profile: PROFILE, calculated_by: 'lazy_materialize_on_read',
  computed_latitude: TOWN.lat, computed_longitude: TOWN.lon, computed_timezone: TOWN.tz, ...more,
});

/** Everything the town holds, as "name date status". A row saved without a status is published: that is the column's default. */
const town = (db: ReturnType<typeof makeFakeCalendarDb>) => db.rows('observance_occurrences')
  .filter(r => r.computed_latitude === TOWN.lat)
  .map(r => `${r.definition_id} ${r.date} ${r.publication_status ?? 'published'}`).sort();

describe('filling a new place', () => {
  const calculated = (...days: Array<[slug: string, date: string]>) =>
    calculateObservancesForYear.mockReturnValue(days.map(([slug, date]) => ({ slug, date, ruleKey: slug })));
  const fill = async (stored: Row[]) => {
    const db = makeFakeCalendarDb({ observance_definitions: DEFINITIONS, observance_occurrences: stored });
    await ensureYearMaterialized({ supabase: db.client, year: 2027, calendarProfile: PROFILE, location: TOWN });
    return db;
  };
  beforeEach(() => { vi.clearAllMocks(); });

  it('saves a day the main calendar holds as on hold, and the others as published', async () => {
    calculated(['losar-tibetan-new-year', '2027-03-09'], ['vesak-buddha-purnima', '2027-05-20'], ['mahavir-jayanti', '2027-04-18']);
    const db = await fill([row('losar', '2027-03-09', HELD), row('vesak', '2027-05-20', 'published')]);
    expect(town(db)).toEqual(['losar 2027-03-09 withheld_disputed', 'mahavir 2027-04-18 published', 'vesak 2027-05-20 published']);
    // Counted as written, or every visit would work the year out again.
    expect(db.rows('observance_materialisation_manifests')[0]).toMatchObject({ status: 'complete', expected_identity_count: 3 });
  });

  it('leaves a row already stored there as it is', async () => {
    calculated(['losar-tibetan-new-year', '2027-03-09']);
    const own = inTown('losar', '2027-03-09', HELD, { review_notes: 'Held here by an admin.', locked_for_regeneration: true });
    const db = await fill([row('losar', '2027-03-09', HELD), own]);
    expect(db.rows('observance_occurrences').find(r => r.id === own.id)).toMatchObject({ review_notes: 'Held here by an admin.' });
  });

  it('writes nothing when the main calendar cannot be read', async () => {
    calculated(['losar-tibetan-new-year', '2027-03-09']);
    const db = makeFakeCalendarDb({ observance_definitions: DEFINITIONS });
    const unreadable = { from: (table: string) => {
      const query = db.client.from(table);
      if (table === 'observance_occurrences') query.range = () => Promise.resolve({ data: null, error: { message: 'down' } });
      return query;
    } };
    await expect(ensureYearMaterialized({ supabase: unreadable, year: 2027, calendarProfile: PROFILE, location: TOWN })).rejects.toBeTruthy();
    expect(town(db)).toEqual([]);
  });
});

describe('places already stored follow the main calendar every day', () => {
  const copy = async (stored: Row[]) => {
    const db = makeFakeCalendarDb({ observance_definitions: DEFINITIONS, observance_occurrences: stored });
    return { db, result: await copyMainCalendarHolds(db.client, [2027]) };
  };

  it('puts a held day on hold there too, a day earlier or later included', async () => {
    const { db, result } = await copy([
      row('losar', '2027-03-09', HELD), inTown('losar', '2027-03-08', 'published'),
      row('vesak', '2027-05-20', 'published'), inTown('vesak', '2027-05-20', 'published'),
      inTown('mahavir', '2027-04-18', 'published'),
    ]);
    expect(result).toEqual({ held: 1, released: 0 });
    expect(town(db)).toEqual(['losar 2027-03-08 withheld_disputed', 'mahavir 2027-04-18 published', 'vesak 2027-05-20 published']);
  });

  it('shows it again once the main calendar publishes it', async () => {
    const { db, result } = await copy([
      row('losar', '2027-03-09', 'published'), inTown('losar', '2027-03-09', HELD, { review_notes: COPIED_HOLD_NOTE }),
    ]);
    expect(result).toEqual({ held: 0, released: 1 });
    expect(db.rows('observance_occurrences')[1]).toMatchObject({ publication_status: 'published', review_notes: null });
  });

  it('does not lift a hold of the place\'s own, nor hold a day someone settled there', async () => {
    const { db, result } = await copy([
      row('vesak', '2027-05-20', 'published'), inTown('vesak', '2027-05-20', HELD, { review_notes: 'Held by an admin.' }),
      row('losar', '2027-03-09', HELD), inTown('losar', '2027-03-09', 'published', { locked_for_regeneration: true }),
    ]);
    expect(result).toEqual({ held: 0, released: 0 });
    expect(town(db)).toEqual(['losar 2027-03-09 published', 'vesak 2027-05-20 withheld_disputed']);
  });

  it('is not misled by an old held row beside the published day, nor by one of another month', async () => {
    const { result } = await copy([
      row('loy', '2027-11-13', HELD), row('loy', '2027-11-14', 'published'), inTown('loy', '2027-11-13', 'published'),
      row('vesak', '2027-04-20', HELD), inTown('vesak', '2027-05-20', 'published'),
    ]);
    expect(result).toEqual({ held: 0, released: 0 });
  });

  it('leaves a printed SGPC date and the Hindu calendar alone', async () => {
    const { result } = await copy([
      row('ravidas', '2027-02-20', HELD), inTown('ravidas', '2027-02-20', 'published'),
      row('diwali', '2027-10-29', HELD), inTown('diwali', '2027-10-29', 'published'),
    ]);
    expect(result).toEqual({ held: 0, released: 0 });
  });
});
