import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkAdminCredentials,
  createAdminToken,
  adminCookieHeader,
  adminClearCookieHeader,
} from '@/lib/admin-auth';
import { postSlackOperationalAlert, scheduleSlack } from '@/lib/slack-alerts';
import { checkDurableRateLimit, clientIp } from '@/lib/api-security';
import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { createHmac } from 'node:crypto';

// Login attempts are counted before the password is checked, so a correct
// guess made after the limit is refused like any other. Per address, and per
// username so that rotating addresses does not reset the count.
const ADMIN_LOGIN_LIMIT_PER_IP = { limit: 10, windowMs: 15 * 60_000 };
const ADMIN_LOGIN_LIMIT_PER_USERNAME = { limit: 30, windowMs: 60 * 60_000 };
// One Slack alert per address per window, so a burst cannot flood the channel.
const ADMIN_LOGIN_ALERT_PER_IP = { limit: 1, windowMs: 15 * 60_000 };

/** Keyed hash: the limiter table never holds a raw address or username. */
function limiterKey(kind: string, value: string): string {
  const digest = createHmac('sha256', process.env.ADMIN_SECRET ?? 'admin-login')
    .update(value.toLowerCase().slice(0, 200))
    .digest('hex')
    .slice(0, 32);
  return `admin-login:${kind}:${digest}`;
}

function limiterClient() {
  try {
    return createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  } catch {
    return undefined; // falls back to the in-memory limiter
  }
}

// POST /api/admin/auth — verify credentials and set session cookie
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const credentials = body as Record<string, unknown>;
  const username = credentials.username === undefined ? '' : credentials.username;
  const password = credentials.password === undefined ? '' : credentials.password;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const ip = clientIp(req);
  const limiter = limiterClient();
  const ipRejection = await checkDurableRateLimit(
    limiterKey('ip', ip), ADMIN_LOGIN_LIMIT_PER_IP.limit, ADMIN_LOGIN_LIMIT_PER_IP.windowMs, limiter,
  );
  if (ipRejection) return ipRejection;
  const userRejection = await checkDurableRateLimit(
    limiterKey('user', username), ADMIN_LOGIN_LIMIT_PER_USERNAME.limit, ADMIN_LOGIN_LIMIT_PER_USERNAME.windowMs, limiter,
  );
  if (userRejection) return userRejection;

  if (!checkAdminCredentials(username, password)) {
    const alertRejection = await checkDurableRateLimit(
      limiterKey('alert', ip), ADMIN_LOGIN_ALERT_PER_IP.limit, ADMIN_LOGIN_ALERT_PER_IP.windowMs, limiter,
    );
    if (!alertRejection) {
      scheduleSlack(() =>
        postSlackOperationalAlert({
          severity: 'P1',
          domain: 'auth',
          title: '🛡️ Unauthorized Admin Login Attempt',
          desc: `Failed login attempt for username '${username.slice(0, 50)}' from IP ${ip}. Further failures from this address in the next 15 minutes are not reported.`,
          route: '/api/admin/auth',
          href: '/admin/monitoring',
        })
      );
    }

    // Constant-time-ish delay to slow brute force
    await new Promise(r => setTimeout(r, 300 + Math.random() * 200));
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const token = await createAdminToken(username);
  const res = NextResponse.json({ ok: true });
  res.headers.set('Set-Cookie', adminCookieHeader(token));
  return res;
}

// DELETE /api/admin/auth — clear session cookie (logout)
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.set('Set-Cookie', adminClearCookieHeader());
  return res;
}
