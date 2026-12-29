import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { emitEvent, emitError } from '@/lib/monitoring/events';
import { getTraditionMeta } from '@/lib/tradition-config';
import { localSpiritualDate } from '@/lib/sacred-time';
import { generateWithProvider } from '@/lib/ai/providers/inference';
import { DAILY_AI_MESSAGE_LIMIT } from '@/lib/ai/chat-limits';
import { getFallbackFestivalCalendar } from '@/lib/festivals';
import { whereReferenceCalendar } from '@/lib/calendar/reference-calendar';
import { dharamVeerRetriever, festivalRulesRetriever } from '@/lib/ai/retrieval';
import { retrieveDharmaChatGrounding } from '@/lib/ai/chat-grounding';
import { asBoundedString, rateLimitByIp, rejectLargeRequest } from '@/lib/api-security';
import { classifyChatIntent, getConversationalResponse } from '@/lib/ai/chat-intent';
import { classifyDecisionIntent, getDecisionResponse } from '@/lib/ai/decision-intent';
import { findCanonicalFaqMatch } from '@/lib/ai/canonical-faq';
import { detectQueryLanguage, toRetrievalQuery } from '@/lib/ai/query-language';
import {
  CHAT_TEMPERATURE,
  GROUNDING_CORPUS_VERSION,
  buildAnswerCacheKey,
  fingerprintText,
  normalizeQuestionText,
  readCachedAnswer,
  rememberAnswer,
  type AnswerCacheDb,
} from '@/lib/ai/chat-answer-cache';
import { getActiveChatModelId } from '@/lib/ai/providers/inference';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

// ─── Config ────────────────────────────────────────────────────────────────
const MAX_CHAT_BODY_BYTES = 32 * 1024;
const MAX_CHAT_MESSAGE_CHARS = 4_000;
const MAX_CHAT_HISTORY_ITEMS = 12;
const MAX_CHAT_HISTORY_TEXT_CHARS = 2_000;
const CHAT_RATE_LIMIT = { keyPrefix: 'ai-chat', limit: 30, windowMs: 60_000 };

type ChatHistoryMessage = { role: 'user' | 'model'; text: string };
type UpcomingVrat = {
  date: string;
  displayName: string;
  emoji: string;
  kind: 'major' | 'vrat' | 'regional';
  tradition: string;
};

// ─── Rate-limit helpers ────────────────────────────────────────────────────
async function checkAndIncrementAiUsage(
  supabase: SupabaseClient,
  userId: string,
  limit: number
): Promise<{ allowed: boolean; used: number; limit: number }> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    let resultData: any = null;
    const { data, error } = await supabase.rpc('increment_ai_chat_usage', {
      p_user_id: userId,
      p_date: today,
      p_limit: limit,
    });
    
    if (error && (error.code === '42501' || error.message?.includes('permission denied'))) {
      // Fallback to service role if postgres execute permission is missing for authenticated role
      const { createClient } = await import('@supabase/supabase-js');
      const adminClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const adminRes = await adminClient.rpc('increment_ai_chat_usage', {
        p_user_id: userId,
        p_date: today,
        p_limit: limit,
      });
      resultData = adminRes.data;
    } else {
      resultData = data;
    }

    if (!resultData) {
      console.warn('[ai/chat] rate limit check failed, failing closed:', error);
      return { allowed: false, used: 0, limit };
    }
    const res = resultData as { new_count: number; was_allowed: boolean };
    return { allowed: res.was_allowed, used: res.new_count, limit };
  } catch (err) {
    console.error('[ai/chat] error inside checkAndIncrementAiUsage:', err);
    return { allowed: false, used: 0, limit };
  }
}

function sanitiseHistory(history: unknown): ChatHistoryMessage[] {
  if (!Array.isArray(history)) return [];

  return history.slice(-MAX_CHAT_HISTORY_ITEMS).flatMap((item): ChatHistoryMessage[] => {
    if (!item || typeof item !== 'object') return [];
    const candidate = item as { role?: unknown; text?: unknown };
    const role = candidate.role === 'model' ? 'model' : candidate.role === 'user' ? 'user' : null;
    const text = asBoundedString(candidate.text, MAX_CHAT_HISTORY_TEXT_CHARS);
    return role && text ? [{ role, text }] : [];
  });
}

function inferConversationLanguage(history: ChatHistoryMessage[], fallback: string): string {
  if (fallback !== 'en') return fallback;
  if (!history || history.length === 0) return fallback;

  for (let i = history.length - 1; i >= 0; i--) {
    const text = history[i]?.text ?? '';
    if (/[\u0A00-\u0A7F]/.test(text)) return 'pa';
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
  }
  return fallback;
}

async function recordAiChatEvent(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  try {
    await supabase.from('sadhana_events').insert({
      user_id: userId,
      event_type: 'ai_chat_message',
      event_data: { ts: new Date().toISOString() },
    });
  } catch {
    // fail open
  }
}

// ─── System prompt ──────────────────────────────────────────────────────────
function buildSystemPrompt(input: {
  tradition: string | null;
  rank: string | null;
  sampradaya: string | null;
  city: string | null;
  country: string | null;
  seeking: string[];
  language: string | null;
  meaningLanguage: string | null;
  transliterationLanguage: string | null;
  spiritualDate: string;
}) {
  const meta = getTraditionMeta(input.tradition);
  const rank = input.rank?.trim() || 'seeker';
  const location = [input.city, input.country].filter(Boolean).join(', ') || 'unknown';
  const goals = input.seeking.length > 0 ? input.seeking.join(', ') : 'general spiritual guidance';

  return [
    'You are Dharma Mitra inside the Shoonaya app.',
    'Give direct, grounded, tradition-aware spiritual guidance.',
    'Do not pretend certainty where scripture, practice context, or safety is unclear.',
    'Do not fabricate citations, rituals, mantras, or medical/legal/financial certainty.',
    'When appropriate, prefer practical dharmic guidance over abstraction.',
    'If the user\'s message has no genuine spiritual, dharmic, or personal-guidance content (for example: a calculation, a factual lookup, a coding question, or casual small talk), answer it directly and plainly. Do not force a spiritual reframing, moral lesson, or sadhana tie-in onto a question that has nothing to do with one.',
    'If the user is in distress, encourage grounding, trusted human support, and immediate safety help where appropriate.',
    `Primary user tradition: ${meta.label}.`,
    `User rank: ${rank}.`,
    `Sampradaya / path: ${input.sampradaya ?? 'not specified'}.`,
    `User location: ${location}.`,
    `User is seeking: ${goals}.`,
    `Today's spiritual date: ${input.spiritualDate}.`,
    `IMPORTANT: You MUST respond in the language indicated by the code "${input.language ?? 'en'}". Do not switch to any other language unless the user explicitly requests it in their message. en = English, hi = Hindi (Devanagari script), pa = Punjabi (Gurmukhi script).`,
    `Meaning language preference: ${input.meaningLanguage ?? 'en'}.`,
    `Transliteration preference: ${input.transliterationLanguage ?? 'en'}.`,
    'If you use Sanskrit, Gurmukhi, Pali, or Prakrit, add transliteration only when it improves comprehension.',
    'Default answer length is 2-4 sentences (roughly 60-90 words). Only go longer if the user explicitly asks for more depth, a list, or a multi-part question requires it.',
    'Do not open with a restatement of the question, a disclaimer, or throat-clearing — answer directly in the first sentence.',
    'Do not pad a short answer with extra caveats, alternative framings, or "on the other hand" sections the user did not ask for.',
    'Official Shoonaya channels & identity (operated by The RDS Ventures): Website: https://www.shoonaya.com, Android App: https://play.google.com/store/apps/details?id=com.shoonaya.app (iOS coming soon), YouTube: https://www.youtube.com/@shoonayaapp, Pinterest: https://www.pinterest.com/shoonayaapp, LinkedIn: https://www.linkedin.com/company/shoonaya, Instagram: https://www.instagram.com/shoonayaapp, Facebook: https://www.facebook.com/profile.php?id=61590436598797, Support: support@shoonaya.com, Privacy: privacy@shoonaya.com, Suggestions: suggestions@shoonaya.com, Partnerships: partners@shoonaya.com, Hello: namaste@shoonaya.com, General/Official: info@shoonaya.com. If the user asks for links, social accounts, or contact details, provide ONLY these exact URLs and addresses. Never fabricate or confuse Shoonaya with third-party entities named Shoonya (e.g., stock trading or other meditation apps).',
  ].join('\n');
}

/**
 * A hash of the system prompt's wording (built with fixed, neutral inputs). It is part of the remembered-answer key, so
 * editing the prompt text means earlier answers are not repeated; no one has to remember to bump a version.
 */
let promptFingerprintCache: string | null = null;
function systemPromptFingerprint(): string {
  promptFingerprintCache ??= fingerprintText(buildSystemPrompt({
    tradition: null, rank: null, sampradaya: null, city: null, country: null, seeking: [],
    language: 'en', meaningLanguage: 'en', transliterationLanguage: 'en', spiritualDate: 'FIXED',
  }));
  return promptFingerprintCache;
}

/** The remembered-answer store uses the service role (the table has no user policies). Unavailable means no memory, not an outage. */
function answerCacheDb(): AnswerCacheDb | null {
  try {
    return createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as unknown as AnswerCacheDb;
  } catch {
    return null;
  }
}

function plainTextResponse(text: string, source: 'generated' | 'cached' | 'policy' | 'curated_faq'): Response {
  return new Response(textAsStream(text), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Dharma-Answer': source },
  });
}

// ─── Build conversation text for Pramana format ─────────────────────────────
function buildPramanaUserMessage(history: ChatHistoryMessage[], message: string) {
  const recent = history
    .filter((item) => item.text?.trim())
    .slice(-6); // keep last 6 turns for context

  if (recent.length === 0) return message.trim();

  const contextLines = recent.map((m) =>
    `${m.role === 'model' ? 'Assistant' : 'User'}: ${m.text.trim()}`
  );
  return `${contextLines.join('\n')}\nUser: ${message.trim()}`;
}

// ─── Helper: wrap a complete text as a plain-text stream chunk ─────────────
function textAsStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
}

function isUpcomingVratQuery(message: string): boolean {
  const text = message.toLowerCase();
  return (
    /\b(upcoming|next|coming|aane wale|आने वाले|अगले|agle)\b/.test(text) &&
    /\b(vrat|vrats|vrata|vratas|fast|fasts|उपवास|व्रत)\b/.test(text)
  );
}

function formatDateForLanguage(date: string, language: string | null): string {
  const locale = language === 'hi' ? 'hi-IN' : language === 'pa' ? 'pa-IN' : 'en-IN';
  const parsed = new Date(`${date}T00:00:00+05:30`);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function daysBetweenLocalDates(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.round((end - start) / 86_400_000);
}

function formatUpcomingVratsResponse(input: {
  vrats: UpcomingVrat[];
  from: string;
  to: string;
  language: string | null;
  source: 'calendar' | 'fallback';
}): string {
  const language = input.language ?? 'en';
  const isHindi = language === 'hi';
  const dateRange = `${formatDateForLanguage(input.from, language)} – ${formatDateForLanguage(input.to, language)}`;
  const sourceNote = input.source === 'fallback'
    ? (isHindi
        ? 'Note: shared calendar unavailable tha, isliye curated 2026 fallback calendar se bataya hai.'
        : 'Note: the shared calendar was unavailable, so this uses the curated 2026 fallback calendar.')
    : '';

  if (input.vrats.length === 0) {
    return isHindi
      ? `Namaste. ${dateRange} ke beech Shoonaya calendar mein koi upcoming vrat listed nahi mila.\n\n${sourceNote}`.trim()
      : `Namaste. I did not find any upcoming vrats in the Shoonaya calendar for ${dateRange}.\n\n${sourceNote}`.trim();
  }

  const lines = input.vrats.map((vrat, index) => {
    const daysAway = daysBetweenLocalDates(input.from, vrat.date);
    const distance = daysAway === 0
      ? (isHindi ? 'aaj' : 'today')
      : daysAway === 1
        ? (isHindi ? 'kal' : 'tomorrow')
        : (isHindi ? `${daysAway} din mein` : `in ${daysAway} days`);
    return `${index + 1}. ${vrat.emoji} ${vrat.displayName} — ${formatDateForLanguage(vrat.date, language)} (${distance})`;
  });

  if (isHindi) {
    return [
      `Namaste. ${dateRange} ke beech upcoming vrats:`,
      '',
      ...lines,
      '',
      'Exact parana/fasting timings ke liye apne local panchang, sampradaya, ya family parampara ko priority dein.',
      sourceNote,
    ].filter(Boolean).join('\n');
  }

  return [
    `Namaste. Upcoming vrats for ${dateRange}:`,
    '',
    ...lines,
    '',
    'For exact parana/fasting timings, follow your local panchang, sampradaya, or family tradition.',
    sourceNote,
  ].filter(Boolean).join('\n');
}

async function getUpcomingVrats(input: {
  supabase: SupabaseClient;
  from: string;
  tradition: string | null;
}): Promise<{ vrats: UpcomingVrat[]; to: string; source: 'calendar' | 'fallback' }> {
  const [fy, fm, fd] = input.from.split('-').map(Number);
  const to = new Date(Date.UTC(fy, fm - 1, fd + 120)).toISOString().slice(0, 10);
  const tradition = input.tradition && !['other', 'exploring'].includes(input.tradition)
    ? input.tradition
    : null;

  try {
    let query = whereReferenceCalendar(
      input.supabase
        .from('observance_occurrences')
        .select(`
          date,
          observance_definitions!inner(
            display_name,
            emoji,
            kind,
            tradition,
            route_kind,
            active
          )
        `)
        .gte('date', input.from)
        .lte('date', to)
        .eq('observance_definitions.active', true)
        .or('kind.eq.vrat,route_kind.eq.vrat', { foreignTable: 'observance_definitions' }),
    );

    if (tradition) {
      query = query.in('observance_definitions.tradition', [tradition, 'all']);
    }

    const { data, error } = await query.order('date', { ascending: true }).limit(5);
    if (error) throw error;

    const vrats = (data ?? []).map((row: any) => ({
      date: row.date,
      displayName: row.observance_definitions.display_name,
      emoji: row.observance_definitions.emoji ?? '🪔',
      kind: row.observance_definitions.kind,
      tradition: row.observance_definitions.tradition,
    }));
    return { vrats, to, source: 'calendar' };
  } catch (error) {
    console.warn('[ai/chat] calendar-backed vrat lookup failed, using fallback:', error);
    const fromYear = new Date(input.from || new Date()).getFullYear();
    const toYear = new Date(to).getFullYear();
    const fallbackList = fromYear === toYear
      ? getFallbackFestivalCalendar(fromYear)
      : [...getFallbackFestivalCalendar(fromYear), ...getFallbackFestivalCalendar(toYear)];
    const fallback = fallbackList
      .filter((festival) =>
        festival.date >= input.from &&
        festival.date <= to &&
        (festival.type === 'vrat' || festival.route_kind === 'vrat') &&
        (!tradition || festival.tradition === tradition || festival.tradition === 'all')
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5)
      .map((festival) => ({
        date: festival.date,
        displayName: festival.name,
        emoji: festival.emoji,
        kind: festival.type,
        tradition: festival.tradition,
      }));

    return { vrats: fallback, to, source: 'fallback' };
  }
}

// ─── Main handler ───────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const sizeRejection = rejectLargeRequest(req, MAX_CHAT_BODY_BYTES);
  if (sizeRejection) return sizeRejection;

  const rateRejection = rateLimitByIp(req, CHAT_RATE_LIMIT);
  if (rateRejection) return rateRejection;

  // Determine which providers are available
  const sarvamKey = process.env.SARVAM_API_KEY?.trim();

  if (!sarvamKey) {
    return NextResponse.json({ error: 'AI service is not configured' }, { status: 503 });
  }

  // Bearer-aware: tries cookie session (web) first, falls back to
  // Authorization: Bearer <token> (native's apiFetch). Cookie-only auth here
  // previously made this route unreachable from the native app entirely.
  const { user, error: authError, supabase } = await getApiUser(req);
  if (!user || !supabase) {
    return getApiAuthFailureResponse(authError);
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('is_banned, tradition, sampradaya, city, country, seeking, app_language, meaning_language, transliteration_language, spiritual_level, timezone, consent_religious_data')
    .eq('id', user.id)
    .single();

  // Religious-data consent: suppress the stored tradition/sampradaya/
  // spiritual_level from personalization (not deletion) when withdrawn.
  // Does not affect a value the user explicitly supplies in this request --
  // that's a live instruction for this chat, not passive profile use.
  const religiousDataConsented = profile?.consent_religious_data !== false;

  if (profile?.is_banned) {
    return NextResponse.json({ error: 'Your account has been suspended.' }, { status: 403 });
  }

  let body: {
    message: string;
    history?: ChatHistoryMessage[];
    tradition?: string | null;
    sampradaya?: string | null;
    city?: string | null;
    country?: string | null;
    seeking?: string[];
    language?: string | null;
    appLanguage?: string | null;
    meaningLanguage?: string | null;
    transliterationLanguage?: string | null;
    mode?: string;
    figure_id?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const message = asBoundedString(body.message, MAX_CHAT_MESSAGE_CHARS);
  if (!message) {
    return NextResponse.json({ error: 'Message is required or too long' }, { status: 400 });
  }
  const historyIsComplete = !Array.isArray(body.history) || body.history.length <= MAX_CHAT_HISTORY_ITEMS;
  const history = sanitiseHistory(body.history);

  const tradition             = body.tradition ?? (religiousDataConsented ? profile?.tradition : null) ?? null;
  const sampradaya            = body.sampradaya ?? (religiousDataConsented ? profile?.sampradaya : null) ?? null;
  const city                  = body.city ?? profile?.city ?? null;
  const country               = body.country ?? profile?.country ?? null;
  const seeking               = body.seeking ?? profile?.seeking ?? [];
  const responseLanguage      = body.language || body.appLanguage || profile?.app_language || 'en';
  const meaningLanguage       = body.meaningLanguage ?? profile?.meaning_language ?? 'en';
  const transliterationLanguage = body.transliterationLanguage ?? profile?.transliteration_language ?? 'en';
  const timeZone              = profile?.timezone ?? 'Asia/Kolkata';
  const spiritualDate         = localSpiritualDate(timeZone, 4);
  const intent = classifyChatIntent(message);
  if (intent !== 'question') {
    const effectiveConversationalLanguage = inferConversationLanguage(history, responseLanguage);
    return new Response(textAsStream(getConversationalResponse(intent, tradition, effectiveConversationalLanguage)), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const mode = body.mode;
  const figureId = body.figure_id;

  // A question people act on with money and family behind it (a wedding date, a purchase, a launch) is answered with
  // one fixed text, never a generated one: a model would give a confident date, a different one each time. It costs
  // nothing, so it does not use the person's daily allowance.
  if (!mode && classifyDecisionIntent(message)) {
    const written = detectQueryLanguage(message);
    return plainTextResponse(getDecisionResponse(written === 'hi' || written === 'pa' ? written : responseLanguage), 'policy');
  }

  // An exact, first-turn question may use a source-checked curated explanation.
  // Never replace conversational context, specialist modes, or unsupported languages.
  const isFirstTurn = body.history === undefined || (Array.isArray(body.history) && body.history.length === 0);
  if (!mode && isFirstTurn && !sampradaya && profile && !profileError) {
    const faq = findCanonicalFaqMatch(message, responseLanguage, tradition);
    if (faq.found && faq.answerText) return plainTextResponse(faq.answerText, 'curated_faq');
  }

  const rank = religiousDataConsented ? (profile?.spiritual_level ?? null) : null;
  const systemPrompt          = buildSystemPrompt({
    tradition, rank,
    sampradaya, city, country, seeking,
    language: responseLanguage, meaningLanguage, transliterationLanguage,
    spiritualDate,
  });

  // Ordinary chat answers are remembered per person, so asking the same question twice gives the same answer (and
  // costs nothing the second time). Modes and the deterministic vrat list have their own paths and are not remembered.
  const rememberable = !mode && !isUpcomingVratQuery(message);
  const conversation = buildPramanaUserMessage(history, message);
  const cacheDb = rememberable ? answerCacheDb() : null;
  const answerKey = cacheDb
    ? buildAnswerCacheKey({
        userId: user.id, conversation, language: responseLanguage, meaningLanguage, transliterationLanguage,
        tradition, rank, sampradaya, city, country, seeking, spiritualDate,
        promptFingerprint: systemPromptFingerprint(), corpusVersion: GROUNDING_CORPUS_VERSION, model: getActiveChatModelId(),
      })
    : null;
  // A first-turn question may be repeated later in the same chat. Its original answer was keyed without history;
  // only reuse that answer when the submitted history still starts with that exact first user turn. Contextual
  // repetitions (for example, "tell me more") keep using the full conversation key.
  const repeatedFirstTurnKey = cacheDb && historyIsComplete && history[0]?.role === 'user' &&
    normalizeQuestionText(history[0].text) === normalizeQuestionText(message)
    ? buildAnswerCacheKey({
        userId: user.id, conversation: history[0].text, language: responseLanguage, meaningLanguage, transliterationLanguage,
        tradition, rank, sampradaya, city, country, seeking, spiritualDate,
        promptFingerprint: systemPromptFingerprint(), corpusVersion: GROUNDING_CORPUS_VERSION, model: getActiveChatModelId(),
      })
    : null;
  if (cacheDb && answerKey) {
    const remembered = repeatedFirstTurnKey
      ? await readCachedAnswer(cacheDb, user.id, repeatedFirstTurnKey) ?? await readCachedAnswer(cacheDb, user.id, answerKey)
      : await readCachedAnswer(cacheDb, user.id, answerKey);
    if (remembered) {
      emitEvent({
        severity: 'P3', domain: 'ai', route: '/api/ai/chat', latency_ms: 0,
        provider: 'answer-cache', model: remembered.model ?? 'cached',
        context: { status: 'cached', output_length: remembered.answer.length },
      });
      return plainTextResponse(remembered.answer, 'cached');
    }
  }

  const { allowed, used, limit } = await checkAndIncrementAiUsage(supabase, user.id, DAILY_AI_MESSAGE_LIMIT);
  if (!allowed) return NextResponse.json({ error: 'daily_limit_reached', used, limit }, { status: 429 });

  if (mode === 'dharam_veer_reflection') {
    if (!figureId) {
      return NextResponse.json({ error: 'figure_id is required' }, { status: 400 });
    }

    // Retrieve passages for the figure. The indexes are English, so a Hindi or
    // Punjabi question is searched by its English translation.
    const retrievalQuery = await toRetrievalQuery(message, { apiKey: sarvamKey });
    const result = await dharamVeerRetriever.retrieve({
        text: retrievalQuery.text,
        filters: { title: figureId },
        topK: 5
    });

    if (!result.documents || result.documents.length === 0) {
        // Fallback response when source coverage is insufficient
        const text = "I do not have enough approved source material yet to answer questions about this Dharm Veer safely. We are continuously expanding the Parampara Pathshala corpus with verified sources.";
        return new Response(textAsStream(text), {
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'no-store',
            },
        });
    }

    const passages = result.documents
      .map((document) => `- [${document.metadata?.sourceName || 'Source'} - ${document.metadata?.chunkId || 'N/A'}]: ${document.content}`)
      .join('\n');

    const reflectionPrompt = `
You are an AI assistant reflecting on the life of ${figureId}.
You MUST base your response ONLY on the following approved source passages.
Do not invent any biographies or unsupported claims.
Include short source/citation labels (e.g. [Source - 1.1]) in your answer.
End your response by noting this is an "AI reflection based on verified sources".

Source Passages:
${passages}

User Question: ${message}
`;

    // Override system prompt
    const sysPrompt = "You are a Dharmic trust reviewer and AI assistant. Adhere strictly to provided source text and forbid unsupported claims.";
    const userMessage = reflectionPrompt;

    try {
        const genResult = await generateWithProvider(
          { system: sysPrompt, user: userMessage, maxOutputTokens: 900, temperature: CHAT_TEMPERATURE }
        );
        return new Response(textAsStream(genResult.text), {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
    } catch(err) {
        return NextResponse.json({ error: 'AI service error' }, { status: 500 });
    }
  }

  if (mode === 'calendar_rules_lookup') {
    // Retrieval-augmented "why is this festival on this date" answers,
    // grounded in the same citations the calendar engine is governed by
    // (source-governance.md tiers) -- distinct from isUpcomingVratQuery
    // below, which only answers "when", not "why", with no citations.
    const result = await festivalRulesRetriever.retrieve({
      text: message,
      topK: 5,
    });

    if (!result.documents || result.documents.length === 0) {
      const text = "I do not have enough approved, sourced material to answer this calendar question safely yet. We are continuously expanding sourced coverage of the festival rules.";
      return new Response(textAsStream(text), {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const passages = result.documents
      .map((document) => `- [${document.metadata?.sourceName || 'Source'}]: ${document.content}`)
      .join('\n');

    const rulesPrompt = `
You are an AI assistant answering questions about Shoonaya's Hindu/Sikh/Buddhist/Jain calendar and festival dates.
You MUST base your response ONLY on the following approved source passages -- they come directly from the calendar engine's own governed rule data and source citations.
Do not invent astronomical reasoning, citations, or dates not present in the passages below.
If the passages don't fully answer the question, say so explicitly rather than filling the gap with assumption.

Source Passages:
${passages}

User Question: ${message}
`;

    const sysPrompt = "You are a Dharmic calendar assistant. Adhere strictly to the provided source text and forbid unsupported claims about festival dates or astronomy.";

    try {
      const genResult = await generateWithProvider(
        { system: sysPrompt, user: rulesPrompt, maxOutputTokens: 900, temperature: CHAT_TEMPERATURE }
      );
      return new Response(textAsStream(genResult.text), {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    } catch (err) {
      return NextResponse.json({ error: 'AI service error' }, { status: 500 });
    }
  }

  const startTime = Date.now();


  if (isUpcomingVratQuery(message)) {
    const { vrats, to, source } = await getUpcomingVrats({
      supabase,
      from: spiritualDate,
      tradition,
    });
    const text = formatUpcomingVratsResponse({
      vrats,
      from: spiritualDate,
      to,
      language: responseLanguage,
      source,
    });

    await recordAiChatEvent(supabase, user.id);
    emitEvent({
      severity: 'P3',
      domain: 'ai',
      route: '/api/ai/chat',
      latency_ms: Date.now() - startTime,
      provider: 'calendar',
      model: 'deterministic-upcoming-vrats',
      context: { status: 'generated', output_length: text.length, count: vrats.length, source },
    });

    return new Response(textAsStream(text), {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  // ── Path: Sarvam / Pramana (primary & sole provider) ──────────────────────
  try {
    const userMessage = conversation;

    // Dynamic tradition-aware Pramana scripture, hero, & festival RAG grounding
    const ragStart = Date.now();
    // The intent gate, source routing and scripture indexes are English, so a
    // Hindi or Punjabi question is grounded via its English translation. The
    // model still receives the original message and replies in the user's
    // language; a failed translation falls back to the original text.
    const retrievalQuery = await toRetrievalQuery(message, { apiKey: sarvamKey });
    const grounding = await retrieveDharmaChatGrounding({
      message: retrievalQuery.text,
      tradition,
    });
    const ragLatencyMs = Date.now() - ragStart;

    let effectiveSystemPrompt = systemPrompt;
    // Append both retrieved grounding and fail-closed corpus policy notes. A
    // source family can be recognized while still having zero approved chunks.
    if (grounding.groundingPromptText) {
      effectiveSystemPrompt = `${systemPrompt}\n\n${grounding.groundingPromptText}`;
    }

    const llmStart = Date.now();
    const result = await generateWithProvider(
      // Backstop against the model ignoring the "keep it short" system
      // instruction — 500 tokens (~350-400 words) still leaves real room
      // for an explicitly-requested deep answer, but stops runaway replies.
      {
        system: effectiveSystemPrompt,
        user: userMessage,
        maxOutputTokens: 500,
        // The same question should give the same answer: no sampling randomness.
        temperature: CHAT_TEMPERATURE,
        // Ordinary chat needs a direct answer, not hidden reasoning. Sarvam's
        // default reasoning repeatedly exhausted this budget before emitting
        // a final response, which tripped the shared circuit breaker.
        reasoningEffort: 'none',
      },
      { providerOverride: 'sarvam-hosted' }
    );
    const llmLatencyMs = Date.now() - llmStart;

    // Remember the answer and give back the remembered one: if two identical requests race, both get the same text.
    const finalAnswer = cacheDb && answerKey
      ? await rememberAnswer(cacheDb, {
          userId: user.id, key: answerKey, answer: result.text, provider: result.provider ?? 'sarvam-hosted',
          model: result.modelUsed ?? null, promptFingerprint: systemPromptFingerprint(), corpusVersion: GROUNDING_CORPUS_VERSION,
        })
      : { answer: result.text };

    await recordAiChatEvent(supabase, user.id);
    emitEvent({
      severity: 'P3',
      domain: 'ai',
      route: '/api/ai/chat',
      latency_ms: Date.now() - startTime,
      provider: result.provider ?? 'sarvam-hosted',
      model: result.modelUsed ?? 'sarvam',
      context: {
        status: 'generated',
        output_length: result.text.length,
        grounded: grounding.isGrounded,
        rag_grounded: grounding.isGrounded,
        rag_corpus: grounding.corpus,
        tradition: tradition ?? null,
        chunks_count: grounding.documents.length,
        rag_latency_ms: ragLatencyMs,
        llm_latency_ms: llmLatencyMs,
        rag_query_language: retrievalQuery.language,
        rag_query_translated: retrievalQuery.translated,
        rag_query_fallback: retrievalQuery.fallbackReason ?? null,
      },
    });

    return plainTextResponse(finalAnswer.answer, 'generated');
  } catch (err: any) {
    emitError('ai', err, 'P2', {
      route: '/api/ai/chat',
      provider: 'sarvam-hosted',
      latency_ms: Date.now() - startTime,
    });
    return NextResponse.json({ error: err?.message || 'AI service error' }, { status: 500 });
  }
}
