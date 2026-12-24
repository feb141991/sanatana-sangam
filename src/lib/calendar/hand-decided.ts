// Writers that record a person's decision. Their rows often carry the engine's own date source and
// no lock, so the writer's name is what protects them.
// ('manual_engine_run' is an engine run started by hand, so it is not one of these.)
export const HAND_DECIDED_WRITER = /^(founder_instruction|manual_book_date|manual_verified_correction)/;

/** The only review note the date writer writes itself, on the recurring vrats it approves. */
export const WRITER_REVIEW_NOTE = 'Approved for recurring observance notifications; named festivals remain manually curated.';

/**
 * A published date carrying a review note the writer did not write: someone approved or corrected it, on
 * the admin festivals page or straight in the database, usually with the engine's writer name and no lock.
 * A withheld row's note says why it waits to be worked out again, so it does not count.
 */
export function hasPersonReviewNote(row: { review_notes?: string | null; publication_status?: string | null }): boolean {
  const note = row.review_notes?.trim();
  return !!note && note !== WRITER_REVIEW_NOTE && !(row.publication_status ?? '').startsWith('withheld');
}
