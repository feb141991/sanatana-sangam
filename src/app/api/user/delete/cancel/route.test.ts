import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getApiUser: vi.fn(),
  enqueue: vi.fn(),
  deliver: vi.fn(),
}));

vi.mock('@/lib/api-auth', () => ({
  getApiUser: mocks.getApiUser,
  getApiAuthFailureResponse: () => new Response('{}', { status: 401 }),
}));
vi.mock('@/lib/account-deletion-notices', () => ({ enqueueDeletionCancelledNotice: mocks.enqueue }));
vi.mock('@/lib/email-outbox-dispatch', () => ({ deliverQueuedEmailSoon: mocks.deliver }));

import { POST } from './route';

type Profile = { is_deleting: boolean; deletion_requested_at: string | null };

function signIn(profile: Profile | null, failures: { read?: boolean; write?: boolean } = {}) {
  const updates: unknown[] = [];
  const supabase = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => (failures.read ? { data: null, error: { code: '57014' } } : { data: profile, error: null }),
        }),
      }),
      update: (patch: unknown) => ({
        eq: async () => {
          updates.push(patch);
          return { error: failures.write ? { message: 'nope' } : null };
        },
      }),
    }),
  };
  mocks.getApiUser.mockResolvedValue({ user: { id: 'u1', email: 'seeker@example.com' }, error: null, supabase });
  return updates;
}

const request = {} as NextRequest;
const pending = { is_deleting: true, deletion_requested_at: '2026-10-01T10:00:00.000Z' };

beforeEach(() => {
  mocks.getApiUser.mockReset();
  mocks.enqueue.mockReset().mockResolvedValue('queued');
  mocks.deliver.mockReset();
});

describe('POST /api/user/delete/cancel', () => {
  it('restores the account and tells the person it is safe', async () => {
    const updates = signIn(pending);
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(updates).toEqual([{ is_deleting: false, deletion_requested_at: null }]);
    expect(mocks.enqueue).toHaveBeenCalledWith({ userId: 'u1', email: 'seeker@example.com', deletionRequestedAt: pending.deletion_requested_at });
    expect(mocks.deliver).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when there was no request to cancel', async () => {
    signIn({ is_deleting: false, deletion_requested_at: null });
    expect((await POST(request)).status).toBe(200);
    expect(mocks.enqueue).not.toHaveBeenCalled();
  });

  it('still restores the account when the request cannot be read or the e-mail cannot be queued', async () => {
    const updates = signIn(pending, { read: true });
    expect((await POST(request)).status).toBe(200);
    expect(updates).toHaveLength(1);
    expect(mocks.enqueue).not.toHaveBeenCalled();

    signIn(pending);
    mocks.enqueue.mockResolvedValue('failed');
    expect((await POST(request)).status).toBe(200);
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it('says so, and sends nothing, when the account could not be restored', async () => {
    signIn(pending, { write: true });
    expect((await POST(request)).status).toBe(500);
    expect(mocks.enqueue).not.toHaveBeenCalled();
  });
});
