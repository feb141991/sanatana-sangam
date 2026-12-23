import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const getApiUser = vi.fn();
vi.mock('@/lib/api-auth', () => ({
  getApiUser: (...args: unknown[]) => getApiUser(...args),
  getApiAuthFailureResponse: () => new Response(null, { status: 401 }),
}));
const membership = vi.fn();
vi.mock('@/lib/native-kul', () => ({ resolveNativeKulMembership: (...args: unknown[]) => membership(...args) }));

import { POST } from './route';

// A client that fails the test on any read or write: this route stores and reads nothing of its own.
const supabase = { from: () => { throw new Error('the death tithi route must not touch a table'); } };
const good = { date: '2025-08-05', time: 'unknown', timeZone: 'Asia/Kolkata', monthSystem: 'amanta' };

async function send(body: unknown) {
  const response = await POST(new NextRequest('https://shoonaya.com/api/native/kul/death-tithi', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, cache: response.headers.get('Cache-Control'), body: response.status === 401 ? null : await response.json() };
}

describe('POST /api/native/kul/death-tithi', () => {
  beforeEach(() => {
    getApiUser.mockResolvedValue({ user: { id: 'user-1' }, supabase, error: null });
    membership.mockResolvedValue({ kulId: 'kul-1', role: 'guardian' });
  });
  afterEach(() => vi.restoreAllMocks());

  it('answers a guardian with the tithis that ran, and asks for no caching', async () => {
    const answer = await send(good);
    expect(answer.status).toBe(200);
    expect(answer.cache).toBe('private, no-store');
    expect(answer.body.candidates.map((candidate: { label: string }) => candidate.label)).toEqual(['Shravana Shukla Ekadashi', 'Shravana Shukla Dwadashi']);
  });

  it('turns away a signed-out person, a person with no family and a family member who is not a guardian', async () => {
    getApiUser.mockResolvedValueOnce({ user: null, supabase: null, error: null });
    expect((await send(good)).status).toBe(401);
    membership.mockResolvedValueOnce(null);
    expect((await send(good)).status).toBe(409);
    membership.mockResolvedValueOnce({ kulId: 'kul-1', role: 'sadhak' });
    const refused = await send(good);
    expect(refused.status).toBe(403);
    expect(refused.body).not.toHaveProperty('candidates');
  });

  it('says what to fix for bad input and for a time the clocks skipped', async () => {
    expect(await send({ ...good, date: '2025-02-30' })).toMatchObject({ status: 400, body: { error: expect.stringContaining('real date of death') } });
    expect(await send(null)).toMatchObject({ status: 400 });
    expect(await send({ ...good, date: '2025-03-30', time: '01:30', timeZone: 'Europe/London' }))
      .toMatchObject({ status: 400, body: { error: expect.stringContaining('clocks changed') } });
  });

  it('logs nothing that was sent when it fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    membership.mockRejectedValueOnce(new Error('boom 2025-08-05 Asia/Kolkata'));
    const failed = await send(good);
    expect(failed.status).toBe(503);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls[0])).not.toMatch(/2025|Kolkata|boom/);
  });
});
