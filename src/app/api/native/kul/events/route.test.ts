import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

import { PATCH, POST } from './route';

const MEMBER_ID = '11111111-1111-4111-8111-111111111111';
const EVENT_ID = '22222222-2222-4222-8222-222222222222';

let written: Array<Record<string, unknown>> = [];

function fakeSupabase() {
  return {
    from(table: string) {
      let values: Record<string, unknown> | null = null;
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        insert(row: Record<string, unknown>) { values = row; written.push(row); return builder; },
        update(row: Record<string, unknown>) { values = row; written.push(row); return builder; },
        async maybeSingle() {
          if (table === 'kul_family_members') return { data: { id: MEMBER_ID, is_alive: false }, error: null };
          if (table === 'kuls') {
            return { data: { calendar_latitude: 23.1765, calendar_longitude: 75.7885, calendar_reference_label: 'Ujjain reference', calendar_timezone: 'Asia/Kolkata' }, error: null };
          }
          return { data: { id: EVENT_ID, ...values }, error: null };
        },
      };
      return builder;
    },
  };
}

async function send(method: 'POST' | 'PATCH', body: Record<string, unknown>) {
  const handler = method === 'POST' ? POST : PATCH;
  const response = await handler(new NextRequest('https://shoonaya.com/api/native/kul/events', { method, body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}

const tithiDate = (eventType: string, masa: number, paksha: 'shukla' | 'krishna', tithi: number, extra: Record<string, unknown> = {}) => ({
  title: 'Remembrance', eventType, dateSystem: 'tithi', recurring: true, memberId: eventType === 'death_anniversary' ? MEMBER_ID : null,
  masa, paksha, tithi, monthSystem: 'amanta', masaIsAdhika: false, ...extra,
});

describe('saving a Kutumb lunar date', () => {
  beforeEach(() => {
    written = [];
    getApiUser.mockResolvedValue({ user: { id: 'user-1' }, supabase: fakeSupabase(), error: null });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-16T06:00:00.000Z'));
  });
  afterEach(() => vi.useRealTimers());

  // Chaitra Shukla Dashami 2027 at Ujjain: the afternoon has it on 15 April, sunrise on 16 April.
  it('dates a death anniversary by the afternoon rule and says so on the row', async () => {
    const saved = await send('POST', tithiDate('death_anniversary', 1, 'shukla', 10));
    expect(saved.status).toBe(201);
    expect(written).toEqual([expect.objectContaining({ tithi_resolution: 'afternoon', event_date: '2027-04-15' })]);
    expect(saved.body).toMatchObject({ tithi_resolution: 'afternoon', resolved_civil_date: '2027-04-15' });
  });

  it('keeps sunrise for every other lunar date', async () => {
    const saved = await send('POST', tithiDate('puja', 1, 'shukla', 10));
    expect(saved.status).toBe(201);
    expect(written).toEqual([expect.objectContaining({ tithi_resolution: 'sunrise', event_date: '2027-04-16' })]);
  });

  it('leaves a civil-date remembrance on the column default that every installed app accepts', async () => {
    const saved = await send('POST', { title: 'Remembrance', eventType: 'death_anniversary', dateSystem: 'gregorian', eventDate: '2020-03-04', recurring: true, memberId: MEMBER_ID });
    expect(saved.status).toBe(201);
    expect(written).toEqual([expect.objectContaining({ tithi_resolution: 'sunrise', event_date: '2020-03-04' })]);
  });

  it('saves a death anniversary on a tithi that no sunrise carries', async () => {
    const saved = await send('POST', tithiDate('death_anniversary', 6, 'krishna', 6));
    expect(saved.status).toBe(201);
    expect(written).toEqual([expect.objectContaining({ event_date: '2027-09-21' })]);
  });

  it('moves an edited row to the afternoon rule when it is a death anniversary', async () => {
    const saved = await send('PATCH', { ...tithiDate('death_anniversary', 1, 'shukla', 10), eventId: EVENT_ID });
    expect(saved.status).toBe(200);
    expect(written).toEqual([expect.objectContaining({ tithi_resolution: 'afternoon', event_date: '2027-04-15' })]);
  });

  it('never refuses a death in an added month: it is kept in the regular month of a year without one', async () => {
    const saved = await send('POST', tithiDate('death_anniversary', 3, 'shukla', 5, { masaIsAdhika: true }));
    expect(saved.status).toBe(201);
    expect(saved.body).toMatchObject({ tithi_label: 'Adhika Jyeshtha Shukla Panchami', resolved_civil_date: '2027-06-08' });
    expect(written).toEqual([expect.objectContaining({ masa: 3, masa_is_adhika: true, event_date: '2027-06-08' })]);
  });

  it('refuses with the reason, and writes nothing, when no date can be found', async () => {
    const adhika = await send('POST', tithiDate('puja', 3, 'shukla', 5, { masaIsAdhika: true }));
    expect(adhika).toMatchObject({ status: 422, body: { error: expect.stringContaining('Adhika month') } });
    const noSunrise = await send('POST', tithiDate('puja', 6, 'krishna', 6));
    expect(noSunrise).toMatchObject({ status: 422, body: { error: expect.stringContaining('No sunrise falls on this tithi') } });
    expect(written).toEqual([]);
  });
});
