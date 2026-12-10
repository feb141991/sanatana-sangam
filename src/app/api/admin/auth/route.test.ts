import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { checkAdminCredentials, createAdminToken } from '@/lib/admin-auth';
import { scheduleSlack } from '@/lib/slack-alerts';

vi.mock('@/lib/admin-auth', () => ({
  checkAdminCredentials: vi.fn(() => false),
  createAdminToken: vi.fn(async () => 'signed-token'),
  adminCookieHeader: vi.fn(() => 'admin_session=signed-token; HttpOnly'),
  adminClearCookieHeader: vi.fn(),
}));
vi.mock('@/lib/slack-alerts', () => ({ scheduleSlack: vi.fn(), postSlackOperationalAlert: vi.fn() }));
// No database in tests: the limiter falls back to its in-memory buckets, which are real.
vi.mock('@/lib/admin', () => ({ createServiceRoleSupabaseClient: vi.fn(() => { throw new Error('no db'); }) }));
let ipCounter = 0;
const freshIp = () => `203.0.113.${++ipCounter}`;
const request = (body: unknown, ip = freshIp()) => new NextRequest('https://www.shoonaya.com/api/admin/auth', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body),
});

beforeEach(() => vi.clearAllMocks());

describe('admin login body validation', () => {
  it.each([null, [], 42, 'admin', { username: null }, { username: 12 }, { password: {} }, { password: false }])(
    'rejects malformed credentials without attempting authentication or alerts (%j)', async (body) => {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      expect(checkAdminCredentials).not.toHaveBeenCalled();
      expect(scheduleSlack).not.toHaveBeenCalled();
    },
  );
  it('retains a 401 for well-formed but invalid credentials', async () => {
    const response = await POST(request({ username: 'wrong', password: 'wrong' }));
    expect(response.status).toBe(401);
    expect(scheduleSlack).toHaveBeenCalledOnce();
    expect(createAdminToken).not.toHaveBeenCalled();
  });
  it('sets the session cookie after successful authentication', async () => {
    vi.mocked(checkAdminCredentials).mockReturnValueOnce(true);
    const response = await POST(request({ username: 'admin', password: 'valid' }));
    expect(response.status).toBe(200);
    expect(createAdminToken).toHaveBeenCalledWith('admin');
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });
});

describe('admin login rate limiting', () => {
  // Skip the per-failure delay so the attempts run quickly; the limiter uses Date.now, not timers.
  beforeEach(() => {
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void) => { fn(); return 0; }) as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('refuses the 11th attempt from one address within 15 minutes, even with the right password', async () => {
    const ip = freshIp();
    for (let i = 0; i < 10; i += 1) {
      const res = await POST(request({ username: `u${ip}`, password: 'wrong' }, ip));
      expect(res.status).toBe(401);
    }
    vi.mocked(checkAdminCredentials).mockReturnValue(true);
    const blocked = await POST(request({ username: `u${ip}`, password: 'valid' }, ip));
    vi.mocked(checkAdminCredentials).mockReturnValue(false);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
    expect(createAdminToken).not.toHaveBeenCalled();
  });

  it('counts attempts per username across addresses', async () => {
    const username = `spray-${freshIp()}`;
    for (let i = 0; i < 30; i += 1) {
      expect((await POST(request({ username, password: 'wrong' }))).status).toBe(401);
    }
    expect((await POST(request({ username, password: 'wrong' }))).status).toBe(429);
    expect((await POST(request({ username: `${username}-other`, password: 'wrong' }))).status).toBe(401);
  });

  it('sends one Slack alert per address per window, not one per failure', async () => {
    const ip = freshIp();
    for (let i = 0; i < 5; i += 1) {
      await POST(request({ username: `alert-${ip}`, password: 'wrong' }, ip));
    }
    expect(scheduleSlack).toHaveBeenCalledOnce();
    await POST(request({ username: 'someone', password: 'wrong' }));
    expect(scheduleSlack).toHaveBeenCalledTimes(2);
  });
});
