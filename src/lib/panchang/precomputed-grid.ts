/**
 * Bounded memoization of completed Panchang calculations.
 *
 * An instant or coordinate bucket can straddle a tithi, muhurta or civil-date
 * boundary. Reuse is safe only for identical calculation inputs. This cache
 * does not approximate astronomy or precompute dates for another location.
 */
import type { PanchangData } from '@/lib/panchang';

const MAX_CACHE_SIZE = 2000;
const panchangCache = new Map<string, PanchangData>();

/** Preserve the same instant, coordinates and timezone passed to the calculator. */
export function buildPanchangCacheKey(
  date: Date,
  lat: number,
  lon: number,
  timezone?: string,
): string {
  return JSON.stringify([date.getTime(), lat, lon, timezone ?? null]);
}

function canCache(date: Date, lat: number, lon: number): boolean {
  return Number.isFinite(date.getTime()) && Number.isFinite(lat) && Number.isFinite(lon);
}

export function getCachedPanchang(
  date: Date,
  lat: number,
  lon: number,
  timezone?: string,
): PanchangData | null {
  if (!canCache(date, lat, lon)) return null;
  const cached = panchangCache.get(buildPanchangCacheKey(date, lat, lon, timezone));
  // All PanchangData fields are primitive. Keep callers from changing a future answer.
  return cached ? { ...cached } : null;
}

export function setCachedPanchang(
  date: Date,
  lat: number,
  lon: number,
  timezone: string | undefined,
  data: PanchangData,
): void {
  if (!canCache(date, lat, lon)) return;
  const key = buildPanchangCacheKey(date, lat, lon, timezone);
  if (!panchangCache.has(key) && panchangCache.size >= MAX_CACHE_SIZE) {
    const firstKey = panchangCache.keys().next().value;
    if (firstKey !== undefined) panchangCache.delete(firstKey);
  }
  panchangCache.set(key, { ...data });
}

export function clearPanchangCache(): void {
  panchangCache.clear();
}

export function getPanchangCacheStats(): { size: number; maxSize: number } {
  return { size: panchangCache.size, maxSize: MAX_CACHE_SIZE };
}
