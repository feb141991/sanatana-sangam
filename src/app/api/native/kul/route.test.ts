import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const getApiUser = vi.fn();
vi.mock("@/lib/api-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-auth")>()),
  getApiUser: (...args: unknown[]) => getApiUser(...args),
}));

import { GET, POST, PATCH } from "./route";
import { POST as postMessage } from "./messages/route";
import { PATCH as patchTask, POST as postTask } from "./tasks/route";
import { POST as postEvent } from "./events/route";
import { POST as postFamilyMember } from "./family/route";

type DbResult = { data: unknown; error: Error | null };
type FakeQuery = {
  not: (column: string, operator: string, value: unknown) => FakeQuery;
  gt: (column: string, value: string) => FakeQuery;
  select: (columns?: string) => FakeQuery;
  eq: (column: string, value: string | boolean) => FakeQuery;
  in: (column: string, value: string[]) => FakeQuery;
  order: (column: string, options?: Record<string, unknown>) => FakeQuery;
  limit: (value: number) => FakeQuery;
  or: (filter: string) => FakeQuery;
  maybeSingle: () => Promise<DbResult>;
  single: () => Promise<DbResult>;
  insert: (value: Record<string, unknown>) => FakeQuery;
  update: (value: Record<string, unknown>) => FakeQuery;
  then: (
    resolve: (value: DbResult) => unknown,
    reject?: (reason: unknown) => unknown,
  ) => Promise<unknown>;
};

function createSupabase(
  results: Record<string, DbResult[]>,
  rpcResult: DbResult = { data: { id: "kul-1" }, error: null },
) {
  const selections: Array<{ table: string; columns: string }> = [];
  const limits: Array<{ table: string; value: number }> = [];
  const filters: Array<{ table: string; value: string }> = [];
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const writes: Array<{
    table: string;
    kind: "insert" | "update";
    payload: Record<string, unknown>;
  }> = [];
  const indexes = new Map<string, number>();

  const supabase = {
    from(table: string) {
      const index = indexes.get(table) ?? 0;
      indexes.set(table, index + 1);
      const result = results[table]?.[index] ?? { data: [], error: null };
      let columns = "";
      const query: FakeQuery = {
        select(value = "*") {
          columns = value;
          selections.push({ table, columns });
          return query;
        },
        eq() {
          return query;
        },
        in() {
          return query;
        },
        order() {
          return query;
        },
        limit(value) {
          limits.push({ table, value });
          return query;
        },
        or(value) {
          filters.push({ table, value });
          return query;
        },
        not() {
          return query;
        },
        gt() {
          return query;
        },
        maybeSingle: async () => result,
        single: async () => result,
        insert(value) {
          writes.push({ table, kind: "insert", payload: value });
          return query;
        },
        update(value) {
          writes.push({ table, kind: "update", payload: value });
          return query;
        },
        then: (resolve, reject) =>
          Promise.resolve(result).then(resolve, reject),
      };
      return query;
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args });
      return rpcResult;
    },
  };
  return {
    supabase: supabase as unknown as SupabaseClient,
    selections,
    limits,
    filters,
    rpcCalls,
    writes,
  };
}

function request(url: string, method = "GET", body?: unknown, headers?: Record<string, string>) {
  return new NextRequest(url, {
    method,
    ...(headers ? { headers } : {}),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

describe("/api/native/kul", () => {
  beforeEach(() => getApiUser.mockReset());

  it("rejects unauthenticated requests using the shared auth classifier", async () => {
    getApiUser.mockResolvedValue({
      user: null,
      error: Object.assign(new Error("Unauthorized"), { status: 401 }),
      supabase: null,
    });
    const response = await GET(request("https://shoonaya.com/api/native/kul"));
    expect(response.status).toBe(401);
  });

  it("returns an explicit no-KUL snapshot without querying shared family data", async () => {
    const { supabase, selections } = createSupabase({
      profiles: [{ data: { kul_id: null }, error: null }],
      kul_members: [{ data: [], error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });

    const response = await GET(request("https://shoonaya.com/api/native/kul"));
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toMatchObject({
      userId: "user-1",
      kul: null,
      role: null,
      members: [],
      tasks: [],
      messages: [],
      familyMembers: [],
      events: [],
    });
    expect(selections.map((entry) => entry.table)).toEqual([
      "profiles",
      "kul_members",
    ]);
  });

  it("correlates PostgREST snapshot failures by request id and safe query stage", async () => {
    const requestId = "719b46e6-69b5-40a4-9b33-31476417dc5b";
    const { supabase } = createSupabase({
      profiles: [{ data: null, error: Object.assign(new Error("database unavailable"), { code: "PGRST002" }) }],
    });
    getApiUser.mockResolvedValue({ user: { id: "user-1" }, error: null, supabase });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const response = await GET(request(
        "https://shoonaya.com/api/native/kul",
        "GET",
        undefined,
        { "x-request-id": requestId },
      ));
      const json = await response.json();
      expect(response.status).toBe(503);
      expect(json).toMatchObject({ code: "KUL_BACKEND_UNAVAILABLE", requestId });
      expect(response.headers.get("x-request-id")).toBe(requestId);
      expect(errorLog).toHaveBeenCalledWith("[native-kul] snapshot failed", expect.objectContaining({
        stage: "profile_membership",
        code: "PGRST002",
        requestId,
      }));
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain("database unavailable");
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain("user-1");
    } finally {
      errorLog.mockRestore();
    }
  });

  it("bounds every returned family collection and does not read practice history", async () => {
    // Keep the event-window assertion independent of the developer's local
    // timezone and the date on which this suite happens to run.
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-03T12:00:00.000Z"));
    try {
      const { supabase, limits, filters, selections } = createSupabase({
        profiles: [
          { data: { kul_id: "kul-1" }, error: null },
          {
            data: [
              {
                id: "user-1",
                full_name: "Prince",
                username: "prince",
                avatar_url: null,
                tradition: "hindu",
                sampradaya: null,
              },
            ],
            error: null,
          },
        ],
        kul_members: [
          { data: { kul_id: "kul-1", role: "guardian" }, error: null },
          {
            data: [
              {
                id: "member-1",
                user_id: "user-1",
                role: "guardian",
                joined_at: "2026-10-01T00:00:00Z",
              },
            ],
            error: null,
          },
        ],
        kuls: [
          {
            data: {
              id: "kul-1",
              name: "Sharma Family",
              invite_code: "A1B2C3D4E5F6",
              avatar_emoji: "🏡",
              created_at: "2026-01-01T00:00:00Z",
            },
            error: null,
          },
        ],
        kul_tasks: [{ data: [], error: null }],
        kul_messages: [{ data: [], error: null }],
        kul_family_members: [{ data: [], error: null }],
        kul_events: [{ data: [], error: null }],
      });
      getApiUser.mockResolvedValue({
        user: { id: "user-1" },
        error: null,
        supabase,
      });

      const response = await GET(
        request("https://shoonaya.com/api/native/kul?today=2026-10-03"),
      );
      const json = await response.json();
      expect(response.status).toBe(200);
      expect(json.kul.inviteCode).toBe("A1B2C3D4E5F6");
      expect(json.members[0].profile.full_name).toBe("Prince");
      expect(limits).toEqual(
        expect.arrayContaining([
          { table: "kul_members", value: 6 },
          { table: "kul_tasks", value: 25 },
          { table: "kul_messages", value: 30 },
          { table: "kul_family_members", value: 100 },
          { table: "kul_events", value: 100 },
        ]),
      );
      expect(filters).toContainEqual({
        table: "kul_events",
        value:
          "event_date.gte.2026-10-03,recurring.eq.true,date_system.eq.tithi",
      });
      expect(
        selections.every(
          (entry) =>
            entry.table !== "daily_sadhana" && entry.table !== "mala_sessions",
        ),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("dates each saved lunar date by the rule on its row", async () => {
    // Chaitra Shukla Dashami 2027 at Ujjain: the afternoon has it on 15 April, sunrise on the 16th.
    const event = (id: string, tithi_resolution: "sunrise" | "afternoon") => ({
      id, title: id, event_type: "death_anniversary", event_date: "2027-04-15", recurring: true, description: null, member_id: null,
      date_system: "tithi", masa: 1, paksha: "shukla", tithi: 10, month_system: "amanta", masa_is_adhika: false, tithi_resolution,
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-04-01T06:00:00.000Z"));
    try {
      const { supabase } = createSupabase({
        profiles: [{ data: { kul_id: "kul-1" }, error: null }, { data: [], error: null }],
        kul_members: [{ data: { kul_id: "kul-1", role: "guardian" }, error: null }, { data: [], error: null }],
        kuls: [{ data: { id: "kul-1", name: "Sharma Family", calendar_latitude: 23.1765, calendar_longitude: 75.7885, calendar_reference_label: "Ujjain reference", calendar_timezone: "Asia/Kolkata", calendar_month_system: "amanta" }, error: null }],
        kul_events: [{ data: [event("by-afternoon", "afternoon"), event("by-sunrise", "sunrise")], error: null }],
      });
      getApiUser.mockResolvedValue({ user: { id: "user-1" }, error: null, supabase });

      const response = await GET(request("https://shoonaya.com/api/native/kul"));

      expect(response.status).toBe(200);
      const json = await response.json() as { events: Array<Record<string, unknown>> };
      expect(json.events.map((row) => [row.id, row.tithi_resolution, row.resolved_civil_date])).toEqual([
        ["by-afternoon", "afternoon", "2027-04-15"],
        ["by-sunrise", "sunrise", "2027-04-16"],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  // A lunar death anniversary on Chaitra Shukla Shashthi, seen on 1 September 2027 at Ujjain.
  async function familySnapshot(viewer: { tradition: string | null }, choices: DbResult) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-09-01T06:00:00.000Z"));
    try {
      const { supabase } = createSupabase({
        profiles: [{ data: { kul_id: "kul-1" }, error: null }, { data: [{ id: "user-1", ...viewer }], error: null }],
        kul_members: [{ data: { kul_id: "kul-1", role: "guardian" }, error: null }, { data: [], error: null }],
        kuls: [{ data: { id: "kul-1", name: "Sharma Family", calendar_latitude: 23.1765, calendar_longitude: 75.7885, calendar_reference_label: "Ujjain reference", calendar_timezone: "Asia/Kolkata", calendar_month_system: "amanta" }, error: null }],
        kul_events: [{ data: [{
          id: "death", title: "Dadaji", event_type: "death_anniversary", event_date: "2027-04-12", recurring: true,
          description: null, member_id: null, date_system: "tithi", masa: 1, paksha: "shukla", tithi: 6,
          month_system: "amanta", masa_is_adhika: false, tithi_resolution: "afternoon",
        }], error: null }, choices],
      });
      getApiUser.mockResolvedValue({ user: { id: "user-1" }, error: null, supabase });
      const response = await GET(request("https://shoonaya.com/api/native/kul"));
      const json = await response.json() as { events: Array<Record<string, unknown>> };
      return { status: response.status, event: json.events?.[0] };
    } finally {
      vi.useRealTimers();
    }
  }

  it("shows a Hindu or unset viewer the family's Pitru Paksha day", async () => {
    for (const tradition of ["hindu", null]) {
      const { event } = await familySnapshot({ tradition }, { data: [], error: null });
      expect(event.pitru_paksha).toMatchObject({ date: "2027-09-21", day: 6, reason: "same_tithi", chosen_day: null });
    }
  });

  it("leaves it out for another tradition", async () => {
    for (const tradition of ["sikh", "jain", "buddhist"]) {
      const { status, event } = await familySnapshot({ tradition }, { data: [], error: null });
      expect(status).toBe(200);
      expect(event).not.toHaveProperty("pitru_paksha");
    }
  });

  it("uses the day the family chose", async () => {
    const { event } = await familySnapshot({ tradition: "hindu" }, { data: [{ id: "death", pitru_paksha_day: 9 }], error: null });
    expect(event.pitru_paksha).toMatchObject({ date: "2027-09-24", day: 9, chosen_day: 9, book_day: 6, reason: "family_choice" });
  });

  it("shows the book day while the column does not exist, and fails rather than guess when the choice cannot be read", async () => {
    const missing = await familySnapshot({ tradition: "hindu" }, { data: null, error: Object.assign(new Error("column"), { code: "42703" }) });
    expect(missing.event.pitru_paksha).toMatchObject({ day: 6, chosen_day: null });
    const failed = await familySnapshot({ tradition: "hindu" }, { data: null, error: Object.assign(new Error("timeout"), { code: "57014" }) });
    expect(failed.status).toBe(503);
  });

  it("creates a circle through the authenticated RPC with a cryptographically generated invite code", async () => {
    const { supabase, rpcCalls, selections } = createSupabase({
      profiles: [{ data: { kul_id: null }, error: null }],
      kul_members: [{ data: [], error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });

    const response = await POST(
      request("https://shoonaya.com/api/native/kul", "POST", {
        action: "create",
        name: "Sharma Family",
        emoji: "🏡",
      }),
    );
    expect(response.status).toBe(201);
    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0].fn).toBe("create_kul");
    expect(rpcCalls[0].args.p_invite_code).toMatch(/^[A-F0-9]{12}$/);
    expect(selections).toHaveLength(0);
  });

  it("normalizes and validates invite codes before joining", async () => {
    const { supabase, rpcCalls, selections } = createSupabase({
      profiles: [{ data: { kul_id: null }, error: null }],
      kul_members: [{ data: [], error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });

    const response = await POST(
      request("https://shoonaya.com/api/native/kul", "POST", {
        action: "join",
        inviteCode: " ab12cd ",
      }),
    );
    expect(response.status).toBe(200);
    expect(rpcCalls).toEqual([
      { fn: "join_kul", args: { p_invite_code: "AB12CD" } },
    ]);
    expect(selections).toHaveLength(0);
  });

  it("rejects malformed join codes without invoking the database", async () => {
    const { supabase, rpcCalls } = createSupabase({});
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await POST(
      request("https://shoonaya.com/api/native/kul", "POST", {
        action: "join",
        inviteCode: "bad code!",
      }),
    );
    expect(response.status).toBe(400);
    expect(rpcCalls).toHaveLength(0);
  });

  it("rejects an empty Sabha message before membership or database writes", async () => {
    const { supabase, writes } = createSupabase({});
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await postMessage(
      request("https://shoonaya.com/api/native/kul/messages", "POST", {
        content: "   ",
      }),
    );
    expect(response.status).toBe(400);
    expect(writes).toHaveLength(0);
  });

  it("allows only a guardian to assign a task to a current family member", async () => {
    const assignedTo = "22222222-2222-4222-8222-222222222222";
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [
        { data: { kul_id: "kul-1", role: "guardian" }, error: null },
        { data: { user_id: assignedTo }, error: null },
      ],
      kul_tasks: [
        {
          data: { id: "task-1", title: "Practice", completed: false },
          error: null,
        },
      ],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await postTask(
      request("https://shoonaya.com/api/native/kul/tasks", "POST", {
        title: "Practice together",
        taskType: "practice",
        assignedTo,
        dueDate: null,
      }),
    );
    expect(response.status).toBe(201);
    expect(writes).toEqual([
      expect.objectContaining({
        table: "kul_tasks",
        kind: "insert",
        payload: expect.objectContaining({
          kul_id: "kul-1",
          assigned_by: "user-1",
          assigned_to: assignedTo,
        }),
      }),
    ]);
  });

  it("blocks non-guardians from family dates and tree writes", async () => {
    for (const handler of [
      () =>
        postEvent(
          request("https://shoonaya.com/api/native/kul/events", "POST", {
            title: "Puja",
            eventType: "puja",
            eventDate: "2026-10-03",
            recurring: false,
          }),
        ),
      () =>
        postFamilyMember(
          request("https://shoonaya.com/api/native/kul/family", "POST", {
            name: "Aaji",
          }),
        ),
    ]) {
      const { supabase, writes } = createSupabase({
        profiles: [{ data: { kul_id: "kul-1" }, error: null }],
        kul_members: [
          { data: { kul_id: "kul-1", role: "sadhak" }, error: null },
        ],
      });
      getApiUser.mockResolvedValue({
        user: { id: "user-1" },
        error: null,
        supabase,
      });
      const response = await handler();
      expect(response.status).toBe(403);
      expect(writes).toHaveLength(0);
    }
  });

  it("requires a remembrance date to link to a deceased person in the same KUL", async () => {
    const memberId = "22222222-2222-4222-8222-222222222222";
    const { supabase, writes, selections } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [
        { data: { kul_id: "kul-1", role: "guardian" }, error: null },
      ],
      kul_family_members: [
        { data: { id: memberId, is_alive: true }, error: null },
      ],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await postEvent(
      request("https://shoonaya.com/api/native/kul/events", "POST", {
        title: "Aaji's remembrance",
        eventType: "death_anniversary",
        eventDate: "2000-10-20",
        recurring: true,
        memberId,
      }),
    );
    expect(response.status).toBe(400);
    expect(selections).toContainEqual({
      table: "kul_family_members",
      columns: "id, is_alive",
    });
    expect(writes).toHaveLength(0);
  });

  it("rejects a one-time death-anniversary date before database access", async () => {
    const { supabase, selections, writes } = createSupabase({});
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await postEvent(
      request("https://shoonaya.com/api/native/kul/events", "POST", {
        title: "Remembrance",
        eventType: "death_anniversary",
        eventDate: "2000-10-20",
        recurring: false,
        memberId: "22222222-2222-4222-8222-222222222222",
      }),
    );
    expect(response.status).toBe(400);
    expect(selections).toHaveLength(0);
    expect(writes).toHaveLength(0);
  });

  it("prevents another family member from completing an assigned task", async () => {
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [{ data: { kul_id: "kul-1", role: "sadhak" }, error: null }],
      kul_tasks: [
        {
          data: { id: "task-1", assigned_to: "other-user", completed: false },
          error: null,
        },
      ],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await patchTask(
      request("https://shoonaya.com/api/native/kul/tasks", "PATCH", {
        taskId: "11111111-1111-4111-8111-111111111111",
        completed: true,
      }),
    );
    expect(response.status).toBe(403);
    expect(writes).toHaveLength(0);
  });

  it("treats repeated task completion as idempotent", async () => {
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [{ data: { kul_id: "kul-1", role: "sadhak" }, error: null }],
      kul_tasks: [
        {
          data: { id: "task-1", assigned_to: "user-1", completed: true },
          error: null,
        },
      ],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await patchTask(
      request("https://shoonaya.com/api/native/kul/tasks", "PATCH", {
        taskId: "11111111-1111-4111-8111-111111111111",
        completed: true,
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: "task-1",
      completed: true,
      alreadyCompleted: true,
    });
    expect(writes).toHaveLength(0);
  });

  it("allows a guardian to rename the family circle", async () => {
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [{ data: { kul_id: "kul-1", role: "guardian" }, error: null }],
      kuls: [{ data: { id: "kul-1", name: "Sharma Parivar" }, error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await PATCH(
      request("https://shoonaya.com/api/native/kul", "PATCH", {
        name: "Sharma Kutumb",
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      name: "Sharma Kutumb",
    });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      table: "kuls",
      payload: { name: "Sharma Kutumb" },
    });
  });

  it("blocks a non-guardian from renaming the family circle", async () => {
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [{ data: { kul_id: "kul-1", role: "sadhak" }, error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await PATCH(
      request("https://shoonaya.com/api/native/kul", "PATCH", {
        name: "Renamed by Member",
      }),
    );
    expect(response.status).toBe(403);
    expect(writes).toHaveLength(0);
  });

  it("rejects an invalid or too short name", async () => {
    const { supabase, writes } = createSupabase({
      profiles: [{ data: { kul_id: "kul-1" }, error: null }],
      kul_members: [{ data: { kul_id: "kul-1", role: "guardian" }, error: null }],
    });
    getApiUser.mockResolvedValue({
      user: { id: "user-1" },
      error: null,
      supabase,
    });
    const response = await PATCH(
      request("https://shoonaya.com/api/native/kul", "PATCH", {
        name: "A",
      }),
    );
    expect(response.status).toBe(400);
    expect(writes).toHaveLength(0);
  });
});
