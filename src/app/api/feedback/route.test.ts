import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { insert, from, slack, getApiUser } = vi.hoisted(() => {
  const insert = vi.fn(() => ({ select: () => ({ single: async () => ({ data: { id: 'report-1' }, error: null }) }) }));
  return { insert, from: vi.fn((_table: string) => ({ insert })), slack: vi.fn(), getApiUser: vi.fn() };
});
vi.mock('@/lib/api-auth', () => ({ getApiUser }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => ({ from }) }));
vi.mock('@/lib/slack-alerts', () => ({ postSlackModerationReport: slack, scheduleSlack: (run: () => unknown) => run() }));

import { POST } from './route';

const SECRET = 'my private words about my family';
let ip = 0;
const send = () => POST(new NextRequest('http://localhost/api/feedback', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${++ip}` },
  body: JSON.stringify({ category: 'issue', message: SECRET, email: 'me@example.com', deviceInfo: { platform: 'ios' } }),
}));

describe('POST /api/feedback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('MANDALI_PROMPT_AUTHOR_ID', 'system-account');
    getApiUser.mockResolvedValue({ user: null });
  });

  it('files guest feedback under the system account with no author', async () => {
    expect((await send()).status).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ reported_by: 'system-account', content_author_id: null }));
    expect(from.mock.calls.map(([table]) => table)).toEqual(['content_reports']);
  });

  it('never borrows a member profile when no system account is set', async () => {
    vi.stubEnv('MANDALI_PROMPT_AUTHOR_ID', '');
    expect((await send()).status).toBe(503);
    expect(from).not.toHaveBeenCalled();
    expect(slack).not.toHaveBeenCalled();
  });

  it('names no author for a signed-in person either', async () => {
    getApiUser.mockResolvedValue({ user: { id: 'member-1' } });
    await send();
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ reported_by: 'member-1', content_author_id: null }));
  });

  it('sends Slack no message text, contact or device', async () => {
    await send();
    const sent = JSON.stringify(slack.mock.calls);
    expect(slack).toHaveBeenCalledTimes(1);
    for (const private_ of [SECRET, 'me@example.com', 'ios']) expect(sent).not.toContain(private_);
  });
});
