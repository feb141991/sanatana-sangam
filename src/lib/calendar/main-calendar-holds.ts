/**
 * A day on hold in the main (reference) calendar is on hold at every place.
 *
 * A person holds or approves a Buddhist, Jain or Sikh day once, in the main calendar. The other places' rows are worked
 * out from the rules, which know nothing of that. The Hindu calendar has its own writer and is not touched here.
 */
import { isFixedByPerson } from './hand-decided';
import { readAllRows } from './read-all-rows';
import { sgpcProofToAdd } from './regional-calendar-provenance';
import { whereCalculationPlace } from './response-location';

/** Marks a hold copied from the main calendar: only these are lifted when the main calendar lifts its own. */
export const COPIED_HOLD_NOTE = 'On hold because the main calendar holds this day.';
export const COPIED_HOLD = { publication_status: 'withheld_disputed', review_notes: COPIED_HOLD_NOTE } as const;

const MAIN_PROFILE = 'legacy-ujjain';
// One occurrence can fall a day or two apart at two places. Further apart it is another day, held for its own reason.
const SAME_OCCURRENCE_DAYS = 2;
const UPDATE_SIZE = 200;

interface Day { definition_id: string; date: string }

const daysApart = (a: string, b: string) =>
  Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

/** What the main calendar holds in these years. */
export async function readMainCalendarHolds(supabase: any, years: number[]) {
  const mainDays = await readAllRows<Day & { publication_status: string }>((from, to) => whereCalculationPlace(
    supabase.from('observance_occurrences')
      .select('id, definition_id, date, publication_status, observance_definitions!inner(tradition)')
      .in('year', years)
      .eq('calendar_profile', MAIN_PROFILE)
      .filter('observance_definitions.tradition', 'not.in', '(hindu,all)'),
    null,
  ).order('id').range(from, to));

  return {
    /** The names it has any unpublished day of. */
    definitionIds: [...new Set(mainDays.filter(day => day.publication_status !== 'published').map(day => day.definition_id))],
    /**
     * Whether it has this day and no published row for it. A date SGPC prints is never held: that calendar settles it
     * wherever the person lives.
     */
    holds(slug: string, { definition_id, date }: Day): boolean {
      if (sgpcProofToAdd(slug, date, null)) return false;
      const same = mainDays.filter(day =>
        day.definition_id === definition_id && daysApart(day.date, date) <= SAME_OCCURRENCE_DAYS);
      return same.length > 0 && !same.some(day => day.publication_status === 'published');
    },
  };
}

/**
 * Brings the days already stored at other places in line with the main calendar, both ways. A day a person settled at
 * its own place, and a hold that was not copied from the main calendar, stay as they are.
 */
export async function copyMainCalendarHolds(supabase: any, years: number[]): Promise<{ held: number; released: number }> {
  const main = await readMainCalendarHolds(supabase, years);
  const isHeld = (row: any) => main.holds([row.observance_definitions].flat()[0]?.slug ?? '', row);
  const read = (narrow: (query: any) => any) => readAllRows<any>((from, to) => narrow(
    supabase.from('observance_occurrences')
      .select('id, definition_id, date, publication_status, review_notes, locked_for_regeneration, manual_date_override, '
        + 'final_date_source, calculated_by, observance_definitions!inner(slug)')
      .in('year', years),
  ).order('id').range(from, to));

  // The main calendar's own published rows come along too, and are never held: each is its own published day.
  const [published, copied] = await Promise.all([
    main.definitionIds.length === 0 ? [] : read(query => query
      .in('definition_id', main.definitionIds).eq('publication_status', 'published')),
    read(query => query.eq('review_notes', COPIED_HOLD_NOTE)),
  ]);
  const toHold = published.filter(row => isHeld(row) && !isFixedByPerson(row));
  const toRelease = copied.filter(row => row.publication_status === COPIED_HOLD.publication_status && !isHeld(row));

  // Each write repeats its condition, so a row someone changed since the read is left alone.
  const write = async (rows: any[], values: Record<string, unknown>, column: string, stillIs: string) => {
    for (let i = 0; i < rows.length; i += UPDATE_SIZE) {
      const { error } = await supabase.from('observance_occurrences').update(values)
        .in('id', rows.slice(i, i + UPDATE_SIZE).map(row => row.id)).eq(column, stillIs);
      if (error) throw error;
    }
  };
  await write(toHold, COPIED_HOLD, 'publication_status', 'published');
  await write(toRelease, { publication_status: 'published', review_notes: null }, 'review_notes', COPIED_HOLD_NOTE);
  return { held: toHold.length, released: toRelease.length };
}
