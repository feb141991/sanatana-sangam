import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'node:crypto';
import { checkDurableRateLimit, clientIp, rejectLargeRequest } from '@/lib/api-security';
import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { boundedText, isValidIanaTimezone, normalizeWaitlistEmail } from '@/lib/early-access-policy';
import { registerWaitlistInterest } from '@/lib/waitlist-registration';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

// ─── /api/waitlist ─────────────────────────────────────────────────────────────
// GET  — returns { count: number } (waitlist size for the landing page counter)
// POST — records a waitlist request. It sends no email.
// Body: { email, tradition?, name?, source?, timezone? }
// ──────────────────────────────────────────────────────────────────────────────

export const dynamic = 'force-dynamic';

// Lazily initialized so route imports remain safe during builds without env vars.
let _sb: ReturnType<typeof createServiceRoleSupabaseClient> | undefined;
function db() {
  return (_sb ??= createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }));
}

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.shoonaya.com';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const MAX_BODY_BYTES = 8 * 1024;
const IP_RATE_LIMIT = { limit: 10, windowMs: 60 * 60_000 };
const EMAIL_RATE_LIMIT = { limit: 3, windowMs: 24 * 60 * 60_000 };

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// ─── GET — live waitlist count ─────────────────────────────────────────────────
export async function GET() {
  try {
    const { count, error } = await db()
      .from('waitlist')
      .select('*', { count: 'exact', head: true });
    if (error) throw error;
    return NextResponse.json({ count: count ?? 0 }, { headers: CORS_HEADERS });
  } catch {
    return NextResponse.json({ count: 0 }, { headers: CORS_HEADERS });
  }
}

function buildShareText(): string {
  return `I joined Shoonaya's early-access list. Find your infinite. A daily spiritual sanctuary for sacred time, practice, and connection: ${BASE_URL}`;
}

// ─── POST — register on waitlist ──────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const sizeRejection = rejectLargeRequest(req, MAX_BODY_BYTES);
    if (sizeRejection) return sizeRejection;

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return NextResponse.json({ error: 'Early access is temporarily unavailable.' }, { status: 503, headers: CORS_HEADERS });
    }

    const supabase = db();
    const ipDigest = createHmac('sha256', serviceKey).update(`early-access-ip:${clientIp(req)}`).digest('hex');
    const ipRateRejection = await checkDurableRateLimit(
      `early-access-ip:${ipDigest}`,
      IP_RATE_LIMIT.limit,
      IP_RATE_LIMIT.windowMs,
      supabase,
    );
    if (ipRateRejection) return ipRateRejection;

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request body too large.' }, { status: 413, headers: CORS_HEADERS });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: CORS_HEADERS });
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: CORS_HEADERS });
    }
    const input = body as Record<string, unknown>;
    const email = normalizeWaitlistEmail(input.email);
    if (!email) {
      return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400, headers: CORS_HEADERS });
    }

    const emailDigest = createHmac('sha256', serviceKey).update(`early-access-email:${email}`).digest('hex');
    const emailRateRejection = await checkDurableRateLimit(
      `early-access-email:${emailDigest}`,
      EMAIL_RATE_LIMIT.limit,
      EMAIL_RATE_LIMIT.windowMs,
      supabase,
    );
    if (emailRateRejection) return emailRateRejection;

    // A filled honeypot receives the same acknowledgement as a real request,
    // while avoiding database writes.
    if (boundedText(input.company_website, 200)) {
      return NextResponse.json({ success: true, message: 'Your request has been received.' }, { status: 200, headers: CORS_HEADERS });
    }

    const traditionValue = boundedText(input.tradition, 20)?.toLowerCase() ?? null;
    if (traditionValue && !['hindu', 'sikh', 'buddhist', 'jain', 'universal'].includes(traditionValue)) {
      return NextResponse.json({ error: 'Please choose a listed tradition.' }, { status: 400, headers: CORS_HEADERS });
    }
    const tradition = traditionValue === 'universal' ? null : traditionValue;
    const name = boundedText(input.name, 80);
    if (input.name !== undefined && input.name !== null && String(input.name).trim() && !name) {
      return NextResponse.json({ error: 'Name must be 80 characters or fewer.' }, { status: 400, headers: CORS_HEADERS });
    }
    const source = boundedText(input.source, 120) ?? 'landing';
    const timezoneValue = boundedText(input.timezone, 80);
    if (timezoneValue && !isValidIanaTimezone(timezoneValue)) {
      return NextResponse.json({ error: 'Please provide a valid timezone.' }, { status: 400, headers: CORS_HEADERS });
    }
    const timezone = timezoneValue;

    const url = new URL(req.url);
    const queryRef = boundedText(url.searchParams.get('ref'), 10);
    const querySource = boundedText(url.searchParams.get('utm_source') ?? url.searchParams.get('source'), 120);
    const refRaw = boundedText(input.ref, 10) ?? queryRef;
    const referredByNumber = refRaw && /^\d{1,10}$/.test(refRaw) ? Number(refRaw) : null;
    const referralSource = boundedText(input.referral_source, 120)
      ?? boundedText(input.utm_source, 120)
      ?? querySource
      ?? (refRaw ? 'direct' : null);

    let registered: Awaited<ReturnType<typeof registerWaitlistInterest>>;
    try {
      registered = await registerWaitlistInterest(supabase, {
        email,
        tradition,
        name,
        source,
        timezone,
        referred_by_number: referredByNumber,
        referral_source: referralSource,
      });
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : 'unknown';
      console.error('[waitlist] registration failed', { code });
      return NextResponse.json(
        { error: 'Could not save your request. Please try again shortly.' },
        { status: 503, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      {
        success: true,
        foundingNumber: registered.founding_number ?? null,
        message: 'Your early-access interest request has been recorded.',
        shareText: buildShareText(),
      },
      { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    console.error('[waitlist] POST failed', { error: err instanceof Error ? err.name : 'unknown' });
    return NextResponse.json(
      { error: 'Could not save your request. Please try again shortly.' },
      { status: 503, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } },
    );
  }
}
