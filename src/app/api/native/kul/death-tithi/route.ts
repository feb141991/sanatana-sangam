import { NextRequest, NextResponse } from "next/server";

import { getApiAuthFailureResponse, getApiUser } from "@/lib/api-auth";
import { DeathTimeClockChangeError, deathTithiCandidates, parseDeathTithiInput } from "@/lib/kul-death-tithi";
import { resolveNativeKulMembership } from "@/lib/native-kul";

export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "private, no-store" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: HEADERS });
}

/**
 * Suggests the death tithi from a date, a time and a time zone. POST so none of it is in a URL. It is read and
 * answered only: nothing is stored, and no log line carries what was sent.
 */
export async function POST(request: NextRequest) {
  const { user, error: authError, supabase } = await getApiUser(request);
  if (!user || !supabase) return getApiAuthFailureResponse(authError);

  try {
    const membership = await resolveNativeKulMembership(supabase, user.id);
    if (!membership) return fail("Join a family circle before adding family dates.", 409);
    if (membership.role !== "guardian") return fail("Only a family guardian can manage family dates.", 403);

    const parsed = parseDeathTithiInput(await request.json().catch(() => null), new Date());
    if (!parsed.ok) return fail(parsed.error, 400);
    return NextResponse.json({ candidates: deathTithiCandidates(parsed.input) }, { headers: HEADERS });
  } catch (error) {
    if (error instanceof DeathTimeClockChangeError) return fail(error.message, 400);
    console.error("[native-kul] death tithi calculation failed", {
      requestId: request.headers.get("x-request-id"),
      name: error instanceof Error ? error.name : "unknown",
    });
    return fail("Could not work out the tithi. Please retry.", 503);
  }
}
