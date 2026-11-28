import { redirect } from 'next/navigation';

export default async function LegacyStoryEpisode({ params }: { params: Promise<{ episodeId: string }> }) {
  const { episodeId } = await params;
  redirect(`/gita-story/${encodeURIComponent(episodeId)}`);
}
