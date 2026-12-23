import { describe, expect, it } from "vitest";

import { DeathTimeClockChangeError, deathTithiCandidates, parseDeathTithiInput } from "./kul-death-tithi";
import { kulTithiRequestKey, resolveNextKulTithiDates, type KulTithiRequest } from "./native-kul-tithi";

const IST = "Asia/Kolkata";
const atPlace = (timeZone: string, date: string, time: string, monthSystem: "amanta" | "purnimanta" = "amanta") =>
  deathTithiCandidates({ date, time, timeZone, monthSystem });
/** A death in India, in the amanta month system unless another is named. */
const at = (date: string, time: string, monthSystem: "amanta" | "purnimanta" = "amanta") => atPlace(IST, date, time, monthSystem);
const labels = (found: ReturnType<typeof at>) => found.map((candidate) => candidate.label);

// On 5 August 2025 in India the tithi changed from Shravana Shukla Ekadashi to Dwadashi at 13:13.
const EKADASHI = "Shravana Shukla Ekadashi";
const DWADASHI = "Shravana Shukla Dwadashi";

describe("the tithi running at the time of death", () => {
  it("gives one tithi when only one ran, and both when it changed", () => {
    expect(labels(at("2025-08-05", "morning"))).toEqual([EKADASHI]);
    expect(at("2025-08-05", "unknown")).toEqual([
      { masa: 5, paksha: "shukla", tithi: 11, monthSystem: "amanta", masaIsAdhika: false, label: EKADASHI, startsAt: "2025-08-04 11:42", endsAt: "2025-08-05 13:13", atRecordedTime: false },
      { masa: 5, paksha: "shukla", tithi: 12, monthSystem: "amanta", masaIsAdhika: false, label: DWADASHI, startsAt: "2025-08-05 13:13", endsAt: "2025-08-06 14:09", atRecordedTime: false },
    ]);
  });

  it("reads each part of the day by itself", () => {
    expect(labels(at("2025-08-05", "early"))).toEqual([EKADASHI]);
    expect(labels(at("2025-08-05", "morning"))).toEqual([EKADASHI]);
    expect(labels(at("2025-08-05", "afternoon"))).toEqual([EKADASHI, DWADASHI]);
    expect(labels(at("2025-08-05", "night"))).toEqual([DWADASHI]);
  });

  it("offers both when an exact time is within half an hour of the change, and marks the one running then", () => {
    const marked = (time: string) => at("2025-08-05", time).map((candidate) => [candidate.label, candidate.atRecordedTime]);
    expect(marked("12:40")).toEqual([[EKADASHI, true]]);
    expect(marked("12:50")).toEqual([[EKADASHI, true], [DWADASHI, false]]);
    expect(marked("13:30")).toEqual([[EKADASHI, false], [DWADASHI, true]]);
    expect(marked("13:50")).toEqual([[DWADASHI, true]]);
  });

  it("reads the time in the time zone of the place of death", () => {
    expect(labels(at("2025-08-15", "02:00"))).toEqual(["Shravana Krishna Shashthi", "Shravana Krishna Saptami"]);
    expect(labels(atPlace("America/New_York", "2025-08-15", "02:00"))).toEqual(["Shravana Krishna Saptami"]);
  });

  it("works for an old date, before standard time", () => {
    expect(labels(at("1850-05-10", "12:00"))).toEqual(["Adhika Vaishakha Krishna Chaturdashi"]);
  });

  it("says when the death was in an added month, and when it was not", () => {
    expect(at("2026-05-25", "10:00")[0]).toMatchObject({ masa: 3, masaIsAdhika: true, label: "Adhika Jyeshtha Shukla Dashami" });
    expect(at("2026-06-25", "10:00")[0]).toMatchObject({ masa: 3, masaIsAdhika: false, label: "Jyeshtha Shukla Ekadashi" });
  });

  it("keeps full moon in the bright fortnight and new moon in the dark one", () => {
    expect(at("2025-08-09", "10:00")[0]).toMatchObject({ paksha: "shukla", tithi: 15, label: "Shravana Shukla Purnima" });
    expect(at("2025-08-23", "10:00")[0]).toMatchObject({ paksha: "krishna", tithi: 15, label: "Shravana Krishna Amavasya" });
  });

  it("reads a part of the day whose edge the clocks skipped", () => {
    // Clocks in Cuba go from midnight to 01:00 on 9 March 2025, so that day has no 00:00.
    expect(atPlace("America/Havana", "2025-03-09", "early").length).toBeGreaterThan(0);
    expect(atPlace("America/Havana", "2025-03-08", "night").length).toBeGreaterThan(0);
  });

  it("names the dark fortnight by the family's month system", () => {
    expect(labels(at("2025-08-18", "10:00"))).toEqual(["Shravana Krishna Dashami"]);
    expect(labels(at("2025-08-18", "10:00", "purnimanta"))).toEqual(["Bhadrapada Krishna Dashami"]);
  });

  it("refuses an exact time the clocks skipped, and still reads that part of the day", () => {
    // Clocks in London went from 01:00 to 02:00 on 30 March 2025.
    expect(() => atPlace("Europe/London", "2025-03-30", "01:30")).toThrow(DeathTimeClockChangeError);
    expect(labels(atPlace("Europe/London", "2025-03-30", "early"))).toEqual(["Chaitra Shukla Pratipada"]);
  });

  // The suggestion is only useful if the saved date then comes out next to the day of death.
  it.each([
    ["2025-08-05", "10:00", "amanta"],
    ["2025-08-05", "20:00", "amanta"],
    ["2025-08-15", "02:00", "amanta"],
    ["2025-08-18", "10:00", "purnimanta"],
    ["2026-05-25", "10:00", "amanta"],
    ["2026-06-10", "10:00", "purnimanta"],
    ["2027-09-21", "03:00", "amanta"],
  ] as const)("finds a day within one day of the death when the tithi of %s %s (%s) is saved", (date, time, monthSystem) => {
    const chosen = at(date, time, monthSystem).find((candidate) => candidate.atRecordedTime)!;
    const request: KulTithiRequest = {
      rule: "afternoon", masa: chosen.masa, paksha: chosen.paksha, tithi: chosen.tithi, monthSystem, masaIsAdhika: chosen.masaIsAdhika,
    };
    const day = (value: string) => Date.parse(`${value}T00:00:00Z`) / 86_400_000;
    const from = new Date((day(date) - 2) * 86_400_000).toISOString().slice(0, 10);
    const found = resolveNextKulTithiDates([request], from, { lat: 23.1765, lon: 75.7885, tz: IST }).get(kulTithiRequestKey(request))?.civilDate;
    expect(found).toBeTruthy();
    expect(Math.abs(day(found!) - day(date))).toBeLessThanOrEqual(1);
  });
});

describe("what may be asked", () => {
  const now = new Date("2026-12-16T00:00:00Z");
  const good = { date: "2025-08-05", time: "13:00", timeZone: IST, monthSystem: "amanta" };
  const parse = (change: Record<string, unknown>) => parseDeathTithiInput({ ...good, ...change }, now);

  it("accepts an exact time or a part of the day, from 1800 to today at that place", () => {
    expect(parse({})).toEqual({ ok: true, input: good });
    for (const time of ["early", "morning", "afternoon", "night", "unknown", "00:00", "23:59"]) expect(parse({ time }).ok, time).toBe(true);
    expect(parse({ date: "1800-01-01" }).ok).toBe(true);
    expect(parse({ date: "2026-12-16" }).ok).toBe(true);
    // 00:00 UTC on the 16th is still the 15th in New York, and the 16th in India.
    expect(parse({ date: "2026-12-16", timeZone: "America/New_York" }).ok).toBe(false);
  });

  it.each([
    ["a day that does not exist", { date: "2025-02-30" }, /real date of death/],
    ["a day before 1800", { date: "1799-12-31" }, /real date of death/],
    ["tomorrow", { date: "2026-12-17" }, /real date of death/],
    ["a date in another shape", { date: "05/08/2025" }, /real date of death/],
    ["no date", { date: undefined }, /real date of death/],
    ["an hour that does not exist", { time: "25:00" }, /HH:MM/],
    ["a time in another shape", { time: "1 pm" }, /HH:MM/],
    ["an empty time", { time: "" }, /HH:MM/],
    ["an unknown part of the day", { time: "evening" }, /HH:MM/],
    ["an inherited property name", { time: "toString" }, /HH:MM/],
    ["an unknown time zone", { timeZone: "Not/A_Zone" }, /time zone/],
    ["no time zone", { timeZone: "" }, /time zone/],
    ["an unknown month system", { monthSystem: "solar" }, /month system/],
  ])("refuses %s", (_name, change, message) => {
    expect(parse(change)).toEqual({ ok: false, error: expect.stringMatching(message) });
  });

  it("refuses a body that is not an object", () => {
    for (const body of [null, undefined, "2025-08-05", []]) expect(parseDeathTithiInput(body, now).ok).toBe(false);
  });
});
