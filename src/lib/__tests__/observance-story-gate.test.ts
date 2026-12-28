import { describe, expect, it, vi } from 'vitest';

import type { FestivalContent } from '@/lib/festival-data';
import { gatePublishedStory } from '@/lib/observance-story-gate';

let versions: unknown[] = [];
vi.mock('@/lib/supabase-admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ in: () => ({ eq: async () => ({ data: versions, error: null }) }) }) }),
  }),
}));

const version = (slug: string) => ({
  id: `story-${slug}`,
  version: 1,
  published_at: '2026-09-15T00:00:00Z',
  observance_definitions: { slug, display_name: slug, tradition: 'hindu' },
  observance_story_translations: ['en', 'hi', 'pa'].map((language) => ({
    language,
    teaser: `${language} teaser of ${slug}`,
    origin: `${language} story of ${slug}`,
    significance: `${language} story of ${slug}`,
    rituals: [`${language} practice of ${slug}`],
    verse: null,
    personal_practice: 'A practice.',
    review_status: 'approved',
  })),
  observance_story_source_links: [{ observance_content_sources: { id: 's', title: 'A source', source_url: 'https://example.test', source_tier: 1, approved: true } }],
  observance_artwork: [],
  observance_share_templates: [{ language: 'en', audience: 'neutral', cta: 'Share', title: 'T', message: 'M', review_status: 'approved' }],
});

describe('Home story cards follow the card editorial gate', () => {
  it('sends no story for an observance whose card text was approved over the story', async () => {
    const { getPublishedObservanceStoryCards } = await import('@/lib/observance-content');
    versions = ['aja-ekadashi', 'parivartini-ekadashi', 'ekadashi', 'dussehra'].map(version);
    const cards = await getPublishedObservanceStoryCards(
      versions.map((row: any) => ({ slug: row.observance_definitions.slug, civilDate: '2027-09-28' })) as any,
      'en',
      '2027-09-27',
    );

    expect(cards.map((card) => card.story.observanceSlug)).toEqual(['dussehra']);
    expect(cards[0].story.translation.rituals).toEqual(['en practice of dussehra']);
  });
});

const field = (value: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  value,
  status: 'reviewed_editorial',
  reviewRef: 'docs/review.md',
  sourceRefs: [],
  applicability: { universal: true },
  ...extra,
});

const card = (overrides: Record<string, unknown> = {}) => ({
  tagline: field({ en: 'Card tagline', hi: 'कार्ड पंक्ति' }),
  significance: field({ en: 'Card significance', hi: 'कार्ड महत्त्व' }),
  rituals: field({ en: ['Card practice'] }),
  ...overrides,
}) as unknown as FestivalContent;

const own = { teaser: 'Story teaser', origin: 'Story origin', significance: 'Story significance', rituals: ['Story practice'] };
const held = { status: 'withheld' };

describe('gatePublishedStory', () => {
  it('leaves a story with its own text alone, and one with no card', () => {
    expect(gatePublishedStory(card(), [own])).toEqual({ serve: true, rituals: true, verse: true });
    expect(gatePublishedStory(null, [own])).toEqual({ serve: true, rituals: true, verse: true });
  });

  it('stops a story that repeats a withheld tagline or significance, in any language, as significance or as origin', () => {
    const tagline = card({ tagline: field({ en: 'Card tagline' }, held) });
    const significance = card({ significance: field({ en: 'Card significance', hi: 'कार्ड महत्त्व' }, held) });
    expect(gatePublishedStory(tagline, [{ ...own, teaser: 'Card  tagline ' }])).toEqual({ serve: false });
    expect(gatePublishedStory(significance, [own, { significance: 'कार्ड महत्त्व' }])).toEqual({ serve: false });
    expect(gatePublishedStory(significance, [{ ...own, origin: 'Card significance' }])).toEqual({ serve: false });
  });

  it('stops a story when approved card text replaces it, and only when that text is approved', () => {
    for (const key of ['tagline', 'significance']) {
      const approved = card({ [key]: field({ en: 'New card text' }, { replacesStory: true }) });
      const unapproved = card({ [key]: field({ en: 'New card text' }, { replacesStory: true, ...held }) });
      expect(gatePublishedStory(approved, [own])).toEqual({ serve: false });
      expect(gatePublishedStory(unapproved, [own]).serve).toBe(true);
    }
  });

  it('keeps the card but drops a copy of withheld rituals or of a withheld verse', () => {
    const rituals = card({ rituals: field({ en: ['Card practice'] }, held) });
    expect(gatePublishedStory(rituals, [{ ...own, rituals: ['Story practice', 'Card practice'] }]))
      .toEqual({ serve: true, rituals: false, verse: true });

    const mantra = card({ mantra: { sanskrit: 'श्लोक', transliteration: 'shloka', translation: field({ en: 'Verse' }, held) } });
    expect(gatePublishedStory(mantra, [{ ...own, verse: { original: 'श्लोक' } }]))
      .toEqual({ serve: true, rituals: true, verse: false });
  });
});
