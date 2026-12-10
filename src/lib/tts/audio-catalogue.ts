import { ALL_KATHAS } from '@/lib/katha-library';
import { STOTRAMS } from '@/lib/stotrams';
import { MANTRAS } from '@/data/mantras';
import { generateTTSCacheKey } from './cache';
import { resolveTtsRequestProfile } from './request-profile';

export type AudioKind = 'katha' | 'stotram' | 'mantra';
export type AudioLanguage = 'en' | 'hi' | 'pa' | 'sa';
export interface AudioTask {
  id: string;
  type: AudioKind;
  title: string;
  lang: AudioLanguage;
  text: string;
  part: number;
  parts: number;
  cacheKey: string;
  rate: number;
  quality: 'pandit';
}

/** Every part is a valid live TTS request. No narrative is silently truncated. */
export function splitAudioText(text: string, max = 3000): string[] {
  if (!Number.isInteger(max) || max < 2 || max > 3000) throw new Error('Invalid TTS part size');
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const boundary = Math.max(rest.lastIndexOf('\n', max), rest.lastIndexOf(' ', max));
    let cut = boundary > max / 2 ? boundary : max;
    if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

export function buildAudioCatalogue(): AudioTask[] {
  const tasks: AudioTask[] = [];
  function add(id: string, type: AudioKind, title: string, lang: AudioLanguage, text: string) {
    const parts = splitAudioText(text);
    parts.forEach((partText, index) => {
      const profile = resolveTtsRequestProfile(partText, 'pandit', lang, null);
      tasks.push({ id, type, title, lang, text: partText, part: index + 1, parts: parts.length,
        cacheKey: generateTTSCacheKey(partText, profile.provider, profile.voice, profile.rate, 'pandit'),
        rate: profile.rate, quality: 'pandit' });
    });
  }
  for (const katha of ALL_KATHAS) {
    add(katha.id, 'katha', katha.title, 'en', [katha.title, ...katha.body, katha.phal].join('\n\n'));
    if (katha.titleHi && katha.bodyHi?.length && katha.phalHi) {
      add(katha.id, 'katha', katha.titleHi, 'hi', [katha.titleHi, ...katha.bodyHi, katha.phalHi].join('\n\n'));
    }
    if (katha.titlePa && katha.bodyPa?.length && katha.phalPa) {
      add(katha.id, 'katha', katha.titlePa, 'pa', [katha.titlePa, ...katha.bodyPa, katha.phalPa].join('\n\n'));
    }
  }
  for (const stotram of STOTRAMS) {
    const lang: AudioLanguage = /gurmukhi|punjabi/i.test(stotram.language) ? 'pa' : /sanskrit/i.test(stotram.language) ? 'sa' : 'hi';
    stotram.verses.forEach((verse) => add(`${stotram.id}:verse:${verse.number}`, 'stotram', stotram.title, lang, verse.sanskrit));
  }
  for (const mantra of MANTRAS) {
    const text = mantra.textSanskrit || mantra.textTransliteration;
    const lang: AudioLanguage = /[\u0a00-\u0a7f]/.test(text) ? 'pa' : /[\u0900-\u097f]/.test(text) ? 'hi' : 'en';
    add(mantra.id, 'mantra', mantra.nameEn, lang, text);
  }
  return tasks;
}
