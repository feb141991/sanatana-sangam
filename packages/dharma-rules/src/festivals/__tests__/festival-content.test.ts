/**
 * festival-content.test.ts
 *
 * Test suite for Festival Content Canonical Schema & 100% Rule Coverage
 */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import festivalContentJson from '../festival-content.json';
import rulesJson from '../rules.json';
import datedWithoutCard from '../dated-without-card.json';
import approval23 from './approval-2026-12-23.json';
import approval28 from './approval-2026-12-28.json';

// Approved 2026-12-23 (docs/content-reviews/card-approval-2026-12-23.md): Hindi, 33 verses and 19 pages, field by field.
// The founder's approval, not a native Hindi, Sikh or Jain scholar review.
const PAGES_23: Record<string, string[]> = approval23.pages;
const HINDI_23: Record<string, string[]> = approval23.hindi;
const VERSES_23 = new Set<string>([...approval23.verses, ...approval23.pageVerses]);

// Approved 2026-12-28 (docs/content-reviews/card-approval-2026-12-28.md): corrections to 25 Ekadashi cards after their
// stories and credits were checked against the source pages. A listed field carries that record, not its earlier one.
const APPROVED_28: Record<string, string[]> = approval28.fields;
const approved28 = (key: string, field: string) => APPROVED_28[key]?.includes(field) ?? false;

// Approved 2026-12-11 (docs/content-reviews/jain-festivals-2026-12-pilot.md). Only these fields are published;
// every other field of these festivals stays withheld. Mirrors shoonaya-mobile __tests__/festival-batch1.test.ts.
const JAIN_PILOT_REVIEW_REF = 'docs/content-reviews/jain-festivals-2026-12-pilot.md';
const JAIN_PILOT_REVIEWED_FIELDS: Record<string, string[]> = {
  'samvatsari-paryushana-ends': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-parva-begins': ['name', 'tagline', 'significance', 'rituals'],
  'kartik-purnima-jain': ['name', 'tagline', 'significance', 'rituals'],
};

// Deferred Ekadashi candidates added in 7d3bf8c (docs/audits/ekadashi-coverage/FOLLOW-UP.md). They stay gated off the
// calendar and have no sourced text yet. This list may only shrink: a rule leaves it when its reviewed content is added.
const DEFERRED_WITHOUT_CONTENT = new Set([
  'vaikunta-ekadashi-dhanurmasa',
]);

// Added 2026-12-15 from the books: each has a day rule but no card text has been written or reviewed. A card must not be
// filled with drafts to satisfy this test (AGENTS.md section 3). The list may only shrink.
const DATED_WITHOUT_CARD = new Set<string>(datedWithoutCard);

// Approved 2026-12-13 (docs/content-reviews/ahoi-ashtami-2026-12.md). The reviewer approved these four fields only.
// Do's, don'ts, puja items and mantra are left empty, never filled with drafts (AGENTS.md section 3).
const AHOI_REVIEW_REF = 'docs/content-reviews/ahoi-ashtami-2026-12.md';
const AHOI_REVIEWED_FIELDS: Record<string, string[]> = {
  'ahoi-ashtami': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-11 (docs/content-reviews/sikh-gurpurabs-2026-12.md). Same rule as the Jain pilot.
// Mirrors shoonaya-mobile __tests__/festival-batch1.test.ts.
const SIKH_GURPURAB_REVIEW_REF = 'docs/content-reviews/sikh-gurpurabs-2026-12.md';
const SIKH_GURPURAB_REVIEWED_FIELDS: Record<string, string[]> = {
  'guru-gobind-singh-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-ram-das-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-11 (docs/content-reviews/non-hindu-festivals-2026-12-batch2.md). Mirrors shoonaya-mobile __tests__/festival-batch1.test.ts.
const NON_HINDU_BATCH2_REVIEW_REF = 'docs/content-reviews/non-hindu-festivals-2026-12-batch2.md';
const NON_HINDU_BATCH2_REVIEWED_FIELDS: Record<string, string[]> = {
  'vesak-buddha-purnima': ['name', 'tagline', 'significance', 'rituals'],
  'asalha-puja': ['name', 'tagline', 'significance', 'rituals'],
  baisakhi: ['name', 'tagline', 'significance', 'rituals'],
  'guru-nanak-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'mahavir-jayanti': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-15 in chat by the founder, on condition that the text is backed by the books
// (docs/content-reviews/card-approval-2026-12-15.md): 71 texts for 79 cards (Mokshada Ekadashi was approved that day and
// placed on 2026-12-16 as a new card, with the same four reviewed fields plus one puja item and no Do's or Don'ts). Only these fields are published; every other
// field of these cards stays withheld, as in the pilots above. A field is listed only where the approved text has that
// line: a card whose draft had no ritual line keeps its ritual field withheld, so it is not shown. Mantras are not part of
// this approval. The name is the English name the card already had (the website titles a published guide from it); it is
// marked reviewed because the guide needs a title, and its Hindi and Gurmukhi forms stay marked pending. The founder
// approved the texts under their headings, not these names. Mirrors shoonaya-mobile __tests__/festival-batch1.test.ts.
const CARD_APPROVAL_REVIEW_REF = 'docs/content-reviews/card-approval-2026-12-15.md';
const CARD_APPROVAL_REVIEWED_FIELDS: Record<string, string[]> = {
  'mokshada-ekadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'akshaya-tritiya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'akshaya-tritiya-jain': ['name', 'tagline', 'significance', 'rituals'],
  'amavasya-vrat': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'anant-chaturdashi-ganesh-visarjan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'bandhi-chhor-divas': ['name', 'tagline', 'significance', 'rituals'],
  'bhai-dooj': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'bodhi-day': ['name', 'tagline', 'significance', 'rituals'],
  'chaitra-navratri-begins': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'chhath-kharna': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'chhath-nahay-khay': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'chhath-puja': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'chhath-usha-arghya': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'chintpurni-mata-chaitra-navratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'chintpurni-mata-sharad-navratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'das-lakshana-dharma-begins': ['name', 'tagline', 'significance'],
  dhanteras: ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  diwali: ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'ganesh-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'govardhan-puja': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'gudi-padwa': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'gupt-navratri-ashadha-begins': ['name', 'tagline', 'significance', 'rituals'],
  'gupt-navratri-magha-begins': ['name', 'tagline', 'significance', 'rituals'],
  'guru-amar-das-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-arjan-dev-martyrdom': ['name', 'tagline', 'significance', 'rituals'],
  'guru-har-krishan-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos'],
  'guru-ravidas-jayanti': ['name', 'tagline', 'significance'],
  'guru-tegh-bahadur-martyrdom': ['name', 'tagline', 'significance', 'rituals'],
  'hanuman-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'hartalika-teej': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  holi: ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'holla-mohalla': ['name', 'tagline', 'significance', 'rituals'],
  'jagannath-rath-yatra': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'jain-diwali-nirvana-ladnun': ['name', 'tagline', 'significance', 'rituals'],
  'jain-new-year-pratipada': ['name', 'tagline', 'significance'],
  'kartik-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'karva-chauth': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  kathina: ['name', 'tagline', 'significance', 'rituals'],
  'krishna-janmashtami': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  lohri: ['name', 'tagline', 'significance', 'rituals'],
  'losar-tibetan-new-year': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'magha-puja': ['name', 'tagline', 'significance', 'rituals'],
  'maha-shivaratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'mahalaya-amavasya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'makar-sankranti': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'mangala-gauri-vrat': ['name', 'tagline', 'significance', 'rituals'],
  'nag-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'naraka-chaturdashi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'narasimha-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'navratri-begins': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'parinirvana-day': ['name', 'tagline', 'significance', 'rituals'],
  'paryushana-day-2': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-3': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-4': ['name', 'tagline', 'significance', 'rituals'],
  'paryushana-day-5': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-6': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-7': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'pavarana-end-of-vassa': ['name', 'tagline', 'significance', 'rituals'],
  'pradosh-vrat': ['name', 'tagline', 'significance', 'rituals'],
  'purnima-vrat': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'radha-ashtami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'raksha-bandhan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'ram-navami': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'rangwali-holi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'sahibzade-elder-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sahibzade-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sahibzade-younger-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sangha-day-loy-krathong': ['name', 'tagline', 'significance', 'rituals'],
  'sankashti-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'shravan-somvar': ['name', 'tagline', 'significance', 'rituals'],
  ugadi: ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'ullambana-ancestor-day': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vasant-panchami': ['name', 'tagline', 'significance', 'rituals'],
  'vassa-begins-rains-retreat': ['name', 'tagline', 'significance', 'rituals'],
  'vat-savitri-amavasya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vat-savitri-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vinayaka-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos'],
  'vivah-panchami': ['name', 'tagline', 'significance', 'rituals', 'dos'],
};

// Not part of the approval above, whatever a later edit does: these texts rest on custom with no book.
const CARD_APPROVAL_HELD = [
  'shani-jayanti',
  'onam',
  'gita-jayanti',
  'vaikunta-ekadashi-dhanurmasa',
  'padmini-ekadashi',
  'parama-ekadashi',
  ...Array.from({ length: 9 }, (_, i) => `ganeshotsav-day-${i + 2}`),
];


// Approved 2026-12-21 in chat by the founder, group by group (docs/content-reviews/card-approval-2026-12-21.md): a card
// for each observance that had a date rule and no text. Only these fields are published; a field not listed stays empty
// and withheld. No mantra was approved. Hindi is names only, pending.
const DATED_CARDS_REVIEW_REF = 'docs/content-reviews/card-approval-2026-12-21.md';
const DATED_CARDS_REVIEWED_FIELDS: Record<string, string[]> = {
  'amla-navami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ananga-trayodashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ashtaka-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ashtami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'bhishma-panchaka': ['name', 'tagline', 'significance', 'rituals'],
  'bhishmashtami': ['name', 'tagline', 'significance', 'rituals'],
  'buddha-avatar-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'champa-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'chandra-grahan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'chaturdashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'chaturmasya-ends': ['name', 'tagline', 'significance', 'rituals'],
  'chaturthi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'damanotsava': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'dashami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'datta-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'dauhitra-shraddha': ['name', 'tagline', 'significance', 'rituals'],
  'dhanu-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'dvadashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'dvitiya-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ekadashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ganesh-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ganga-dashahara': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'govatsa-dvadashi': ['name', 'tagline', 'significance', 'rituals', 'donts', 'pujaItems'],
  'jaya-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'jayanti-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'kalashtami': ['name', 'tagline', 'significance', 'rituals'],
  'kalki-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'kanya-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kapila-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'karka-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kumbha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kurma-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'lalita-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'matsya-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'meena-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'mesha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'mithuna-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'navami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'pakshavardhini-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'panchami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'papanashini-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'parashurama-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'patrika-puja': ['name', 'tagline', 'significance', 'rituals'],
  'pratipada-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'rambha-tritiya': ['name', 'tagline', 'significance', 'rituals'],
  'ratha-saptami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'rishi-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saptami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'saraswati-avahan': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saraswati-balidan': ['name', 'tagline', 'significance', 'rituals'],
  'saraswati-puja': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saraswati-visarjan': ['name', 'tagline', 'significance', 'rituals'],
  'sharad-purnima': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'shashthi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'shiva-pavitraropana': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'shravana-dvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'simha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'surya-grahan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'surya-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'trayodashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'trisprisha-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'tritiya-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'tula-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'unmilani-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'upakarma-rigveda': ['name', 'tagline', 'significance', 'rituals'],
  'upakarma-yajurveda': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vaikuntha-chaturdashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vamana-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vanjuli-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'varaha-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'vijaya-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vishnu-pavitraropana': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vrishabha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'vrishchika-sankranti': ['name', 'tagline', 'significance', 'rituals'],
};

// Hindi approved by the founder on 22 December ("Approve 1 to 10", "Approve 11 to 20", then "approve all pending 54 now"
// for cards 21 to 74), recorded in DATED_CARDS_REVIEW_REF. The Hindi was drafted by Antigravity and checked against the
// English by program and by Claude; the founder approved it. It covers every one of the 74 dated cards. Any other
// card keeps its Hindi marked pending, so it is not shown.
const HINDI_APPROVED_22_DEC = Object.keys(DATED_CARDS_REVIEWED_FIELDS);

const reviewRefFor = (key: string) =>
  DATED_CARDS_REVIEWED_FIELDS[key]
    ? DATED_CARDS_REVIEW_REF
    : AHOI_REVIEWED_FIELDS[key]
    ? AHOI_REVIEW_REF
    : JAIN_PILOT_REVIEWED_FIELDS[key]
    ? JAIN_PILOT_REVIEW_REF
    : SIKH_GURPURAB_REVIEWED_FIELDS[key]
      ? SIKH_GURPURAB_REVIEW_REF
      : CARD_APPROVAL_REVIEWED_FIELDS[key]
        ? CARD_APPROVAL_REVIEW_REF
        : NON_HINDU_BATCH2_REVIEW_REF;

describe('Single-Day Festival Content — Sourced Provenance & Zero Fabrication', () => {
  const data = festivalContentJson;
  const rules = rulesJson;

  it('1. has content for every rule except the listed deferred candidates', () => {
    const contentSlugs = new Set(data.festivals.map(f => f.definitionKey));
    expect(data.festivals.length).toBe(203);

    for (const rule of rules) {
      if (DATED_WITHOUT_CARD.has(rule.slug)) {
        expect(contentSlugs.has(rule.slug), `${rule.slug} now has content: remove it from dated-without-card.json`).toBe(false);
        continue;
      }
      if (DEFERRED_WITHOUT_CONTENT.has(rule.slug)) {
        expect(rule.launch_status, `${rule.slug} has no content, so it must stay deferred`).toBe('deferred');
        continue;
      }
      expect(contentSlugs.has(rule.slug), `Missing content entry for rule "${rule.slug}" (${rule.display_name})`).toBe(true);
    }
    for (const slug of DATED_WITHOUT_CARD) {
      expect(rules.some(rule => rule.slug === slug), `${slug} is no longer a rule: remove it from the list`).toBe(true);
    }
    for (const slug of DEFERRED_WITHOUT_CONTENT) {
      expect(rules.some(rule => rule.slug === slug), `${slug} is no longer a rule: remove it from the list`).toBe(true);
      expect(contentSlugs.has(slug), `${slug} now has content: remove it from the list`).toBe(false);
    }
  });

  it('2. retains bilingual drafts while gating pending festivals and unwithholding council-reviewed Ekadashis', () => {
    for (const f of data.festivals) {
      const jainReviewed =
        JAIN_PILOT_REVIEWED_FIELDS[f.definitionKey] ??
        SIKH_GURPURAB_REVIEWED_FIELDS[f.definitionKey] ??
        NON_HINDU_BATCH2_REVIEWED_FIELDS[f.definitionKey] ??
        AHOI_REVIEWED_FIELDS[f.definitionKey] ??
        CARD_APPROVAL_REVIEWED_FIELDS[f.definitionKey] ??
        DATED_CARDS_REVIEWED_FIELDS[f.definitionKey] ??
        [];
      const rewritten = PAGES_23[f.definitionKey] ?? [];
      // A field rewritten from sources drops its old Hindi draft and is marked hi: 'pending' (checked below).
      const expectHi = (fieldName: string) => !jainReviewed.includes(fieldName) && !rewritten.includes(fieldName);

      expect(f.name?.value?.en, `Missing EN name for ${f.definitionKey}`).toBeDefined();
      if (expectHi('name')) expect(f.name?.value?.hi, `Missing HI name for ${f.definitionKey}`).toBeDefined();
      expect(f.tagline?.value?.en, `Missing EN tagline for ${f.definitionKey}`).toBeDefined();
      if (expectHi('tagline')) expect(f.tagline?.value?.hi, `Missing HI tagline for ${f.definitionKey}`).toBeDefined();

      expect(f.significance?.value?.en?.length, `Significance EN too short for ${f.definitionKey}`).toBeGreaterThan(20);
      if (expectHi('significance')) expect(f.significance?.value?.hi?.length, `Significance HI too short for ${f.definitionKey}`).toBeGreaterThan(20);

      // A sourced list is as long as its source: the approved batch is never padded to three lines.
      const shortRituals = jainReviewed.includes('rituals') || rewritten.includes('rituals');
      expect(f.rituals?.value?.en?.length, `Expected at least ${shortRituals ? 1 : 3} EN rituals for ${f.definitionKey}`)
        .toBeGreaterThanOrEqual(shortRituals ? 1 : 3);
      if (expectHi('rituals')) expect(f.rituals?.value?.hi?.length, `Expected at least 3 HI rituals for ${f.definitionKey}`).toBeGreaterThanOrEqual(3);

      const datedCard = DATED_CARDS_REVIEWED_FIELDS[f.definitionKey];
      if (datedCard) {
        // A list is present exactly when it was approved.
        for (const list of ['dos', 'donts', 'pujaItems'] as const) {
          expect((f[list]?.value?.en?.length ?? 0) > 0, `${f.definitionKey}.${list}`).toBe(datedCard.includes(list));
        }
      } else if (AHOI_REVIEWED_FIELDS[f.definitionKey]) {
        // No text or reviewer supplied these; they stay empty until one does.
        expect([f.dos.value.en, f.donts.value.en, f.pujaItems.value.en], `${f.definitionKey} lists`).toEqual([[], [], []]);
      } else if (PAGES_23[f.definitionKey]) {
        // A list is as long as its source and may be absent (Parama has no Don'ts). Checked field by field in test 9.
      } else {
        expect(f.dos?.value?.en?.length, `Expected dos for ${f.definitionKey}`).toBeGreaterThanOrEqual(1);
        expect(f.donts?.value?.en?.length, `Expected donts for ${f.definitionKey}`).toBeGreaterThanOrEqual(1);

        expect(f.pujaItems?.value?.en?.length, `Expected >= ${jainReviewed.includes('pujaItems') ? 1 : 3} pujaItems for ${f.definitionKey}`)
          .toBeGreaterThanOrEqual(jainReviewed.includes('pujaItems') ? 1 : 3);
      }

      // A card added from the 15 December approval follows that approval's rules, not the Ekadashi series' (its own record).
      const isEkadashi = f.definitionKey.includes('ekadashi')
        && !PAGES_23[f.definitionKey]
        && !CARD_APPROVAL_REVIEWED_FIELDS[f.definitionKey]
        && !DATED_CARDS_REVIEWED_FIELDS[f.definitionKey];

      for (const [fieldName, field] of Object.entries({
        name: f.name,
        tagline: f.tagline,
        significance: f.significance,
        rituals: f.rituals,
        dos: f.dos,
        donts: f.donts,
        pujaItems: f.pujaItems,
      })) {
        if (rewritten.includes(fieldName)) continue; // approved 23 December: test 9
        const hindi23 = HINDI_23[f.definitionKey]?.includes(fieldName) ?? false;
        if (isEkadashi) {
          expect(field.status, `${f.definitionKey}.${fieldName} should be council reviewed`).toBe('council_reviewed_editorial');
          // A list kept by household custom carries no credit (2026-12-22: the lists were credited to chapters that
          // do not give them). Vaikuntha's name and rituals are the same case. The prose must still say where it is from.
          const byCustom = ['dos', 'donts', 'pujaItems'].includes(fieldName)
            || (f.definitionKey === 'vaikunta-ekadashi' && ['name', 'rituals'].includes(fieldName))
            // 2026-12-28: the list holds the Tulsi wedding, which the credited chapter does not give.
            || (f.definitionKey === 'devutthana-ekadashi' && fieldName === 'rituals');
          if (!byCustom) expect(field.sourceRefs.length, `${f.definitionKey}.${fieldName} missing source refs`).toBeGreaterThan(0);
          expect(field.reviewRef, `${f.definitionKey}.${fieldName} missing reviewRef`)
            .toBe(approved28(f.definitionKey, fieldName) ? approval28.record : 'docs/content-reviews/ekadashi-series-2026-v1.md');
        } else if (jainReviewed.includes(fieldName)) {
          expect(field.status, `${f.definitionKey}.${fieldName} should be council reviewed`).toBe('council_reviewed_editorial');
          expect(field.sourceRefs.length, `${f.definitionKey}.${fieldName} missing source refs`).toBeGreaterThan(0);
          expect(field.reviewRef, `${f.definitionKey}.${fieldName} missing reviewRef`).toBe(reviewRefFor(f.definitionKey));
          expect(field.translationStatus?.hi, `${f.definitionKey}.${fieldName} must not show an unreviewed Hindi translation`)
            .toBe(HINDI_APPROVED_22_DEC.includes(f.definitionKey) || hindi23 ? 'reviewed_translation' : 'pending');
          if ((field.value as { pa?: unknown }).pa) {
            expect(field.translationStatus?.pa, `${f.definitionKey}.${fieldName} must not show an unchecked Gurmukhi name`).toBe('pending');
          }
        } else {
          expect(field.status, `${f.definitionKey}.${fieldName} must remain withheld`).toBe('pending_source');
          expect(field.sourceRefs, `${f.definitionKey}.${fieldName} carries unverified source metadata`).toEqual([]);
          expect('reviewRef' in field, `${f.definitionKey}.${fieldName} carries an unsupported review claim`).toBe(false);
        }
      }
    }
  });

  it('3. retains structurally complete mantra drafts, verified for Ekadashis and gated for others', () => {
    for (const f of data.festivals) {
      if (!f.mantra) {
        expect(
          ['gupt-navratri-ashadha-begins', 'ahoi-ashtami', 'lohri', ...Object.keys(DATED_CARDS_REVIEWED_FIELDS)],
          'Only the teacher-guided Gupt Navratri card, Lohri (lines withdrawn 2026-12-22: not in Gurbani as written) and the cards with no sourced mantra (Ahoi) may omit one',
        ).toContain(f.definitionKey);
        continue;
      }
      expect(f.mantra.sanskrit.length, `Mantra text too short for ${f.definitionKey}`).toBeGreaterThan(5);
      expect(f.mantra.transliteration.length, `Transliteration too short for ${f.definitionKey}`).toBeGreaterThan(5);
      expect(f.mantra.translation?.value?.en?.length, `Mantra EN translation too short for ${f.definitionKey}`).toBeGreaterThan(10);
      if (!approval23.pageVerses.includes(f.definitionKey)) {
        expect(f.mantra.translation?.value?.hi?.length, `Mantra HI translation too short for ${f.definitionKey}`).toBeGreaterThan(10);
      }

      const isEkadashi = f.definitionKey.includes('ekadashi');
      if (VERSES_23.has(f.definitionKey)) {
        const t = f.mantra.translation as unknown as {
          status: string; reviewRef?: string; replacesStory?: boolean;
          value: { hi?: string; pa?: string }; translationStatus: { hi?: string; pa?: string };
        };
        expect(t.status, `${f.definitionKey} mantra`).toBe('council_reviewed_editorial');
        expect(t.reviewRef, `${f.definitionKey} mantra reviewRef`).toBe(approval23.record);
        expect(t.replacesStory, `${f.definitionKey}: a story's verse must not take this one's place`).toBe(true);
        if (t.value.hi) expect(t.translationStatus.hi, `${f.definitionKey} mantra Hindi`).toBe('reviewed_translation');
        if (t.value.pa) expect(t.translationStatus.pa, `${f.definitionKey} mantra Punjabi was not checked`).toBe('pending');
      } else if (isEkadashi) {
        expect(f.mantra.translation.status, `${f.definitionKey} mantra should be council reviewed`).toBe('council_reviewed_editorial');
        // Which verse may carry a book credit is pinned in src/lib/__tests__/card-verse-credits.test.ts:
        // on 2026-12-22 no shown verse was in the chapter it was credited to.
        expect(Array.isArray(f.mantra.translation.sourceRefs), `${f.definitionKey} mantra source refs`).toBe(true);
        expect(f.mantra.translation.reviewRef, `${f.definitionKey} mantra missing reviewRef`).toBe('docs/content-reviews/ekadashi-series-2026-v1.md');
      } else {
        expect(f.mantra.translation.status, `${f.definitionKey} mantra must remain withheld`).toBe('pending_source');
        expect(f.mantra.translation.sourceRefs, `${f.definitionKey} mantra carries unverified source metadata`).toEqual([]);
        expect('reviewRef' in f.mantra.translation, `${f.definitionKey} mantra carries an unsupported review claim`).toBe(false);
      }
    }
  });

  it('4. verifies tradition-specific Gurmukhi names for Sikh festivals', () => {
    const sikhFestivals = data.festivals.filter(f => f.tradition === 'sikh');
    expect(sikhFestivals.length).toBe(15);
    for (const f of sikhFestivals) {
      expect(f.name?.value?.pa, `Missing Gurmukhi name for ${f.definitionKey}`).toBeDefined();
      expect(f.name.value.pa.length).toBeGreaterThan(0);
    }
  });

  it('5. the 15 December card approval covers exactly its cards and fields, and nothing held', () => {
    const byKey = new Map(data.festivals.map(f => [f.definitionKey, f]));
    const keys = Object.keys(CARD_APPROVAL_REVIEWED_FIELDS);
    expect(keys.length).toBe(79);

    // The record the reviewRef names must exist, or the approval points at nothing.
    expect(
      existsSync(fileURLToPath(new URL(`../../../../../${CARD_APPROVAL_REVIEW_REF}`, import.meta.url))),
      `${CARD_APPROVAL_REVIEW_REF} is missing`,
    ).toBe(true);

    // No card is claimed by two batches (two review refs on one card).
    const others = [
      JAIN_PILOT_REVIEWED_FIELDS,
      SIKH_GURPURAB_REVIEWED_FIELDS,
      NON_HINDU_BATCH2_REVIEWED_FIELDS,
      AHOI_REVIEWED_FIELDS,
      DATED_CARDS_REVIEWED_FIELDS,
    ];
    for (const key of keys) {
      expect(others.some(o => key in o), `${key} is in two review batches`).toBe(false);
      expect(byKey.has(key), `${key} has no card`).toBe(true);
    }

    // Held texts are not in the batch and carry no reviewed field.
    for (const key of CARD_APPROVAL_HELD) {
      expect(key in CARD_APPROVAL_REVIEWED_FIELDS, `${key} must stay out of the approved batch`).toBe(false);
      const card = byKey.get(key);
      if (!card) continue;
      for (const fieldName of ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const) {
        if (PAGES_23[key]?.includes(fieldName)) continue; // written again from sources and approved 23 December
        expect(card[fieldName].status, `${key}.${fieldName} is held`).toBe('pending_source');
      }
    }

    // Every approved field is council reviewed with this record, is English only, and says where it came from.
    for (const key of keys) {
      const card = byKey.get(key)!;
      expect(CARD_APPROVAL_REVIEWED_FIELDS[key], `${key} lists no name, tagline or significance`).toEqual(expect.arrayContaining(['name', 'tagline', 'significance']));
      for (const fieldName of CARD_APPROVAL_REVIEWED_FIELDS[key] as ('name' | 'tagline' | 'significance' | 'rituals' | 'dos' | 'donts' | 'pujaItems')[]) {
        const field = card[fieldName];
        if (PAGES_23[key]?.includes(fieldName)) continue; // replaced on 23 December: test 9
        const hindi23 = HINDI_23[key]?.includes(fieldName) ?? false;
        expect(field.status, `${key}.${fieldName}`).toBe('council_reviewed_editorial');
        expect(field.reviewRef, `${key}.${fieldName} reviewRef`).toBe(CARD_APPROVAL_REVIEW_REF);
        expect(field.applicability, `${key}.${fieldName} applicability`).toEqual({ universal: true });
        if (fieldName === 'name') {
          // The card's own name: English, with any Hindi or Gurmukhi form it already had, both pending.
          const value = field.value as { en?: string; hi?: string; pa?: string };
          expect(value.en?.trim().length, `${key}.name English`).toBeGreaterThan(2);
          expect(Object.keys(value).every(k => ['en', 'hi', 'pa'].includes(k)), `${key}.name has an unknown language`).toBe(true);
          if (value.pa) expect(field.translationStatus?.pa, `${key}.name Gurmukhi`).toBe('pending');
        } else {
          expect(Object.keys(field.value), `${key}.${fieldName} languages`).toEqual(hindi23 ? ['en', 'hi'] : ['en']);
        }
        expect(field.translationStatus?.hi, `${key}.${fieldName} Hindi`).toBe(hindi23 ? 'reviewed_translation' : 'pending');
        expect(field.sourceRefs.length, `${key}.${fieldName} sources`).toBeGreaterThan(0);
        for (const source of field.sourceRefs as { sourceName?: string; tier?: number; url?: string; copyrightStatus?: string; usagePermitted?: string }[]) {
          expect(source.sourceName, `${key}.${fieldName} source name`).toBeTruthy();
          expect(source.url, `${key}.${fieldName} source link`).toMatch(/^https:\/\//);
          expect([1, 2, 3, 4, 5], `${key}.${fieldName} source tier`).toContain(source.tier);
          expect(source.copyrightStatus, `${key}.${fieldName} rights status`).toBeTruthy();
          expect(source.usagePermitted, `${key}.${fieldName} usage`).toBeTruthy();
        }
        // A list is a list, a line is a line, and neither is empty.
        const en = (field.value as { en: string | string[] }).en;
        if (Array.isArray(en)) {
          expect(en.length, `${key}.${fieldName} is empty`).toBeGreaterThan(0);
          for (const line of en) expect(line.trim().length, `${key}.${fieldName} has an empty line`).toBeGreaterThan(0);
        } else {
          expect(en.trim().length, `${key}.${fieldName} is empty`).toBeGreaterThan(2);
        }
      }
      // Mantras are not part of this approval.
      if (card.mantra && !VERSES_23.has(key)) expect(card.mantra.translation.status, `${key} mantra`).toBe('pending_source');
    }
  });

  it('6. the 21 December approval covers exactly its cards and fields, English with a source on each (Hindi only where approved)', () => {
    const byKey = new Map(data.festivals.map(f => [f.definitionKey, f]));
    const keys = Object.keys(DATED_CARDS_REVIEWED_FIELDS);
    expect(keys.length).toBe(74);
    expect(
      existsSync(fileURLToPath(new URL(`../../../../../${DATED_CARDS_REVIEW_REF}`, import.meta.url))),
      `${DATED_CARDS_REVIEW_REF} is missing`,
    ).toBe(true);
    // No card elsewhere claims this record.
    for (const card of data.festivals) {
      if (keys.includes(card.definitionKey)) continue;
      expect(JSON.stringify(card), `${card.definitionKey} claims the 21 December approval`).not.toContain(DATED_CARDS_REVIEW_REF);
    }

    for (const key of keys) {
      const card = byKey.get(key)!;
      expect(card, `${key} has no card`).toBeDefined();
      expect(card.tradition, key).toBe('hindu');
      expect('mantra' in card, `${key} has a mantra, none was approved`).toBe(false);
      for (const fieldName of ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const) {
        const field = card[fieldName];
        const where = `${key}.${fieldName}`;
        if (!DATED_CARDS_REVIEWED_FIELDS[key].includes(fieldName)) {
          expect(field.status, where).toBe('pending_source');
          expect(field.value, where).toEqual({ en: [] });
          expect(field.sourceRefs, where).toEqual([]);
          expect('reviewRef' in field, where).toBe(false);
          continue;
        }
        expect(field.status, where).toBe('council_reviewed_editorial');
        expect(field.reviewRef, where).toBe(DATED_CARDS_REVIEW_REF);
        expect(field.applicability, where).toEqual({ universal: true });
        const hindiApproved = HINDI_APPROVED_22_DEC.includes(key);
        expect(field.translationStatus, where).toEqual({ en: 'source', hi: hindiApproved ? 'reviewed_translation' : 'pending' });
        expect(Object.keys(field.value), where).toEqual(fieldName === 'name' || hindiApproved ? ['en', 'hi'] : ['en']);
        const en = (field.value as { en: string | string[] }).en;
        for (const line of Array.isArray(en) ? en : [en]) expect(line.trim().length, `${where} has an empty line`).toBeGreaterThan(2);
        expect(field.sourceRefs.length, `${where} sources`).toBeGreaterThan(0);
        for (const source of field.sourceRefs as { sourceName?: string; tier?: number; url?: string; copyrightStatus?: string; usagePermitted?: string; pageOrSection?: string; scholarNotes?: string }[]) {
          expect(source.sourceName, `${where} source name`).toBeTruthy();
          expect(source.pageOrSection, `${where} source place`).toBeTruthy();
          expect(source.url, `${where} source link`).toMatch(/^https:\/\//);
          expect([1, 2, 3, 4, 5], `${where} source tier`).toContain(source.tier);
          expect(source.copyrightStatus, `${where} rights status`).toBeTruthy();
          expect(source.usagePermitted, `${where} usage`).toBeTruthy();
          // Source notes can be read by the public: nothing addressed to the approver or about the app's own rules.
          expect(source.scholarNotes, `${where} note`).not.toMatch(/\byou agreed\b|\bthe app\b|date rule|date-rule/i);
        }
      }
    }
  });

  it('7. the 22 December fuller texts keep their story source and leave out what was not approved', () => {
    const storySource: Record<string, string> = {
      'matsya-jayanti': 'Bhagavata Purana',
      'kurma-jayanti': 'Bhagavata Purana',
      'kalki-jayanti': 'Bhagavata Purana',
      'varaha-jayanti': 'Bhagavata Purana',
      'buddha-avatar-jayanti': 'Bhagavata Purana',
      'kalashtami': 'Skanda Purana, Kashi Khanda',
      'datta-jayanti': 'Bhagavata Purana',
    };
    const byKey = new Map(festivalContentJson.festivals.map((f) => [f.definitionKey, f]));
    for (const [key, sourceName] of Object.entries(storySource)) {
      const field = byKey.get(key)!.significance as { value: { en: string }; sourceRefs: { sourceName: string }[] };
      expect(field.sourceRefs.map((s) => s.sourceName), key).toContain(sourceName);
    }
    const textOf = (key: string) => (byKey.get(key)!.significance as { value: { en: string } }).value.en;
    expect(textOf('buddha-avatar-jayanti')).not.toMatch(/delude|mislead|enemies of the gods/i);
    expect(textOf('datta-jayanti')).not.toMatch(/three[- ]headed|three heads/i);
  });

  it('8. the 22 December Hindi covers all 74 dated cards, line for line, in the words the founder chose', () => {
    const byKey = new Map(festivalContentJson.festivals.map((f) => [f.definitionKey, f]));
    const record = readFileSync(fileURLToPath(new URL(`../../../../../${DATED_CARDS_REVIEW_REF}`, import.meta.url)), 'utf8');
    expect(HINDI_APPROVED_22_DEC.length).toBe(74);
    for (const words of ['Approve 1 to 10', 'Approve 11 to 20', 'approve all pending 54 now']) {
      expect(record, 'the approval record must hold the founder\'s words').toContain(words);
    }
    const digits = (t: string) => t.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).match(/\d+/g) ?? [];

    for (const key of HINDI_APPROVED_22_DEC) {
      const card = byKey.get(key)!;
      for (const fieldName of DATED_CARDS_REVIEWED_FIELDS[key]) {
        const field = (card as unknown as Record<string, { value: { en: string | string[]; hi?: string | string[] }; translationStatus: { hi: string } }>)[fieldName];
        const where = `${key}.${fieldName}`;
        expect(field.translationStatus.hi, where).toBe('reviewed_translation');
        const en = ([] as string[]).concat(field.value.en);
        const hi = ([] as string[]).concat(field.value.hi ?? []);
        expect(Array.isArray(field.value.en), `${where} Hindi must have the same shape as the English`).toBe(Array.isArray(field.value.hi));
        expect(hi.length, `${where} Hindi has a different number of lines`).toBe(en.length);
        hi.forEach((line, i) => {
          expect(line.trim().length, `${where} line ${i + 1} is empty`).toBeGreaterThan(2);
          expect(line, `${where} line ${i + 1} has no Devanagari`).toMatch(/[\u0900-\u097F]/);
          expect(line, `${where} line ${i + 1} has English words in it`).not.toMatch(/[A-Za-z]{2,}/);
          expect(digits(line), `${where} line ${i + 1} numbers differ from the English`).toEqual(digits(en[i]));
        });
      }
    }

    // The founder's choice of gentler words (22 December): "wrongs" is not rendered as पाप.
    const ganga = byKey.get('ganga-dashahara')!.significance as unknown as { value: { hi: string } };
    expect(ganga.value.hi).toContain('अनुचित कर्मों');
    expect(ganga.value.hi).not.toContain('पाप');

    // Wording the founder settled on 22 December, so one Hindi word stays one Hindi word on every card: a sankalpa is
    // taken, not "declared"; the afternoon part of a day is "दोपहर बाद के भाग", not "दोपहर बाद में"; kusha is कुश, sandals are जूते.
    for (const key of HINDI_APPROVED_22_DEC) {
      const text = JSON.stringify(byKey.get(key));
      for (const old of ['घोषित संकल्प', 'दोपहर बाद में', 'कुशा', 'खड़ाऊँ', 'मैथुन', '(बलि)']) {
        expect(text, `${key} uses the replaced word ${old}`).not.toContain(old);
      }
    }

    // पाप ("sin") stays only where the English says sin (Kalabhairava) and in the existing name पापनाशिनी; where the
    // English says "wrongs" it is अनुचित कर्म, the founder's choice.
    for (const key of HINDI_APPROVED_22_DEC) {
      if (key === 'kalashtami' || key === 'papanashini-mahadvadashi') continue;
      expect(JSON.stringify(byKey.get(key)), `${key} uses पाप where the English says wrongs`).not.toContain('पाप');
    }

    // Outside the 74 dated cards, Hindi shows only where the 23 December approval lists it.
    for (const card of festivalContentJson.festivals) {
      if (HINDI_APPROVED_22_DEC.includes(card.definitionKey)) continue;
      for (const [fieldName, field] of Object.entries(card)) {
        const f = field as { translationStatus?: { hi?: string } } | null;
        if (!f || typeof f !== 'object' || !f.translationStatus) continue;
        if (HINDI_23[card.definitionKey]?.includes(fieldName)) continue;
        expect(f.translationStatus.hi, `${card.definitionKey}.${fieldName} shows Hindi that was not approved`).not.toBe('reviewed_translation');
      }
    }
  });

  it('9. the 23 December approval covers exactly its pages, verses and Hindi', () => {
    const byKey = new Map(festivalContentJson.festivals.map((f) => [f.definitionKey, f]));
    const record = readFileSync(fileURLToPath(new URL(`../../../../../${approval23.record}`, import.meta.url)), 'utf8');
    expect(record).toContain('it is not a native Hindi review, a Sikh review or a Jain scholar review');
    expect(Object.keys(PAGES_23).length).toBe(19);
    expect(Object.keys(HINDI_23).length).toBe(90);
    expect(approval23.verses.length).toBe(51);
    type Field = {
      status: string; reviewRef?: string; replacesStory?: boolean; sourceRefs: unknown[];
      value: { en: string | string[]; hi?: string | string[] }; translationStatus?: { en?: string; hi?: string };
    };
    const fieldOf = (key: string, name: string) => (byKey.get(key) as unknown as Record<string, Field>)[name];

    for (const [key, fields] of Object.entries(PAGES_23)) {
      expect(fields, `${key} has no description`).toContain('significance');
      for (const name of fields) {
        const field = fieldOf(key, name);
        const where = `${key}.${name}`;
        expect(field.status, where).toBe('council_reviewed_editorial');
        expect(field.reviewRef, where).toBe(approved28(key, name) ? approval28.record : approval23.record);
        expect(field.translationStatus, where).toEqual({ en: 'source', hi: 'pending' });
        expect(Object.keys(field.value), `${where}: old Hindi must not stay under new English`).toEqual(['en']);
        expect(field.sourceRefs.length, `${where} sources`).toBeGreaterThan(0);
        expect(([] as string[]).concat(field.value.en).join('').trim().length, `${where} is empty`).toBeGreaterThan(2);
      }
      expect(fieldOf(key, 'significance').replacesStory, `${key}: a story must not take this text's place`).toBe(true);
    }

    for (const [key, fields] of Object.entries(HINDI_23)) {
      for (const name of fields) {
        const field = fieldOf(key, name);
        const where = `${key}.${name}`;
        expect(field.translationStatus?.hi, where).toBe('reviewed_translation');
        const en = ([] as string[]).concat(field.value.en);
        const hi = ([] as string[]).concat(field.value.hi ?? []);
        expect(hi.length, `${where} Hindi has a different number of lines`).toBe(en.length);
        for (const line of hi) expect(line, `${where} has no Devanagari`).toMatch(/[\u0900-\u097F]/);
      }
    }
    // Held Hindi stays held.
    for (const item of approval23.hindiHeld) {
      const [key, name] = item.split('.');
      expect(fieldOf(key, name).translationStatus?.hi, item).toBe('pending');
    }
    // Nothing outside the list claims this approval.
    for (const card of festivalContentJson.festivals) {
      for (const [name, value] of Object.entries(card)) {
        if ((value as { reviewRef?: string } | null)?.reviewRef !== approval23.record) continue;
        expect(PAGES_23[card.definitionKey] ?? [], `${card.definitionKey}.${name} claims the 23 December approval`).toContain(name);
      }
      if (card.mantra && (card.mantra.translation as { reviewRef?: string }).reviewRef === approval23.record) {
        expect(VERSES_23.has(card.definitionKey), `${card.definitionKey} verse claims the 23 December approval`).toBe(true);
      }
    }
  });

  it('10. the 28 December corrections cover exactly their fields, and no published story takes them over', () => {
    const byKey = new Map(festivalContentJson.festivals.map((f) => [f.definitionKey, f]));
    const record = readFileSync(fileURLToPath(new URL(`../../../../../${approval28.record}`, import.meta.url)), 'utf8');
    expect(record).toContain('Apply both checks');
    expect(Object.keys(APPROVED_28).length).toBe(25);
    expect(Object.values(APPROVED_28).flat().length).toBe(33);
    type Field = { status: string; reviewRef?: string; replacesStory?: boolean };
    const fieldOf = (key: string, name: string) => (byKey.get(key) as unknown as Record<string, Field>)[name];

    for (const [key, fields] of Object.entries(APPROVED_28)) {
      for (const name of fields) {
        expect(fieldOf(key, name).status, `${key}.${name}`).toBe('council_reviewed_editorial');
        expect(fieldOf(key, name).reviewRef, `${key}.${name}`).toBe(approval28.record);
      }
    }
    // A story published earlier still says what these fields were corrected from, among it a health claim.
    for (const item of approval28.replacesStory) {
      const [key, name] = item.split('.');
      expect(fieldOf(key, name).replacesStory, `${item}: a story must not take this text's place`).toBe(true);
    }
    expect(approval28.replacesStory).toHaveLength(4);
    // Nothing outside the list claims this approval.
    for (const card of festivalContentJson.festivals) {
      for (const [name, value] of Object.entries(card)) {
        if ((value as { reviewRef?: string } | null)?.reviewRef !== approval28.record) continue;
        expect(APPROVED_28[card.definitionKey] ?? [], `${card.definitionKey}.${name} claims the 28 December approval`).toContain(name);
      }
    }
  });
});
