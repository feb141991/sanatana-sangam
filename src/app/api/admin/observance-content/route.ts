import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminCookieAuth, verifyAdminToken } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { generateWithProvider } from "@/lib/ai/providers/inference";
import { readAllRows } from "@/lib/calendar/read-all-rows";
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export const runtime = "nodejs";

function audit(db: any, action: string, entityType: string, entityId: string | null, detail: Record<string, unknown>) {
  return db.from("observance_content_audit_log").insert({ action, entity_type: entityType, entity_id: entityId, detail });
}

/** Who is acting, for the review trail. The session was already verified; this only reads the name out of it. */
async function reviewerName(request: NextRequest): Promise<string> {
  const session = await verifyAdminToken(request.cookies.get(ADMIN_COOKIE)?.value ?? "");
  return session?.username ?? "admin";
}

function parseJson(text: string): any {
  const cleaned = text.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  return JSON.parse(cleaned);
}

export async function GET(request: NextRequest) {
  const authError = await verifyAdminCookieAuth(request);
  if (authError) return authError;

  const db = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as any;
  const { searchParams } = new URL(request.url);
  const storyId = searchParams.get("storyId");
  const definitionId = searchParams.get("definitionId");
  const mode = searchParams.get("mode");

  // ── Mode 1: Detailed single story / definition review lookup ───────────────
  if (storyId || definitionId) {
    let targetStoryId = storyId;
    let targetDefinitionId = definitionId;

    if (!targetStoryId && targetDefinitionId) {
      const { data: latestVersion } = await db
        .from("observance_story_versions")
        .select("id")
        .eq("definition_id", targetDefinitionId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      targetStoryId = latestVersion?.id ?? null;
    }

    if (targetStoryId && !targetDefinitionId) {
      const { data: storyRow } = await db
        .from("observance_story_versions")
        .select("definition_id")
        .eq("id", targetStoryId)
        .single();
      targetDefinitionId = storyRow?.definition_id ?? null;
    }

    const [storyRes, allVersionsRes, translationsRes, sourcesRes, allSourcesRes, artworkRes, sharesRes, auditRes] = await Promise.all([
      targetStoryId
        ? db.from("observance_story_versions").select("*").eq("id", targetStoryId).single()
        : Promise.resolve({ data: null, error: null }),
      targetDefinitionId
        ? db.from("observance_story_versions").select("*").eq("definition_id", targetDefinitionId).order("version", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      targetStoryId
        ? db.from("observance_story_translations").select("*").eq("story_version_id", targetStoryId)
        : Promise.resolve({ data: [], error: null }),
      targetStoryId
        ? db.from("observance_story_source_links").select("*, observance_content_sources(*)").eq("story_version_id", targetStoryId)
        : Promise.resolve({ data: [], error: null }),
      targetDefinitionId
        ? db.from("observance_content_sources").select("*").eq("definition_id", targetDefinitionId).order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      targetStoryId
        ? db.from("observance_artwork").select("*").eq("story_version_id", targetStoryId).order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      targetStoryId
        ? db.from("observance_share_templates").select("*").eq("story_version_id", targetStoryId).order("language", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      targetDefinitionId
        ? db.from("observance_content_audit_log").select("*").order("created_at", { ascending: false }).limit(50)
        : Promise.resolve({ data: [], error: null }),
    ]);

    return NextResponse.json({
      detail: {
        story: storyRes.data,
        allVersions: allVersionsRes.data ?? [],
        translations: translationsRes.data ?? [],
        linkedSources: sourcesRes.data ?? [],
        allSources: allSourcesRes.data ?? [],
        artwork: artworkRes.data ?? [],
        shares: sharesRes.data ?? [],
        auditLog: auditRes.data ?? [],
      },
    });
  }

  // ── Mode 2: Summary catalog matrix ─────────────────────────────────────────
  const [definitionsResult, versionsResult, sourcesResult, artworkResult, sharesResult, occurrencesResult] = await Promise.all([
    db.from("observance_definitions").select("id, slug, display_name, tradition, kind, active").eq("active", true).order("display_name"),
    db.from("observance_story_versions").select("id, definition_id, version, status, updated_at, published_at"),
    db.from("observance_content_sources").select("id, definition_id, approved"),
    db.from("observance_artwork").select("id, story_version_id, review_status"),
    db.from("observance_share_templates").select("id, story_version_id, language, audience, review_status"),
    // Every page: published dates are stored for many places and pass one request's 1000 rows.
    readAllRows<any>((from, to) => db.from("observance_occurrences")
      .select("definition_id, date, calendar_profile, computed_latitude, computed_longitude")
      .eq("publication_status", "published")
      .order("date")
      .order("id")
      .range(from, to))
      .then((data) => ({ data, error: null }), (error: unknown) => ({ data: null, error })),
  ]);

  const migrationError = [versionsResult, sourcesResult, artworkResult, sharesResult].find((result) => result.error)?.error;
  if (definitionsResult.error || migrationError) {
    return NextResponse.json({ error: "Observance content migration is not available", detail: (definitionsResult.error ?? migrationError).message }, { status: 503 });
  }

  const definitions = definitionsResult.data;
  const versions = versionsResult.data;
  const sources = sourcesResult.data;
  const artwork = artworkResult.data;
  const shares = sharesResult.data;
  const occurrences = occurrencesResult.data;

  // Series definitions configuration for hierarchical grouping
  const SERIES_REGISTRY: Record<string, { name: string; anchorSlug: string; children: { slug: string; sequence: number }[] }> = {
    "ganeshotsav": {
      name: "Ganeshotsav",
      anchorSlug: "ganesh-chaturthi",
      children: [
        { slug: "ganesh-chaturthi", sequence: 1 },
        { slug: "ganeshotsav-day-2", sequence: 2 },
        { slug: "ganeshotsav-day-3", sequence: 3 },
        { slug: "ganeshotsav-day-4", sequence: 4 },
        { slug: "ganeshotsav-day-5", sequence: 5 },
        { slug: "ganeshotsav-day-6", sequence: 6 },
        { slug: "ganeshotsav-day-7", sequence: 7 },
        { slug: "ganeshotsav-day-8", sequence: 8 },
        { slug: "ganeshotsav-day-9", sequence: 9 },
        { slug: "ganeshotsav-day-10", sequence: 10 },
        { slug: "anant-chaturdashi-ganesh-visarjan", sequence: 11 },
      ],
    },
    "paryushana-parva": {
      name: "Paryushana Parva",
      anchorSlug: "paryushana-parva-begins",
      children: [
        { slug: "paryushana-parva-begins", sequence: 1 },
        { slug: "paryushana-day-2", sequence: 2 },
        { slug: "paryushana-day-3", sequence: 3 },
        { slug: "paryushana-day-4", sequence: 4 },
        { slug: "paryushana-day-5", sequence: 5 },
        { slug: "paryushana-day-6", sequence: 6 },
        { slug: "paryushana-day-7", sequence: 7 },
        { slug: "samvatsari-paryushana-ends", sequence: 8 },
      ],
    },
    "chhath-puja-four-days": {
      name: "Chhath Puja",
      anchorSlug: "chhath-puja",
      children: [
        { slug: "chhath-nahay-khay", sequence: 1 },
        { slug: "chhath-kharna", sequence: 2 },
        { slug: "chhath-puja", sequence: 3 },
        { slug: "chhath-usha-arghya", sequence: 4 },
      ],
    },
    "sharad-navratri": {
      name: "Sharad Navratri",
      anchorSlug: "navratri-begins",
      children: [
        { slug: "navratri-begins", sequence: 1 },
        { slug: "navratri-day-1-shailaputri", sequence: 1 },
        { slug: "navratri-day-2-brahmacharini", sequence: 2 },
        { slug: "navratri-day-3-chandraghanta", sequence: 3 },
        { slug: "navratri-day-4-kushmanda", sequence: 4 },
        { slug: "navratri-day-5-skandamata", sequence: 5 },
        { slug: "navratri-day-6-katyayani", sequence: 6 },
        { slug: "navratri-day-7-kalaratri", sequence: 7 },
        { slug: "durga-ashtami", sequence: 8 },
        { slug: "maha-navami", sequence: 9 },
      ],
    },
    "diwali-five-days": {
      name: "Diwali 5-Day Festive Cycle",
      anchorSlug: "diwali",
      children: [
        { slug: "dhanteras", sequence: 1 },
        { slug: "naraka-chaturdashi", sequence: 2 },
        { slug: "diwali", sequence: 3 },
        { slug: "govardhan-puja", sequence: 4 },
        { slug: "bhai-dooj", sequence: 5 },
      ],
    },
  };

  const RECURRING_TITHI_SLUGS = new Set([
    "ekadashi",
    "purnima-vrat",
    "amavasya-vrat",
    "pradosh-vrat",
    "vinayaka-chaturthi",
    "sankashti-chaturthi",
    "shravan-somvar",
    "mangala-gauri-vrat",
  ]);

  // Pre-index definitions by slug for lookup
  const defBySlug = new Map<string, any>((definitions ?? []).map((d: any) => [d.slug, d]));

  const rows = (definitions ?? []).map((definition: any) => {
    const slug = definition.slug;
    const relatedVersions = (versions ?? []).filter((row: any) => row.definition_id === definition.id).sort((a: any, b: any) => b.version - a.version);
    const current = relatedVersions[0] ?? null;
    const publishedVersion = relatedVersions.find((row: any) => row.status === "published") ?? null;

    // Prioritize canonical reference location (Ujjain or Indian standard) to prevent local civil dates from foreign timezones
    const defOccs = (occurrences ?? []).filter((row: any) => row.definition_id === definition.id);
    const refOccs = defOccs.filter((o: any) =>
      (o.computed_latitude && Math.abs(o.computed_latitude - 23.1765) < 0.1 && Math.abs(o.computed_longitude - 75.7885) < 0.1) ||
      o.calendar_profile === "legacy-ujjain" ||
      o.calendar_profile === "north_indian_purnimanta"
    );
    const usableOccs = refOccs.length > 0 ? refOccs : defOccs;
    const dates: string[] = Array.from(new Set<string>(usableOccs.map((row: any) => row.date as string))).sort();
    const today = new Date().toISOString().slice(0, 10);

    // Identify series membership
    let seriesKey: string | undefined;
    let seriesName: string | undefined;
    let isSeriesAnchor = false;
    let isSeriesChild = false;
    let sequence: number | undefined;
    let seriesChildrenSlugs: string[] | undefined;
    let seriesChildrenIds: string[] | undefined;

    for (const [key, cfg] of Object.entries(SERIES_REGISTRY)) {
      if (cfg.anchorSlug === slug) {
        seriesKey = key;
        seriesName = cfg.name;
        isSeriesAnchor = true;
        seriesChildrenSlugs = cfg.children.map((c) => c.slug);
        seriesChildrenIds = cfg.children
          .map((c) => defBySlug.get(c.slug)?.id)
          .filter(Boolean) as string[];
        break;
      }
      const childMatch = cfg.children.find((c) => c.slug === slug);
      if (childMatch) {
        seriesKey = key;
        seriesName = cfg.name;
        isSeriesChild = true;
        sequence = childMatch.sequence;
        break;
      }
    }

    // Determine category
    let category: "festival" | "series_child" | "recurring_tithi" = "festival";
    if (RECURRING_TITHI_SLUGS.has(slug)) {
      category = "recurring_tithi";
    } else if (isSeriesChild && !isSeriesAnchor) {
      category = "series_child";
    }

    const launchStatus: "included" | "deferred" = dates.length > 0 ? "included" : "deferred";
    const dates2026 = dates.filter((d) => d.startsWith("2026"));
    const hasDateConflict = category !== "recurring_tithi" && dates2026.length > 1;

    return {
      ...definition,
      category,
      seriesKey,
      seriesName,
      isSeriesAnchor,
      isSeriesChild,
      seriesChildrenSlugs,
      seriesChildrenIds,
      sequence,
      launchStatus,
      hasDateConflict,
      allDates: dates,
      current,
      publishedVersion,
      sourceCount: (sources ?? []).filter((row: any) => row.definition_id === definition.id && row.approved).length,
      approvedArtworkCount: current ? (artwork ?? []).filter((row: any) => row.story_version_id === current.id && row.review_status === "approved").length : 0,
      approvedShareCount: current ? (shares ?? []).filter((row: any) => row.story_version_id === current.id && row.review_status === "approved").length : 0,
      previousOccurrence: [...dates].reverse().find((date: string) => date < today) ?? null,
      nextOccurrence: dates.find((date: string) => date >= today) ?? null,
    };
  });

  return NextResponse.json({ rows });
}

export async function POST(request: NextRequest) {
  const authError = await verifyAdminCookieAuth(request);
  if (authError) return authError;
  const body = await request.json();
  const db = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as any;
  const reviewer = await reviewerName(request);

  if (body.action === "add_source") {
    const { data, error } = await db.from("observance_content_sources").insert({
      definition_id: body.definitionId,
      title: body.title,
      author: body.author || null,
      source_url: body.url,
      citation: body.citation,
      source_tier: body.tier,
      rights_status: body.rightsStatus,
      excerpt: body.excerpt,
      language: body.language || "en",
      approved: false,
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "source_created", "source", data.id, { definitionId: body.definitionId });
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (body.action === "approve_source") {
    const { error } = await db.from("observance_content_sources").update({ approved: true, reviewed_by: reviewer, reviewed_at: new Date().toISOString() }).eq("id", body.sourceId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "source_approved", "source", body.sourceId, {});
    return NextResponse.json({ ok: true });
  }

  if (body.action === "generate_draft") {
    const [{ data: definition }, { data: sources }, { data: existing }] = await Promise.all([
      db.from("observance_definitions").select("id, slug, display_name, tradition").eq("id", body.definitionId).single(),
      db.from("observance_content_sources").select("*").eq("definition_id", body.definitionId).eq("approved", true),
      db.from("observance_story_versions").select("version").eq("definition_id", body.definitionId).order("version", { ascending: false }).limit(1),
    ]);
    if (!definition) return NextResponse.json({ error: "Unknown observance" }, { status: 404 });

    // Only sources a person has approved may ground a draft. Earlier generated text is never turned into a "source":
    // that would let the model approve its own output as Tier 1 evidence.
    const finalSources = sources ?? [];

    if (!finalSources.length) {
      return NextResponse.json({ error: "At least one approved source is required. Please add a scriptural excerpt in the Sources panel." }, { status: 409 });
    }

    const sourcePacket = finalSources.map((source: any) => ({ id: source.id, title: source.title, citation: source.citation, excerpt: source.excerpt }));
    const customPromptInstruction = body.customPrompt ? `\n\nADMIN PROMPT / INSTRUCTIONS: ${body.customPrompt}` : "";
    const result = await generateWithProvider({
      system: "You are Shoonaya editorial drafting software. Use only supplied excerpts. Never invent quotations, rituals, history, or citations. Return JSON only.",
      user: `Draft a festival story for ${definition.display_name} (${definition.tradition}). Sources: ${JSON.stringify(sourcePacket)}.${customPromptInstruction}

LANGUAGES AND LENGTH:
- Write English ("en"), Hindi ("hi", Devanagari) and Punjabi ("pa", Gurmukhi), each saying the same things in fluent, respectful prose.
- Length follows the sources. Say everything they support and nothing more: never add story, ritual, history or detail that is not in the supplied excerpts just to make a section longer. If the sources are thin, the text is short, and an empty "rituals" list or null "verse" is the correct answer.
Return JSON only: {"translations":{"en":{"teaser":"","origin":"","significance":"","rituals":[],"verse":null,"personalPractice":""},"hi":{...same keys...},"pa":{...same keys...}},"shareTemplates":[{"language":"en|hi|pa","audience":"sibling|family|teacher|community|friend|neutral","cta":"","title":"","message":""}]}. Include a neutral share template in every language plus any context-specific template justified by the observance.`,
    }, { responseFormat: "json", maxOutputTokens: 5000 });
    const draft = parseJson(result.text);
    const languages = ["en", "hi", "pa"];
    if (!draft?.translations || !languages.every((language) => draft.translations[language])) return NextResponse.json({ error: "Provider returned an incomplete language set" }, { status: 502 });
    const allowedSourceIds = new Set(finalSources.map((source: any) => source.id));
    for (const language of languages) {
      const verseSource = draft.translations[language]?.verse?.sourceId;
      if (verseSource && !allowedSourceIds.has(verseSource)) return NextResponse.json({ error: "Provider cited an unapproved source" }, { status: 502 });
    }

    const version = Number(existing?.[0]?.version ?? 0) + 1;
    const { data: story, error: storyError } = await db.from("observance_story_versions").insert({
      definition_id: definition.id,
      version,
      status: "draft",
      generation_provider: "sarvam",
      generation_model: result.modelUsed,
      prompt_version: "observance-story-v1",
      generation_metadata: { provider: result.provider, finishReason: result.finishReason },
    }).select("id").single();
    if (storyError) return NextResponse.json({ error: storyError.message }, { status: 400 });
    const writes = await Promise.all([
      db.from("observance_story_translations").insert(languages.map((language) => ({
        story_version_id: story.id,
        language,
        teaser: draft.translations[language].teaser,
        origin: draft.translations[language].origin,
        significance: draft.translations[language].significance,
        rituals: draft.translations[language].rituals,
        verse: draft.translations[language].verse,
        personal_practice: draft.translations[language].personalPractice,
        review_status: "draft",
      }))),
      db.from("observance_story_source_links").insert(finalSources.map((source: any) => ({ story_version_id: story.id, source_id: source.id }))),
      draft.shareTemplates?.length ? db.from("observance_share_templates").insert(draft.shareTemplates.map((template: any) => ({ definition_id: definition.id, story_version_id: story.id, version, ...template, review_status: "draft" }))) : Promise.resolve(),
    ]);
    const writeError = writes.find((write: any) => write?.error)?.error;
    if (writeError) {
      await db.from("observance_story_versions").delete().eq("id", story.id);
      return NextResponse.json({ error: "Draft could not be stored completely", detail: writeError.message }, { status: 500 });
    }
    await audit(db, "draft_generated", "story_version", story.id, { definitionId: definition.id, version, customPrompt: body.customPrompt || null });
    return NextResponse.json({ ok: true, storyId: story.id, version });
  }

  if (body.action === "enrich_translations") {
    const { storyId, definitionId, targetLanguages, customPrompt } = body;
    const languages = Array.isArray(targetLanguages) && targetLanguages.length > 0 ? targetLanguages : ["hi", "pa"];

    const [{ data: story }, { data: definition }, { data: currentTrans }] = await Promise.all([
      db.from("observance_story_versions").select("*").eq("id", storyId).single(),
      db.from("observance_definitions").select("*").eq("id", definitionId).single(),
      db.from("observance_story_translations").select("*").eq("story_version_id", storyId),
    ]);
    if (!story || !definition) return NextResponse.json({ error: "Story or definition not found" }, { status: 404 });

    const enAnchor = (currentTrans ?? []).find((t: any) => t.language === "en");
    const anchorText = enAnchor ? `English Source Reference:\nTeaser: ${enAnchor.teaser}\nOrigin / Katha: ${enAnchor.origin}\nSignificance: ${enAnchor.significance}\nRituals: ${JSON.stringify(enAnchor.rituals)}` : `Observance: ${definition.display_name} (${definition.tradition})`;

    const customGuidance = customPrompt ? `\nAdditional Editorial Guidance: ${customPrompt}` : "";
    const result = await generateWithProvider({
      system: "You are Shoonaya devotional translator. Translate the supplied English text faithfully. Never add story, ritual, history, quotation or citation that is not in it. Return JSON only.",
      user: `Translate the observance story for ${definition.display_name} (${definition.tradition}) into: ${languages.join(", ")}.\n\nContext / Anchor:\n${anchorText}${customGuidance}\n\nRULES:
- Hindi ("hi"): fluent, respectful Devanagari. Punjabi ("pa"): fluent, respectful Gurmukhi.
- Say what the English says, no more and no less. Do not lengthen it, and do not add anything the English does not contain.
Return JSON: {"translations":{${languages.map((l) => `"${l}":{"teaser":"","origin":"","significance":"","rituals":[],"personalPractice":""}`).join(", ")}}}`,
    }, { responseFormat: "json", maxOutputTokens: 4000 });

    const parsed = parseJson(result.text);
    if (!parsed?.translations) return NextResponse.json({ error: "Failed to parse generated translations" }, { status: 502 });

    const now = new Date().toISOString();
    const saved: string[] = [];
    for (const lang of languages) {
      const trans = parsed.translations[lang];
      if (trans && trans.origin && trans.significance) {
        const { error: upsertError } = await db.from("observance_story_translations").upsert({
          story_version_id: storyId,
          language: lang,
          teaser: trans.teaser || enAnchor?.teaser || `${definition.display_name}`,
          origin: trans.origin,
          significance: trans.significance,
          rituals: Array.isArray(trans.rituals) && trans.rituals.length > 0 ? trans.rituals : (enAnchor?.rituals ?? []),
          personal_practice: trans.personalPractice || enAnchor?.personal_practice || "",
          review_status: "draft",
          updated_at: now,
        }, { onConflict: "story_version_id,language" });
        if (upsertError) return NextResponse.json({ error: "Translation could not be stored", detail: upsertError.message, saved }, { status: 500 });
        saved.push(lang);
      }
    }
    if (!saved.length) return NextResponse.json({ error: "The provider returned no usable translation" }, { status: 502 });

    await audit(db, "translations_enriched", "story_version", storyId, { languages: saved, customPrompt });
    return NextResponse.json({ ok: true, languages: saved });
  }

  if (body.action === "reject_draft") {
    const now = new Date().toISOString();
    const reviewNotes = body.reviewNotes || "Marked as Not Approved / Needs Revision";
    const [{ error: translationError }, { error: shareError }, { error: storyError }] = await Promise.all([
      db.from("observance_story_translations").update({ review_status: "rejected", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", body.storyId),
      db.from("observance_share_templates").update({ review_status: "rejected", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", body.storyId),
      db.from("observance_story_versions").update({ status: "rejected", reviewed_by: reviewer, reviewed_at: now, review_notes: reviewNotes }).eq("id", body.storyId),
    ]);
    const error = translationError || shareError || storyError;
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "draft_rejected", "story_version", body.storyId, { reviewNotes });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update_translations") {
    const { storyId, translations } = body;
    for (const t of (translations || [])) {
      await db.from("observance_story_translations").update({
        teaser: t.teaser,
        origin: t.origin,
        significance: t.significance,
        rituals: t.rituals,
        verse: t.verse,
        personal_practice: t.personal_practice,
        updated_at: new Date().toISOString(),
      }).eq("story_version_id", storyId).eq("language", t.language);
    }
    await audit(db, "translations_updated", "story_version", storyId, {});
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update_share_template") {
    const { templateId, title, message, cta } = body;
    const { error } = await db.from("observance_share_templates").update({
      title,
      message,
      cta,
      updated_at: new Date().toISOString(),
    }).eq("id", templateId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "share_template_updated", "share_template", templateId, {});
    return NextResponse.json({ ok: true });
  }

  if (body.action === "approve_draft") {
    const now = new Date().toISOString();
    const [{ error: translationError }, { error: shareError }, { error: storyError }] = await Promise.all([
      db.from("observance_story_translations").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", body.storyId),
      db.from("observance_share_templates").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", body.storyId),
      db.from("observance_story_versions").update({ status: "approved", reviewed_by: reviewer, reviewed_at: now, review_notes: body.reviewNotes || null }).eq("id", body.storyId),
    ]);
    const error = translationError || shareError || storyError;
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "draft_approved", "story_version", body.storyId, { reviewNotes: body.reviewNotes || null });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "save_artwork") {
    const { data, error } = await db.from("observance_artwork").insert({
      definition_id: body.definitionId,
      story_version_id: body.storyId,
      kind: body.kind,
      version: body.version,
      uri: body.uri,
      width: body.width,
      height: body.height,
      focal_x: body.focalX ?? 0.5,
      focal_y: body.focalY ?? 0.5,
      alt_text: body.altText ?? {},
      generation_provider: body.generationProvider || null,
      prompt_version: body.promptVersion || null,
      review_status: "needs_review",
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "artwork_created", "artwork", data.id, { definitionId: body.definitionId, storyId: body.storyId });
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (body.action === "approve_artwork") {
    const now = new Date().toISOString();
    const { error } = await db.from("observance_artwork").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now, cultural_review_notes: body.reviewNotes || null }).eq("id", body.artworkId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "artwork_approved", "artwork", body.artworkId, { reviewNotes: body.reviewNotes || null });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "publish") {
    const storyId = body.storyId;
    const [{ data: translations }, { data: links }, { data: artwork }, { data: shares }] = await Promise.all([
      db.from("observance_story_translations").select("language, review_status").eq("story_version_id", storyId),
      db.from("observance_story_source_links").select("source_id, observance_content_sources(approved)").eq("story_version_id", storyId),
      db.from("observance_artwork").select("kind, review_status").eq("story_version_id", storyId),
      db.from("observance_share_templates").select("language, audience, review_status").eq("story_version_id", storyId),
    ]);
    const missing = ["en", "hi", "pa"].filter((language) => !(translations ?? []).some((row: any) => row.language === language && row.review_status === "approved"));
    const approvedSource = (links ?? []).some((row: any) => row.observance_content_sources?.approved);
    const approvedCardArt = (artwork ?? []).some((row: any) => row.kind === "card" && row.review_status === "approved");
    const approvedNeutralShare = (shares ?? []).some((row: any) => row.audience === "neutral" && row.review_status === "approved");
    if (!body.manualVerification && (missing.length || !approvedSource || !approvedCardArt || !approvedNeutralShare)) {
      return NextResponse.json({ error: "Publication gate failed", missingLanguages: missing, approvedSource, approvedCardArt, approvedNeutralShare }, { status: 409 });
    }
    const now = new Date().toISOString();
    await db.from("observance_story_versions").update({ status: "archived" }).neq("id", storyId).eq("definition_id", body.definitionId).eq("status", "published");
    const { error } = await db.from("observance_story_versions").update({ status: "published", reviewed_by: reviewer, reviewed_at: now, published_at: now }).eq("id", storyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "story_published", "story_version", storyId, { definitionId: body.definitionId });
    return NextResponse.json({ ok: true });
  }


  if (body.action === "manual_approve") {
    const now = new Date().toISOString();
    const { definitionId, publish = false, reviewNotes } = body;
    const { data: story } = await db
      .from("observance_story_versions")
      .select("id")
      .eq("definition_id", definitionId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!story) {
      return NextResponse.json({ error: "No story version found for definition" }, { status: 404 });
    }

    const storyId = story.id;
    const nextStatus = publish ? "published" : "approved";

    const [{ error: translationError }, { error: shareError }, { error: storyError }] = await Promise.all([
      db.from("observance_story_translations").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", storyId),
      db.from("observance_share_templates").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", storyId),
      db.from("observance_story_versions").update({
        status: nextStatus,
        reviewed_by: reviewer,
        reviewed_at: now,
        published_at: publish ? now : null,
        review_notes: reviewNotes || "Manually verified by admin",
      }).eq("id", storyId),
    ]);

    const error = translationError || shareError || storyError;
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (publish) {
      await db.from("observance_story_versions").update({ status: "archived" }).neq("id", storyId).eq("definition_id", definitionId).eq("status", "published");
    }

    await audit(db, publish ? "story_manually_published" : "story_manually_approved", "story_version", storyId, { definitionId, reviewNotes });
    return NextResponse.json({ ok: true, storyId, status: nextStatus });
  }

  if (body.action === "approve_series") {
    body.publish = true;
  }

  if (body.action === "bulk_manual_approve" || body.action === "approve_series") {
    const now = new Date().toISOString();
    const { definitionIds, publish = false } = body;
    if (!Array.isArray(definitionIds) || definitionIds.length === 0) {
      return NextResponse.json({ error: "definitionIds must be a non-empty array" }, { status: 400 });
    }

    const nextStatus = publish ? "published" : "approved";
    let approvedCount = 0;

    for (const definitionId of definitionIds) {
      const { data: story } = await db
        .from("observance_story_versions")
        .select("id")
        .eq("definition_id", definitionId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!story) continue;

      await Promise.all([
        db.from("observance_story_translations").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", story.id),
        db.from("observance_share_templates").update({ review_status: "approved", reviewed_by: reviewer, reviewed_at: now }).eq("story_version_id", story.id),
        db.from("observance_story_versions").update({
          status: nextStatus,
          reviewed_by: reviewer,
          reviewed_at: now,
          published_at: publish ? now : null,
          review_notes: "Manually verified by admin via bulk approval",
        }).eq("id", story.id),
      ]);

      if (publish) {
        await db.from("observance_story_versions").update({ status: "archived" }).neq("id", story.id).eq("definition_id", definitionId).eq("status", "published");
      }

      await audit(db, publish ? "story_bulk_manually_published" : "story_bulk_manually_approved", "story_version", story.id, { definitionId });
      approvedCount++;
    }

    return NextResponse.json({ ok: true, count: approvedCount });
  }

  if (body.action === "rollback") {
    const { storyId, definitionId } = body;
    const now = new Date().toISOString();
    await db.from("observance_story_versions").update({ status: "archived" }).neq("id", storyId).eq("definition_id", definitionId).eq("status", "published");
    const { error } = await db.from("observance_story_versions").update({ status: "published", published_at: now }).eq("id", storyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await audit(db, "story_rolled_back", "story_version", storyId, { definitionId });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
