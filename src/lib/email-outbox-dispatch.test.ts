import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ after: vi.fn(), process: vi.fn(), client: vi.fn() }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('@/lib/email-outbox', () => ({ processEmailOutboxBatch: mocks.process }));
vi.mock('@/lib/admin', () => ({ createServiceRoleSupabaseClient: mocks.client }));

import { deliverQueuedEmailSoon } from './email-outbox-dispatch';

const admin = { rpc: vi.fn() };

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 'provider-test-key');
  vi.stubEnv('EMAIL_SUPPRESSION_HMAC_KEY', 'suppression-test-key');
  mocks.after.mockReset();
  mocks.process.mockReset().mockResolvedValue({ claimed: 1, sent: 1 });
  mocks.client.mockReset().mockReturnValue(admin);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('deliverQueuedEmailSoon', () => {
  it('runs one small batch, and only after the response', async () => {
    deliverQueuedEmailSoon();
    expect(mocks.process).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.process).toHaveBeenCalledTimes(1);
    expect(mocks.process).toHaveBeenCalledWith(admin, undefined, 5);
  });

  it('swallows a failed run, leaving the row for the cron', async () => {
    mocks.process.mockRejectedValue(new Error('email_outbox_claim_failed:57014'));
    deliverQueuedEmailSoon();
    await expect(mocks.after.mock.calls[0][0]()).resolves.toBeUndefined();
  });

  it('never throws into the request when the run cannot be scheduled', () => {
    mocks.after.mockImplementation(() => { throw new Error('outside a request scope'); });
    expect(() => deliverQueuedEmailSoon()).not.toThrow();
  });

  it.each(['RESEND_API_KEY', 'EMAIL_SUPPRESSION_HMAC_KEY'])('claims nothing while %s is missing', (name) => {
    vi.stubEnv(name, '');
    deliverQueuedEmailSoon();
    expect(mocks.after).not.toHaveBeenCalled();
  });
});
