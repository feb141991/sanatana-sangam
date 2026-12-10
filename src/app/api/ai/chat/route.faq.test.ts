import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getApiUser: vi.fn(), generateWithProvider: vi.fn(),
  retrieveDharmaChatGrounding: vi.fn(), rateLimitByIp: vi.fn(), rejectLargeRequest: vi.fn(),
}));
vi.mock('@/lib/api-auth', async (original) => ({ ...(await original<typeof import('@/lib/api-auth')>()), getApiUser: mocks.getApiUser }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: vi.fn(), emitError: vi.fn() }));
vi.mock('@/lib/tradition-config', () => ({ getTraditionMeta: () => ({ label: 'Hindu' }) }));
vi.mock('@/lib/sacred-time', () => ({ localSpiritualDate: () => '2026-12-04' }));
vi.mock('@/lib/ai/providers/inference', () => ({ generateWithProvider: mocks.generateWithProvider, getActiveChatModelId: () => 'test-model' }));
vi.mock('@/lib/ai/chat-limits', () => ({ DAILY_AI_MESSAGE_LIMIT: 20 }));
vi.mock('@/lib/festivals', () => ({ getFallbackFestivalCalendar: () => [] }));
vi.mock('@/lib/ai/retrieval', () => ({ dharamVeerRetriever: { retrieve: vi.fn() }, festivalRulesRetriever: { retrieve: vi.fn(async () => ({ documents: [] })) } }));
vi.mock('@/lib/ai/chat-grounding', () => ({ retrieveDharmaChatGrounding: mocks.retrieveDharmaChatGrounding }));
vi.mock('@/lib/ai/providers/sarvam-translate', () => ({ generateSarvamTranslation: vi.fn(async () => 'Translated query') }));
vi.mock('@/lib/api-security', () => ({
  asBoundedString: (value: unknown, max: number) => typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null,
  rateLimitByIp: mocks.rateLimitByIp, rejectLargeRequest: mocks.rejectLargeRequest,
}));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => { throw new Error('No cache in fixture'); } }));
import { POST } from './route';

const question = 'What are the core fasting rules for Ekadashi?';
const request = (body: Record<string, unknown> = {}) => new NextRequest('https://www.shoonaya.com/api/ai/chat', {
  method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer test-token' },
  body: JSON.stringify({ message: question, ...body }),
});
function client(overrides: Record<string, unknown> = {}, profileError: unknown = null) {
  const profile = { is_banned: false, tradition: 'hindu', sampradaya: null, consent_religious_data: true, app_language: 'en', timezone: 'Asia/Kolkata', ...overrides };
  const query = { select: vi.fn(), eq: vi.fn(), single: vi.fn(async () => ({ data: profile, error: profileError })) };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  return {
    rpc: vi.fn(async () => ({ data: { new_count: 1, was_allowed: true }, error: null })),
    from: vi.fn((table: string) => table === 'profiles' ? query : { insert: vi.fn(async () => ({ error: null })) }),
  };
}
const previousKey = process.env.SARVAM_API_KEY;
beforeEach(() => {
  vi.clearAllMocks();
  process.env.SARVAM_API_KEY = 'test-key';
  mocks.getApiUser.mockResolvedValue({ user: { id: 'user-1' }, error: null, supabase: client() });
  mocks.generateWithProvider.mockResolvedValue({ text: 'Generated reply', provider: 'sarvam-hosted', modelUsed: 'test-model' });
  mocks.retrieveDharmaChatGrounding.mockResolvedValue({ isGrounded: false, corpus: null, documents: [], groundingPromptText: '' });
  mocks.rateLimitByIp.mockReturnValue(null);
  mocks.rejectLargeRequest.mockReturnValue(null);
});
afterEach(() => {
  if (previousKey === undefined) delete process.env.SARVAM_API_KEY;
  else process.env.SARVAM_API_KEY = previousKey;
});

describe('curated FAQ request path', () => {
  it('answers an authenticated exact first-turn question without generation or quota use', async () => {
    const db = client();
    mocks.getApiUser.mockResolvedValue({ user: { id: 'user-1' }, error: null, supabase: db });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('X-Dharma-Answer')).toBe('curated_faq');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).toContain('Shoonaya-curated, source-based explanation');
    expect(mocks.generateWithProvider).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it('honours Hindi while not translating unsupported languages into English', async () => {
    const response = await POST(request({ message: 'एकादशी व्रत के मुख्य नियम क्या हैं?', language: 'hi' }));
    expect(response.headers.get('X-Dharma-Answer')).toBe('curated_faq');
    expect(await response.text()).toContain('स्रोत');
  });
  it.each([
    { history: [{ role: 'user', text: 'I have a medical condition' }] },
    { history: [{ invalid: 'Even malformed history must not become a first turn' }] },
    { language: 'pa' }, { language: 'fr' }, { tradition: 'sikh' }, { sampradaya: 'specific-lineage' },
    { message: `${question} I have diabetes.` },
  ])('preserves generation for contextual or unsupported requests: %j', async (body) => {
    const response = await POST(request(body));
    expect(response.headers.get('X-Dharma-Answer')).not.toBe('curated_faq');
    expect(mocks.generateWithProvider).toHaveBeenCalledOnce();
  });
  it('does not replace a specialist mode with a FAQ', async () => {
    const response = await POST(request({ mode: 'calendar_rules_lookup' }));
    expect(response.headers.get('X-Dharma-Answer')).not.toBe('curated_faq');
  });
  it('does not use withdrawn profile religion, but respects an explicit request tradition', async () => {
    mocks.getApiUser.mockResolvedValue({ user: { id: 'user-1' }, error: null, supabase: client({ consent_religious_data: false }) });
    const privateResponse = await POST(request());
    expect(privateResponse.headers.get('X-Dharma-Answer')).not.toBe('curated_faq');
    const explicit = await POST(request({ tradition: 'hindu' }));
    expect(explicit.headers.get('X-Dharma-Answer')).toBe('curated_faq');
  });
  it('does not answer from the shortcut when the profile lookup fails', async () => {
    mocks.getApiUser.mockResolvedValue({ user: { id: 'user-1' }, error: null, supabase: client({}, new Error('lookup failed')) });
    const response = await POST(request({ tradition: 'hindu' }));
    expect(response.headers.get('X-Dharma-Answer')).not.toBe('curated_faq');
  });
  it('retains authentication and banned-account guards', async () => {
    mocks.getApiUser.mockResolvedValueOnce({ user: null, supabase: null, error: null });
    expect((await POST(request())).status).toBe(401);
    mocks.getApiUser.mockResolvedValueOnce({ user: { id: 'banned' }, supabase: client({ is_banned: true }), error: null });
    expect((await POST(request())).status).toBe(403);
    expect(mocks.generateWithProvider).not.toHaveBeenCalled();
  });
  it('retains service, request-size and rate-limit guards', async () => {
    delete process.env.SARVAM_API_KEY;
    expect((await POST(request())).status).toBe(503);
    process.env.SARVAM_API_KEY = 'test-key';
    mocks.rejectLargeRequest.mockReturnValueOnce(new Response('too large', { status: 413 }));
    expect((await POST(request())).status).toBe(413);
    mocks.rateLimitByIp.mockReturnValueOnce(new Response('rate limited', { status: 429 }));
    expect((await POST(request())).status).toBe(429);
    expect(mocks.generateWithProvider).not.toHaveBeenCalled();
  });
});
