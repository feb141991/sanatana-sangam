import { checkAiDailyBudget } from '@/lib/ai/ip-budget';
import { resolveTtsRequestProfile } from '@/lib/tts/request-profile';
import { NextRequest, NextResponse } from 'next/server';

import { buildFallbackTtsCacheKeys, generateTTSCacheKey, getCachedAudio, setCachedAudio, fetchFromStorage, uploadToStorage } from '@/lib/tts/cache';
import { synthesizeBhashini } from '@/lib/tts/bhashini';
import { chunkText, mergeAudioChunks } from '@/lib/tts/chunk';
import { preprocessTTS, stripSSMLForPlainTTS } from '@/lib/tts/preprocessing';
import { emitEvent, emitError } from '@/lib/monitoring/events';
import { validatePipelineTags, getDefaultTags, mergeTags, canGenerateTTS, logValidationResult } from '@/lib/ai/validate-pipeline-tags';
import { rateLimitByIp, rejectLargeRequest } from '@/lib/api-security';

export const runtime = 'nodejs';

const MAX_TTS_BODY_BYTES = 12 * 1024;
const MAX_TTS_TEXT_CHARS = 3_000;
const TTS_RATE_LIMIT = { keyPrefix: 'tts', limit: 20, windowMs: 60_000 };

export async function POST(req: NextRequest) {
  const sizeRejection = rejectLargeRequest(req, MAX_TTS_BODY_BYTES);
  if (sizeRejection) return sizeRejection;

  const rateRejection = rateLimitByIp(req, TTS_RATE_LIMIT);
  if (rateRejection) return rateRejection;

  let text: string;
  let quality: 'standard' | 'pandit' | 'akash';
  let requestedRate: number | null = null;
  const startTime = Date.now();

  let textLanguage: string | null = null; // 'sa' = Sanskrit, 'hi' = Hindi, null = auto-detect

  try {
    const body = await req.json();
    text = String(body.text ?? '').trim();
    if (text.length > MAX_TTS_TEXT_CHARS) {
      return NextResponse.json({ error: 'text is too long' }, { status: 413 });
    }

    const requestedQuality = body.quality === 'pandit'
      ? 'pandit'
      : body.quality === 'akash'
        ? 'akash'
        : 'standard';
    quality = requestedQuality;
    requestedRate = body.rate
      ? Number(body.rate)
      : body.speed
        ? Number(body.speed)
        : null;
    // Optional caller hint: 'sa' routes Devanagari to Bhashini Sanskrit voice,
    // anything else (e.g. 'hi', 'awa') routes Devanagari to Sarvam hi-IN.
    textLanguage = typeof body.language === 'string' ? body.language.trim() : null;

    const tagValidation = validatePipelineTags(
      body.pipelineTags ?? body.tags, { context: 'tts_request' }
    );
    if (tagValidation.errors.length > 0) logValidationResult(tagValidation, 'TTS');

    const effectiveTags = mergeTags(tagValidation.tags, getDefaultTags({ text }));
    if (!canGenerateTTS(effectiveTags.audio_mode)) {
      return NextResponse.json(
        { error: `TTS not allowed for audio_mode: ${effectiveTags.audio_mode}` },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!text) return NextResponse.json({ error: 'text is required' }, { status: 400 });

  const sarvamKey = process.env.SARVAM_API_KEY?.trim();
  const profile = resolveTtsRequestProfile(text, quality, textLanguage, requestedRate);
  const isSanskrit = profile.isSanskrit;
  const effectiveRate = profile.rate;
  const sarvamProfile = profile;
  const providerLabel = profile.provider;
  const voiceLabel = profile.voice;

  const cacheKey = generateTTSCacheKey(text, providerLabel, voiceLabel, effectiveRate, quality);

  const respondCached = (audioContent: string, status: 'cached_memory' | 'cached_storage') => {
    emitEvent({
      severity: 'P3',
      domain: 'tts',
      route: '/api/tts',
      latency_ms: Date.now() - startTime,
      context: {
        status: status === 'cached_memory' ? 'memory_cache' : 'storage_cache',
        quality,
        provider: providerLabel,
        text_length: text.length
      }
    });
    return NextResponse.json({
      audioContent,
      meta: { provider: providerLabel, voiceUsed: voiceLabel, qualityUsed: quality, status }
    });
  };

  let cachedAudio = getCachedAudio(cacheKey);
  if (cachedAudio) return respondCached(cachedAudio, 'cached_memory');

  const fallbackKeys = buildFallbackTtsCacheKeys({
    text,
    quality,
    language: textLanguage,
    requestedRate,
    primaryKey: cacheKey,
  });

  for (const fallbackKey of fallbackKeys) {
    const memoryHit = getCachedAudio(fallbackKey);
    if (memoryHit) {
      setCachedAudio(cacheKey, memoryHit);
      return respondCached(memoryHit, 'cached_memory');
    }
  }

  cachedAudio = await fetchFromStorage(cacheKey);
  if (cachedAudio) {
    setCachedAudio(cacheKey, cachedAudio);
    return respondCached(cachedAudio, 'cached_storage');
  }

  for (const fallbackKey of fallbackKeys) {
    const storageHit = await fetchFromStorage(fallbackKey);
    if (storageHit) {
      setCachedAudio(fallbackKey, storageHit);
      setCachedAudio(cacheKey, storageHit);
      return respondCached(storageHit, 'cached_storage');
    }
  }

  // Only new audio costs money, so cached playback is never counted against the day.
  const overBudget = await checkAiDailyBudget(req, 'tts', 150);
  if (overBudget) return overBudget;

  const { cleanedText, usesSSML } = preprocessTTS(text, quality);

  if (isSanskrit) {
    let bhashiniFailReason: string | null = null;
    try {
      const style = quality === 'pandit' ? 'Book' : 'Neutral';
      const bhashiniText = usesSSML ? stripSSMLForPlainTTS(cleanedText) : cleanedText;
      const BHASHINI_MAX = 800;
      const bChunks = chunkText(bhashiniText, BHASHINI_MAX);
      const bAudioChunks: string[] = [];
      for (const chunk of bChunks) {
        bAudioChunks.push(await synthesizeBhashini(chunk, style));
      }
      const audioBase64 = mergeAudioChunks(bAudioChunks);
      setCachedAudio(cacheKey, audioBase64);
      await uploadToStorage(cacheKey, audioBase64);
      emitEvent({
        severity: 'P3',
        domain: 'tts',
        route: '/api/tts',
        latency_ms: Date.now() - startTime,
        provider: 'bhashini',
        model: 'sa-m1',
        context: {
          status: 'generated',
          quality,
          text_length: text.length,
          cache_status: 'miss',
          chunks: bChunks.length
        }
      });
      return NextResponse.json({
        audioContent: audioBase64,
        meta: { provider: 'bhashini', voiceUsed: 'sa-m1', qualityUsed: quality, status: 'generated', chunks: bChunks.length }
      });
    } catch (err) {
      bhashiniFailReason = err instanceof Error ? err.message : 'unknown';
      emitError('tts', err, 'P2', { route: '/api/tts', provider: 'bhashini' });
      console.warn('[TTS] Bhashini failed, falling back to Sarvam:', bhashiniFailReason);
    }
  }

  if (!sarvamKey) {
    return NextResponse.json({ error: 'TTS unavailable' }, { status: 503 });
  }

  const sarvamText = usesSSML ? stripSSMLForPlainTTS(cleanedText) : cleanedText;
  try {
    const SARVAM_MAX = 490;
    const chunks = chunkText(sarvamText, SARVAM_MAX);
    const audioChunks: string[] = [];

    for (const chunk of chunks) {
      const sRes = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': sarvamKey,
        },
        body: JSON.stringify({
          inputs: [chunk],
          target_language_code: sarvamProfile.languageCode,
          speaker: sarvamProfile.speaker,
          pace: requestedRate ?? 0.75,
          enable_preprocessing: true,
          model: 'bulbul:v3',
        }),
      });

      if (!sRes.ok) {
        const errText = await sRes.text();
        emitError('tts', new Error(`Sarvam ${sRes.status}: ${errText}`), 'P2',
          { route: '/api/tts', provider: 'sarvam' });
        console.error('[TTS] Sarvam chunk error:', sRes.status, errText);
        throw new Error(`Sarvam chunk failed: ${sRes.status}`);
      }

      const data = await sRes.json() as { audios: string[] };
      if (!data.audios?.length) {
        throw new Error('Sarvam returned empty audios');
      }
      audioChunks.push(data.audios[0]);
    }

    const audioBase64 = mergeAudioChunks(audioChunks);
    setCachedAudio(cacheKey, audioBase64);
    await uploadToStorage(cacheKey, audioBase64);
    emitEvent({
      severity: 'P3',
      domain: 'tts',
      route: '/api/tts',
      latency_ms: Date.now() - startTime,
      provider: 'sarvam',
      model: 'bulbul:v3',
      context: {
        status: 'generated',
        quality,
        text_length: text.length,
        cache_status: 'miss',
        chunks: chunks.length
      }
    });
    return NextResponse.json({
      audioContent: audioBase64,
      meta: { provider: 'sarvam', voiceUsed: sarvamProfile.speaker, qualityUsed: quality, status: 'generated', chunks: chunks.length }
    });
  } catch (err) {
    emitError('tts', err, 'P2', { route: '/api/tts', provider: 'sarvam' });
    console.error('[TTS] Sarvam fetch error:', err);
  }

  return NextResponse.json({ error: 'TTS unavailable' }, { status: 503 });
}
