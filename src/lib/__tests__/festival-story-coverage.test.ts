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
    // Stories with no verse: none was found in a passage somebody has read (Lohri's was withdrawn on 2026-12-22, the
    // others on 2026-12-23, when the Ekadashi stories got verses from their own chapters). This list may only shrink.
    expect(FESTIVAL_STORIES.filter((story) => !story.shloka).map((story) => story.slug)).toEqual([
      'Lohri',
      'Sahibzade Shaheedi Diwas',
      'Paryushana Parva begins',
      'Jain New Year (Pratipada)',
      'Jain Diwali (Mahavira Nirvana)',
      'Kartik Purnima (Jain)',
      'Vaikunta Ekadashi',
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
      // Each was opened at the chapter and verse named (docs/content-reviews/story-credit-check-2026-12-22.md).
      'Aja Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 56.14',
      'Amalaki Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 45.3',
      'Apara Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 50.19–20',
      'Devshayani Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 64.15',
      'Devutthana Ekadashi: Śrī Veṅkaṭeśa Suprabhātam 2',
      'Ekadashi: Agni Purāṇa 187.2',
      'Indira Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 58.2',
      'Jaya Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 43.4',
      'Kamada Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 47.29',
      'Kamika Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 54.14',
      'Mohini Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 49.7',
      'Nirjala Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 51.61–62',
      'Papankusha Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 59.3',
      'Papmochani Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 46.40',
      'Parivartini Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 57.5 (the book calls this day Padma)',
      'Pausha Putrada Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 41.4',
      'Rama Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 60.53',
      'Saphala Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 40.48',
      'Shattila Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 42.21–22',
      'Shravana Putrada Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 55.32',
      'Utpanna Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 38.104',
      'Varuthini Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 48.2',
      'Vijaya Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 44.4',
      'Yogini Ekadashi: Padma Purāṇa, Uttara Khaṇḍa 52.4',
    ]);
  });
});
