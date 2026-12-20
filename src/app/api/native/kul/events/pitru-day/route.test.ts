import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getApiUser = vi.fn();
vi.mock("@/lib/api-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-auth")>()),
  getApiUser: (...args: unknown[]) => getApiUser(...args),
}));

const resolveNativeKulMembership = vi.fn();
vi.mock("@/lib/native-kul", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/native-kul")>()),
  resolveNativeKulMembership: (...args: unknown[]) => resolveNativeKulMembership(...args),
}));

import { PATCH } from "./route";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const LUNAR_DEATH = { id: EVENT_ID, event_type: "death_anniversary", date_system: "tithi" };

type Result = { data: unknown; error: { code: string } | null };

/** `read` answers the first query on the table, `write` the update. */
function supabase(read: Result, write: Result = { data: { id: EVENT_ID }, error: null }) {
  const writes: Array<Record<string, unknown>> = [];
  const filters: Array<[string, unknown]> = [];
  let calls = 0;
  return {
    writes,
    filters,
    client: {
      from() {
        const result = calls++ === 0 ? read : write;
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: (column: string, value: unknown) => { filters.push([column, value]); return builder; },
          update: (value: Record<string, unknown>) => { writes.push(value); return builder; },
          maybeSingle: async () => result,
        };
        return builder;
      },
    },
  };
}

function patch(body: unknown) {
  return PATCH(new NextRequest("https://shoonaya.com/api/native/kul/events/pitru-day", {
    method: "PATCH", body: JSON.stringify(body),
  }));
}

function signedIn(client: unknown, role: "guardian" | "member" = "guardian") {
  getApiUser.mockResolvedValue({ user: { id: "user-1" }, error: null, supabase: client });
  resolveNativeKulMembership.mockResolvedValue({ kulId: "kul-1", role });
}

describe("PATCH /api/native/kul/events/pitru-day", () => {
  beforeEach(() => {
    getApiUser.mockReset();
    resolveNativeKulMembership.mockReset();
  });

  it("rejects an unauthenticated request", async () => {
    getApiUser.mockResolvedValue({ user: null, error: Object.assign(new Error("Unauthorized"), { status: 401 }), supabase: null });
    expect((await patch({ eventId: EVENT_ID, day: 3 })).status).toBe(401);
  });

  it("rejects anything that is not a day, without touching the database", async () => {
    const db = supabase({ data: LUNAR_DEATH, error: null });
    signedIn(db.client);
    for (const body of [{ eventId: EVENT_ID }, { eventId: EVENT_ID, day: 16 }, { eventId: EVENT_ID, day: -1 },
      { eventId: EVENT_ID, day: 2.5 }, { eventId: EVENT_ID, day: "3" }, { eventId: "x", day: 3 }, null]) {
      expect((await patch(body)).status).toBe(400);
    }
    expect(db.writes).toEqual([]);
  });

  it("is for guardians only", async () => {
    const db = supabase({ data: LUNAR_DEATH, error: null });
    signedIn(db.client, "member");
    expect((await patch({ eventId: EVENT_ID, day: 3 })).status).toBe(403);
    expect(db.writes).toEqual([]);
  });

  it("saves the chosen day on the caller's own family date", async () => {
    const db = supabase({ data: LUNAR_DEATH, error: null });
    signedIn(db.client);
    const response = await patch({ eventId: EVENT_ID, day: 9 });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(db.writes).toEqual([{ pitru_paksha_day: 9 }]);
    expect(db.filters.filter(([column]) => column === "kul_id")).toEqual([["kul_id", "kul-1"], ["kul_id", "kul-1"]]);
  });

  it("clears the choice with null and keeps Purnima as zero", async () => {
    for (const day of [null, 0]) {
      const db = supabase({ data: LUNAR_DEATH, error: null });
      signedIn(db.client);
      expect((await patch({ eventId: EVENT_ID, day })).status).toBe(200);
      expect(db.writes).toEqual([{ pitru_paksha_day: day }]);
    }
  });

  it("answers 404 for another family's date and 400 for a date that is not a lunar remembrance", async () => {
    const missing = supabase({ data: null, error: null });
    signedIn(missing.client);
    expect((await patch({ eventId: EVENT_ID, day: 3 })).status).toBe(404);
    for (const other of [{ ...LUNAR_DEATH, date_system: "gregorian" }, { ...LUNAR_DEATH, event_type: "birthday" }]) {
      const db = supabase({ data: other, error: null });
      signedIn(db.client);
      expect((await patch({ eventId: EVENT_ID, day: 3 })).status).toBe(400);
      expect(db.writes).toEqual([]);
    }
  });

  it("says the change is not available while the column is missing", async () => {
    for (const code of ["42703", "PGRST204"]) {
      const db = supabase({ data: LUNAR_DEATH, error: null }, { data: null, error: { code } });
      signedIn(db.client);
      const response = await patch({ eventId: EVENT_ID, day: 3 });
      expect(response.status).toBe(503);
      expect((await response.json()).error).toContain("not available yet");
    }
  });

  it("asks for a retry on any other failure, without database detail", async () => {
    const db = supabase({ data: null, error: { code: "57014" } });
    signedIn(db.client);
    const response = await patch({ eventId: EVENT_ID, day: 3 });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe("Could not save this day. Please retry.");
  });
});
