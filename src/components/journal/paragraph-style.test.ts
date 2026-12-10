import { describe, expect, it } from "vitest";
import { getAllJournalEssays } from "@/config/journal";
import { JOURNAL_OPENING_LETTER_CLASS, journalParagraphClass } from "./paragraph-style";

describe("journal paragraph opening letter", () => {
  it("enlarges only the first letter of the essay's first paragraph", () => {
    expect(journalParagraphClass(0, 0, "Because the sun...")).toBe(JOURNAL_OPENING_LETTER_CLASS);
    expect(journalParagraphClass(0, 1, "Second paragraph.")).toBe("");
    expect(journalParagraphClass(2, 0, "First paragraph of a later section.")).toBe("");
  });

  it("never enlarges a bullet", () => {
    expect(journalParagraphClass(0, 0, "  • A bullet")).toBe("");
  });

  it("gives each published essay at most one enlarged letter", () => {
    for (const essay of getAllJournalEssays()) {
      const enlarged = essay.sections.flatMap((section, s) =>
        section.paragraphs.map((p, i) => journalParagraphClass(s, i, p)),
      ).filter(Boolean);
      expect(enlarged.length).toBeLessThanOrEqual(1);
    }
  });
});
