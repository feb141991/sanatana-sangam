import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { GET } from './route';
import { POST as sendTest } from './send-test/route';

// These routes must check the admin session themselves, not rely on middleware:
// one lists every account's e-mail address, the other sends mail through Resend.
vi.mock('@/lib/admin', () => ({ createServiceRoleSupabaseClient: vi.fn() }));

describe('email monitoring routes refuse a request without an admin session', () => {
  it('GET /api/admin/email-monitoring answers 401 and never opens the database', async () => {
    const response = await GET(new NextRequest('https://www.shoonaya.com/api/admin/email-monitoring'));
    expect(response.status).toBe(401);
    expect(createServiceRoleSupabaseClient).not.toHaveBeenCalled();
  });

  it('POST /api/admin/email-monitoring/send-test answers 401 and sends nothing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const response = await sendTest(new NextRequest('https://www.shoonaya.com/api/admin/email-monitoring/send-test', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'sangam_admin_session=forged.deadbeef' },
      body: JSON.stringify({ toEmail: 'someone@example.com', subject: 'x' }),
    }));
    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
