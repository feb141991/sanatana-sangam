import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { getApiAuthFailureResponse, getApiUser } from '@/lib/api-auth';
import { checkDurableRateLimit, rejectLargeRequest } from '@/lib/api-security';
import {
  EMAIL_CONSENT_CATEGORIES,
  EMAIL_CONSENT_CLIENT_SOURCES,
  EmailConsentError,
  deriveConsentRegion,
  getEmailConsentSummary,
  isWordingVersion,
  readIpCountry,
  setEmailConsent,
  wordingVersionForRegion,
  type EmailConsentCategory,
  type EmailConsentClientSource,
} from '@/lib/email-consent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 2_048;
const READ_LIMIT = 60;
const WRITE_LIMIT = 20;

function respond(body: Record<string, unknown>, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
}

type FailureStage = 'admin_client' | 'read_summary' | 'write_consent';

function failure(error: unknown, request: NextRequest, stage: FailureStage, startedAt: number) {
  if (error instanceof EmailConsentError) {
    if (error.code === 'not_found') return respond({ error: 'Profile not found', code: 'PROFILE_NOT_FOUND' }, 404);
    if (error.code === 'account_deleting') return respond({ error: 'This account is being deleted', code: 'ACCOUNT_DELETING' }, 409);
    if (error.code === 'invalid') return respond({ error: 'Invalid request', code: 'INVALID_REQUEST' }, 400);
  }
  const candidate = request.headers.get('x-request-id');
  const requestId = candidate && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(candidate)
    ? candidate : randomUUID();
  console.error('[native-email-preferences] dependency failed', {
    stage,
    providerCode: error instanceof EmailConsentError ? error.providerCode : 'unknown',
    durationMs: Math.round(performance.now() - startedAt),
    requestId,
  });
  return respond({ error: 'Email preferences are temporarily unavailable', code: 'EMAIL_PREFERENCES_UNAVAILABLE', requestId }, 503, { 'X-Request-ID': requestId });
}

function policyFor(request: NextRequest, deviceRegion: unknown) {
  const { region, source } = deriveConsentRegion({ ipCountry: readIpCountry(request.headers), deviceRegion });
  return { region, regionSource: source, wordingVersion: wordingVersionForRegion(region) };
}

/**
 * The signed-in person's e-mail choices, when they last changed, and the wording to show them. Nothing is cached: a stale "on" or "off"
 * would let a screen offer the wrong action.
 */
export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const auth = await getApiUser(request);
  if (!auth.user || !auth.supabase) return getApiAuthFailureResponse(auth.error);

  let admin: ReturnType<typeof createServiceRoleSupabaseClient>;
  try {
    admin = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  } catch {
    return failure(null, request, 'admin_client', startedAt);
  }
  const limited = await checkDurableRateLimit(`email-preferences:read:user:${auth.user.id}`, READ_LIMIT, 60_000, admin);
  if (limited) return limited;

  const policy = policyFor(request, request.nextUrl.searchParams.get('deviceRegion'));
  // Onboarding shows the switch before the profile row exists, so the wording must be readable without one. Nothing about the
  // person is read or returned here.
  if (request.nextUrl.searchParams.get('policyOnly') === '1') return respond({ policy });

  try {
    const summary = await getEmailConsentSummary(auth.user.id, admin as never);
    return respond({ ...summary, policy });
  } catch (error) {
    return failure(error, request, 'read_summary', startedAt);
  }
}

/**
 * Changes ONE choice for the signed-in person. The account is the verified session's, never a field of the body. Asking for the state the
 * person is already in changes nothing and records nothing.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const tooLarge = rejectLargeRequest(request, MAX_BODY_BYTES);
  if (tooLarge) return tooLarge;

  const auth = await getApiUser(request);
  if (!auth.user || !auth.supabase) return getApiAuthFailureResponse(auth.error);

  // The content-length check above trusts a header; this one holds on what was actually sent.
  const text = await request.text().catch(() => null);
  if (text !== null && text.length > MAX_BODY_BYTES) return respond({ error: 'Request body too large', code: 'INVALID_REQUEST' }, 413);
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return respond({ error: 'The request body must be a JSON object', code: 'INVALID_REQUEST' }, 400);
  }
  const input = body as Record<string, unknown>;
  const category = input.category;
  const source = input.source;
  if (typeof category !== 'string' || !(EMAIL_CONSENT_CATEGORIES as readonly string[]).includes(category)
    || typeof input.granted !== 'boolean'
    || typeof source !== 'string' || !(EMAIL_CONSENT_CLIENT_SOURCES as readonly string[]).includes(source)) {
    return respond({ error: 'Invalid request', code: 'INVALID_REQUEST' }, 400);
  }

  let admin: ReturnType<typeof createServiceRoleSupabaseClient>;
  try {
    admin = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  } catch {
    return failure(null, request, 'admin_client', startedAt);
  }
  const limited = await checkDurableRateLimit(`email-preferences:write:user:${auth.user.id}`, WRITE_LIMIT, 60_000, admin);
  if (limited) return limited;

  const policy = policyFor(request, input.deviceRegion);
  try {
    const change = await setEmailConsent({
      userId: auth.user.id,
      category: category as EmailConsentCategory,
      granted: input.granted,
      source: source as EmailConsentClientSource,
      // What the app says it showed. An unknown string is dropped, not stored.
      wordingVersion: isWordingVersion(input.wordingVersion) ? input.wordingVersion : null,
      region: policy.region,
      regionSource: policy.regionSource,
    }, admin);

    let lastChangedAt: string | null = null;
    try {
      lastChangedAt = (await getEmailConsentSummary(auth.user.id, admin as never)).lastChangedAt;
    } catch {
      // The change itself succeeded; the timestamp is a convenience.
    }
    return respond({ ok: true, changed: change.changed, newsletter: change.newsletter && change.marketing, festivals: change.festivals, lastChangedAt });
  } catch (error) {
    return failure(error, request, 'write_consent', startedAt);
  }
}
