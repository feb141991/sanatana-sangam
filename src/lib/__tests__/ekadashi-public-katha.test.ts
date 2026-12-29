import { describe, expect, it } from 'vitest';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { getKathaById } from '../katha-library';

// 2026-12-29: the public pages for three Ekadashis told tales their credited chapters do not have (King Mandhata and
// a drought, Mandhata asking Brahma, a householder named Hema), and two card source notes named a king the chapter
// never mentions. Chapters 50, 53, 54 and 61 of the Padma Purana, Uttara Khanda, were read for this.
// (docs/content-reviews/card-approval-2026-12-28.md)

const PAGES = [
  'katha-ekadashi-kartik-shukla',
  'katha-ekadashi-ashada-shukla',
  'katha-ekadashi-shravan-krishna',
];

const NOT_IN_THE_CHAPTERS = /\b(Mandhata|Angira|Hema|drought)\b|मान्धाता|अंगिरा|हेम नाम|सूखा/;

describe('the public story pages for Prabodhini, Devshayani and Kamika', () => {
  for (const id of PAGES) {
    it(`${id} tells nothing from the replaced tale, in English and Hindi`, () => {
      const katha = getKathaById(id)!;
      const text = [
        katha.preview, ...katha.body, katha.phal,
        katha.previewHi, ...(katha.bodyHi ?? []), katha.phalHi,
      ];
      expect(text.filter((part) => !part)).toEqual([]);
      expect(katha.bodyHi).toHaveLength(katha.body.length);
      expect(text.filter((part) => NOT_IN_THE_CHAPTERS.test(part!))).toEqual([]);
    });
  }

  it('the source notes for chapters 50 and 53 name no king', () => {
    const notes = (festivalContent.festivals as unknown[]).flatMap(
      (card) => JSON.stringify(card).match(/Adhyaya (?:50|53) \([^)]*\)/g) ?? [],
    );
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.filter((note) => /King|Mandhata|Mahadhwaja/.test(note))).toEqual([]);
  });
});
