/**
 * The enlarged first letter opens the essay once. Repeating it on every
 * paragraph (as the page did until 2026-12-10) read as visual noise.
 * Kept under src/components: Tailwind scans it there (not src/lib), so the class is generated.
 */
export const JOURNAL_OPENING_LETTER_CLASS = "first-letter:text-xl";

export function journalParagraphClass(
  sectionIndex: number,
  paragraphIndex: number,
  text: string,
): string {
  const isOpening = sectionIndex === 0 && paragraphIndex === 0;
  const isBullet = text.trimStart().startsWith("•");
  return isOpening && !isBullet ? JOURNAL_OPENING_LETTER_CLASS : "";
}
