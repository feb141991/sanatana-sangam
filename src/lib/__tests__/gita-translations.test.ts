import { expect, it } from 'vitest';

import { getFestivalStory } from '@/lib/festival-stories';
import { GITA_FULL_DATA } from '@/lib/gita-full-data';

/**
 * Annie Besant, The Bhagavad-Gita, 4th edition (1922), Discourse 2 verse 47, copied from Wikisource (revision 9206900).
 * The wording it replaced followed a modern copyrighted translation and is deliberately not reproduced here.
 */
const BESANT_2_47 =
  'Thy business is with the action only, never with its fruits; so let not the fruit of action be thy motive, nor be thou to inaction attached.';

it('the Gita Jayanti story quotes Besant 2.47 verbatim and names the translator', () => {
  const shloka = getFestivalStory('Gita Jayanti')?.shloka;
  expect(shloka?.translation).toBe(BESANT_2_47);
  expect(shloka?.source).toBe('Bhagavad Gita 2.47 (tr. Annie Besant)');
});

it('the same wording is what the Gita library holds for the verse', () => {
  const verse = GITA_FULL_DATA.find((entry) => entry.original.includes('कर्मण्येवाधिकारस्ते'));
  expect(verse?.meaning).toContain(BESANT_2_47);
});
