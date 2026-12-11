import { describe, expect, it } from "vitest";
import { getTraditionHubData, matchesTraditionFilter } from "./tradition-hub";
import { whatIsSikhismEssay } from "@/config/journal-what-is-sikhism";
import { guruGranthSahibEssay } from "@/config/journal-guru-granth-sahib";
import { vaisakhiKhalsaEssay } from "@/config/journal-vaisakhi-khalsa";
import { sukhmaniWaheguruEssay } from "@/config/journal-sukhmani-waheguru-simran";
import { whatIsJainismEssay } from "@/config/journal-what-is-jainism";
import { paryushanaDasLakshanEssay } from "@/config/journal-paryushana-das-lakshan";
import { mahavratasTattvasEssay } from "@/config/journal-mahavratas-seven-tattvas";
import { bhaktamaraDerasarEssay } from "@/config/journal-bhaktamara-derasar";
import { whatIsBuddhismEssay } from "@/config/journal-what-is-buddhism";
import { fourNobleTruthsEssay } from "@/config/journal-four-noble-truths";
import { nobleEightfoldPathEssay } from "@/config/journal-noble-eightfold-path";
import { uposathaVesakEssay } from "@/config/journal-uposatha-vesak";
import { findJournalEssay } from "@/config/journal";
import { JOURNAL_TITLE_MAX_LENGTH, journalDocumentTitle } from "./geo-extractors";

describe("tradition filter and four-dharma hub data", () => {
  it("matches variant tradition labels cleanly under each journal filter tab", () => {
    expect(matchesTraditionFilter("Sikh Dharma", "Sikh Panth")).toBe(true);
    expect(matchesTraditionFilter("Sikh Panth", "Sikh Panth")).toBe(true);
    expect(matchesTraditionFilter("Buddhist", "Buddhist Dharma")).toBe(true);
    expect(matchesTraditionFilter("Buddhist Dharma", "Buddhist Dharma")).toBe(true);
    expect(matchesTraditionFilter("Jain Philosophy", "Jain Dharma")).toBe(true);
    expect(matchesTraditionFilter("Sanatan, Sikh & Jain", "Sikh Panth")).toBe(true);
    expect(matchesTraditionFilter("Buddhist", "Sikh Panth")).toBe(false);
  });

  it("populates courses, observances, and essays for all four tradition hubs", () => {
    for (const slug of ["hindu", "sikh", "buddhist", "jain"] as const) {
      const hub = getTraditionHubData(slug);
      expect(hub).not.toBeNull();
      expect(hub!.paths.length).toBeGreaterThanOrEqual(11);
      expect(hub!.observances.length).toBeGreaterThanOrEqual(2);
      expect(hub!.essays.length).toBeGreaterThan(0);
    }
  });

  it("publishes the 12 Sikh, Jain, and Buddhist pillar essays with valid sources and <=60 char titles", () => {
    const publishedPillars = [
      whatIsSikhismEssay,
      guruGranthSahibEssay,
      vaisakhiKhalsaEssay,
      sukhmaniWaheguruEssay,
      whatIsJainismEssay,
      paryushanaDasLakshanEssay,
      mahavratasTattvasEssay,
      bhaktamaraDerasarEssay,
      whatIsBuddhismEssay,
      fourNobleTruthsEssay,
      nobleEightfoldPathEssay,
      uposathaVesakEssay,
    ];

    expect(publishedPillars).toHaveLength(12);
    for (const essay of publishedPillars) {
      expect(essay.publicationStatus).toBe("published");
      expect(essay.editorialReview?.sourcesVerified).toBe(true);
      expect(findJournalEssay(essay.slug)?.slug).toBe(essay.slug);
      expect(essay.citations.length).toBeGreaterThan(0);
      expect(journalDocumentTitle(essay.title, essay.slug).length).toBeLessThanOrEqual(
        JOURNAL_TITLE_MAX_LENGTH
      );
    }
  });
});
