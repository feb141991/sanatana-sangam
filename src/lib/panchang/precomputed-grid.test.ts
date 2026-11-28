import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildPanchangCacheKey,
  getCachedPanchang,
  setCachedPanchang,
  clearPanchangCache,
  getPanchangCacheStats,
} from './precomputed-grid';
import { calculatePanchang, REFERENCE_LOCATION_UJJAIN } from '@/lib/panchang';

const location = REFERENCE_LOCATION_UJJAIN;
const calculate = (instant: Date, timezone: string) =>
  calculatePanchang(instant, location.lat, location.lon, timezone);

describe('exact Panchang memoization', () => {
  beforeEach(clearPanchangCache);
  afterEach(clearPanchangCache);

  it('reuses only the identical instant, coordinates and timezone', () => {
    const instant = new Date('2026-11-20T01:45:00.000Z');
    const key = buildPanchangCacheKey(instant, location.lat, location.lon, location.tz);
    expect(buildPanchangCacheKey(new Date(instant), location.lat, location.lon, location.tz)).toBe(key);
    expect(buildPanchangCacheKey(new Date(instant.getTime() + 1), location.lat, location.lon, location.tz)).not.toBe(key);
    expect(buildPanchangCacheKey(instant, location.lat + 0.001, location.lon, location.tz)).not.toBe(key);
    expect(buildPanchangCacheKey(instant, location.lat, location.lon + 0.001, location.tz)).not.toBe(key);
    expect(buildPanchangCacheKey(instant, location.lat, location.lon, 'America/New_York')).not.toBe(key);
    expect(buildPanchangCacheKey(instant, location.lat, location.lon)).not.toBe(key);
  });

  it('never reuses Dashami after the real Ekadashi transition inside the former time bucket', () => {
    // Counterexample from the audit, not a newly approved observance date.
    const before = new Date('2026-11-20T01:45:00.000Z');
    const after = new Date('2026-11-20T01:59:00.000Z');
    const beforeResult = calculate(before, location.tz);
    const warmAfter = calculate(after, location.tz);
    clearPanchangCache();
    const coldAfter = calculate(after, location.tz);

    expect(beforeResult.tithiIndex).toBe(10);
    expect(coldAfter.tithiIndex).toBe(11);
    expect(warmAfter).toEqual(coldAfter);
  });

  it('matches a cold calculation on both sides of the local civil-year boundary', () => {
    const before = new Date('2026-12-31T18:29:59.999Z');
    const after = new Date('2026-12-31T18:30:00.001Z');
    const beforeResult = calculate(before, location.tz);
    const warmAfter = calculate(after, location.tz);
    clearPanchangCache();
    const coldAfter = calculate(after, location.tz);
    expect(beforeResult.date).toContain('31 December 2026');
    expect(coldAfter.date).toContain('1 January 2027');
    expect(warmAfter).toEqual(coldAfter);
  });

  it('preserves timezone-specific civil dates when another timezone has warmed the same coordinates', () => {
    const instant = new Date('2026-12-31T20:00:00.000Z');
    const kolkata = calculate(instant, 'Asia/Kolkata');
    const warmNewYork = calculate(instant, 'America/New_York');
    clearPanchangCache();
    const coldNewYork = calculate(instant, 'America/New_York');
    expect(kolkata.date).toContain('1 January 2027');
    expect(coldNewYork.date).toContain('31 December 2026');
    expect(warmNewYork).toEqual(coldNewYork);
  });

  it('does not let later caller mutations alter a remembered calculation', () => {
    const instant = new Date('2026-11-22T06:00:00.000Z');
    const result = calculate(instant, location.tz);
    const originalTithi = result.tithiIndex;
    result.tithiIndex = 99;
    const second = calculate(instant, location.tz);
    expect(second.tithiIndex).toBe(originalTithi);
    second.tithiIndex = 98;
    expect(calculate(instant, location.tz).tithiIndex).toBe(originalTithi);
  });

  it('does not memoize non-finite calculation inputs', () => {
    const instant = new Date('2026-11-22T06:00:00.000Z');
    const snapshot = calculate(instant, location.tz);
    clearPanchangCache();
    for (const [date, lat, lon] of [
      [new Date(Number.NaN), location.lat, location.lon],
      [instant, Number.NaN, location.lon],
      [instant, location.lat, Number.POSITIVE_INFINITY],
    ] as const) {
      setCachedPanchang(date, lat, lon, location.tz, snapshot);
      expect(getCachedPanchang(date, lat, lon, location.tz)).toBeNull();
    }
    expect(getPanchangCacheStats().size).toBe(0);
  });

  it('keeps memory bounded and does not evict unrelated entries when updating an existing full-cache key', () => {
    const instant = new Date('2026-11-22T06:00:00.000Z');
    const snapshot = calculate(instant, location.tz);
    clearPanchangCache();
    const { maxSize } = getPanchangCacheStats();
    // Storage-only fixtures reuse one completed snapshot; no fake astronomical result is calculated.
    for (let index = 0; index < maxSize; index += 1) {
      setCachedPanchang(new Date(instant.getTime() + index), location.lat, location.lon, location.tz, snapshot);
    }
    expect(getPanchangCacheStats().size).toBe(maxSize);
    setCachedPanchang(new Date(instant.getTime() + 1), location.lat, location.lon, location.tz, snapshot);
    expect(getCachedPanchang(instant, location.lat, location.lon, location.tz)).not.toBeNull();
    setCachedPanchang(new Date(instant.getTime() + maxSize), location.lat, location.lon, location.tz, snapshot);
    expect(getPanchangCacheStats().size).toBe(maxSize);
    expect(getCachedPanchang(instant, location.lat, location.lon, location.tz)).toBeNull();
  });
});
