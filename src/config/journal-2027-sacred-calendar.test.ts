import { bookDays } from "@sangam/dharma-rules";
import { describe, expect, it } from "vitest";
import { CANONICAL_RULES } from "@/lib/calendar/rules";
import { findJournalEssay, getAllJournalEssays } from "./journal";
import { sacredCalendar2027Essay } from "./journal-2027-sacred-calendar";
import { jainCalendar2027Essay } from "./journal-jain-calendar-2027";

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

  // 2026-12-27: both 2027 articles typed 5 September, the day a rule since corrected gave.
  it("gives Samvatsari one day, the day of Rishi Panchami, in both 2027 articles", () => {
    const rows = [...sacredCalendar2027Essay.sections, ...jainCalendar2027Essay.sections].flatMap((section) => section.table?.rows ?? []);
    expect(rows.filter((row) => row[1] === "Samvatsari").map((row) => row[0])).toEqual(["4 September 2027", "Saturday, 4 September 2027"]);
    const rishiPanchami = CANONICAL_RULES.find((rule) => rule.slug === "rishi-panchami");
    expect(bookDays(rishiPanchami!.book_rule!, 2027, { lat: 23.1765, lon: 75.7885, tz: "Asia/Kolkata" }).map((day) => day.date)).toEqual(["2027-09-04"]);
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
