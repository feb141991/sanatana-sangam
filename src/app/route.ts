import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

// ─── Root Route Handler ────────────────────────────────────────────────────
// Serves landing.html directly at / — URL stays shoonaya.com, no redirect.
// The root is always the public website, including for returning app users.
//
// Why a Route Handler instead of page.tsx:
//   page.tsx can only return JSX. To serve raw HTML (landing.html) without
//   changing the URL, we need a Route Handler that returns a Response.
//   This is the correct Next.js App Router pattern.
// ─────────────────────────────────────────────────────────────────────────────

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  // OAuth should land on /auth/callback, but a stale Supabase Site URL or
  // redirect allow-list can send users to /?code=... instead. Preserve the
  // auth params and move them to the exchange route instead of showing landing.
  if (code) {
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }

  // Serve landing.html content at / — browser URL stays /
  const html = await readFile(
    path.join(process.cwd(), "public", "landing.html"),
    "utf-8",
  );

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // landing.html is a static file that only changes on deploy, not per
      // request -- no-store sent every homepage view through this function
      // for identical bytes. The ?code= branch above returns before these
      // headers are set, so OAuth redirects are unaffected.
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      // The line above only lets a browser keep a copy: Vercel's CDN stores a
      // function's reply only when it is told to with s-maxage. This header is
      // read by Vercel alone. Middleware still runs before the CDN lookup, so
      // the apex redirect and the text/markdown rewrite are unchanged.
      "Vercel-CDN-Cache-Control": "s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
