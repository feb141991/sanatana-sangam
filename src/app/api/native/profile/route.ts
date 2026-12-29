import { NextRequest, NextResponse } from "next/server";

import { getApiAuthFailureResponse, getApiUser } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { isValidObservanceReminderTime, sanitizeObservanceLeadDays } from "@/lib/observance-preferences";
import { parseIsoDate } from "@/lib/iso-date";

export const runtime = "nodejs";

const APP_LANGUAGES = new Set(["en", "hi", "pa"]);
const GENDER_CONTEXTS = new Set(["female", "general"]);
const LIFE_STAGES = new Set(["brahmacharya", "grihastha", "vanaprastha", "sannyasa"]);
const EDITABLE_TEXT_FIELDS = new Set(["full_name", "sampradaya", "ishta_devata", "city", "country"]);
const EDITABLE_LANGUAGE_FIELDS = new Set(["app_language", "meaning_language", "transliteration_language"]);
const EDITABLE_BOOLEAN_FIELDS = new Set([
  "japa_reminder_enabled",
  "quiz_reminder_enabled",
  "wants_festival_reminders",
  "wants_vrat_reminders",
  "wants_tithi_reminders",
  "wants_shloka_reminders",
  "wants_nitya_reminders",
  "wants_community_notifications",
  "wants_family_notifications",
  "wants_family_remembrance_reminders",
  "wants_family_occasion_reminders",
  "wants_brahma_muhurta_reminders",
  "consent_religious_data",
  "consent_activity_personalization",
  "consent_product_analytics",
  "consent_notification_taps",
  "wants_sankalpa_midpoint_reminders",
  "wants_evening_reminder",
  "wants_madhyahn_reminder",
  "dharm_veer_reminder_enabled",
  "wants_mood_reminders",
  "wants_sattvic_reminders",
  // Lock-screen discretion (migration 20261112090000): push text is replaced by a neutral line.
  "notification_discreet_mode",
]);

const RASHIS = new Set([
  "mesha", "vrishabha", "mithuna", "karka", "simha", "kanya",
  "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena",
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"
]);

const NAKSHATRAS = new Set([
  "ashwini", "bharani", "krittika", "rohini", "mrigashira", "ardra",
  "punarvasu", "pushya", "ashlesha", "magha", "purva_phalguni", "uttara_phalguni",
  "hasta", "chitra", "swati", "vishakha", "anuradha", "jyeshtha",
  "mula", "purva_ashadha", "uttara_ashadha", "shravana", "dhanishta", "shatabhisha",
  "purva_bhadrapada", "uttara_bhadrapada", "revati"
]);

const CALENDAR_PROFILES = new Set([
  "north_indian_purnimanta", "gujarati_amanta", "marathi_amanta", "kannada_amanta",
  "telugu_amanta", "tamil_solar", "malayalam_solar", "bengali_solar",
  "odia", "nepali_bikram", "global_sanatan"
]);

const CALENDAR_SCOPES = new Set(["major_only", "all_observances"]);

const VALID_GOALS = new Set([
  "daily_practice", "deeper_faith", "community", "peace", "knowledge", "new_guide"
]);

const HINDU_ONLY_FIELDS = ["rashi", "nakshatra", "gotra", "calendar_profile", "calendar_scope"] as const;
const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

function isValidQuizReminderTime(value: unknown): value is string {
  if (!isValidObservanceReminderTime(value)) return false;
  const [hour, minute] = value.split(':').map(Number);
  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= 7 * 60 && totalMinutes <= 15 * 60;
}

function isValidFamilyRemembranceTime(value: unknown): value is string {
  if (!isValidObservanceReminderTime(value)) return false;
  const [hour] = value.split(':').map(Number);
  return hour >= 8 && hour <= 21;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeText(value: unknown, maxLength: number) {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : null;
}

function sanitizeUsername(value: unknown) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase().replace(/^@+/, "");
  if (!USERNAME_RE.test(normalized)) return undefined;
  return normalized;
}

// Earliest accepted year for a date of birth; matches the native app's own limit.
const DATE_OF_BIRTH_MIN_YEAR = 1900;

function sanitizeAvatarUrl(value: unknown) {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 1000) return undefined;

  try {
    const url = new URL(trimmed);
    if (!/^https?:$/.test(url.protocol)) return undefined;
    if (!url.pathname.includes("/storage/v1/object/public/avatars/")) return undefined;
    return trimmed;
  } catch {
    return undefined;
  }
}

const CONSENT_KEYS = ["religious_data", "activity_personalization", "product_analytics", "notification_taps"] as const;
const CONSENT_COLUMNS = new Set(["consent_religious_data", "consent_activity_personalization", "consent_product_analytics", "consent_notification_taps"]);
const CONSENT_SURFACES = new Set(["onboarding", "settings", "inbox_card"]);

/**
 * The screen and wording a person saw when they changed a consent, as the consent ledger records it (see the migration
 * 20261112140000_consent_evidence_ledger). It travels in the same UPDATE as the consent so both land or neither does. The database looks the
 * wording version up in its own registry, so a client cannot choose the checksum. Returns null when the shape is wrong.
 */
function parseConsentContext(value: unknown): Record<string, unknown> | null {
  if (!isObject(value)) return null;
  const surface = value.surface;
  if (typeof surface !== "string" || !CONSENT_SURFACES.has(surface)) return null;
  const versions: Record<string, string> = {};
  if (value.wording_versions !== undefined) {
    if (!isObject(value.wording_versions)) return null;
    for (const key of CONSENT_KEYS) {
      const version = value.wording_versions[key];
      if (version === undefined) continue;
      if (typeof version !== "string" || version.length === 0 || version.length > 40) return null;
      versions[key] = version;
    }
  }
  const context: Record<string, unknown> = { surface, wording_versions: versions };
  for (const field of ["platform", "app_version"] as const) {
    const text = value[field];
    if (text === undefined) continue;
    if (typeof text !== "string" || text.length > 32) return null;
    context[field] = text;
  }
  return context;
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, error: authError, supabase } = await getApiUser(req);
    if (!user || !supabase) {
      return getApiAuthFailureResponse(authError);
    }

    const rawBody = await req.json().catch(() => null);
    if (!isObject(rawBody)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // Check if Hindu-only fields are included
    const hasHinduOnlyField = HINDU_ONLY_FIELDS.some((f) => f in rawBody);
    if (hasHinduOnlyField) {
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("tradition")
        .eq("id", user.id)
        .single();

      if (profileError || !userProfile) {
        return NextResponse.json({ error: "Failed to read user profile" }, { status: 500 });
      }

      const isHindu = userProfile.tradition === "hindu";
      if (!isHindu) {
        // Non-Hindu users cannot set non-null Hindu-only fields
        for (const field of HINDU_ONLY_FIELDS) {
          if (field in rawBody && rawBody[field] !== null && rawBody[field] !== "") {
            return NextResponse.json(
              { error: "Field '" + field + "' is only available for Hindu tradition profiles" },
              { status: 400 }
            );
          }
        }
      }
    }

    const updates: Record<string, string | boolean | number[] | Record<string, unknown> | null> = {};

    for (const field of EDITABLE_TEXT_FIELDS) {
      if (!(field in rawBody)) continue;
      const maxLength = field === "full_name" ? 80 : 64;
      const value = sanitizeText(rawBody[field], maxLength);
      if (value === undefined) {
        return NextResponse.json({ error: field + " must be a string or null" }, { status: 400 });
      }
      updates[field] = value;
    }

    if ("username" in rawBody) {
      const value = sanitizeUsername(rawBody.username);
      if (value === undefined) {
        return NextResponse.json({ error: "username must be 3-24 lowercase letters, numbers, or underscores" }, { status: 400 });
      }
      updates.username = value;
    }

    if ("avatar_url" in rawBody) {
      const value = sanitizeAvatarUrl(rawBody.avatar_url);
      if (value === undefined) {
        return NextResponse.json({ error: "avatar_url must be a public avatars storage URL or null" }, { status: 400 });
      }
      updates.avatar_url = value;
    }

    for (const field of EDITABLE_LANGUAGE_FIELDS) {
      if (!(field in rawBody)) continue;
      const value = rawBody[field];
      if (typeof value !== "string" || !APP_LANGUAGES.has(value)) {
        return NextResponse.json({ error: field + " must be one of en, hi, pa" }, { status: 400 });
      }
      updates[field] = value;
    }

    for (const field of EDITABLE_BOOLEAN_FIELDS) {
      if (!(field in rawBody)) continue;
      const value = rawBody[field];
      if (typeof value !== "boolean") {
        return NextResponse.json({ error: field + " must be a boolean" }, { status: 400 });
      }
      updates[field] = value;
    }

    // Two columns have always described the one Nitya reminder: the dispatcher reads wants_nitya_reminders, and the older
    // nitya_reminder_enabled is still shown by the account export and the admin views. Keep them equal on every write so the
    // second one can never contradict what the person chose (the push preferences route already does the same).
    if (typeof updates.wants_nitya_reminders === "boolean") {
      updates.nitya_reminder_enabled = updates.wants_nitya_reminders;
    }

    if ("observance_reminder_lead_days" in rawBody) {
      const sanitized = sanitizeObservanceLeadDays(rawBody.observance_reminder_lead_days);
      if (sanitized === null) {
        return NextResponse.json({ error: "observance_reminder_lead_days must be an array of non-negative integers (0-30)" }, { status: 400 });
      }
      updates.observance_reminder_lead_days = sanitized;
    }

    if ("observance_reminder_time" in rawBody) {
      const value = rawBody.observance_reminder_time;
      if (!isValidObservanceReminderTime(value)) {
        return NextResponse.json({ error: "observance_reminder_time must be in HH:MM 24-hour format" }, { status: 400 });
      }
      updates.observance_reminder_time = value;
    }

    if ("japa_reminder_time" in rawBody) {
      const value = rawBody.japa_reminder_time;
      if (!isValidObservanceReminderTime(value)) {
        return NextResponse.json({ error: "japa_reminder_time must be in HH:MM 24-hour format" }, { status: 400 });
      }
      updates.japa_reminder_time = value;
    }

    if ("quiz_reminder_time" in rawBody) {
      const value = rawBody.quiz_reminder_time;
      if (!isValidQuizReminderTime(value)) {
        return NextResponse.json({ error: "quiz_reminder_time must be between 07:00 and 15:00 in HH:MM 24-hour format" }, { status: 400 });
      }
      updates.quiz_reminder_time = value;
    }

    if ("family_remembrance_time" in rawBody) {
      const value = rawBody.family_remembrance_time;
      if (!isValidFamilyRemembranceTime(value)) {
        return NextResponse.json({ error: "family_remembrance_time must be between 08:00 and 21:59 in HH:MM 24-hour format" }, { status: 400 });
      }
      updates.family_remembrance_time = value;
    }

    if ("family_occasion_time" in rawBody) {
      const value = rawBody.family_occasion_time;
      // The same daytime window as family remembrance, matching the database check.
      if (!isValidFamilyRemembranceTime(value)) {
        return NextResponse.json({ error: "family_occasion_time must be between 08:00 and 21:59 in HH:MM 24-hour format" }, { status: 400 });
      }
      updates.family_occasion_time = value;
    }

    if ("date_of_birth" in rawBody) {
      if (rawBody.date_of_birth === null) {
        updates.date_of_birth = null;
      } else {
        // A real calendar date only: `new Date("2025-02-31")` is valid JavaScript (it rolls over), so a
        // shape check plus a NaN check let impossible days through to Postgres, which failed with a 500.
        const parsed = parseIsoDate(rawBody.date_of_birth, { minYear: DATE_OF_BIRTH_MIN_YEAR });
        if (!parsed.ok) {
          return NextResponse.json(
            {
              error: `date_of_birth must be a real YYYY-MM-DD date from ${DATE_OF_BIRTH_MIN_YEAR} and not in the future, or null`,
              code: "INVALID_DATE_OF_BIRTH",
              reason: parsed.reason,
            },
            { status: 400 },
          );
        }
        updates.date_of_birth = parsed.iso;
      }
    }

    if ("gender_context" in rawBody) {
      const value = rawBody.gender_context;
      if (value !== null && (typeof value !== "string" || !GENDER_CONTEXTS.has(value))) {
        return NextResponse.json({ error: "gender_context must be one of female, general, or null" }, { status: 400 });
      }
      updates.gender_context = value;
    }

    if ("life_stage" in rawBody) {
      const value = rawBody.life_stage;
      if (value !== null && (typeof value !== "string" || !LIFE_STAGES.has(value))) {
        return NextResponse.json({ error: "life_stage must be one of brahmacharya, grihastha, vanaprastha, sannyasa, or null" }, { status: 400 });
      }
      updates.life_stage = value;
    }

    if ("rashi" in rawBody) {
      const val = rawBody.rashi;
      if (val === null || val === "") {
        updates.rashi = null;
      } else if (typeof val === "string" && RASHIS.has(val.toLowerCase().trim())) {
        updates.rashi = val.toLowerCase().trim();
      } else {
        return NextResponse.json({ error: "rashi must be a valid Rashi identifier or null" }, { status: 400 });
      }
    }

    if ("nakshatra" in rawBody) {
      const val = rawBody.nakshatra;
      if (val === null || val === "") {
        updates.nakshatra = null;
      } else if (typeof val === "string" && NAKSHATRAS.has(val.toLowerCase().trim())) {
        updates.nakshatra = val.toLowerCase().trim();
      } else {
        return NextResponse.json({ error: "nakshatra must be a valid Nakshatra identifier or null" }, { status: 400 });
      }
    }

    if ("gotra" in rawBody) {
      const val = rawBody.gotra;
      if (val === null || val === "") {
        updates.gotra = null;
      } else if (typeof val === "string") {
        const trimmed = val.trim();
        updates.gotra = trimmed.length > 0 ? trimmed.slice(0, 64) : null;
      } else {
        return NextResponse.json({ error: "gotra must be a string or null" }, { status: 400 });
      }
    }

    if ("calendar_profile" in rawBody) {
      const val = rawBody.calendar_profile;
      if (val === null || val === "") {
        updates.calendar_profile = null;
      } else if (typeof val === "string" && CALENDAR_PROFILES.has(val.toLowerCase().trim())) {
        updates.calendar_profile = val.toLowerCase().trim();
      } else {
        return NextResponse.json({ error: "calendar_profile must be a valid calendar profile slug or null" }, { status: 400 });
      }
    }

    if ("calendar_scope" in rawBody) {
      const val = rawBody.calendar_scope;
      if (val === null || val === "") {
        updates.calendar_scope = null;
      } else if (typeof val === "string" && CALENDAR_SCOPES.has(val.toLowerCase().trim())) {
        updates.calendar_scope = val.toLowerCase().trim();
      } else {
        return NextResponse.json({ error: "calendar_scope must be one of major_only, all_observances, or null" }, { status: 400 });
      }
    }

    if ("onboarding_goal" in rawBody) {
      const val = rawBody.onboarding_goal;
      if (val === null || val === "") {
        updates.onboarding_goal = null;
      } else if (typeof val === "string") {
        const items = val.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        const allValid = items.length > 0 && items.every((k) => VALID_GOALS.has(k));
        if (!allValid) {
          return NextResponse.json({ error: "onboarding_goal contains invalid goal identifiers" }, { status: 400 });
        }
        updates.onboarding_goal = items.join(",");
      } else if (Array.isArray(val)) {
        const allValid = val.length > 0 && val.every((k) => typeof k === "string" && VALID_GOALS.has(k.toLowerCase().trim()));
        if (!allValid) {
          return NextResponse.json({ error: "onboarding_goal contains invalid goal identifiers" }, { status: 400 });
        }
        updates.onboarding_goal = val.map((k) => k.toLowerCase().trim()).join(",");
      } else {
        return NextResponse.json({ error: "onboarding_goal must be a string, array of goals, or null" }, { status: 400 });
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No editable profile fields provided" }, { status: 400 });
    }

    // Context for the consent ledger. Only meaningful, and only written, together with a consent change.
    if ("consent_context" in rawBody) {
      const context = parseConsentContext(rawBody.consent_context);
      if (!context) {
        return NextResponse.json({ error: "consent_context is not valid" }, { status: 400 });
      }
      if (Object.keys(updates).some((field) => CONSENT_COLUMNS.has(field))) {
        updates.consent_context_in = context;
      }
    }

    if ("username" in updates && typeof updates.username === "string") {
      const admin = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
      const { data: existingUsername, error: usernameError } = await admin
        .from("profiles")
        .select("id")
        .eq("username", updates.username)
        .neq("id", user.id)
        .maybeSingle();

      if (usernameError) {
        return NextResponse.json({ error: usernameError.message }, { status: 500 });
      }

      if (existingUsername) {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
    }

    // Returns the persisted values plus updated_at (auto-maintained by the
    // set_profiles_updated_at trigger) so a client-side desired-state cache
    // can acknowledge exactly this write -- a later, unrelated GET is not
    // sufficient proof a specific pending write landed unless its
    // updated_at is at least this recent.
    // Widened to `string` (not a template-literal type) so Supabase's typed
    // client uses its generic select overload instead of trying to
    // statically parse this runtime-built column list and failing with a
    // ParserError.
    const selectColumns: string = `${Object.keys(updates).filter((field) => field !== "consent_context_in").join(", ")}, updated_at`;
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select(selectColumns)
      .single();

    if (error) {
      if ("username" in updates && (error.code === "23505" || /username/i.test(error.message))) {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
      // Postgres data exceptions (SQLSTATE class 22) and check/not-null violations mean the client sent a
      // value the column cannot hold: that is the client's error, not a server failure. The database's own
      // text can carry table, column and value detail, so it is logged, never returned.
      const code = typeof error.code === "string" ? error.code : "";
      if (code.startsWith("22") || code === "23514" || code === "23502") {
        console.warn("[PATCH /api/native/profile] rejected value", { code });
        return NextResponse.json({ error: "One of the submitted values is not valid", code: "INVALID_VALUE" }, { status: 400 });
      }
      console.error("[PATCH /api/native/profile] update failed", { code, message: error.message });
      return NextResponse.json({ error: "Could not save profile" }, { status: 500 });
    }

    const { updated_at, ...persisted } = data as unknown as Record<string, unknown> & { updated_at: string };
    delete persisted.consent_context_in; // write-only input for the ledger, never an answer
    return NextResponse.json({ success: true, persisted, updatedAt: updated_at });
  } catch (err: unknown) {
    console.error("[PATCH /api/native/profile] Server error:", err);
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
