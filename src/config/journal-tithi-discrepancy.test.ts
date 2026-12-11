import { describe, expect, it } from "vitest";
import { findSankrantisBetween } from "@sangam/panchang-engine";
import { getAllJournalEssays } from "./journal";
import { tithiDiscrepancyEssay } from "./journal-tithi-discrepancy";

const essayText = (essay: unknown) => JSON.stringify(essay);

describe("tithi discrepancy essay: claims that must stay supported", () => {
  it("no published essay cites a council analysis or agency standard nothing on record supports", () => {
    // Founder decision 2026-12-10: the "Astrometry Council" statistic had no data behind it.
    for (const essay of getAllJournalEssays()) {
      expect(essayText(essay)).not.toMatch(/Astrometry Council/i);
      expect(essayText(essay)).not.toMatch(/Positional Astronomy Centre standards/i);
    }
  });

  it("no published essay title promises a city count it does not cover", () => {
    // 2026-12-10: the Karwa Chauth essay was titled "Across 40 Global Cities" and names a handful.
    for (const essay of getAllJournalEssays()) {
      expect(`${essay.title} ${essay.subtitle}`).not.toMatch(/\b\d+\s+Global Cities\b/i);
    }
  });

  it("no published essay prints a block quote from the Vratraj, which no edition we hold can check", () => {
    // 2026-12-11: the Karwa Chauth essay printed an English "Vratraj" quote about clouded moonrise that no available
    // edition could confirm and that gave no Sanskrit; it was removed. The Pradosh essay's quote is the same kind and
    // waits for a founder decision. This list may only shrink.
    const awaitingDecision = new Set(["pradosh-vrat-twilight-window-and-shani-pradosham"]);
    const quoting = getAllJournalEssays()
      .filter((essay) => essay.sections.some((section) => /Vratraj|Vrataraj/i.test(section.quote?.source ?? "")))
      .map((essay) => essay.slug);
    expect(quoting.filter((slug) => !awaitingDecision.has(slug))).toEqual([]);
    expect([...awaitingDecision].filter((slug) => !quoting.includes(slug))).toEqual([]);
  });

  it("states the 2027 Meena Sankranti instant exactly as the engine computes it", () => {
    const meena = findSankrantisBetween(
      new Date("2027-03-01T00:00:00Z"),
      new Date("2027-03-31T00:00:00Z"),
    ).find((s) => s.rashi === 11);
    expect(meena).toBeDefined();

    const clock = (timeZone: string) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(meena!.at);

    expect(clock("UTC")).toBe("15 March at 01:19");
    expect(clock("Asia/Kolkata")).toBe("15 March at 06:49");
    expect(clock("America/New_York")).toBe("14 March at 21:19");

    const text = essayText(tithiDiscrepancyEssay);
    expect(text).toContain("01:19 UTC on 15 March 2027");
    expect(text).toContain("06:49 on the morning of Monday 15 March");
    expect(text).toContain("21:19 on the evening of Sunday 14 March");
  });
});
