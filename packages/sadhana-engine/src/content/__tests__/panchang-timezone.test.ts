import { afterEach, describe, expect, it } from 'vitest';
import { PanchangCalculator } from '../panchang';

/**
 * With the place's timeZone, the sadhana calculator's date, sunrise and sunset
 * are the place's, on any machine. Without one it keeps following the machine's
 * clock (unchanged behaviour), which on a UTC server prints Indian sunrise in UTC.
 */
const MACHINE_ZONES = ['UTC', 'Asia/Kolkata', 'Pacific/Auckland', 'America/Los_Angeles', 'Pacific/Kiritimati'];
const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

describe('sadhana PanchangCalculator with a place timeZone', () => {
  it('gives Ujjain\'s date and clock times on every machine', () => {
    const calc = new PanchangCalculator();
    // 22:30 UTC Sunday 6 Dec = 04:00 IST Monday 7 Dec.
    const instant = new Date(Date.UTC(2026, 11, 6, 22, 30));
    const results = MACHINE_ZONES.map((zone) => {
      process.env.TZ = zone;
      const p = calc.getPanchang(instant, 23.18, 75.78, 'Asia/Kolkata');
      return { date: p.date, sunrise: p.sunrise, sunset: p.sunset };
    });
    for (const r of results) expect(r).toEqual(results[0]);
    expect(results[0].date).toBe('2026-12-07');
    // Ujjain's December sunrise is just before 07:00 IST.
    expect(results[0].sunrise.startsWith('06:')).toBe(true);
  });

  it('keeps its old behaviour when no timeZone is given', () => {
    process.env.TZ = 'UTC';
    const p = new PanchangCalculator().getPanchang(new Date(Date.UTC(2026, 11, 7, 6)), 23.18, 75.78);
    expect(p.date).toBe('2026-12-07');
    // Printed on the machine's clock (UTC): 06:5x IST is 01:2x UTC.
    expect(p.sunrise.startsWith('01:')).toBe(true);
  });
});
