import { describe, expect, it } from "vitest";
import {
  computeAstronomy,
  getLunarMonth,
  getSunriseForDateStr,
} from "@sangam/panchang-engine";

import {
  getKulLocalDate,
  kulTithiRequestKey,
  kulTithiRuleFor,
  kulTithiUnresolvedMessage,
  resolveKulRecurringGregorianDate,
  resolveNextKulTithiDates,
  validateKulCalendarTimezone,
  type KulTithiRequest,
} from "./native-kul-tithi";

const ujjain = { lat: 23.1765, lon: 75.7885, tz: "Asia/Kolkata" };

describe("Native KUL calendar resolution", () => {
  it("resolves the tithi active at the family's local sunrise using the canonical engine", () => {
    const fromDate = "2026-10-03";
    const { sunrise } = getSunriseForDateStr(fromDate, ujjain);
    const month = getLunarMonth(sunrise, "amanta");
    expect(month.ok).toBe(true);
    if (!month.ok) return;
    const tithiIndex = Math.floor(computeAstronomy(sunrise).elongation / 12) + 1;
    const request: KulTithiRequest = {
      rule: "sunrise",
      masa: month.monthIndex + 1,
      paksha: tithiIndex <= 15 ? "shukla" : "krishna",
      tithi: ((tithiIndex - 1) % 15) + 1,
      monthSystem: "amanta",
      masaIsAdhika: month.isAdhika,
    };
    const resolved = resolveNextKulTithiDates([request], fromDate, ujjain);
    expect([...resolved.values()][0]?.civilDate).toBe(fromDate);
  });

  it("uses the KUL's IANA timezone for its local civil-day boundary", () => {
    expect(getKulLocalDate(new Date("2026-10-03T23:30:00.000Z"), "Asia/Kolkata")).toBe("2026-10-04");
    expect(getKulLocalDate(new Date("2026-10-03T23:30:00.000Z"), "Europe/London")).toBe("2026-10-04");
    expect(validateKulCalendarTimezone("Asia/Kolkata")).toBe(true);
    expect(validateKulCalendarTimezone("Not/A_Zone")).toBe(false);
  });

  it("resolves recurring Gregorian dates on the server and handles leap-day fallback", () => {
    expect(resolveKulRecurringGregorianDate("2000-02-29", "2026-02-28", true)).toBe("2026-02-28");
    expect(resolveKulRecurringGregorianDate("2000-02-29", "2028-02-28", true)).toBe("2028-02-29");
    expect(resolveKulRecurringGregorianDate("2020-01-01", "2026-10-03", false)).toBeNull();
  });

  it("labels the fifteenth tithi according to its paksha", () => {
    const requests: KulTithiRequest[] = [
      { rule: "sunrise", masa: 7, paksha: "shukla", tithi: 15, monthSystem: "amanta", masaIsAdhika: false },
      { rule: "afternoon", masa: 7, paksha: "krishna", tithi: 15, monthSystem: "amanta", masaIsAdhika: false },
    ];
    const resolved = resolveNextKulTithiDates(requests, "2026-10-03", ujjain);
    expect([...resolved.values()].map((value) => value.tithiLabel)).toEqual([
      "Ashwin Shukla Purnima",
      "Ashwin Krishna Amavasya",
    ]);
  });
});

// A death anniversary is the yearly shraddha, which the Dharmasindhu (proposed reading) keeps on the day whose
// afternoon has the tithi. Every other family date still follows the tithi at sunrise.
describe("which rule a family date follows", () => {
  const from = "2026-12-16";
  const ask = (rule: "sunrise" | "afternoon", masa: number, paksha: "shukla" | "krishna", tithi: number, extra: Partial<KulTithiRequest> = {}): KulTithiRequest =>
    ({ rule, masa, paksha, tithi, monthSystem: "amanta", masaIsAdhika: false, ...extra });
  const dateOf = (request: KulTithiRequest, start = from) =>
    resolveNextKulTithiDates([request], start, ujjain).get(kulTithiRequestKey(request))?.civilDate;

  it("gives death anniversaries the afternoon rule and everything else sunrise", () => {
    expect(kulTithiRuleFor("death_anniversary")).toBe("afternoon");
    for (const type of ["birthday", "anniversary", "puja", "satsang", "custom"]) expect(kulTithiRuleFor(type), type).toBe("sunrise");
  });

  it("dates a death anniversary on a tithi that no sunrise carries", () => {
    // Bhadrapada Krishna Shashthi 2027 begins after one sunrise and ends before the next.
    expect(dateOf(ask("sunrise", 6, "krishna", 6))).toBeNull();
    expect(dateOf(ask("afternoon", 6, "krishna", 6))).toBe("2027-09-21");
  });

  it("answers the same tithi by each rule, each with its own date", () => {
    const both = [ask("sunrise", 1, "shukla", 10), ask("afternoon", 1, "shukla", 10)];
    const resolved = resolveNextKulTithiDates(both, from, ujjain);
    expect(both.map((request) => resolved.get(kulTithiRequestKey(request))?.civilDate)).toEqual(["2027-04-16", "2027-04-15"]);
  });

  it("keeps a death in an added month in the regular month of a year without one, and in the added month when there is one", () => {
    const added = ask("afternoon", 3, "shukla", 5, { masaIsAdhika: true });
    expect(dateOf(added)).toBe(dateOf(ask("afternoon", 3, "shukla", 5)));
    expect(dateOf(added, "2026-05-01")).toBe("2026-05-20");
  });

  it("names the cause when no date comes, without blaming the family calendar", () => {
    const adhika = ask("sunrise", 3, "shukla", 5, { masaIsAdhika: true });
    expect(dateOf(adhika)).toBeNull();
    expect(kulTithiUnresolvedMessage(adhika)).toContain("Adhika month");
    expect(kulTithiUnresolvedMessage(ask("sunrise", 6, "krishna", 6))).toContain("No sunrise falls on this tithi");
    for (const request of [adhika, ask("sunrise", 6, "krishna", 6), ask("afternoon", 6, "krishna", 6)]) {
      // None of these messages points the person at their location or calendar reference.
      expect(kulTithiUnresolvedMessage(request)).not.toMatch(/location|reference/i);
    }
  });
});
