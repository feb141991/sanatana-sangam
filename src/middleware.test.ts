import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware, shouldVerifyUserInMiddleware } from "./middleware";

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

describe("middleware: stealth admin gate", () => {
  it("hides /admin with a 404 rewrite when accessed without session or key", async () => {
    const request = new NextRequest("https://www.shoonaya.com/admin");
    const response = await middleware(request);
    expect(response.status).toBe(404);
    expect(response.headers.get("x-middleware-rewrite")).toContain("/not-found");
  });

  it("hides /admin/login with a 404 rewrite when accessed without gate cookie", async () => {
    const request = new NextRequest("https://www.shoonaya.com/admin/login");
    const response = await middleware(request);
    expect(response.status).toBe(404);
    expect(response.headers.get("x-middleware-rewrite")).toContain("/not-found");
  });

  it("hides /api/admin/* endpoints with a 404 JSON response for unauthenticated visitors", async () => {
    const request = new NextRequest("https://www.shoonaya.com/api/admin/users");
    const response = await middleware(request);
    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error).toBe("Not Found");
  });

  it("unlocks /admin when accessed with ?key=prisha and sets gate cookie", async () => {
    const request = new NextRequest("https://www.shoonaya.com/admin?key=prisha");
    const response = await middleware(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/admin/login");
    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toContain("shoonaya_admin_gate=1");
  });

  it("preserves deep target path in next parameter when accessed with ?key=prisha", async () => {
    const request = new NextRequest("https://www.shoonaya.com/admin/monitoring?incident=123&key=prisha");
    const response = await middleware(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.shoonaya.com/admin/login?next=%2Fadmin%2Fmonitoring%3Fincident%3D123");
    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toContain("shoonaya_admin_gate=1");
  });

  it("allows access to /admin/login when valid gate cookie is present", async () => {
    const request = new NextRequest("https://www.shoonaya.com/admin/login", {
      headers: {
        cookie: "shoonaya_admin_gate=1",
      },
    });
    const response = await middleware(request);
    expect(response.status).not.toBe(404);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
