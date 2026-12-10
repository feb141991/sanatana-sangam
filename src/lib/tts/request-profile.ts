export type TtsQuality = 'standard' | 'pandit' | 'akash';

/** Shared by live synthesis and catalogue warming; language tags may include a region. */
export function resolveTtsRequestProfile(text: string, quality: TtsQuality, language: string | null, rate: number | null) {
  const devanagari = /[\u0900-\u097f]/.test(text);
  const gurmukhi = /[\u0a00-\u0a7f]/.test(text);
  const sanskrit = devanagari && language?.trim().toLowerCase().split(/[-_]/)[0] === 'sa';
  const expressive = quality === 'pandit' || quality === 'akash';
  const speaker = devanagari ? (expressive ? 'shubh' : 'priya')
    : gurmukhi ? (expressive ? 'mani' : 'roopa') : (expressive ? 'ratan' : 'ishita');
  return {
    isSanskrit: sanskrit,
    languageCode: devanagari ? 'hi-IN' : gurmukhi ? 'pa-IN' : 'en-IN',
    speaker,
    provider: sanskrit ? 'bhashini' : 'sarvam',
    voice: sanskrit ? 'sa-m1' : speaker,
    rate: sanskrit ? 1 : rate ?? 0.75,
  };
}
