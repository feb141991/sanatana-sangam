/** The one-off that moves every place to the Hindu calendar generator, and puts everything back if asked. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const day = (slug: string, date: string) =>
  ({ slug, date, year: Number(date.slice(0, 4)), variant_key: 'standard', is_primary_variant: true, recurring: false });

vi.mock('../hindu-calendar', () => ({
  buildHinduCalendar: (year: number) => [
    ...Array.from({ length: 200 }, (_, i) => day('shravan-somvar', new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10))),
    day('krishna-janmashtami', `${year}-08-25`),
  ],
  hinduCalendarVersion: () => 'rules-1',
}));

const { restoreHinduCalendar, switchHinduCalendar } = await import('../../../../scripts/switch-hindu-calendar.mjs');

const NOW = new Date('2026-12-25T06:00:00Z');
const UJJAIN = { calendar_profile: 'legacy-ujjain', computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata' };
const SINGAPORE = { calendar_profile: 'legacy-ujjain', computed_latitude: 1.5, computed_longitude: 104, computed_timezone: 'Asia/Singapore' };
const NOBODYS = { ...SINGAPORE, computed_latitude: 51.5, computed_longitude: 0, computed_timezone: 'Europe/London' };

const stored = (id: string, slug: string, date: string, place: Row, more: Row = {}): Row => ({
  id, definition_id: `def-${slug}`, year: Number(date.slice(0, 4)), date, occurrence_date: date, variant_key: 'legacy-default',
  calculated_by: 'cron_job', calculation_version: '2.1.0', final_date_source: 'calculation_engine', publication_status: 'published',
  locked_for_regeneration: false, manual_date_override: null, review_notes: null, batch_id: null, ...place, ...more,
});

const seed = () => ({
  observance_definitions: ['shravan-somvar', 'krishna-janmashtami', 'mahavir-jayanti']
    .map(slug => ({ id: `def-${slug}`, slug, active: true })),
  profiles: [
    { id: 'a', calendar_profile: null, latitude: 1.4, longitude: 103.9, timezone: 'Asia/Singapore' },
    { id: 'b', calendar_profile: 'legacy-ujjain', latitude: 1.6, longitude: 104.1, timezone: 'Asia/Singapore' },
  ],
  observance_occurrences: [
    stored('old-day', 'krishna-janmashtami', '2027-07-27', UJJAIN, { publication_status: 'withheld_disputed', locked_for_regeneration: true }),
    stored('history', 'shravan-somvar', '2026-07-20', UJJAIN, { batch_id: 'batch' }),
    stored('far', 'krishna-janmashtami', '2031-08-10', UJJAIN),
    stored('wrong', 'krishna-janmashtami', '2027-08-24', SINGAPORE),
    stored('nobody', 'krishna-janmashtami', '2026-09-04', NOBODYS),
    stored('jain-nobody', 'mahavir-jayanti', '2027-04-19', NOBODYS),
  ],
  observance_materialisation_batches: [
    { id: 'batch', definition_id: 'def-shravan-somvar', year: 2026, ...UJJAIN },
    { id: 'jain-batch', definition_id: 'def-mahavir-jayanti', year: 2027, ...NOBODYS },
  ],
  festivals: [{ id: 'far', name: 'Janmashtami', year: 2031 }, { id: 'jain-nobody', name: 'Mahavir Jayanti', year: 2027 }],
});

const sorted = (rows: Row[]) => [...rows].map(row => ({ ...row })).sort((a, b) => a.id.localeCompare(b.id));
let db: ReturnType<typeof makeFakeCalendarDb>;
const ids = () => new Set(db.rows('observance_occurrences').map(row => row.id));
const janmashtami = (place: Row, year: number) => db.rows('observance_occurrences')
  .filter(row => row.definition_id === 'def-krishna-janmashtami' && row.year === year
    && row.computed_latitude === place.computed_latitude && row.publication_status === 'published')
  .map(row => row.date);

beforeEach(() => { db = makeFakeCalendarDb(seed()); });

describe('switching to the Hindu calendar generator', () => {
  it('only counts, unless a copy can be kept', async () => {
    const result = await switchHinduCalendar({ supabase: db.client, now: NOW });
    expect(result.deleted).toEqual({ unusedPlaces: 1, farYears: 1, oldHolds: 1 });
    expect(sorted(db.rows('observance_occurrences'))).toEqual(sorted(seed().observance_occurrences));
    expect(db.rows('observance_materialisation_batches')).toHaveLength(2);
  });

  it('leaves the generated days at the reference place and at every saved place, and nothing older', async () => {
    const result = await switchHinduCalendar({ supabase: db.client, now: NOW, keepCopy: () => {} });
    for (const old of ['old-day', 'far', 'wrong', 'nobody']) expect(ids().has(old), old).toBe(false);
    expect(janmashtami(UJJAIN, 2027)).toEqual(['2027-08-25']);
    expect(janmashtami(UJJAIN, 2028)).toEqual(['2028-08-25']);
    expect(janmashtami(SINGAPORE, 2027)).toEqual(['2027-08-25']);
    // Two people a few kilometres apart share one place.
    expect(result.saved.map(({ place, year }) => `${place} ${year}`)).toEqual([
      ...[2026, 2027, 2028].map(year => `legacy-ujjain|23.1765|75.7885|Asia/Kolkata ${year}`),
      ...[2026, 2027].map(year => `legacy-ujjain|1.5|104|Asia/Singapore ${year}`),
    ]);
  });

  it('leaves days gone by, and the other traditions, alone', async () => {
    await switchHinduCalendar({ supabase: db.client, now: NOW, keepCopy: () => {} });
    expect(ids().has('history')).toBe(true);
    expect(ids().has('jain-nobody')).toBe(true);
    expect(db.rows('observance_materialisation_batches').map(row => row.id)).toEqual(['jain-batch']);
  });

  it('deletes nothing when the copy could not be kept', async () => {
    const full = () => { throw new Error('disk full'); };
    await expect(switchHinduCalendar({ supabase: db.client, now: NOW, keepCopy: full })).rejects.toThrow('disk full');
    expect(sorted(db.rows('observance_occurrences'))).toEqual(sorted(seed().observance_occurrences));
  });

  it('can be undone from the copy', async () => {
    let copy: any;
    await switchHinduCalendar({ supabase: db.client, now: NOW, keepCopy: kept => { copy = JSON.parse(JSON.stringify(kept)); } });
    // The database's own trigger does this when an occurrence is deleted.
    db.rows('festivals').splice(0, 1);
    await restoreHinduCalendar(db.client, copy);
    expect(sorted(db.rows('festivals'))).toEqual(sorted(seed().festivals));
    expect(sorted(db.rows('observance_occurrences'))).toEqual(sorted(seed().observance_occurrences));
    expect(sorted(db.rows('observance_materialisation_batches'))).toEqual(sorted(seed().observance_materialisation_batches));
  });
});
