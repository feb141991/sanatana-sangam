import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const getApiUser = vi.fn();
vi.mock('@/lib/api-auth', () => ({
  getApiUser: (...args: unknown[]) => getApiUser(...args),
  getApiAuthFailureResponse: () => new Response(null, { status: 401 }),
}));
vi.mock('@/lib/native-kul', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/native-kul')>()),
  resolveNativeKulMembership: async () => ({ kulId: 'kul-1', role: 'guardian' }),
}));

import { POST } from './route';

const PARTNER_ID = '11111111-1111-4111-8111-111111111111';

let inserted: Array<Record<string, unknown>> = [];
let looked: string[] = [];
let inFamily = true;

function fakeSupabase() {
  return {
    from() {
      let row: Record<string, unknown> | null = null;
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq(column: string, value: string) {
          if (column === 'id') looked.push(value);
          return builder;
        },
        insert(values: Record<string, unknown>) { row = values; inserted.push(values); return builder; },
        async maybeSingle() { return { data: inFamily ? { id: PARTNER_ID } : null, error: null }; },
        async single() { return { data: { id: 'new-person', ...row }, error: null }; },
      };
      return builder;
    },
  };
}

async function add(body: Record<string, unknown>) {
  const response = await POST(new NextRequest('https://shoonaya.com/api/native/kul/family', { method: 'POST', body: JSON.stringify(body) }));
  return response.status;
}

describe('adding a person to the family tree', () => {
  beforeEach(() => {
    inserted = [];
    looked = [];
    inFamily = true;
    getApiUser.mockResolvedValue({ user: { id: 'user-1' }, supabase: fakeSupabase(), error: null });
  });

  // A person added as passed away was stored as living, so their birthday would have been reminded.
  it('keeps "passed away" and the partner link', async () => {
    expect(await add({ name: 'Dadi', isAlive: false, spouseId: PARTNER_ID })).toBe(201);
    expect(inserted).toEqual([expect.objectContaining({ is_alive: false, spouse_id: PARTNER_ID })]);
    expect(looked).toEqual([PARTNER_ID]);
  });

  it('treats an older app, which sends neither, as living and unlinked', async () => {
    expect(await add({ name: 'Meera' })).toBe(201);
    expect(inserted).toEqual([expect.objectContaining({ is_alive: true, spouse_id: null })]);
    expect(looked).toEqual([]);
  });

  it('refuses a partner from outside this family', async () => {
    inFamily = false;
    expect(await add({ name: 'Meera', spouseId: PARTNER_ID })).toBe(400);
    expect(inserted).toEqual([]);
  });

  it.each([[{ isAlive: 'false' }], [{ spouseId: 'someone' }]])('refuses malformed %j', async (extra) => {
    expect(await add({ name: 'Meera', ...extra })).toBe(400);
    expect(inserted).toEqual([]);
  });
});
