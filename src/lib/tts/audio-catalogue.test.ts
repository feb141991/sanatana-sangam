import { describe, expect, it } from 'vitest';
import { buildAudioCatalogue, splitAudioText } from './audio-catalogue';
import { buildFallbackTtsCacheKeys, generateTTSCacheKey } from './cache';
import { resolveTtsRequestProfile } from './request-profile';

describe('audio catalogue contracts', () => {
  it('keeps every word when splitting text into valid live requests', () => {
    const text = ('A complete story is preserved.\n\n').repeat(300) + 'THE END';
    const parts = splitAudioText(text);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((part) => part.length <= 3000)).toBe(true);
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(text.trim().replace(/\s+/g, ' '));
    expect(parts.at(-1)).toContain('THE END');
  });
  it('covers kathas, verses and mantras using the exact live request cache contract', () => {
    const tasks = buildAudioCatalogue();
    expect(tasks.length).toBeGreaterThan(100);
    expect(new Set(tasks.map((task) => task.type))).toEqual(new Set(['katha', 'stotram', 'mantra']));
    for (const task of tasks) {
      const profile = resolveTtsRequestProfile(task.text, task.quality, task.lang, task.rate);
      expect(task.cacheKey).toBe(generateTTSCacheKey(task.text, profile.provider, profile.voice, profile.rate, task.quality));
      expect(task.text.length).toBeGreaterThan(0);
      expect(task.text.length).toBeLessThanOrEqual(3000);
    }
  });
  it('recognizes Sanskrit locale tags without sending Hindi or Punjabi to the Sanskrit voice', () => {
    expect(resolveTtsRequestProfile('ॐ नमः शिवाय', 'pandit', 'sa-IN', null)).toMatchObject({ provider: 'bhashini', voice: 'sa-m1', rate: 1 });
    expect(resolveTtsRequestProfile('हिन्दी कथा', 'pandit', 'hi-IN', null)).toMatchObject({ provider: 'sarvam', voice: 'shubh', rate: 0.75 });
    expect(resolveTtsRequestProfile('ਵਾਹਿਗੁਰੂ', 'pandit', 'pa-IN', null)).toMatchObject({ provider: 'sarvam', voice: 'mani' });
    expect(resolveTtsRequestProfile('Story', 'standard', 'en', 0.9)).toMatchObject({ voice: 'ishita', rate: 0.9 });
  });
  it('resolves mobile Phal-labeled and 0.75-rate Katha requests back to canonical warmed cache keys', () => {
    const mobileText = 'Krishna and Sudama\n\nBody line\n\nPhal:\nBlessings follow.';
    const canonicalText = 'Krishna and Sudama\n\nBody line\n\nBlessings follow.';
    const primaryProfile = resolveTtsRequestProfile(mobileText, 'pandit', 'en-IN', 0.75);
    const primaryKey = generateTTSCacheKey(mobileText, primaryProfile.provider, primaryProfile.voice, primaryProfile.rate, 'pandit');
    const warmedKey = generateTTSCacheKey(canonicalText, 'sarvam', 'ratan', 1, 'pandit');
    const fallbacks = buildFallbackTtsCacheKeys({
      text: mobileText,
      quality: 'pandit',
      language: 'en-IN',
      requestedRate: 0.75,
      primaryKey,
    });
    expect(fallbacks).toContain(warmedKey);
    expect(fallbacks).not.toContain(primaryKey);
  });
});
