/**
 * The AI date check never writes onto a date a person has settled. Both routes run here with the
 * real check; only the model call and the database are stand-ins.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { makeFakeCalendarDb, type Row } from './fake-calendar-db';

const state = vi.hoisted(() => ({
  db: null as any,
  model: null as null | ((asked: Array<{ name: string; storedDate: string }>) => unknown),
}));

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => state.db.client }));
vi.mock('@/lib/admin-auth', () => ({ verifyAdminCookieAuth: async () => null }));
vi.mock('@/lib/admin', () => ({ requireAdminAccess: async () => ({ supabase: state.db.client, user: { id: 'admin' } }) }));
vi.mock('@/lib/calendar/public-calendar-snapshot', () => ({ invalidatePublicCalendarSnapshot: () => undefined }));
vi.mock('@/lib/monitoring/events', () => ({ emitEvent: () => undefined, emitError: () => undefined }));
vi.mock('@/lib/ai/providers/inference', () => ({
  generateWithProvider: async () => ({ text: JSON.stringify(await state.model!(askedRows())) }),
}));

const askedRows = () => state.db.rows('observance_occurrences')
  .map((r: Row) => ({ name: (r.observance_definitions as Row).display_name as string, storedDate: r.date as string }));

/** The model disagrees with every date it is asked about. */
const disagrees = (asked: Array<{ name: string; storedDate: string }>) => asked.map(a => ({
  ...a, status: 'mismatch', suggestedDate: '2027-01-02', confidence: 'high', note: 'model disagrees',
}));

function row(id: string, verificationType: string, extra: Row = {}): Row {
  return {
    id, definition_id: id, date: '2027-11-14', year: 2027,
    computed_latitude: 23.1765, computed_longitude: 75.7885, computed_timezone: 'Asia/Kolkata',
    calculated_by: 'cron_job', final_date_source: 'calculation_engine',
    manual_date_override: null, locked_for_regeneration: false,
    review_status: 'reviewed', verification_status: 'verified', audit_status: 'completed',
    verification_note: 'checked against the printed calendar', verification_confidence: 'high',
    suggested_date: null, verification_run_at: '2026-12-01T00:00:00.000Z', last_audited_at: '2026-12-01T00:00:00.000Z',
    observance_definitions: { slug: id, display_name: id, kind: 'major', tradition: 'hindu', verification_type: verificationType, active: true },
    ...extra,
  };
}

const unverified = { verification_status: 'not_checked', review_status: null, audit_status: 'not_run' };

const SETTLED: Array<[string, Row]> = [
  ['a verified lunar date', row('verified-lunar', 'lunar_tithi')],
  ['a verified commemoration', row('verified-commemoration', 'historical_commemoration')],
  ['a verified fixed solar date', row('verified-solar', 'solar_fixed')],
  ['a locked date', row('locked', 'historical_commemoration', { ...unverified, locked_for_regeneration: true })],
  ['a corrected date', row('corrected', 'lunar_tithi', { ...unverified, manual_date_override: '2027-11-15' })],
  ['a date entered by hand', row('entered', 'lunar_tithi', { ...unverified, final_date_source: 'manual_override' })],
  ['a date the founder gave', row('founder', 'lunar_tithi', { ...unverified, calculated_by: 'founder_instruction_20261203' })],
];

const stored = (id: string) => state.db.rows('observance_occurrences').find((r: Row) => r.id === id) as Row;
const seed = (...rows: Row[]) => { state.db = makeFakeCalendarDb({ observance_occurrences: rows }); };
const headers = { authorization: 'Bearer cron-secret', 'content-type': 'application/json' };

const RUNS: Array<[string, () => Promise<any>]> = [
  ['the scheduled check', async () => {
    const { GET } = await import('@/app/api/cron/verify-festival-dates/route');
    return (await GET(new NextRequest('http://localhost/api/cron/verify-festival-dates', { headers }))).json();
  }],
  ['the admin check', async () => {
    const { POST } = await import('@/app/api/admin/verify-festivals/route');
    const body = JSON.stringify({ year: 2027 });
    return (await POST(new NextRequest('http://localhost/api/admin/verify-festivals', { method: 'POST', headers, body }))).json();
  }],
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-05T08:00:00Z'));
  process.env.CRON_SECRET = 'cron-secret';
  state.model = disagrees;
});
afterEach(() => { vi.useRealTimers(); });

describe.each(RUNS)('%s', (_name, run) => {
  it.each(SETTLED)('leaves %s exactly as it was', async (_what, settled) => {
    seed({ ...settled });
    const body = await run();
    expect(stored(settled.id as string)).toEqual(settled);
    expect(body.leftAsSettled).toBe(1);
  });

  it('still says when it disagrees with a verified date', async () => {
    seed(row('verified-lunar', 'lunar_tithi'));
    const body = await run();
    const report = body.report ?? body;
    expect(report.results).toMatchObject([{ id: 'verified-lunar', status: 'mismatch', suggestedDate: '2027-01-02' }]);
  });

  it('still writes onto a date nobody has settled', async () => {
    seed(row('open', 'lunar_tithi', unverified));
    await run();
    expect(stored('open')).toMatchObject({ verification_status: 'mismatch', suggested_date: '2027-01-02', audit_status: 'completed' });
  });

  it('keeps verified dates when the model cannot be reached', async () => {
    state.model = () => { throw new Error('all providers failed'); };
    seed(row('verified-lunar', 'lunar_tithi'), row('open', 'lunar_tithi', unverified));
    await run();
    expect(stored('verified-lunar')).toMatchObject({ verification_status: 'verified', audit_status: 'completed' });
    expect(stored('open')).toMatchObject({ verification_status: 'not_checked', audit_status: 'failed' });
  });

  it('keeps a date a person verifies while the check is running', async () => {
    state.model = (asked) => {
      Object.assign(stored('open'), { verification_status: 'verified', audit_status: 'completed' });
      return disagrees(asked);
    };
    seed(row('open', 'lunar_tithi', unverified));
    const body = await run();
    expect(stored('open')).toMatchObject({ verification_status: 'verified', audit_status: 'completed', suggested_date: null });
    expect(body.leftAsSettled).toBe(1);
  });

  it('writes each result onto its own row when two rows share a name and date', async () => {
    const definition = { observance_definitions: { slug: 'twin', display_name: 'Twin', verification_type: 'lunar_tithi', active: true } };
    // The settled row sorts first, which is where matching by name alone would send both results.
    seed(row('a-settled-twin', 'lunar_tithi', definition), row('b-open-twin', 'lunar_tithi', { ...definition, ...unverified }));
    await run();
    expect(stored('a-settled-twin').verification_status).toBe('verified');
    expect(stored('b-open-twin').verification_status).toBe('mismatch');
  });
});
