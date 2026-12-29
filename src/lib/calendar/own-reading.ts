/**
 * Which of two days a person sees when Smartas and Vaishnavas keep an observance on different days.
 *
 * A person sees the day of the sampradaya they chose. Everybody else (no sampradaya, not signed in, a job that writes
 * to no one in particular) sees the main day, which is the Smarta one: founder decision, 24 December 2026. Before that
 * the calendar listed both days for people who had signed in and neither for guests. Since 27 December 2026 (founder
 * decision) the other tradition's day is not named beside it either: one person, one day.
 *
 * Every reader of stored dates goes through ownReading(), or through ONLY_MAIN_READING when it asks for no one in
 * particular. Without one of them a person gets the other tradition's fast as well as their own.
 */
type JoinedName = { slug?: string | null } | null | undefined;

export interface ReadingRow {
  variant_key?: string | null;
  date?: string | null;
  occurrence_date?: string | null;
  computed_latitude?: number | null;
  computed_longitude?: number | null;
  computed_timezone?: string | null;
  definition_id?: string | null;
  slug?: string | null;
  observance_definitions?: JoinedName | JoinedName[];
}

/** The two methods saved with the person's sampradaya (tradition_profiles). */
export interface ReadingMethods {
  ekadashiMethod?: string | null;
  janmashtamiMethod?: string | null;
}

const VAISHNAVA_LABEL = /^(vaishnava|gaudiya|sri_vaishnava|swaminarayan)/;

export const isVaishnavaReading = (row: { variant_key?: string | null }) => VAISHNAVA_LABEL.test(row.variant_key ?? '');

/** For a query made for no one in particular: leaves out the Vaishnava day. Use as `.or(ONLY_MAIN_READING)`. */
export const ONLY_MAIN_READING =
  'variant_key.is.null,and(variant_key.not.like.vaishnava*,variant_key.not.like.gaudiya*,variant_key.not.like.sri_vaishnava*,variant_key.not.like.swaminarayan*)';

const slugOf = (row: ReadingRow) => {
  const joined = Array.isArray(row.observance_definitions) ? row.observance_definitions[0] : row.observance_definitions;
  return joined?.slug ?? row.slug ?? row.definition_id ?? '';
};
const dateOf = (row: ReadingRow) => row.date ?? row.occurrence_date ?? '';

function keepsVaishnavaDay(slug: string, methods: ReadingMethods): boolean {
  return slug === 'krishna-janmashtami'
    ? methods.janmashtamiMethod === 'vaishnava_rohini'
    : methods.ekadashiMethod === 'vaishnava_suddha';
}

/**
 * The rows this person sees. `otherDays` holds, for a kept row, the other tradition's row for the same occasion. It only
 * tells the code that two days exist, so a default can be called a default; it is never shown.
 *
 * `onlyIfSure` is for reminders. A row labelled 'smarta' says the Vaishnava day is another one; when that day is not
 * among the rows (not approved, say), a screen may still show the Smarta day to a Vaishnava, a reminder must not.
 */
export function ownReading<T extends ReadingRow>(
  rows: readonly T[],
  methods: ReadingMethods = {},
  { onlyIfSure = false } = {},
): { rows: T[]; otherDays: Map<T, T[]> } {
  const byName = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${slugOf(row)}|${row.computed_latitude ?? ''}|${row.computed_longitude ?? ''}|${row.computed_timezone ?? ''}`;
    byName.set(key, [...(byName.get(key) ?? []), row]);
  }

  const hidden = new Set<T>();
  const otherDays = new Map<T, T[]>();
  for (const sameName of byName.values()) {
    if (!sameName.some(row => isVaishnavaReading(row) || row.variant_key === 'smarta')) continue;
    const wantsVaishnava = keepsVaishnavaDay(slugOf(sameName[0]), methods);
    for (const row of sameName) {
      const others = sameName.filter(other =>
        isVaishnavaReading(other) !== isVaishnavaReading(row)
        && Math.abs(Date.parse(dateOf(other)) - Date.parse(dateOf(row))) <= 3 * 86_400_000);
      // A main day with no Vaishnava day beside it is everybody's, so a Vaishnava keeps it.
      const everybodys = others.length === 0 && !(onlyIfSure && row.variant_key === 'smarta');
      const mine = isVaishnavaReading(row) ? wantsVaishnava : !wantsVaishnava || everybodys;
      if (!mine) hidden.add(row);
      else if (others.length > 0) otherDays.set(row, others.filter(other => dateOf(other) !== dateOf(row)));
    }
  }
  return { rows: rows.filter(row => !hidden.has(row)), otherDays };
}
