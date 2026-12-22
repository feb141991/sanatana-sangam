import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StoryEpisodeClient } from '@/components/story/StoryEpisodeClient';
import {
  getKanuStoryCharacterStates,
  getKanuStoryEpisode,
  getKanuStoryNeighbors,
} from '@/lib/story/kanu-story';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ episodeId: string }>;
}): Promise<Metadata> {
  const { episodeId } = await params;
  const episode = getKanuStoryEpisode(episodeId);

  if (!episode) {
    return { title: 'Kanu: A Bhagavad Gita Story Journey | Shoonaya' };
  }

  return {
    title: `${episode.title.en} | Kanu Gita Story | Shoonaya`,
    description: episode.summary.en,
    alternates: { canonical: `/gita-story/${encodeURIComponent(episode.id)}` },
  };
}

export default async function StandaloneGitaStoryEpisodePage({
  params,
}: {
  params: Promise<{ episodeId: string }>;
}) {
  const { episodeId } = await params;
  const episode = getKanuStoryEpisode(episodeId);

  if (!episode) {
    notFound();
  }

  const { previous, next } = getKanuStoryNeighbors(episodeId);
  const characterStates = getKanuStoryCharacterStates(
    Array.from(new Set(episode.scenes.flatMap((scene) => scene.focusCharacterStateIds))),
  );

  return (
    <StoryEpisodeClient
      key={episode.id}
      episode={episode}
      characterStates={characterStates}
      previousEpisode={previous}
      nextEpisode={next}
      standalone
    />
  );
}
