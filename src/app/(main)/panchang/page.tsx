import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { calculatePanchang, REFERENCE_LOCATION_UJJAIN } from '@/lib/panchang';
import { EMBED_POPULAR_CITIES } from '@/lib/embed/cities';
import { BreadcrumbJsonLd, PanchangPageJsonLd } from '@/components/seo/JsonLd';
import PanchangHub from './PanchangHub';

// Panchang is fully static — no auth, no cookies, pure computation.
// ISR with 86400s caused ~509s TTFB on cache miss (cold ISR function spinup
// + astronomia cold-load). Using revalidate=0 + on-demand revalidation via
// the midnight cron avoids stale-while-revalidate gaps entirely.
// The /api/cron/panchang-revalidate route calls revalidatePath('/panchang')
// at midnight IST so the page is always warm for the day.
export const revalidate = 0;
export const preferredRegion = ['dub1'];

// Memoised per-request so generateMetadata and the page share one calculation.
const getPanchang = cache(() => {
  return calculatePanchang(new Date(), REFERENCE_LOCATION_UJJAIN.lat, REFERENCE_LOCATION_UJJAIN.lon, REFERENCE_LOCATION_UJJAIN.tz);
});

export async function generateMetadata(): Promise<Metadata> {
  const panchang = getPanchang();
  // Use the same reference-location date as the astronomical calculation.
  // Vercel runs in UTC, which can still be the previous civil day in Ujjain.
  const dateStr = panchang.date;

  return {
    title: `Panchang and Astrology Hub for ${dateStr} | Shoonaya`,
    description: `Today's Astrology Hub: Panchang Tithi ${panchang.tithi}, Nakshatra ${panchang.nakshatra}. Explore daily horoscopes (Rashiphala) and generate birth charts (Vedic Kundali).`,
    openGraph: {
      title: `Daily Panchang & Astrology — ${panchang.tithi}`,
      description: `Explore today's Panchang, daily horoscope, and generate birth charts. Sunrise: ${panchang.sunrise} · Tithi: ${panchang.tithi}`,
      type: 'website',
      url: 'https://www.shoonaya.com/panchang',
    },
    alternates: {
      canonical: 'https://www.shoonaya.com/panchang',
    },
  };
}

export default function PanchangHubPage() {
  const panchang = getPanchang();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Panchang Hub', url: 'https://www.shoonaya.com/panchang' },
        ]}
      />
      <PanchangPageJsonLd
        url="https://www.shoonaya.com/panchang"
        name={`Hindu Panchang and Astrology Hub for ${panchang.date}`}
        description="Daily Hindu almanac including tithi, nakshatra, daily horoscope, and online Vedic Kundali birth chart generation."
      />
      {/* userRashi and tradition are fetched client-side in PanchangHub
          so this page can be fully cached at the edge. */}
      <PanchangHub panchang={panchang as any} />

      <section
        aria-label="Daily Panchang by City"
        className="mx-auto max-w-5xl px-4 pb-12 pt-6 border-t border-[#c5a059]/20"
      >
        <h2 className="font-serif text-xl font-semibold text-[#c5a059]">
          Aaj Ka Panchang by City (61 Countries)
        </h2>
        <p className="mt-1 text-xs text-[#f7f2ea]/70">
          Select a city for local sunrise, sunset, Tithi, Nakshatra, Rahu Kaal, and Brahma Muhurta timings.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.values(EMBED_POPULAR_CITIES).map((city) => (
            <Link
              key={city.id}
              href={`/panchang/${city.id}`}
              className="rounded-lg border border-[#c5a059]/25 bg-[#16100a] px-3 py-1.5 text-xs text-[#f7f2ea]/85 hover:border-[#c5a059]"
            >
              {city.name}
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
