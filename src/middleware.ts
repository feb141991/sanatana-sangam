import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { verifyAdminToken, ADMIN_COOKIE } from "@/lib/admin-auth";
import { isUnknownPublicPath } from "@/lib/seo/festival-routes";

// ─── Preview / Coming-Soon Gate ───────────────────────────────────────────────
//
// APP_OPEN=false           → app is restricted. Only preview-cookie holders enter.
// APP_OPEN unset/true      → launched/live app. Gate removed.
//
// Grant testing access by sharing:
//   https://www.shoonaya.com/?preview=<PREVIEW_KEY>
//   (set PREVIEW_KEY in Vercel environment variables)
//
// Cookie lasts 30 days. Recipient can use the app normally once set.
// ─────────────────────────────────────────────────────────────────────────────

const PREVIEW_COOKIE = "shoonaya_preview";
const AUTH_COOKIE_PATTERNS = ["auth-token", "sb-"] as const;
const AUTH_LOOKUP_TIMEOUT_MS = 2_500;

const PUBLIC_ADMIN_PATHS = ["/admin/login", "/api/admin/auth"];

// Always public — landing, auth, marketing, static assets
const ALWAYS_PUBLIC_EXACT = new Set([
  "/",
  "/join",
  "/about",
  "/what-is-shoonaya",
  "/contact",
  "/privacy",
  "/terms",
  "/guidelines",
  "/banned",
  "/data-deletion",
  "/pricing",
  "/features",
  "/traditions",
  "/community",
  "/journal",
  "/blog",
  "/stories/panchatantra",
  "/kumbh-2027",
  "/sources",
  "/get", // smart app link used by campaigns: sends phones to the right store (src/app/get/route.ts)
  "/payment",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/confirm-email",
  "/offline",
]);

const ALWAYS_PUBLIC_PREFIX = [
  "/.well-known/",
  "/llms",
  "/api/",
  "/admin",
  "/_next/",
  "/icons/",
  "/assets/",
  "/fonts/",
  "/blessing/",
  "/name/",
  "/discover/",
  "/invite/",
  "/auth/",
  "/founding/",
  "/sthapaka/",
  "/features/",
  "/traditions/",
  "/journal/",
  "/blog/",
  "/stories/panchatantra/",
  "/kumbh-2027/",
  "/embed/",
  "/beta/",
  "/sitemap",
  "/robots",
];

// Request correlation ID. Generated once per request, here, so every log
// line and response this request touches -- middleware, getApiUser's
// authFailure (src/lib/api-auth.ts, which already reads this exact header
// and falls back to generating its own if absent), route handlers, any
// future log drain -- can be tied back to the same request. Without this,
// "a 401 followed by a 200" was a pattern to investigate, not proof it was
// the same request (see the auth observability review this fixes).
// UUID v4, matching api-auth.ts's requestIdFor() validation regex exactly.
//
// Deliberately ALWAYS generated fresh here, never read from an incoming
// x-request-id -- unlike api-auth.ts's own requestIdFor(), which trusts an
// existing valid one. That asymmetry is intentional, not an inconsistency:
// middleware is the first server-side code this request reaches, so it's
// the right place to establish "a new id starts here," rather than let a
// client (or anyone curling the API directly) choose the id that ends up
// in server logs -- a client could otherwise reuse the same id across many
// requests and make log correlation useless, or spoof an id to make an
// unrelated request appear to match one from a bug report. api-auth.ts's
// fallback exists for robustness (never crash if middleware didn't run,
// e.g. a direct function invocation in a test), not to honor client input.
function generateRequestId(): string {
  return crypto.randomUUID();
}

/** SHA-256 of the gate key, hex. Web Crypto, so it runs on the Edge runtime. */
async function adminGateCookieValue(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`shoonaya-admin-gate:${key}`),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function middleware(req: NextRequest) {
  const requestId = generateRequestId();
  let response: NextResponse;
  try {
    response = await middlewareHandler(req, requestId);
  } catch (err) {
    // Never let an unhandled throw reach Vercel's edge — it returns 403.
    // Fall through and let the request proceed normally.
    console.error("[middleware] unhandled error:", { requestId, err });
    response = NextResponse.next();
  }
  // Set on every exit path (redirects, JSON errors, pass-through) from one
  // place, rather than touching each of middlewareHandler's several return
  // points individually.
  response.headers.set("x-request-id", requestId);
  return response;
}

function isAuthCookieName(name: string): boolean {
  return AUTH_COOKIE_PATTERNS.some((pattern) => name.includes(pattern));
}

function isInvalidAuthSessionError(
  error:
    { message?: string; code?: string; status?: number } | null | undefined,
): boolean {
  if (!error) return false;
  return (
    (error.message?.includes("Refresh Token") ||
      error.message?.includes("refresh_token") ||
      error.code === "refresh_token_not_found" ||
      error.code === "user_not_found" ||
      error.status === 400 ||
      error.status === 401 ||
      error.status === 403) ??
    false
  );
}

function clearAuthCookies(req: NextRequest, res: NextResponse): NextResponse {
  req.cookies
    .getAll()
    .filter((cookie) => isAuthCookieName(cookie.name))
    .forEach((cookie) => {
      res.cookies.set(cookie.name, "", {
        path: "/",
        maxAge: 0,
      });
    });
  return res;
}

async function getMiddlewareUser(req: NextRequest, res: NextResponse) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options: CookieOptions;
          }[],
        ) {
          cookiesToSet.forEach(({ name, value, options }) => {
            req.cookies.set(name, value);
            res.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  return supabase.auth.getUser();
}

export function shouldVerifyUserInMiddleware({
  pathname,
  appOpen,
  isPublicPath,
}: {
  pathname: string;
  appOpen: boolean;
  isPublicPath: boolean;
}): boolean {
  // Authentication for application pages belongs to their server/client auth
  // guards. Middleware only needs a verified user for these routing decisions.
  return !appOpen && !isPublicPath;
}

async function getMiddlewareUserWithTimeout(
  req: NextRequest,
  res: NextResponse,
) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<{
    data: { user: null };
    error: null;
  }>((resolve) => {
    timeoutId = setTimeout(() => {
      console.warn(
        "[middleware] Supabase user lookup timed out; using anonymous routing fallback",
      );
      resolve({ data: { user: null }, error: null });
    }, AUTH_LOOKUP_TIMEOUT_MS);
  });

  try {
    return await Promise.race([getMiddlewareUser(req, res), timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function middlewareHandler(req: NextRequest, requestId: string) {
  const { pathname } = req.nextUrl;
  // A made-up festival, city or tradition: render the not-found page with a real 404.
  if (isUnknownPublicPath(pathname)) {
    return NextResponse.rewrite(new URL("/_unknown-page", req.url));
  }
  const envPreviewKey = process.env.PREVIEW_KEY ?? "";
  // Forwarded as a REQUEST header (not just set on the response below) so
  // the route handler that actually runs next -- e.g. getApiUser in
  // src/lib/api-auth.ts -- sees req.headers.get('x-request-id') already
  // populated, instead of falling back to generating its own separate id.
  const forwardedHeaders = new Headers(req.headers);
  forwardedHeaders.set("x-request-id", requestId);
  const res = NextResponse.next({ request: { headers: forwardedHeaders } });

  // OAuth callback requests must reach the route handler even when the browser
  // carries stale Supabase cookies. Otherwise middleware clears the stale cookie
  // and redirects to `/`, discarding the fresh `code` before it can be exchanged.
  const isOAuthExchangeRequest =
    pathname === "/auth/callback" ||
    (pathname === "/" && req.nextUrl.searchParams.has("code"));

  if (isOAuthExchangeRequest) {
    return res;
  }

  // ── Step 0a: Apex domain redirect (shoonaya.com → www.shoonaya.com) ─────────
  // Redirect apex to www for canonical branding/SEO, but exempt /.well-known/
  // so Google Play Digital Asset Links & Apple App Site Association verify cleanly
  // with HTTP 200 without redirects (which the Google DAL crawler refuses to follow).
  const host = req.headers.get("host")?.replace(/:\d+$/, "") || "";
  if (host === "shoonaya.com" && !pathname.startsWith("/.well-known/")) {
    const canonicalUrl = req.nextUrl.clone();
    canonicalUrl.host = "www.shoonaya.com";
    canonicalUrl.port = "";
    canonicalUrl.protocol = "https:";
    return NextResponse.redirect(canonicalUrl, 308);
  }

  // ── Step 0: Content negotiation for AI agents (Accept: text/markdown) ────
  const acceptHeader = req.headers.get("accept") || "";
  const isAgentMarkdownRequest =
    acceptHeader.includes("text/markdown") ||
    acceptHeader.includes("text/x-markdown");

  if (isAgentMarkdownRequest) {
    if (pathname === "/" || pathname === "/index.html") {
      const url = req.nextUrl.clone();
      url.pathname = "/llms.txt";
      const markdownRes = NextResponse.rewrite(url, {
        request: { headers: forwardedHeaders },
      });
      markdownRes.headers.set("Content-Type", "text/markdown; charset=utf-8");
      markdownRes.headers.set("Vary", "Accept");
      return markdownRes;
    }

    const isPublicPage =
      ALWAYS_PUBLIC_EXACT.has(pathname) ||
      ALWAYS_PUBLIC_PREFIX.some((prefix) => pathname.startsWith(prefix)) ||
      pathname === "/panchang" ||
      pathname.startsWith("/panchang/") ||
      pathname === "/festivals" ||
      pathname.startsWith("/festivals/") ||
      pathname === "/pathshala" ||
      pathname.startsWith("/pathshala/") ||
      pathname === "/bhakti" ||
      pathname.startsWith("/bhakti/") ||
      pathname.startsWith("/vrat/") ||
      pathname.startsWith("/festival/");

    if (isPublicPage && !pathname.startsWith("/api/")) {
      const url = req.nextUrl.clone();
      url.pathname = "/api/content-negotiation";
      url.searchParams.set("path", pathname);
      const markdownRes = NextResponse.rewrite(url, {
        request: { headers: forwardedHeaders },
      });
      markdownRes.headers.set("Content-Type", "text/markdown; charset=utf-8");
      markdownRes.headers.set("Vary", "Accept");
      return markdownRes;
    }
  }

  // ── Step 0b: Robots.txt (RFC 9309 clean body + Content-Signal HTTP header) ─
  if (pathname === "/robots.txt") {
    const robotsBody = [
      "# ==============================================================================",
      "# Shoonaya - Robots & AI Directives Configuration",
      "# Official Domain: https://www.shoonaya.com",
      "# Content-Signal HTTP Header: search=yes, ai-train=no",
      "# ==============================================================================",
      "",
      "User-agent: *",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "# Search & user-initiated assistant crawlers (allowed on public content)",
      "User-agent: Googlebot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Bingbot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: BingPreview",
      "Allow: /",
      "",
      "User-agent: AdsBot-Google",
      "Allow: /",
      "",
      "User-agent: Google-Agent",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Google-CloudVertexBot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Google-NotebookLM",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: GoogleAgent-Mariner",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: GoogleAgent-URLContext",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: OAI-SearchBot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: ChatGPT-User",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Claude-User",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Claude-SearchBot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: PerplexityBot",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "User-agent: Google-Extended",
      "Allow: /",
      "Disallow: /api/",
      "Disallow: /admin/",
      "",
      "# AI training & bulk scrapers (ai-train=no)",
      "User-agent: GoogleOther",
      "Disallow: /",
      "",
      "User-agent: GoogleOther-Image",
      "Disallow: /",
      "",
      "User-agent: GoogleOther-Video",
      "Disallow: /",
      "",
      "User-agent: GPTBot",
      "Disallow: /",
      "",
      "User-agent: ClaudeBot",
      "Disallow: /",
      "",
      "User-agent: anthropic-ai",
      "Disallow: /",
      "",
      "User-agent: Applebot-Extended",
      "Disallow: /",
      "",
      "User-agent: Amazonbot",
      "Disallow: /",
      "",
      "User-agent: cohere-ai",
      "Disallow: /",
      "",
      "User-agent: Bytespider",
      "Disallow: /",
      "",
      "Sitemap: https://www.shoonaya.com/sitemap.xml",
      "# LLM Context Summary: https://www.shoonaya.com/llms.txt",
      "# Full LLM Knowledge Base: https://www.shoonaya.com/llms-full.txt",
      "# MCP Server Card: https://www.shoonaya.com/.well-known/mcp/server-card.json",
    ].join("\n");

    const robotsRes = new NextResponse(robotsBody, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Signal": "search=yes, ai-train=no",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=86400",
      },
    });
    return robotsRes;
  }

  // ── Step 1: ?preview=KEY → set cookie + redirect to clean URL ─────────────
  const previewParam = req.nextUrl.searchParams.get("preview");
  if (previewParam && envPreviewKey && previewParam === envPreviewKey) {
    const cleanUrl = req.nextUrl.clone();
    cleanUrl.searchParams.delete("preview");
    const res = NextResponse.redirect(cleanUrl);
    res.cookies.set(PREVIEW_COOKIE, envPreviewKey, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    return res;
  }

  // ── Step 2: Coming-soon gate ───────────────────────────────────────────────
  const appOpen = process.env.APP_OPEN !== "false";
  const isPublicPath =
    ALWAYS_PUBLIC_EXACT.has(pathname) ||
    ALWAYS_PUBLIC_PREFIX.some((prefix) => pathname.startsWith(prefix));
  const hasAuthCookie = req.cookies
    .getAll()
    .some((cookie) => isAuthCookieName(cookie.name));
  const shouldVerifyUser =
    hasAuthCookie &&
    shouldVerifyUserInMiddleware({
      pathname,
      appOpen,
      isPublicPath,
    });
  const {
    data: { user },
    error: authError,
  } = shouldVerifyUser
    ? await getMiddlewareUserWithTimeout(req, res)
    : { data: { user: null }, error: null };

  if (isInvalidAuthSessionError(authError)) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "?reason=session_expired";
    return clearAuthCookies(req, NextResponse.redirect(loginUrl));
  }

  if (!appOpen) {
    if (!isPublicPath) {
      // Logged-in users always get through. The gate is for anonymous visitors
      // only, but auth must be confirmed by Supabase instead of cookie presence.
      if (!user) {
        const previewCookie = req.cookies.get(PREVIEW_COOKIE)?.value ?? "";
        const hasPreviewAccess = envPreviewKey
          ? previewCookie === envPreviewKey
          : false;

        if (!hasPreviewAccess) {
          const landingUrl = req.nextUrl.clone();
          landingUrl.pathname = "/";
          landingUrl.search = "";
          return NextResponse.redirect(landingUrl);
        }
      }
    }
  }

  // ── Step 3: Admin stealth guard ───────────────────────────────────────────
  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  if (!isAdminPage && !isAdminApi) return res;

  // 1. Verify admin session token
  const token = req.cookies.get(ADMIN_COOKIE)?.value ?? "";
  let session: { username: string } | null = null;
  try {
    session = await verifyAdminToken(token);
  } catch {
    session = null;
  }

  // 2. If authenticated admin, grant full access
  if (session) {
    return res;
  }

  // 3. Unauthenticated requests: the stealth gate. It only hides the login
  // page; the admin password and the signed session are the protection.
  // The key comes from ADMIN_GATE_KEY alone (no default: a default in a public
  // repository is public). Without it there is no stealth: the login page is
  // reachable and everything else still needs a session.
  const ADMIN_GATE_COOKIE = "shoonaya_admin_gate";
  const ADMIN_GATE_KEY = (process.env.ADMIN_GATE_KEY ?? "").trim().toLowerCase();
  const gateEnabled = ADMIN_GATE_KEY.length > 0;
  const queryKey = req.nextUrl.searchParams.get("key")?.trim().toLowerCase();
  const hasGateKey = gateEnabled && queryKey === ADMIN_GATE_KEY;
  // The cookie holds a digest of the key, so it cannot be set by hand without knowing the key.
  const gateCookieValue = gateEnabled ? await adminGateCookieValue(ADMIN_GATE_KEY) : "";
  const hasGateCookie =
    !gateEnabled || req.cookies.get(ADMIN_GATE_COOKIE)?.value === gateCookieValue;

  // If the visitor provided the gate key (e.g. /admin?key=… or /admin/monitoring?key=…):
  if (hasGateKey) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/admin/login";

    // Clean search params for target forwarding
    const targetParams = new URLSearchParams(req.nextUrl.searchParams);
    targetParams.delete("key");

    // Preserve target path as `next` parameter for deep links (e.g. from Slack alert buttons)
    if (pathname.startsWith("/admin") && pathname !== "/admin" && pathname !== "/admin/login") {
      const remainingSearch = targetParams.toString();
      const targetPath = remainingSearch ? `${pathname}?${remainingSearch}` : pathname;
      loginUrl.search = `?next=${encodeURIComponent(targetPath)}`;
    } else {
      loginUrl.search = "";
    }

    const gateRes = NextResponse.redirect(loginUrl);
    gateRes.cookies.set(ADMIN_GATE_COOKIE, gateCookieValue, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4, // 4 hours
    });
    return gateRes;
  }

  // If user already has the gate cookie:
  if (hasGateCookie) {
    if (pathname === "/admin/login" || pathname === "/api/admin/auth") {
      return res;
    }
    if (isAdminPage) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      if (pathname !== "/admin") {
        const currentSearch = req.nextUrl.searchParams.toString();
        const targetPath = currentSearch ? `${pathname}?${currentSearch}` : pathname;
        loginUrl.search = `?next=${encodeURIComponent(targetPath)}`;
      } else {
        loginUrl.search = "";
      }
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.json(
      { error: "Admin authentication required" },
      { status: 401 },
    );
  }

  // 4. No session, no key, no gate cookie:
  // Stealth mode — completely hide /admin and /admin/login from public view with a 404
  if (isAdminApi) {
    return NextResponse.json(
      { error: "Not Found" },
      { status: 404 },
    );
  }

  return NextResponse.rewrite(new URL("/not-found", req.url), {
    status: 404,
  });

  return res;
}

export const config = {
  matcher: [
    // Match everything except static files — .html excluded to prevent
    // the beforeFiles rewrite (/→/landing.html) from re-triggering middleware
    // — and ordinary /api/ routes (api/admin/ stays in, for the stealth
    // gate above). /api/ is always in ALWAYS_PUBLIC_PREFIX, so
    // shouldVerifyUserInMiddleware is already false for it, and nothing
    // in this file sets a cookie or redirect on an ordinary API request —
    // the only effect was stamping x-request-id, which every reader here
    // already falls back to minting itself (randomUUID()) when absent.
    // Running this function at all on ~330 API routes' worth of traffic
    // for that was the single biggest line item in Vercel's Middleware
    // Invocations/CPU billing (measured: ~492k invocations, ~91 min CPU
    // in the 2026-12 cycle, more than any single page route).
    "/((?!.well-known/workflow/|_next/static|_next/image|favicon\\.ico|api/(?!admin/)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|html)).*)",
  ],
};
