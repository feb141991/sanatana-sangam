import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock('@/lib/admin', () => ({
  createServiceRoleSupabaseClient: () => ({ rpc: mocks.rpc, from: mocks.from }),
}));
vi.mock('@/lib/waitlist-registration', () => ({
  registerWaitlistInterest: (...args: unknown[]) => mocks.register(...args),
}));

vi.mock('@/lib/api-security', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/api-security')>(),
  checkDurableRateLimit: (...args: unknown[]) => mocks.rateLimit(...args),
}));

import { POST } from './route';

function request(body: unknown, headers: HeadersInit = {}) {
  return new NextRequest('https://www.shoonaya.com/api/waitlist', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('POST /api/waitlist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
    mocks.rateLimit.mockResolvedValue(null);
    mocks.register.mockResolvedValue({ id: 'request-1', founding_number: 42 });
  });

  it('rejects malformed email and never saves it', async () => {
    const response = await POST(request({ email: 'not-an-email' }));

    expect(response.status).toBe(400);
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('stops a rate-limited request before writing waitlist data', async () => {
    mocks.rateLimit.mockResolvedValueOnce(NextResponse.json({ error: 'Too many requests' }, { status: 429 }));

    const response = await POST(request({ email: 'prince@example.com' }));

    expect(response.status).toBe(429);
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('silently absorbs honeypot submissions without writing', async () => {
    const response = await POST(request({ email: 'bot@example.com', company_website: 'https://spam.invalid' }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true });
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('saves the request, queues no email and returns a non-enumerating acknowledgement', async () => {
    const response = await POST(request({
      email: '  PRINCE@Example.com ',
      name: 'Prince',
      tradition: 'hindu',
      timezone: 'Asia/Kolkata',
      source: 'early-access-landing-android',
    }));
    const responseBody = await response.json();

    expect(response.status).toBe(200);
    expect(responseBody).toMatchObject({ success: true, foundingNumber: 42 });
    expect(responseBody.alreadyRegistered).toBeUndefined();
    expect(mocks.register).toHaveBeenCalledTimes(1);
    expect(mocks.register.mock.calls[0][1]).toEqual({
      email: 'prince@example.com',
      name: 'Prince',
      tradition: 'hindu',
      timezone: 'Asia/Kolkata',
      source: 'early-access-landing-android',
      referred_by_number: null,
      referral_source: null,
    });
    // The old function queued a welcome email, and the outbox is the only other way to send one.
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('does not tell the user the request succeeded if the save fails', async () => {
    mocks.register.mockRejectedValueOnce({ code: '57P01' });

    const response = await POST(request({ email: 'prince@example.com' }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'Could not save your request. Please try again shortly.' });
  });
});
