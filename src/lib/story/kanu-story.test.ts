import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GITA_CHAPTERS } from '@/lib/pathshala-canonical';
import { getGitaStoryHref, getGitaStoryEpisodeHref, getGitaRecitationHref } from '@/lib/pathshala-links';
import { KANU_STORY_EPISODES, KANU_CHARACTER_STATES, getKanuStoryEpisode, getKanuStoryNeighbors } from './kanu-story';

describe('Kanu companion integration', () => {
  it('keeps stories on one public route and scripture on current Pathshala routes', () => {
    expect(getGitaStoryHref()).toBe('/gita-story');
    expect(getGitaStoryHref(true)).toBe('/gita-story');
    expect(getGitaStoryEpisodeHref('a/b')).toBe('/gita-story/a%2Fb');
    expect(getGitaRecitationHref('chapter-1')).toBe('/pathshala?tab=scripture&entryId=chapter-1');
    expect(getKanuStoryEpisode('does-not-exist')).toBeUndefined();
  });

  it('has unique, navigable episodes with nonempty scenes and real Gita chapter/verse references', () => {
    expect(KANU_STORY_EPISODES.length).toBeGreaterThan(0);
    expect(new Set(KANU_STORY_EPISODES.map((episode) => episode.id)).size).toBe(KANU_STORY_EPISODES.length);
    const states = new Set(KANU_CHARACTER_STATES.map((state) => state.id));
    for (const [index, episode] of KANU_STORY_EPISODES.entries()) {
      expect(episode.scenes.length).toBeGreaterThan(0);
      expect(episode.sourceLabel.en).toBeTruthy();
      expect(getKanuStoryNeighbors(episode.id)).toEqual({ previous: KANU_STORY_EPISODES[index - 1], next: KANU_STORY_EPISODES[index + 1] });
      for (const scene of episode.scenes) {
        expect(scene.narration.en).toBeTruthy();
        for (const state of scene.focusCharacterStateIds) expect(states.has(state), state).toBe(true);
        for (const anchor of scene.verseAnchors) {
          const chapter = GITA_CHAPTERS.find((item) => item.chapterNumber === anchor.chapterNumber);
          expect(chapter, anchor.label.en).toBeDefined();
          expect(anchor.verseNumber).toBeGreaterThan(0);
          expect(anchor.verseNumber).toBeLessThanOrEqual(chapter!.verseCount);
          expect(anchor.href).toMatch(/^\/pathshala\?/);
        }
      }
    }
  });

  it('preserves the current shell and avoids account-independent persisted reading history', () => {
    const shell = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(shell).not.toContain('DevCacheResetScript');
    const episode = readFileSync(resolve(process.cwd(), 'src/components/story/StoryEpisodeClient.tsx'), 'utf8');
    expect(episode).not.toMatch(/localStorage|sessionStorage/);
    const page = readFileSync(resolve(process.cwd(), 'src/app/gita-story/[episodeId]/page.tsx'), 'utf8');
    expect(page).toContain('key={episode.id}');
  });
});
