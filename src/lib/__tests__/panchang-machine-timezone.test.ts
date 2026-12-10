import { afterEach, describe, expect, it } from 'vitest';
import { calculatePanchang, getNextBrahmaMuhurtaInstant, getPanchangTimes } from '@/lib/panchang';

/**
 * src/lib/panchang.ts (the server's copy, used by the reminder crons, home-summary
 * and the festival calculator) must give a place's day, not the server's. The server
 * runs on UTC, where India's night before 05:30 IST is still the previous day: the
 * Nitya and tithi crons checked Brahma Muhurta and Rahu Kaal against the wrong day,
 * and calculatePanchang took the Rahu Kaal weekday from the server's clock.
 */
const MACHINE_ZONES = ['UTC', 'Asia/Kolkata', 'Pacific/Auckland', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];
const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

function sameOnEveryMachine<T>(compute: () => T): T {
  const results: Array<[string, T]> = [];
  const offsets = new Set<number>();
  for (const zone of MACHINE_ZONES) {
    process.env.TZ = zone;
    offsets.add(new Date(Date.UTC(2026, 11, 1)).getTimezoneOffset());
    results.push([zone, compute()]);
  }
  expect(offsets.size).toBe(MACHINE_ZONES.length);
  for (const [zone, value] of results) expect([zone, value]).toEqual([zone, results[0][1]]);
  return results[0][1];
}

const UJJAIN = { lat: 23.18, lon: 75.78, tz: 'Asia/Kolkata' };
const AUCKLAND = { lat: -36.85, lon: 174.76, tz: 'Pacific/Auckland' };
const istDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: UJJAIN.tz }).format(d);

describe('server panchang copy: the place\'s day, not the server\'s', () => {
  // 22:30 UTC Sunday 6 Dec = 04:00 IST Monday 7 Dec, when the morning reminders run.
  const preDawnIst = new Date(Date.UTC(2026, 11, 6, 22, 30));

  it('getPanchangTimes gives Monday\'s windows in Ujjain on every machine', () => {
    const t = sameOnEveryMachine(() => {
      const times = getPanchangTimes(preDawnIst, UJJAIN.lat, UJJAIN.lon, UJJAIN.tz);
      return { brahma: times.brahmaMuhurtaStart.toISOString(), rahu: times.rahuKaalStart.toISOString() };
    });
    expect(istDate(new Date(t.brahma))).toBe('2026-12-07');
    // Monday's Rahu Kaal starts a little after 08:00 IST (02:30 UTC).
    expect(t.rahu > '2026-12-07T02:30' && t.rahu < '2026-12-07T04:30').toBe(true);
  });

  it('getNextBrahmaMuhurtaInstant gives the next one at the place on every machine', () => {
    const next = sameOnEveryMachine(() => getNextBrahmaMuhurtaInstant(preDawnIst, UJJAIN.lat, UJJAIN.lon, UJJAIN.tz)?.toISOString() ?? null);
    expect(next).not.toBeNull();
    expect(next! > preDawnIst.toISOString()).toBe(true);
  });

  it('calculatePanchang takes the Rahu Kaal weekday from the place (Monday 7 Dec, Ujjain)', () => {
    const rahu = sameOnEveryMachine(() => calculatePanchang(preDawnIst, UJJAIN.lat, UJJAIN.lon, UJJAIN.tz).rahuKaal);
    expect(rahu.startsWith('08:')).toBe(true);
  });

  it('calculatePanchang gives Auckland the place\'s day even at UTC+13', () => {
    // Local noon in Auckland on 26 Nov 2026 (NZDT, +13) is 23:00 UTC on the 25th.
    const noon = new Date(Date.UTC(2026, 10, 25, 23));
    const sunset = sameOnEveryMachine(() => calculatePanchang(noon, AUCKLAND.lat, AUCKLAND.lon, AUCKLAND.tz).sunset);
    expect(sunset).toBe('08:19 PM');
  });
});
