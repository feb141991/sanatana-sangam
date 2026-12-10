import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

// Origin: 2026-11-15 review. The layout treated a failed profile read as "no profile" and ran a repair upsert that
// overwrote the real row (tradition, language, onboarding), or signed the person out. A failed read says nothing
// about the row. These tests call the layout the way Next does and look at what it renders, throws and writes.

const USER = { id: '11111111-2222-3333-4444-555555555555', email: 'seeker@example.test', user_metadata: {} };

const getAuthUser = vi.fn();
const profileResult = vi.fn();
const upsertCalls: Array<{ row: Record<string, unknown>; options: Record<string, unknown> }> = [];
let upsertResult: { data: Array<{ id: string }> | null; error: { code?: string } | null };
let adminRereadResult: { data: Record<string, unknown> | null; error: { code?: string } | null };
const createAdminClient = vi.fn();
const redirect = vi.fn((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); });

vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }));
vi.mock('@/lib/auth-cache', () => ({
  getAuthUser: () => getAuthUser(),
  getSupabaseClient: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => profileResult() }) }) }),
  }),
}));
vi.mock('@/lib/supabase-admin', () => ({
  createAdminClient: (...args: unknown[]) => {
    createAdminClient(...args);
    return {
      from: () => ({
        upsert: (row: Record<string, unknown>, options: Record<string, unknown>) => {
          upsertCalls.push({ row, options });
          return { select: async () => upsertResult };
        },
        select: () => ({ eq: () => ({ maybeSingle: async () => adminRereadResult }) }),
      }),
    };
  },
}));
vi.mock('@/lib/auth-profile', () => ({ profileAvatarUrl: () => null }));
vi.mock('@/components/layout/BottomNav', () => ({ default: () => null }));
vi.mock('@/components/layout/AIChatFABWrapper', () => ({ default: () => null }));
vi.mock('@/components/providers/TraditionSync', () => ({ TraditionSync: () => null }));
vi.mock('@/lib/LocationContext', () => ({ LocationProvider: () => null }));
vi.mock('@/contexts/EngineContext', () => ({ EngineProvider: () => null }));
vi.mock('@/lib/i18n/LanguageContext', () => ({ LanguageProvider: () => null }));

import MainLayout from './layout';

type AnyElement = ReactElement<{ children?: unknown } & Record<string, unknown>>;
function findAll(node: unknown, name: string, out: AnyElement[] = []): AnyElement[] {
  if (Array.isArray(node)) { node.forEach((child) => findAll(child, name, out)); return out; }
  if (node && typeof node === 'object' && 'props' in node) {
    const element = node as AnyElement;
    if (typeof element.type === 'function' && (element.type as { name?: string }).name === name) out.push(element);
    findAll(element.props?.children, name, out);
  }
  return out;
}
const render = async () => MainLayout({ children: null });
const engineProps = (tree: unknown) => findAll(tree, 'EngineProvider')[0]?.props ?? {};
const languageProps = (tree: unknown) => findAll(tree, 'LanguageProvider')[0]?.props ?? {};

const SIKH_PROFILE = {
  latitude: 31.6, longitude: 74.87, city: 'Amritsar', country: 'India', country_code: 'IN',
  tradition: 'sikh', full_name: 'Gurpreet', username: 'gurpreet_1', app_language: 'pa', is_banned: false,
};

beforeEach(() => {
  getAuthUser.mockReset().mockResolvedValue(USER);
  profileResult.mockReset().mockResolvedValue({ data: SIKH_PROFILE, error: null });
  createAdminClient.mockReset();
  redirect.mockClear();
  upsertCalls.length = 0;
  upsertResult = { data: [{ id: USER.id }], error: null };
  adminRereadResult = { data: SIKH_PROFILE, error: null };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key';
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('main layout profile handling', () => {
  it('a profile that loads is shown as it is, with no repair', async () => {
    const tree = await render();
    expect(engineProps(tree)).toMatchObject({ tradition: 'sikh', userId: USER.id });
    expect(languageProps(tree)).toMatchObject({ lang: 'pa' });
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(upsertCalls).toHaveLength(0);
  });

  it('a failed profile read fails closed: nothing is written, nobody is signed out, no defaults are shown', async () => {
    profileResult.mockResolvedValue({ data: null, error: { code: '57014' } });
    await expect(render()).rejects.toThrow('profile_unavailable');
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(upsertCalls).toHaveLength(0);
    expect(redirect).not.toHaveBeenCalled();
  });

  it('a failed read does not let a suspended account through on defaults', async () => {
    profileResult.mockResolvedValue({ data: { ...SIKH_PROFILE, is_banned: true }, error: { code: '57014' } });
    await expect(render()).rejects.toThrow('profile_unavailable');
  });

  it('a profile that is really missing is created, and the insert can never overwrite an existing row', async () => {
    profileResult.mockResolvedValue({ data: null, error: null });
    const tree = await render();
    expect(upsertCalls).toHaveLength(1);
    expect(upsertCalls[0].options).toEqual({ onConflict: 'id', ignoreDuplicates: true });
    expect(upsertCalls[0].row).toMatchObject({ id: USER.id, tradition: null, onboarding_completed: false });
    expect(engineProps(tree)).toMatchObject({ tradition: 'hindu' });
    expect(redirect).not.toHaveBeenCalled();
  });

  it('when the row turns out to exist (a race), the existing row is used and nothing is written over it', async () => {
    profileResult.mockResolvedValue({ data: null, error: null });
    upsertResult = { data: [], error: null };
    const tree = await render();
    expect(engineProps(tree)).toMatchObject({ tradition: 'sikh' });
    expect(languageProps(tree)).toMatchObject({ lang: 'pa' });
  });

  it('a failed repair is an error to retry, not a sign-out', async () => {
    profileResult.mockResolvedValue({ data: null, error: null });
    upsertResult = { data: null, error: { code: '57014' } };
    await expect(render()).rejects.toThrow('profile_unavailable');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('a failed re-read after a conflict is an error to retry', async () => {
    profileResult.mockResolvedValue({ data: null, error: null });
    upsertResult = { data: [], error: null };
    adminRereadResult = { data: null, error: { code: '57014' } };
    await expect(render()).rejects.toThrow('profile_unavailable');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('with no service configuration a missing profile still ends the session (a setup fault, not an outage)', async () => {
    profileResult.mockResolvedValue({ data: null, error: null });
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    await expect(render()).rejects.toThrow('NEXT_REDIRECT:/auth/sign-out?reason=missing_profile');
  });

  it('a suspended account is sent to the banned page', async () => {
    profileResult.mockResolvedValue({ data: { ...SIKH_PROFILE, is_banned: true }, error: null });
    await expect(render()).rejects.toThrow('NEXT_REDIRECT:/banned');
  });

  it('a guest sees the page with defaults and no profile read', async () => {
    getAuthUser.mockResolvedValue(null);
    const tree = await render();
    expect(engineProps(tree)).toMatchObject({ userId: null, tradition: 'hindu' });
    expect(profileResult).not.toHaveBeenCalled();
    expect(createAdminClient).not.toHaveBeenCalled();
  });
});
