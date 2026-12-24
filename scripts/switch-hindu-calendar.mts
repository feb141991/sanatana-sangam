/**
 * One-off, for the day the Hindu calendar generator goes live (save-hindu-calendar.ts). Everywhere at once, instead of
 * place by place over several daily runs, it
 *   1. keeps a copy of every stored Hindu row in a local file;
 *   2. deletes the rows no save would ever reach: places nobody has in their profile, years past the ones kept, and two
 *      hidden, locked rows on old wrong days, which would keep the right day out;
 *   3. saves the calendar for the reference place and every place in people's profiles, which deletes what is left of
 *      the older writers there.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/switch-hindu-calendar.mts                     counts only, writes nothing
 *   ... --apply --backup <file>                                                            does it
 *   ... --restore <file>                                                                   puts the copy back
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, the Chaitra Navratri names
 * (20261224100000_register_chaitra_navratri_day_definitions.sql) and the founder's yes. The copy holds the places people
 * saved: keep it out of the repository.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readProfilePlaces, type ProfilePlace } from '../src/lib/calendar/profile-places';
import { readAllRows } from '../src/lib/calendar/read-all-rows';
import { isHinduObservance } from '../src/lib/calendar/rules';
import { saveHinduCalendar, type HinduSaveResult } from '../src/lib/calendar/save-hindu-calendar';

type Row = Record<string, any>;

const UJJAIN: ProfilePlace = { calendarProfile: 'legacy-ujjain', lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };

/** Hidden and locked during a dispute, on days the council, the rules and Drik Panchang all reject. */
const OLD_HOLDS = ['krishna-janmashtami 2027-07-27', 'karva-chauth 2028-11-06'];

const keyOf = (place: ProfilePlace) => [place.calendarProfile, place.lat, place.lon, place.tz].join('|');
const placeOf = (row: Row) =>
  `${row.calendar_profile}|${row.computed_latitude}|${row.computed_longitude}|${row.computed_timezone}`;

async function readHindu(supabase: any, table: string): Promise<Row[]> {
  const rows = await readAllRows<Row>((from, to) => supabase
    .from(table).select('*, observance_definitions!inner(slug)').order('id').range(from, to));
  return rows
    .map(({ observance_definitions: joined, ...row }): Row => ({ ...row, slug: (Array.isArray(joined) ? joined[0] : joined).slug }))
    .filter(row => isHinduObservance(row.slug));
}

async function inHundreds(rows: Row[], write: (some: Row[]) => PromiseLike<{ error: unknown }>) {
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await write(rows.slice(i, i + 100));
    if (error) throw error;
  }
}
const remove = (supabase: any, table: string, rows: Row[]) =>
  inHundreds(rows, some => supabase.from(table).delete().in('id', some.map(row => row.id)));

/** `festivals` is an old list; the database takes a row out of it whenever the occurrence of the same id is written or deleted. */
export interface Copy { rows: Row[]; batches: Row[]; festivals: Row[] }

export async function switchHinduCalendar({ supabase, now = new Date(), keepCopy }: {
  supabase: any;
  now?: Date;
  /** Given: called with the copy before anything is deleted. Left out: counts only. */
  keepCopy?: (copy: Copy) => void;
}) {
  const places = (await readProfilePlaces(supabase)).filter(place => keyOf(place) !== keyOf(UJJAIN));
  const kept = new Set([UJJAIN, ...places].map(keyOf));
  const thisYear = now.getUTCFullYear();
  const lastYear = thisYear + 2;

  const rows = await readHindu(supabase, 'observance_occurrences');
  const batches = await readHindu(supabase, 'observance_materialisation_batches');
  const hinduIds = new Set(rows.map(row => row.id));
  const festivals = (await readAllRows<Row>((from, to) => supabase.from('festivals').select('*').order('id').range(from, to)))
    .filter(row => hinduIds.has(row.id));
  const unusedPlaces = rows.filter(row => !kept.has(placeOf(row)));
  const farYears = rows.filter(row => kept.has(placeOf(row)) && row.year > lastYear);
  const oldHolds = rows.filter(row => row.publication_status !== 'published' && OLD_HOLDS.includes(`${row.slug} ${row.date}`));

  if (keepCopy) {
    keepCopy({ rows, batches, festivals });
    await remove(supabase, 'observance_occurrences', [...new Set([...unusedPlaces, ...farYears, ...oldHolds])]);
    await remove(supabase, 'observance_materialisation_batches', batches);
  }

  const saved: Array<HinduSaveResult & { place: string }> = [];
  for (const where of [UJJAIN, ...places]) {
    for (const year of where === UJJAIN ? [thisYear, thisYear + 1, lastYear] : [thisYear, thisYear + 1]) {
      const { calendarProfile, ...place } = where;
      const result = await saveHinduCalendar({ supabase, year, calendarProfile, place, now, commit: !!keepCopy });
      saved.push({ place: keyOf(where), ...result });
    }
  }
  return {
    storedBefore: rows.length,
    deleted: { unusedPlaces: unusedPlaces.length, farYears: farYears.length, oldHolds: oldHolds.length },
    saved,
  };
}

/** Back to the copy: the rows this wrote go, the ones it changed or deleted return as they were. */
export async function restoreHinduCalendar(supabase: any, copy: Copy) {
  const before = new Set(copy.rows.map(row => row.id));
  const now = await readHindu(supabase, 'observance_occurrences');
  await remove(supabase, 'observance_occurrences', now.filter(row => !before.has(row.id)));
  const put = (table: string, rows: Row[]) =>
    inHundreds(rows, some => supabase.from(table).upsert(some.map(({ slug: _slug, ...row }) => row), { onConflict: 'id' }));
  await put('observance_materialisation_batches', copy.batches); // the rows point at them
  await put('observance_occurrences', copy.rows);
  await put('festivals', copy.festivals); // last: writing an occurrence takes its row out
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const after = (flag: string) => process.argv[process.argv.indexOf(flag) + 1];

  if (process.argv.includes('--restore')) {
    await restoreHinduCalendar(supabase, JSON.parse(readFileSync(after('--restore'), 'utf8')));
    console.log('Put back.');
  } else {
    const file = process.argv.includes('--backup') ? after('--backup') : undefined;
    if (process.argv.includes('--apply') && !file) throw new Error('--apply needs --backup <file>');
    const result = await switchHinduCalendar({
      supabase,
      keepCopy: process.argv.includes('--apply') ? copy => writeFileSync(file!, JSON.stringify(copy), { flag: 'wx' }) : undefined,
    });
    console.log(JSON.stringify(result, null, 2));
  }
}
