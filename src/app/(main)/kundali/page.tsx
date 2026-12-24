import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import KundaliClient from './KundaliClient';
import { resolveObservanceLocation } from '@/lib/panchang';

// Public, SEO-indexed content -- no per-request auth/profile read here. The
// signed-in reader's saved location is applied client-side instead
// (useProfileLocation, in KundaliClient), so this page can be ISR cached
// and served to anonymous readers and crawlers without a Supabase
// round-trip on every view.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Free Vedic Kundali: Generate Birth Chart Online | Shoonaya',
  description: 'Generate a free Vedic Kundali birth chart online with Lagna, planetary placements, Shadbala strengths, Dasha periods and Sade Sati status.',
  alternates: {
    canonical: 'https://www.shoonaya.com/kundali',
  },
  openGraph: {
    title: 'Free Vedic Kundali: Generate Birth Chart Online',
    description: 'Create your Vedic birth chart with Lagna, planets, Dasha and Shadbala.',
    url: 'https://www.shoonaya.com/kundali',
    type: 'website',
  },
};

export default async function KundaliPage() {
  const resolved = resolveObservanceLocation();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Panchang', url: 'https://www.shoonaya.com/panchang' },
          { name: 'Kundali', url: 'https://www.shoonaya.com/kundali' },
        ]}
      />
      <KundaliClient
        lat={resolved.lat}
        lon={resolved.lon}
        city={resolved.label}
        timezone={resolved.tz}
        isReference={resolved.isReference}
      />
    </>
  );
}
