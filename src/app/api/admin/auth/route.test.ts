import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const request = (body: unknown) => new NextRequest('https://www.shoonaya.com/api/admin/auth', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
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
