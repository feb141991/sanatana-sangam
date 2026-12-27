import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("homepage route caching", () => {
  it("lets Vercel's CDN keep the public homepage, which is the same for everyone", async () => {
    const res = await GET(new Request("https://www.shoonaya.com/"));

    expect(res.status).toBe(200);
    expect(res.headers.get("Vercel-CDN-Cache-Control")).toMatch(/s-maxage=\d+/);
    // Vercel refuses to cache a reply that sets a cookie, and a shared copy must never carry one.
    expect(res.headers.get("Set-Cookie")).toBeNull();
    expect(res.headers.get("Cache-Control")).not.toMatch(/private|no-store|no-cache/);
  });

  it("never marks a sign-in redirect as cacheable", async () => {
    const res = await GET(new Request("https://www.shoonaya.com/?code=abc"));

    expect(res.headers.get("location")).toBe("https://www.shoonaya.com/auth/callback?code=abc");
    expect(res.headers.get("Cache-Control")).toBeNull();
    expect(res.headers.get("Vercel-CDN-Cache-Control")).toBeNull();
  });
});
