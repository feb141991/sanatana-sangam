import { describe, expect, it } from 'vitest';

import { registerWaitlistInterest, type WaitlistRegistration } from './waitlist-registration';

type Result = { data: unknown; error: { code: string } | null };
type Call = { table: string; op: 'read' | 'update' | 'insert'; values?: unknown; email?: string };

/** A client that answers each query from a script and records what was asked. */
function fakeClient(results: Result[]) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const call: Call = { table, op: 'read' };
    calls.push(call);
    const answer = async () => results.shift() ?? { data: null, error: { code: 'unexpected_query' } };
    const query: Record<string, (...args: never[]) => unknown> = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: () => query,
      ilike: (_column: string, value: string) => { call.email = value; return query; },
      update: (values: unknown) => { call.op = 'update'; call.values = values; return query; },
      insert: (values: unknown) => { call.op = 'insert'; call.values = values; return query; },
      maybeSingle: answer,
      single: answer,
    };
    return query;
  };
  return { client: { from } as never, calls };
}

const input: WaitlistRegistration = {
  email: 'a_b@example.com',
  tradition: null,
  name: 'Asha',
  source: 'landing',
  timezone: null,
  referred_by_number: null,
  referral_source: null,
};
const none: Result = { data: null, error: null };
const row = (id: string): Result => ({ data: { id, founding_number: 7 }, error: null });

describe('registerWaitlistInterest', () => {
  it('saves a new request, and touches only the waitlist table', async () => {
    const { client, calls } = fakeClient([none, row('new')]);
    await expect(registerWaitlistInterest(client, input)).resolves.toMatchObject({ id: 'new', founding_number: 7 });
    expect(calls.map(({ table, op }) => [table, op])).toEqual([['waitlist', 'read'], ['waitlist', 'insert']]);
    expect(calls[1].values).toEqual(input);
  });

  it('treats an underscore in the address as itself, not as a wildcard', async () => {
    const { client, calls } = fakeClient([none, row('new')]);
    await registerWaitlistInterest(client, input);
    expect(calls[0].email).toBe('a\\_b@example.com');
  });

  it('updates an earlier request without erasing details left blank this time', async () => {
    const { client, calls } = fakeClient([row('old'), row('old')]);
    await expect(registerWaitlistInterest(client, input)).resolves.toMatchObject({ id: 'old' });
    expect(calls.map(({ op }) => op)).toEqual(['read', 'update']);
    expect(calls[1].values).toEqual({ name: 'Asha', source: 'landing' });
  });

  it('updates the other row when a second request for the address was saved first', async () => {
    const { client, calls } = fakeClient([none, { data: null, error: { code: '23505' } }, row('raced'), row('raced')]);
    await expect(registerWaitlistInterest(client, input)).resolves.toMatchObject({ id: 'raced' });
    expect(calls.map(({ op }) => op)).toEqual(['read', 'insert', 'read', 'update']);
  });

  it.each([
    ['read', [{ data: null, error: { code: '57014' } }]],
    ['insert', [none, { data: null, error: { code: '57014' } }]],
    ['update', [row('old'), { data: null, error: { code: '57014' } }]],
  ] as Array<[string, Result[]]>)('reports a failed %s instead of a saved request', async (_step, results) => {
    const { client } = fakeClient(results);
    await expect(registerWaitlistInterest(client, input)).rejects.toMatchObject({ code: '57014' });
  });
});
