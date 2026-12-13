import { describe, expect, it, vi } from 'vitest';

// The pages import client components; only their metadata is under test.
vi.mock('@/components/story/StoryHome', () => ({ StoryHome: () => null }));
vi.mock('@/components/story/StoryEpisodeClient', () => ({ StoryEpisodeClient: () => null }));

import { metadata as homeMetadata } from '@/app/gita-story/page';
import { generateMetadata } from '@/app/gita-story/[episodeId]/page';
import { KANU_STORY_EPISODES } from '@/lib/story/kanu-story';

// The public Gita story pages were titled "Kanu Story App" and carried no
// canonical of their own (live check, 2026-12-09 and 2026-12-13).
describe('Gita story page metadata', () => {
  it('names Shoonaya and declares its own canonical on the story home', () => {
    expect(homeMetadata.title).toBe('Kanu: A Bhagavad Gita Story Journey | Shoonaya');
    expect(homeMetadata.alternates?.canonical).toBe('/gita-story');
  });

  it('gives every episode a Shoonaya title and a canonical at its own URL', async () => {
    expect(KANU_STORY_EPISODES.length).toBeGreaterThan(0);
    for (const episode of KANU_STORY_EPISODES) {
      const meta = await generateMetadata({ params: Promise.resolve({ episodeId: episode.id }) });
      expect(meta.title).toBe(`${episode.title.en} | Kanu Gita Story | Shoonaya`);
      expect(meta.alternates?.canonical).toBe(`/gita-story/${encodeURIComponent(episode.id)}`);
    }
  });

  it('never falls back to the old app name for an unknown episode', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ episodeId: 'no-such-episode' }) });
    expect(String(meta.title)).not.toMatch(/Story App/);
    expect(meta.alternates).toBeUndefined();
  });
});
