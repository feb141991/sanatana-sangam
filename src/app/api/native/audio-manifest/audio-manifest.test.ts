import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET } from './route';
import { createAdminClient } from '@/lib/supabase-admin';
import { getApiUser } from '@/lib/api-auth';
import { rateLimitByIp } from '@/lib/api-security';
const key = 'a'.repeat(64);
vi.mock('@/lib/api-auth', () => ({
  getApiUser: vi.fn(async () => ({ user: { id: 'owner' }, error: null, supabase: {} })),
  getApiAuthFailureResponse: () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
}));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/api-security', () => ({ rateLimitByIp: vi.fn(() => null) }));
vi.mock('@/lib/tts/audio-catalogue', () => ({ buildAudioCatalogue: () => [
  { id: 'one', type: 'katha', lang: 'en', text: 'A story', cacheKey: 'a'.repeat(64), part: 1, parts: 1 },
  { id: 'two', type: 'stotram', lang: 'sa', text: 'ॐ', cacheKey: 'b'.repeat(64), part: 1, parts: 1 },
] }));
const list = vi.fn();
const signed = vi.fn();
const request = (query = '') => new NextRequest(`https://www.shoonaya.com/api/native/audio-manifest${query}`);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(rateLimitByIp).mockReturnValue(null);
  signed.mockImplementation(async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `https://storage.example/${path}?token=temporary`, error: null })), error: null }));
  vi.mocked(createAdminClient).mockReturnValue({ storage: { from: () => ({ list,
    createSignedUrls: signed,
  }) } } as unknown as ReturnType<typeof createAdminClient>);
});

describe('audio manifest', () => {
  it('finds a real catalogue match beyond the first 1000 objects', async () => {
    const first = Array.from({ length: 1000 }, (_, i) => ({ id: `file-${i}`, name: `${i}.mp3` }));
    list.mockResolvedValueOnce({ data: first, error: null }).mockResolvedValueOnce({ data: [{ id: 'cached', name: `${key}.mp3` }], error: null });
    const response = await GET(request());
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json.manifest).toHaveLength(1);
    expect(json.manifest[0]).toMatchObject({ id: 'one', charCount: 7, audioUrl: expect.stringContaining(key) });
    expect(json.manifest[0].text).toBeUndefined();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(signed).toHaveBeenCalledWith([`v1/audio/${key}.mp3`], 300);
    expect(list).toHaveBeenNthCalledWith(2, 'v1/audio', expect.objectContaining({ offset: 1000 }));
  });
  it('applies language and type filters to all categories and ignores folders', async () => {
    list.mockResolvedValue({ data: [{ id: 'a', name: `${key}.mp3` }, { id: 'b', name: `${'b'.repeat(64)}.mp3` }], error: null });
    const response = await GET(request('?type=stotram&lang=sa'));
    expect((await response.json()).manifest.map((item: { id: string }) => item.id)).toEqual(['two']);
    list.mockResolvedValue({ data: [{ id: null, name: `${key}.mp3` }], error: null });
    expect((await (await GET(request())).json()).manifest).toHaveLength(0);
  });
  it('rejects invalid filters without querying storage', async () => {
    expect((await GET(request('?lang=invalid'))).status).toBe(400);
    expect(list).not.toHaveBeenCalled();
  });
  it('returns generic non-cacheable storage failures', async () => {
    list.mockResolvedValue({ data: null, error: { message: 'secret database details' } });
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).not.toContain('secret');
  });
  it('denies anonymous requests before storage access', async () => {
    vi.mocked(getApiUser).mockResolvedValueOnce({ user: null, error: new Error('No token'), supabase: null });
    expect((await GET(request())).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
    expect(signed).not.toHaveBeenCalled();
  });
  it('fails closed when private audio cannot be signed', async () => {
    list.mockResolvedValue({ data: [{ id: 'a', name: `${key}.mp3` }], error: null });
    signed.mockResolvedValueOnce({ data: null, error: { message: 'private detail' } });
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private detail');
  });
  it('preserves rate-limit rejection', async () => {
    vi.mocked(rateLimitByIp).mockReturnValueOnce(NextResponse.json({ error: 'Limited' }, { status: 429 }));
    expect((await GET(request())).status).toBe(429);
    expect(list).not.toHaveBeenCalled();
  });
});
