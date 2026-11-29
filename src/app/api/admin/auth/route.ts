import { NextRequest, NextResponse } from 'next/server';
import {
  checkAdminCredentials,
  createAdminToken,
  adminCookieHeader,
  adminClearCookieHeader,
} from '@/lib/admin-auth';
import { postSlackOperationalAlert, scheduleSlack } from '@/lib/slack-alerts';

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

  if (!checkAdminCredentials(username, password)) {
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    scheduleSlack(() =>
      postSlackOperationalAlert({
        severity: 'P1',
        domain: 'auth',
        title: '🛡️ Unauthorized Admin Login Attempt',
        desc: `Failed login attempt for username '${username.slice(0, 50)}' from IP ${clientIp}.`,
        route: '/api/admin/auth',
        href: '/admin/monitoring',
      })
    );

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
