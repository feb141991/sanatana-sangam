import { bookDays } from "@sangam/dharma-rules";
import { describe, expect, it } from "vitest";
import { findJournalEssay, getAllJournalEssays } from "./journal";
import { sacredCalendar2027Essay } from "./journal-2027-sacred-calendar";

describe("2027 sacred calendar journal essay", () => {
  const fullText = JSON.stringify(sacredCalendar2027Essay);

  it("is published with verified editorial review and exposed through public journal readers", () => {
    expect(sacredCalendar2027Essay.publicationStatus).toBe("published");
    expect(sacredCalendar2027Essay.editorialReview?.sourcesVerified).toBe(true);
    expect(findJournalEssay(sacredCalendar2027Essay.slug)?.slug).toBe(sacredCalendar2027Essay.slug);
    expect(getAllJournalEssays().some((e) => e.slug === sacredCalendar2027Essay.slug)).toBe(true);
  });

  it("includes verified 2027 observance dates and withholds disputed dates like Janmashtami 2027", () => {
    for (const confirmedDate of [
      "13 January 2027",
      "15 January 2027",
      "6 March 2027",
      "22 March 2027",
      "14 April 2027",
      "19 April 2027",
      "18 July 2027",
      "4 September 2027",
      "5 September 2027",
      "29 October 2027",
      "13 November 2027",
    ]) {
      expect(fullText).toContain(confirmedDate);
    }

    // Janmashtami 2027 is withheld_disputed between 2027-08-24 and 2027-08-25 in observance_occurrences.
    expect(fullText).not.toContain("24 August 2027");
    expect(fullText).not.toContain("25 August 2027");
  });

  // 2026-12-24: the table typed 14 January while the register and the festival page said 15.
  it("gives Makar Sankranti the day the sunset rule gives at each place it names", () => {
    const dayAt = (lat: number, lon: number, tz: string) =>
      bookDays({ id: "makar_sankranti" }, 2027, { lat, lon, tz }).map((day) => day.date);
    expect(dayAt(23.1765, 75.7885, "Asia/Kolkata")).toEqual(["2027-01-15"]);
    expect(dayAt(51.5074, -0.1278, "Europe/London")).toEqual(["2027-01-14"]);
    expect(dayAt(40.7128, -74.006, "America/New_York")).toEqual(["2027-01-14"]);

    const rows = sacredCalendar2027Essay.sections.flatMap((section) => section.table?.rows ?? []);
    expect(rows.filter((row) => row[1] === "Makar Sankranti").map((row) => row[0])).toEqual(["15 January 2027"]);
    expect(fullText).not.toContain("Makar Sankranti (14 January");
  });

  it("carries non-empty citations and fasting safety guidance", () => {
    expect(sacredCalendar2027Essay.citations.length).toBeGreaterThan(0);
    for (const c of sacredCalendar2027Essay.citations) {
      expect(c.text.trim().length).toBeGreaterThan(0);
      expect(c.reference.trim().length).toBeGreaterThan(0);
    }
    expect(sacredCalendar2027Essay.practiceGuidance.steps.join(" ")).toContain("consult a physician");
  });
});
