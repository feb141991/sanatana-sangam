/**
 * festival-content.test.ts
 *
 * Test suite for Festival Content Canonical Schema & 100% Rule Coverage
 */

import { describe, it, expect } from 'vitest';
import festivalContentJson from '../festival-content.json';
import rulesJson from '../rules.json';
import datedWithoutCard from '../dated-without-card.json';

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
  'padmini-ekadashi',
  'parama-ekadashi',
  'mokshada-ekadashi',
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

const reviewRefFor = (key: string) =>
  AHOI_REVIEWED_FIELDS[key]
    ? AHOI_REVIEW_REF
    : JAIN_PILOT_REVIEWED_FIELDS[key]
    ? JAIN_PILOT_REVIEW_REF
    : SIKH_GURPURAB_REVIEWED_FIELDS[key]
      ? SIKH_GURPURAB_REVIEW_REF
      : NON_HINDU_BATCH2_REVIEW_REF;

describe('Single-Day Festival Content — Sourced Provenance & Zero Fabrication', () => {
  const data = festivalContentJson;
  const rules = rulesJson;

  it('1. has content for every rule except the listed deferred candidates', () => {
    const contentSlugs = new Set(data.festivals.map(f => f.definitionKey));
    expect(data.festivals.length).toBe(126);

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
        [];
      // A field rewritten from sources drops its old Hindi draft and is marked hi: 'pending' (checked below).
      const expectHi = (fieldName: string) => !jainReviewed.includes(fieldName);

      expect(f.name?.value?.en, `Missing EN name for ${f.definitionKey}`).toBeDefined();
      if (expectHi('name')) expect(f.name?.value?.hi, `Missing HI name for ${f.definitionKey}`).toBeDefined();
      expect(f.tagline?.value?.en, `Missing EN tagline for ${f.definitionKey}`).toBeDefined();
      if (expectHi('tagline')) expect(f.tagline?.value?.hi, `Missing HI tagline for ${f.definitionKey}`).toBeDefined();

      expect(f.significance?.value?.en?.length, `Significance EN too short for ${f.definitionKey}`).toBeGreaterThan(20);
      if (expectHi('significance')) expect(f.significance?.value?.hi?.length, `Significance HI too short for ${f.definitionKey}`).toBeGreaterThan(20);

      expect(f.rituals?.value?.en?.length, `Expected at least 3 EN rituals for ${f.definitionKey}`).toBeGreaterThanOrEqual(3);
      if (expectHi('rituals')) expect(f.rituals?.value?.hi?.length, `Expected at least 3 HI rituals for ${f.definitionKey}`).toBeGreaterThanOrEqual(3);

      if (AHOI_REVIEWED_FIELDS[f.definitionKey]) {
        // No text or reviewer supplied these; they stay empty until one does.
        expect([f.dos.value.en, f.donts.value.en, f.pujaItems.value.en], `${f.definitionKey} lists`).toEqual([[], [], []]);
      } else {
        expect(f.dos?.value?.en?.length, `Expected dos for ${f.definitionKey}`).toBeGreaterThanOrEqual(1);
        expect(f.donts?.value?.en?.length, `Expected donts for ${f.definitionKey}`).toBeGreaterThanOrEqual(1);

        expect(f.pujaItems?.value?.en?.length, `Expected >= 3 pujaItems for ${f.definitionKey}`).toBeGreaterThanOrEqual(3);
      }

      const isEkadashi = f.definitionKey.includes('ekadashi');

      for (const [fieldName, field] of Object.entries({
        name: f.name,
        tagline: f.tagline,
        significance: f.significance,
        rituals: f.rituals,
        dos: f.dos,
        donts: f.donts,
        pujaItems: f.pujaItems,
      })) {
        if (isEkadashi) {
          expect(field.status, `${f.definitionKey}.${fieldName} should be council reviewed`).toBe('council_reviewed_editorial');
          expect(field.sourceRefs.length, `${f.definitionKey}.${fieldName} missing source refs`).toBeGreaterThan(0);
          expect(field.reviewRef, `${f.definitionKey}.${fieldName} missing reviewRef`).toBe('docs/content-reviews/ekadashi-series-2026-v1.md');
        } else if (jainReviewed.includes(fieldName)) {
          expect(field.status, `${f.definitionKey}.${fieldName} should be council reviewed`).toBe('council_reviewed_editorial');
          expect(field.sourceRefs.length, `${f.definitionKey}.${fieldName} missing source refs`).toBeGreaterThan(0);
          expect(field.reviewRef, `${f.definitionKey}.${fieldName} missing reviewRef`).toBe(reviewRefFor(f.definitionKey));
          expect(field.translationStatus?.hi, `${f.definitionKey}.${fieldName} must not show an unreviewed Hindi translation`).toBe('pending');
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
        expect(['gupt-navratri-ashadha-begins', 'ahoi-ashtami'], 'Only the teacher-guided Gupt Navratri card and Ahoi (no sourced mantra) may omit one').toContain(f.definitionKey);
        continue;
      }
      expect(f.mantra.sanskrit.length, `Mantra text too short for ${f.definitionKey}`).toBeGreaterThan(5);
      expect(f.mantra.transliteration.length, `Transliteration too short for ${f.definitionKey}`).toBeGreaterThan(5);
      expect(f.mantra.translation?.value?.en?.length, `Mantra EN translation too short for ${f.definitionKey}`).toBeGreaterThan(10);
      expect(f.mantra.translation?.value?.hi?.length, `Mantra HI translation too short for ${f.definitionKey}`).toBeGreaterThan(10);

      const isEkadashi = f.definitionKey.includes('ekadashi');
      if (isEkadashi) {
        expect(f.mantra.translation.status, `${f.definitionKey} mantra should be council reviewed`).toBe('council_reviewed_editorial');
        expect(f.mantra.translation.sourceRefs.length, `${f.definitionKey} mantra missing source refs`).toBeGreaterThan(0);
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
});
