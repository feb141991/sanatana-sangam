// Writers that record a person's decision. Their rows often carry the engine's own date source and
// no lock, so the writer's name is what protects them.
// ('manual_engine_run' is an engine run started by hand, so it is not one of these.)
export const HAND_DECIDED_WRITER = /^(founder_instruction|manual_book_date|manual_verified_correction)/;

/** The review notes the date writer writes itself: on the recurring vrats, and on the festivals approved for every year. */
export const WRITER_REVIEW_NOTE = 'Approved for recurring observance notifications; named festivals remain manually curated.';
export const WRITER_FESTIVAL_NOTE = 'Approved for reminders in every year, on the day the calendar rules give (founder, 27 December 2026).';
export const WRITER_JAIN_BUDDHIST_NOTE = 'Approved for reminders in every year, on the day the calendar rules give (founder, 30 December 2026).';

/**
 * A published date carrying a review note the writer did not write: someone approved or corrected it, on
 * the admin festivals page or straight in the database, usually with the engine's writer name and no lock.
 * A withheld row's note says why it waits to be worked out again, so it does not count.
 */
export function hasPersonReviewNote(row: { review_notes?: string | null; publication_status?: string | null }): boolean {
  const note = row.review_notes?.trim();
  return !!note && note !== WRITER_REVIEW_NOTE && note !== WRITER_FESTIVAL_NOTE && note !== WRITER_JAIN_BUDDHIST_NOTE
    && !(row.publication_status ?? '').startsWith('withheld');
}

/**
 * A stored date the Hindu calendar's writer must leave as it is: locked or moved on the admin pages, or decided by the
 * founder. A lock also holds a date an admin hid, until the admin says otherwise.
 */
export function isFixedByPerson(row: {
  locked_for_regeneration?: unknown; manual_date_override?: unknown; final_date_source?: unknown;
  calculated_by?: string | null; review_notes?: unknown; publication_status?: unknown;
}): boolean {
  return row.locked_for_regeneration === true || row.manual_date_override != null || row.final_date_source === 'manual_override'
    || HAND_DECIDED_WRITER.test(row.calculated_by ?? '')
    || hasPersonReviewNote(row as { review_notes?: string | null; publication_status?: string | null });
}
