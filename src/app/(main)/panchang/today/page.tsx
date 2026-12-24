import type { Metadata } from 'next';
import { cache } from 'react';
import { calculatePanchang, REFERENCE_LOCATION_UJJAIN } from '@/lib/panchang';
import { BreadcrumbJsonLd, PanchangPageJsonLd } from '@/components/seo/JsonLd';
import PanchangDetail from './PanchangDetail';

// Public, SEO-indexed content -- no per-request auth/profile read here. The
// signed-in reader's saved location/tradition is applied client-side instead
// (useProfileLocation, in PanchangDetail), so this page can be ISR cached
// and served to anonymous readers and crawlers without a Supabase
// round-trip on every view.
export const revalidate = 86400;

// Memoised per-request: generateMetadata and the page share one calculation.
const getDefaultPanchang = cache(() => {
  return calculatePanchang(new Date(), REFERENCE_LOCATION_UJJAIN.lat, REFERENCE_LOCATION_UJJAIN.lon, REFERENCE_LOCATION_UJJAIN.tz);
});

export async function generateMetadata(): Promise<Metadata> {
  const panchang = getDefaultPanchang();
  // Keep the page title aligned with the Ujjain reference Panchang date.
  const dateStr = panchang.date;

  return {
    title: `Panchang for ${dateStr} — ${panchang.tithi}, ${panchang.nakshatra} | Shoonaya`,
    description: `Today's Panchang: Tithi ${panchang.tithi} (${panchang.paksha}), Nakshatra ${panchang.nakshatra}, Yoga ${panchang.yoga}. Sunrise ${panchang.sunrise}, Rahu Kaal ${panchang.rahuKaal}. Astronomy-backed calculation using Lahiri ayanamsha.`,
    openGraph: {
      title: `Daily Panchang — ${panchang.tithi} ${panchang.paksha}`,
      description: `Nakshatra: ${panchang.nakshatra} · Yoga: ${panchang.yoga} · Sunrise: ${panchang.sunrise}`,
      type: 'website',
      url: 'https://www.shoonaya.com/panchang/today',
    },
    alternates: {
      canonical: 'https://www.shoonaya.com/panchang/today',
    },
  };
}

export default async function PanchangDetailPage() {
  const panchang = getDefaultPanchang();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Panchang Hub', url: 'https://www.shoonaya.com/panchang' },
          { name: 'Today', url: 'https://www.shoonaya.com/panchang/today' },
        ]}
      />
      <PanchangPageJsonLd
        url="https://www.shoonaya.com/panchang/today"
        name={`Hindu Panchang for ${panchang.date}`}
        description="Daily Hindu almanac including tithi, nakshatra, yoga, karana, vara, muhurta and auspicious timings."
      />
      <PanchangDetail
        lat={REFERENCE_LOCATION_UJJAIN.lat}
        lon={REFERENCE_LOCATION_UJJAIN.lon}
        city="Ujjain"
        tradition="other"
        timezone={REFERENCE_LOCATION_UJJAIN.tz}
        isReference={true}
      />
    </>
  );
}
