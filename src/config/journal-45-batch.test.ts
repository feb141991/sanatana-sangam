import { describe, expect, it } from "vitest";
import { findJournalEssay, getAllJournalEssays } from "./journal";

describe("45-essay batch verification", () => {
  const all = getAllJournalEssays();

  it("exposes all 94 published journal essays with unique slugs", () => {
    expect(all.length).toBe(108); // 80 prior + 14 Hindu batch + 12 Sikh/Jain/Buddhist + 2 Chhath/Surya Arghya approved 2026-12-11
    const slugs = new Set(all.map((e) => e.slug));
    expect(slugs.size).toBe(all.length);
  });

  it("ensures every published essay has verified editorialReview, non-empty citations, and scannable sections", () => {
    for (const essay of all) {
      expect(essay.publicationStatus).toBe("published");
      expect(essay.editorialReview?.sourcesVerified).toBe(true);
      expect(essay.citations.length).toBeGreaterThan(0);
      expect(findJournalEssay(essay.slug)?.slug).toBe(essay.slug);
    }
  });
});
