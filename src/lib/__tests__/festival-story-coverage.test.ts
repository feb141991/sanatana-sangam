import { describe, expect, it } from 'vitest';
import rules from '../../../packages/dharma-rules/src/festivals/rules.json';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';
import { FESTIVAL_STORIES, getFestivalStory } from '../festival-stories';
// Rules added 2026-12-15 from the books: no card and no story yet, and none may borrow another festival's.
import datedWithoutCard from '../../../packages/dharma-rules/src/festivals/dated-without-card.json';
// Carded 2026-12-21 with short sourced text. No story is written or reviewed for them; this list may only shrink.
import cardedWithoutStory from '../../../packages/dharma-rules/src/festivals/carded-without-story.json';

describe('festival story coverage and claim boundaries', () => {
  it('resolves launch-included stories and keeps source-pending narratives withheld', () => {
    // Radha Ashtami is calendar-visible while its narrative (the story) remains pending
    // source review. Keep that gate closed rather than invent story content. Its card carries
    // the short sourced text approved on 2026-12-15 (Narada Purana 1.117.41-44): that is the
    // significance, not a katha, so it does not open the story.
    const pendingStorySlugs = new Set(['radha-ashtami']);
    // Ahoi Ashtami has a reviewed card but no story: no katha was found in a text or approved
    // (docs/content-reviews/ahoi-ashtami-2026-12.md). It must not borrow another festival's story.
    const noStorySlugs = new Set(['ahoi-ashtami']);
    for (const slug of noStorySlugs) {
      expect(getFestivalStory(slug, 'Ahoi Ashtami')).toBeNull();
    }
    const missing = rules
      .filter((rule) => rule.launch_status === 'included')
      .filter((rule) => !pendingStorySlugs.has(rule.slug) && !noStorySlugs.has(rule.slug) && !(datedWithoutCard as string[]).includes(rule.slug) && !cardedWithoutStory.includes(rule.slug))
      .filter((rule) => !getFestivalStory(rule.slug, rule.display_name))
      .map((rule) => rule.slug);

    expect(missing).toEqual([]);
    for (const slug of pendingStorySlugs) {
      const content = festivalContent.festivals.find((entry) => entry.definitionKey === slug);
      expect(content?.significance.status, `${slug} card text is the sourced 2026-12-15 text`).toBe('council_reviewed_editorial');
      expect(content?.significance.reviewRef, `${slug} card text is the sourced 2026-12-15 text`).toBe('docs/content-reviews/card-approval-2026-12-15.md');
      expect(getFestivalStory(slug), `${slug} story remains withheld pending source review`).toBeNull();
    }
  });

  it('requires story citation structure without claiming that structure proves authenticity', () => {
    // Stories with no verse. Lohri's was withdrawn on 2026-12-22 (not in Gurbani as written), and the Ekadashi verses
    // the same day (not found in the chapter credited). This list may only shrink.
    expect(FESTIVAL_STORIES.filter((story) => !story.shloka).map((story) => story.slug)).toEqual([
      'Lohri', 'Vaikunta Ekadashi', 'Nirjala Ekadashi', 'Parivartini Ekadashi', 'Amalaki Ekadashi', 'Yogini Ekadashi',
      'Utpanna Ekadashi', 'Saphala Ekadashi', 'Pausha Putrada Ekadashi', 'Jaya Ekadashi', 'Vijaya Ekadashi',
      'Papmochani Ekadashi', 'Kamada Ekadashi', 'Varuthini Ekadashi', 'Mohini Ekadashi', 'Apara Ekadashi',
      'Kamika Ekadashi', 'Shravana Putrada Ekadashi', 'Aja Ekadashi', 'Indira Ekadashi', 'Papankusha Ekadashi',
      'Rama Ekadashi',
    ]);
    for (const story of FESTIVAL_STORIES) {
      if (!story.shloka) continue;
      expect(story.shloka.text.trim().length, story.slug).toBeGreaterThan(0);
      expect(story.shloka.translation.trim().length, story.slug).toBeGreaterThan(0);
      expect(story.shloka.source.trim().length, story.slug).toBeGreaterThan(0);
    }
  });

  // 2026-12-22: 22 Ekadashi stories printed a verse that is not in the chapter credited (story-credit check). A verse
  // may come back only with a passage somebody has read; add its story here in the same change.
  it('an Ekadashi story prints a verse only when it was found in the source named', () => {
    const credited = FESTIVAL_STORIES.filter((story) => story.slug.endsWith('Ekadashi') && story.shloka)
      .map((story) => `${story.slug}: ${story.shloka!.source}`)
      .sort();
    expect(credited).toEqual([
      // Read in the copy the card links to (docs/content-reviews/story-credit-check-2026-12-22.md, row 78).
      'Devshayani Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 64.15',
      'Devutthana Ekadashi: Śrī Veṅkaṭeśa Suprabhātam 2',
      'Ekadashi: Agni Purāṇa 187.2',
      'Shattila Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 42.21–22',
    ]);
  });
});
