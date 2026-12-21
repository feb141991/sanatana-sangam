import { afterEach, describe, expect, it } from 'vitest';
import { calculatePanchang } from '../index.js';
import { clearSunriseCacheForTests } from '../core/day-boundary.js';

/**
 * The Vikram Samvat year begins on the day of Chaitra Shukla Pratipada at the place, not at the moment of the new
 * moon (Dharmasindhu, the Chaitra tithi decisions: https://www.transliteral.org/pages/z80421204850/view). The
 * expected days were found by scanning sunrises day by day, apart from the code under test.
 */
const UJJAIN = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata', offset: '+05:30' };
const LONDON = { lat: 51.5074, lon: -0.1278, tz: 'Europe/London', offset: '+01:00' };
const AUCKLAND = { lat: -36.8485, lon: 174.7633, tz: 'Pacific/Auckland', offset: '+12:00' };

function samvat(civilDate: string, place = UJJAIN, clock = '12:00'): number {
  const instant = new Date(`${civilDate}T${clock}:00${place.offset}`);
  return calculatePanchang(instant, place.lat, place.lon, place.tz).samvatYear;
}

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

describe('the Vikram Samvat year turns on Chaitra Shukla Pratipada', () => {
  it.each([
    ['2027-01-05', 2083],
    ['2027-04-06', 2083],
    ['2027-04-07', 2084],
    ['2028-03-26', 2084],
    ['2028-03-27', 2085],
    ['2030-04-02', 2086],
    ['2030-04-03', 2087],
  ])('%s is %i at Ujjain', (date, year) => {
    expect(samvat(date)).toBe(year);
  });

  it('takes the earlier day when no sunrise holds the Pratipada (2026)', () => {
    expect(samvat('2026-03-18')).toBe(2082);
    expect(samvat('2026-03-19')).toBe(2083);
  });

  it('turns in the added Chaitra of 2029, a month before the regular one', () => {
    expect(samvat('2029-03-15')).toBe(2085);
    expect(samvat('2029-03-16')).toBe(2086);
    expect(samvat('2029-04-14')).toBe(2086);
  });

  it('does not turn at the moment of the new moon', () => {
    // 2028: the new moon is past by the evening of the 26th, but that day's sunrise was still in the old month.
    expect(samvat('2028-03-26', UJJAIN, '20:00')).toBe(2084);
    expect(samvat('2027-04-07', UJJAIN, '00:30')).toBe(2084);
  });

  it('turns on the day at the place', () => {
    expect(samvat('2028-03-26', LONDON)).toBe(2085);
    expect(samvat('2027-04-07', AUCKLAND)).toBe(2083);
    expect(samvat('2027-04-08', AUCKLAND)).toBe(2084);
  });

  it('gives the same year whatever timezone the phone or server is set to', () => {
    for (const zone of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      clearSunriseCacheForTests();
      expect([zone, samvat('2028-03-26'), samvat('2028-03-27')]).toEqual([zone, 2084, 2085]);
    }
  });

  it('uses the machine day when the caller names no timezone', () => {
    process.env.TZ = 'Asia/Kolkata';
    clearSunriseCacheForTests();
    const at = (iso: string) => calculatePanchang(new Date(iso), UJJAIN.lat, UJJAIN.lon).samvatYear;
    expect(at('2028-03-26T20:00:00+05:30')).toBe(2084);
    expect(at('2028-03-27T00:30:00+05:30')).toBe(2085);
  });
});
