import { NextRequest, NextResponse } from "next/server";

import { getApiAuthFailureResponse, getApiUser } from "@/lib/api-auth";
import { isPitruPakshaDayKey } from "@/lib/kul-pitru-paksha";
import { isRecord, resolveNativeKulMembership } from "@/lib/native-kul";

export const runtime = "nodejs";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

/**
 * A guardian chooses the day in Pitru Paksha for one lunar death anniversary, or clears the choice (`day: null`) to go
 * back to the day the book gives. Kept apart from the family date itself so that editing the date never drops it.
 */
export async function PATCH(request: NextRequest) {
  const { user, error: authError, supabase } = await getApiUser(request);
  if (!user || !supabase) return getApiAuthFailureResponse(authError);

  const body: unknown = await request.json().catch(() => null);
  const eventId = isRecord(body) && typeof body.eventId === "string" && UUID_RE.test(body.eventId)
    ? body.eventId
    : null;
  const day = isRecord(body) ? body.day : undefined;
  if (!eventId || !(day === null || isPitruPakshaDayKey(day))) {
    return reply({ error: "Choose a Pitru Paksha day for a family date." }, 400);
  }

  try {
    const membership = await resolveNativeKulMembership(supabase, user.id);
    if (!membership) return reply({ error: "Join a family circle first." }, 409);
    if (membership.role !== "guardian") return reply({ error: "Only a family guardian can change this day." }, 403);

    const event = await supabase.from("kul_events").select("id, event_type, date_system")
      .eq("id", eventId).eq("kul_id", membership.kulId).maybeSingle();
    if (event.error) throw new Error(`Family date read failed (${event.error.code})`);
    if (!event.data) return reply({ error: "Family date not found." }, 404);
    if (event.data.event_type !== "death_anniversary" || event.data.date_system !== "tithi") {
      return reply({ error: "A Pitru Paksha day belongs to a lunar remembrance date." }, 400);
    }

    const { data, error } = await supabase.from("kul_events").update({ pitru_paksha_day: day })
      .eq("id", eventId).eq("kul_id", membership.kulId).select("id").maybeSingle();
    // The column arrives with a database change that may not have been applied yet.
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      return reply({ error: "Changing the day is not available yet. Please try again later." }, 503);
    }
    if (error) throw new Error(`Pitru Paksha day write failed (${error.code})`);
    if (!data) return reply({ error: "Family date not found." }, 404);
    return reply({ success: true });
  } catch (error) {
    console.error("[native-kul] pitru paksha day write failed", {
      userId: user.id,
      requestId: request.headers.get("x-request-id"),
      error: error instanceof Error ? error.message : "unknown",
    });
    return reply({ error: "Could not save this day. Please retry." }, 503);
  }
}
