import { notFound, permanentRedirect } from 'next/navigation';
import { getCanonicalKathaId, getKathaById } from '@/lib/katha-library';
import { getRelatedWisdomForKatha } from '@/lib/seo/related-wisdom';
import KathaReaderClient from './KathaReaderClient';
import type { Metadata } from 'next';
import { GeoArticleJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';
import { extractKathaGeo, fitDocumentTitle, trimMetaDescription } from '@/lib/seo/geo-extractors';
import { publicPanchatantraUrlForKathaId } from '@/lib/panchatantra-public';

// Public, SEO-indexed content -- no per-request auth/profile read here. The
// signed-in reader's language preference is applied client-side instead
// (useReaderPreferences, in KathaReaderClient), so this page can be ISR
// cached and served to anonymous readers and crawlers without a Supabase
// round-trip on every view.
export const revalidate = 86400;

const KATHA_SEARCH_META: Readonly<Record<string, { title: string; description: string }>> = {
  'katha-sikh-mai-bhago': {
    title: 'Mai Bhago (Mata Bhag Kaur): Battle of Muktsar | Shoonaya',
    description:
      'Read the Sakhi of Mai Bhago (Mata Bhag Kaur), who rallied the 40 Majha Sikhs (Chali Mukte) back to Guru Gobind Singh Ji at the Battle of Muktsar.',
  },
};

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const canonicalId = getCanonicalKathaId(id);
  const katha = getKathaById(canonicalId);
  
  if (!katha) return { title: 'Katha | Shoonaya' };

  const customMeta = KATHA_SEARCH_META[canonicalId];
  const documentTitle = customMeta?.title ?? fitDocumentTitle(`${katha.title} — Story & Meaning`);
  const description = trimMetaDescription(
    customMeta?.description ??
      `${katha.preview} Read the complete story, meaning and spiritual significance.`,
  );
  
  const ogImageUrl = `https://www.shoonaya.com/api/og/wisdom?type=katha&id=${canonicalId}`;
  const canonicalUrl =
    publicPanchatantraUrlForKathaId(canonicalId) ??
    `https://www.shoonaya.com/bhakti/katha/${canonicalId}`;

  return {
    title: documentTitle,
    description,
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title: documentTitle,
      description,
      type: 'article',
      url: canonicalUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${katha.title} - Shoonaya`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: documentTitle,
      description,
      images: [ogImageUrl],
    },
    alternates: {
      canonical: canonicalUrl
    }
  };
}

export default async function KathaReaderPage({ params }: Props) {
  const { id } = await params;
  const canonicalId = getCanonicalKathaId(id);
  if (canonicalId !== id) {
    permanentRedirect(`/bhakti/katha/${canonicalId}`);
  }

  const katha = getKathaById(canonicalId);
  if (!katha) notFound();

  const geo = extractKathaGeo(katha);
  const canonicalUrl = `https://www.shoonaya.com/bhakti/katha/${canonicalId}`;
  const relatedWisdom = getRelatedWisdomForKatha(canonicalId);

  return (
    <>
      <GeoArticleJsonLd geo={geo} url={canonicalUrl} />
      <BreadcrumbJsonLd items={[
        { name: 'Home', url: 'https://www.shoonaya.com' },
        { name: 'Bhakti', url: 'https://www.shoonaya.com/bhakti' },
        { name: 'Katha', url: 'https://www.shoonaya.com/bhakti/katha' },
        { name: katha.title, url: canonicalUrl }
      ]} />
      <KathaReaderClient
        katha={katha}
        relatedWisdom={relatedWisdom}
        appLanguage="en"
        meaningLanguage="en"
        transliterationLanguage="en"
        showTransliteration={true}
      />
    </>
  );
}
