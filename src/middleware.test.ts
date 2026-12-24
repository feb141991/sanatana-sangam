import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware, shouldVerifyUserInMiddleware, config } from "./middleware";

function matcherRuns(pathname: string): boolean {
  const pattern = config.matcher[0];
  return new RegExp(`^${pattern}$`).test(pathname);
}

describe("middleware authentication scope", () => {
  it("keeps the public website at root even when an auth cookie is present", async () => {
    const request = new NextRequest("https://www.shoonaya.com/", {
      headers: {
        cookie: "sb-test-auth-token=stale-or-slow-session",
      },
    });
    const startedAt = performance.now();

    const response = await middleware(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it("returns Home immediately even when an auth cookie is present", async () => {
    const request = new NextRequest("https://www.shoonaya.com/home", {
      headers: {
        cookie: "sb-test-auth-token=stale-or-slow-session",
      },
    });
    const startedAt = performance.now();

    const response = await middleware(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it("does not perform remote auth for Home when the app is open", () => {
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/home",
        appOpen: true,
        isPublicPath: false,
      }),
    ).toBe(false);
  });

  it("does not perform remote auth for public API or admin routing", () => {
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/api/calendar/upcoming",
        appOpen: true,
        isPublicPath: true,
      }),
    ).toBe(false);
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/admin/users",
        appOpen: true,
        isPublicPath: true,
      }),
    ).toBe(false);
  });

  it("keeps the marketing root public and verifies only a closed private gate", () => {
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/",
        appOpen: true,
        isPublicPath: true,
      }),
    ).toBe(false);
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/home",
        appOpen: false,
        isPublicPath: false,
      }),
    ).toBe(true);
  });

  it("does not verify public paths when the preview gate is closed", () => {
    expect(
      shouldVerifyUserInMiddleware({
        pathname: "/privacy",
        appOpen: false,
        isPublicPath: true,
      }),
    ).toBe(false);
  });
});

describe("middleware: the smart app link stays public", () => {
  const original = process.env.APP_OPEN;
  afterEach(() => {
    if (original === undefined) delete process.env.APP_OPEN;
    else process.env.APP_OPEN = original;
  });

  it("lets an anonymous visitor reach /get even while the app is closed to the public", async () => {
    process.env.APP_OPEN = "false";
    const response = await middleware(new NextRequest("https://www.shoonaya.com/get?utm_campaign=x"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
  });

  it("while the same closed gate still turns an anonymous visitor away from a private page", async () => {
    process.env.APP_OPEN = "false";
    const response = await middleware(new NextRequest("https://www.shoonaya.com/home"));
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/");
  });
});

describe("middleware request correlation id", () => {
  // src/lib/api-auth.ts's requestIdFor() reads this exact header and
  // validates it against this exact UUID v4 shape before trusting it --
  // if middleware ever stopped generating one, or generated a different
  // shape, api-auth.ts would silently fall back to a NEW id per call
  // instead of the one this test confirms was set here.
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  it("sets a valid UUID v4 x-request-id on every response", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/"));
    const requestId = response.headers.get("x-request-id");
    expect(requestId).toMatch(UUID_V4);
  });

  it("sets a different id on each request, not a fixed/reused value", async () => {
    const first = await middleware(new NextRequest("https://www.shoonaya.com/"));
    const second = await middleware(new NextRequest("https://www.shoonaya.com/"));
    expect(first.headers.get("x-request-id")).not.toBe(second.headers.get("x-request-id"));
  });

  it("sets the id on API routes too, not just pages", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/api/calendar/upcoming"));
    expect(response.headers.get("x-request-id")).toMatch(UUID_V4);
  });

  it("ignores a client-supplied x-request-id rather than trusting it", async () => {
    // A caller (or an attacker) sending its own x-request-id must not be
    // able to make this request masquerade as an earlier one in logs --
    // middleware is the one place this id is allowed to originate.
    const response = await middleware(new NextRequest("https://www.shoonaya.com/", {
      headers: { "x-request-id": "not-a-real-uuid" },
    }));
    expect(response.headers.get("x-request-id")).toMatch(UUID_V4);
    expect(response.headers.get("x-request-id")).not.toBe("not-a-real-uuid");
  });

  it("redirects apex shoonaya.com to www.shoonaya.com for regular web traffic", async () => {
    const request = new NextRequest("https://shoonaya.com/panchang", {
      headers: { host: "shoonaya.com" },
    });
    const response = await middleware(request);
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/panchang");
  });

  it("exempts /.well-known/ paths from apex redirect so Digital Asset Links verify with HTTP 200", async () => {
    const request = new NextRequest("https://shoonaya.com/.well-known/assetlinks.json", {
      headers: { host: "shoonaya.com" },
    });
    const response = await middleware(request);
    expect(response.status).not.toBe(308);
    expect(response.headers.get("location")).toBeNull();
  });
});

async function gateDigest(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`shoonaya-admin-gate:${key}`));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("middleware: stealth admin gate", () => {
  const originalGateKey = process.env.ADMIN_GATE_KEY;
  const KEY = "a-long-random-gate-key";

  beforeEach(() => {
    process.env.ADMIN_GATE_KEY = KEY;
  });

  afterEach(() => {
    if (originalGateKey === undefined) delete process.env.ADMIN_GATE_KEY;
    else process.env.ADMIN_GATE_KEY = originalGateKey;
  });

  it("hides /admin with a 404 rewrite when accessed without session or key", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/admin"));
    expect(response.status).toBe(404);
    expect(response.headers.get("x-middleware-rewrite")).toContain("/not-found");
  });

  it("hides /admin/login with a 404 rewrite when accessed without gate cookie", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/admin/login"));
    expect(response.status).toBe(404);
    expect(response.headers.get("x-middleware-rewrite")).toContain("/not-found");
  });

  it("hides /api/admin/* endpoints with a 404 JSON response for unauthenticated visitors", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/api/admin/users"));
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe("Not Found");
  });

  it("unlocks /admin with the configured key and sets a gate cookie holding a digest, not the key", async () => {
    const response = await middleware(new NextRequest(`https://www.shoonaya.com/admin?key=${KEY}`));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/admin/login");
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`shoonaya_admin_gate=${await gateDigest(KEY)}`);
    expect(setCookie).not.toContain(KEY);
  });

  it("preserves deep target path in next parameter when accessed with the key", async () => {
    const response = await middleware(
      new NextRequest(`https://www.shoonaya.com/admin/monitoring?incident=123&key=${KEY}`),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/admin/login?next=%2Fadmin%2Fmonitoring%3Fincident%3D123");
  });

  it("no longer accepts the old hard-coded key", async () => {
    const response = await middleware(new NextRequest("https://www.shoonaya.com/admin?key=prisha"));
    expect(response.status).toBe(404);
  });

  it("refuses a hand-made gate cookie of \"1\"", async () => {
    const response = await middleware(
      new NextRequest("https://www.shoonaya.com/admin/login", { headers: { cookie: "shoonaya_admin_gate=1" } }),
    );
    expect(response.status).toBe(404);
  });

  it("allows /admin/login with the gate cookie the key sets", async () => {
    const response = await middleware(
      new NextRequest("https://www.shoonaya.com/admin/login", {
        headers: { cookie: `shoonaya_admin_gate=${await gateDigest(KEY)}` },
      }),
    );
    expect(response.status).not.toBe(404);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("without ADMIN_GATE_KEY: no stealth, the login page is reachable and admin data still needs a session", async () => {
    delete process.env.ADMIN_GATE_KEY;
    const login = await middleware(new NextRequest("https://www.shoonaya.com/admin/login"));
    expect(login.headers.get("x-middleware-next")).toBe("1");
    const page = await middleware(new NextRequest("https://www.shoonaya.com/admin/users"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toBe("https://www.shoonaya.com/admin/login?next=%2Fadmin%2Fusers");
    const api = await middleware(new NextRequest("https://www.shoonaya.com/api/admin/users"));
    expect(api.status).toBe(401);
    const oldKey = await middleware(new NextRequest("https://www.shoonaya.com/admin?key=prisha"));
    expect(oldKey.status).toBe(307);
    expect(oldKey.headers.get("set-cookie")).toBeNull();
  });
});


describe("made-up festival, city and tradition addresses", () => {
  const rewriteTarget = async (path: string) =>
    (await middleware(new NextRequest(`https://www.shoonaya.com${path}`))).headers.get("x-middleware-rewrite");

  it("is answered by the not-found page, which sends a real 404", async () => {
    for (const path of ["/festivals/not-a-festival/delhi", "/festivals/diwali/atlantis", "/traditions/not-real"]) {
      expect(await rewriteTarget(path), path).toBe("https://www.shoonaya.com/_unknown-page");
    }
  });

  it("leaves real addresses alone", async () => {
    for (const path of ["/festivals", "/festivals/diwali", "/festivals/diwali/delhi", "/traditions/sikh"]) {
      expect(await rewriteTarget(path), path).toBeNull();
    }
  });
});
describe("middleware matcher scope", () => {
  it("skips ordinary /api/ routes — they do their own auth and never hit the coming-soon gate", () => {
    expect(matcherRuns("/api/cron/email-outbox")).toBe(false);
    expect(matcherRuns("/api/native/home-summary")).toBe(false);
    expect(matcherRuns("/api/mandali/public-feed")).toBe(false);
  });

  it("keeps /api/admin/ in scope — that's the one API path this file's stealth gate protects", () => {
    expect(matcherRuns("/api/admin/auth")).toBe(true);
    expect(matcherRuns("/api/admin/marketing/campaigns/1/dispatch")).toBe(true);
  });

  it("keeps ordinary pages, /admin pages, and robots.txt in scope", () => {
    expect(matcherRuns("/")).toBe(true);
    expect(matcherRuns("/panchang/today")).toBe(true);
    expect(matcherRuns("/admin")).toBe(true);
    expect(matcherRuns("/admin/login")).toBe(true);
    expect(matcherRuns("/robots.txt")).toBe(true);
  });

  it("still skips static assets and the Next.js internals it always skipped", () => {
    expect(matcherRuns("/_next/static/chunks/abc.js")).toBe(false);
    expect(matcherRuns("/_next/image")).toBe(false);
    expect(matcherRuns("/favicon.ico")).toBe(false);
    expect(matcherRuns("/images/logo.png")).toBe(false);
    expect(matcherRuns("/.well-known/workflow/foo")).toBe(false);
  });

  it("does not accidentally exclude a path that merely starts with the letters 'api'", () => {
    expect(matcherRuns("/apiary-of-dharma")).toBe(true);
  });
});

