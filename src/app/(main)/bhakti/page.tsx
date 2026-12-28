import type { Metadata } from 'next';
import { getStotramsByTradition, STOTRAMS } from '@/lib/stotrams';
import BhaktiClient from './BhaktiClient';

// Public, SEO-indexed content -- no per-request auth/profile/sadhana read
// here. The signed-in reader's tradition and today's practice counters are
// applied client-side instead (useBhaktiHubStats, in BhaktiClient), so
// anonymous readers and crawlers cost no Supabase round-trip.
//
// Rendered on every request, never cached: "Today's Stotram" is picked from
// the date below, and a cached copy would still show an earlier day's.
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Bhakti: Mantras, Stotrams, Kathas & Japa | Shoonaya',
  description: 'Explore Bhakti through mantras, stotrams with meanings, sacred kathas, Japa Mala, Naam Simran and devotional practice across Hindu, Sikh, Buddhist and Jain traditions.',
  alternates: {
    canonical: 'https://www.shoonaya.com/bhakti',
  },
  openGraph: {
    title: 'Bhakti: Mantras, Stotrams, Kathas & Japa',
    description: 'Sacred chants, devotional stories and daily Bhakti practice across Hindu, Sikh, Buddhist and Jain traditions.',
    url: 'https://www.shoonaya.com/bhakti',
    type: 'website',
  },
};

export default async function BhaktiPage() {
  const tradition = 'other';
  const japaStreak = 0;
  const sessionCountToday = 0;

  // Pick a daily stotram — rotate by day of year, filtered to tradition
  const traditionStotrams = getStotramsByTradition(tradition);
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  const dailyStotram = traditionStotrams[dayOfYear % traditionStotrams.length] ?? STOTRAMS[0];

  return (
    <BhaktiClient
      tradition={tradition}
      japaStreak={japaStreak}
      sessionCountToday={sessionCountToday}
      dailyStotramId={dailyStotram.id}
      dailyStotramTitle={dailyStotram.title}
      dailyStotramDeityEmoji={dailyStotram.deityEmoji}
    />
  );
}
