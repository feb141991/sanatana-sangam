import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FESTIVAL_DATE_LOCATION,
  fetchUpcomingFestivals,
  selectUpcomingFestival,
  type PublishedOccurrenceRow,
} from "./festival-city-facts";

const db = vi.hoisted(() => ({
  definitions: { data: [] as unknown[], error: null as unknown },
  occurrences: [] as Array<{ data: unknown[] | null; error: unknown }>,
  ranges: [] as Array<[number, number]>,
}));

// A stand-in for the two reads: every filter returns the builder; the reads end in `in` and `range`.
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      const builder: Record<string, unknown> = {};
      for (const method of ["select", "eq", "gte", "lte", "order"]) builder[method] = () => builder;
      builder.in = () => (table === "observance_definitions" ? Promise.resolve(db.definitions) : builder);
      builder.range = (from: number, to: number) => {
        db.ranges.push([from, to]);
        return Promise.resolve(db.occurrences[db.ranges.length - 1] ?? { data: [], error: null });
      };
      return builder;
    },
  }),
}));

function row(date: string, overrides: Partial<PublishedOccurrenceRow> = {}): PublishedOccurrenceRow {
  return {
    date,
    publication_status: "published",
    calendar_profile: "legacy-ujjain",
    computed_timezone: "Asia/Kolkata",
    computed_latitude: FESTIVAL_DATE_LOCATION.lat,
    computed_longitude: FESTIVAL_DATE_LOCATION.lon,
    is_primary_variant: true,
    observance_definitions: { slug: "diwali" },
    ...overrides,
  } as unknown as PublishedOccurrenceRow;
}
const pick = (rows: PublishedOccurrenceRow[], today: string) => selectUpcomingFestival(rows, "diwali", today);

describe("the year a festival page is about", () => {
  const rows = [row("2026-11-08"), row("2027-10-29")];

  it("stays on this year's date up to and including the day", () => {
    expect(pick(rows, "2026-10-01")).toEqual({ year: 2026, date: "2026-11-08" });
    expect(pick(rows, "2026-11-08")).toEqual({ year: 2026, date: "2026-11-08" });
  });

  it("moves to next year the day after", () => {
    expect(pick(rows, "2026-11-09")).toEqual({ year: 2027, date: "2027-10-29" });
  });

  it("moves on without a next-year date, and says there is none", () => {
    expect(pick([row("2026-03-26")], "2026-12-13")).toEqual({ year: 2027, date: null });
  });

  it("moves on when this year has nothing but next year is less than a festival year away", () => {
    expect(pick([row("2027-11-13")], "2026-12-13")).toEqual({ year: 2027, date: "2027-11-13" });
  });

  it("does not skip a festival that may still be ahead this year", () => {
    expect(pick([row("2027-07-18")], "2026-06-01")).toEqual({ year: 2026, date: null });
    expect(pick([], "2026-12-13")).toEqual({ year: 2026, date: null });
  });

  it("moves on when this year's published rows disagree but are all past", () => {
    const disagreeing = [row("2026-03-26", { is_primary_variant: false }), row("2026-03-27", { is_primary_variant: false })];
    expect(pick(disagreeing, "2026-12-13")).toEqual({ year: 2027, date: null });
    expect(pick(disagreeing, "2026-03-26")).toEqual({ year: 2026, date: null });
  });
});

describe("reading the published calendar for several festivals", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    db.definitions = { data: [], error: null };
    db.occurrences = [];
    db.ranges = [];
  });
  const configured = () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:9");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
    db.definitions = { data: [{ id: "d1", slug: "diwali", tradition: "hindu" }], error: null };
  };
  const stored = (date: string) => ({ ...row(date), definition_id: "d1", observance_definitions: undefined });

  it("reads every page of rows before picking a date", async () => {
    configured();
    db.occurrences = [
      { data: Array.from({ length: 1000 }, () => stored("2026-11-08")), error: null },
      { data: [stored("2027-10-29")], error: null },
    ];
    await expect(fetchUpcomingFestivals(["diwali", "holi"], "2026-11-09")).resolves.toEqual({
      diwali: { year: 2027, date: "2027-10-29" },
      holi: { year: 2026, date: null },
    });
    expect(db.ranges).toEqual([[0, 999], [1000, 1999]]);
  });

  it("throws on a failed read instead of saying nothing is published", async () => {
    configured();
    db.occurrences = [{ data: null, error: { message: "timeout" } }];
    await expect(fetchUpcomingFestivals(["diwali"], "2026-12-13")).rejects.toThrow("unavailable");
    db.definitions = { data: [], error: { message: "timeout" } };
    await expect(fetchUpcomingFestivals(["diwali"], "2026-12-13")).rejects.toThrow("unavailable");
  });
});
