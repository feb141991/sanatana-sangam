import { describe, expect, it } from 'vitest';
import { reviewMahadvadashi, reviewParana } from '../ekadashi-review-policy';
import { isPublishable } from '../engine';
import { CANONICAL_RULES } from '../rules';

describe('candidate rules preserve publication boundaries', () => {
  it.each(['padmini-ekadashi', 'parama-ekadashi', 'mokshada-ekadashi', 'vaikunta-ekadashi-dhanurmasa'])(
    'holds %s pending review',
    (slug) => {
      const rule = CANONICAL_RULES.find(candidate => candidate.slug === slug);
      expect(rule).toBeDefined();
      expect(rule && isPublishable(rule)).toBe(false);
    },
  );
  it('surfaces a repeated Ekadashi and skipped Dvadashi for review', () => {
    expect(reviewMahadvadashi({
      previous: { sunriseTithi: 26, arunodayaTithi: 26 },
      current: { sunriseTithi: 26, arunodayaTithi: 26 },
      next: { sunriseTithi: 28, arunodayaTithi: 27 },
      nextPakshaEndSpansTwoSunrises: false,
      brightDvadashiNakshatras: ['rohini'],
    })).toEqual({ status: 'needs_review', candidates: ['unmilani', 'trisprsa'] });
  });
  it('returns the sourced overlapping bright Dvadashi cases without choosing a winner', () => {
    expect(reviewMahadvadashi({
      previous: { sunriseTithi: 11, arunodayaTithi: 11 },
      current: { sunriseTithi: 12, arunodayaTithi: 12 },
      next: { sunriseTithi: 12, arunodayaTithi: 12 },
      nextPakshaEndSpansTwoSunrises: true,
      brightDvadashiNakshatras: ['punarvasu', 'shravana', 'rohini', 'pushya', 'unknown'],
    })).toEqual({
      status: 'needs_review',
      candidates: ['vyanjuli', 'paksa_vardhini', 'jaya', 'vijaya', 'jayanti', 'papa_nasani'],
    });
  });
  it('applies Hari Vasara only to ordinary Ekadashi in this candidate', () => {
    const input = { sunrise: 10, dvadashi: { start: 0, end: 100 } };
    expect(reviewParana({ ...input, fast: 'ekadashi' }).window).toEqual({ start: 25, end: 100 });
    expect(reviewParana({ ...input, fast: 'vyanjuli' }).window).toEqual({ start: 10, end: 100 });
    expect(reviewParana({ ...input, fast: 'jayanti' }).window).toBeNull();
    expect(reviewParana({ ...input, sunrise: 100, fast: 'ekadashi' }).window).toBeNull();
  });
});
