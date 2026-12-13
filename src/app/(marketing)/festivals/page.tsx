import type { Metadata } from 'next';
import Link from 'next/link';
import festivalRulesJson from '../../../../packages/dharma-rules/src/festivals/rules.json';
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from '@/lib/seo/festival-seo-pages';
import { resolveFestivalSeoCity } from '@/lib/seo/festival-city-facts';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';

interface RuleRecord {
  slug: string;
  display_name: string;
}

const year = new Date().getFullYear();

export const metadata: Metadata = {
  title: `Hindu & Dharmic Festivals ${year} by City: Timings & Muhurta | Shoonaya`,
  description: `Explore ${year} festival dates, local sunrise rules, and puja windows across 15 global cities including London, New York, Toronto, Sydney, Delhi, and Mumbai.`,
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    title: `Festivals ${year} by City | Shoonaya`,
    description: `Localised ${year} festival timings and muhurta across 15 global cities.`,
    url: 'https://www.shoonaya.com/festivals',
    type: 'website',
  },
  alternates: {
    canonical: 'https://www.shoonaya.com/festivals',
  },
};

export default function FestivalsCityDirectoryPage() {
  const rules = festivalRulesJson as unknown as RuleRecord[];
  const festivalItems = MAJOR_FESTIVAL_SLUGS_FOR_SEO.map((slug) => {
    const rule = rules.find((r) => r.slug === slug);
    return {
      slug,
      name: rule ? rule.display_name : slug.replace(/-/g, ' '),
    };
  });

  return (
    <div className="min-h-screen bg-[#0d0905] text-[#f7f2ea] px-4 py-10 max-w-5xl mx-auto">
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Festivals by City', url: 'https://www.shoonaya.com/festivals' },
        ]}
      />

      <header className="mb-8 border-b border-[#c5a059]/20 pb-6">
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#c5a059]">
          Festivals {year} by City: Local Timings &amp; Muhurta
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#f7f2ea]/80 max-w-3xl">
          Festival dates and puja windows depend on your local sunrise, sunset, and prevailing
          lunar tithi. Choose a festival below to view city-specific timings across 15 diaspora and
          Indian metros.
        </p>
      </header>

      <section aria-label="Major Festivals" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
        {festivalItems.map((fest) => (
          <Link
            key={fest.slug}
            href={`/festivals/${fest.slug}`}
            className="block rounded-xl border border-[#c5a059]/25 bg-[#16100a] p-4 hover:border-[#c5a059]/60 transition-colors"
          >
            <h2 className="font-serif text-base font-semibold text-[#f7f2ea]">
              {fest.name} {year}
            </h2>
            <p className="mt-1 text-xs text-[#c5a059]">
              View timings across {TOP_DIASPORA_CITIES.length} cities →
            </p>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[#c5a059]/20 bg-[#16100a] p-5">
        <h2 className="text-lg font-serif font-semibold text-[#c5a059] mb-3">
          Daily Panchang by City
        </h2>
        <div className="flex flex-wrap gap-2">
          {TOP_DIASPORA_CITIES.map((citySlug) => {
            const resolved = resolveFestivalSeoCity(citySlug);
            const panchangSlug = resolved?.id ?? citySlug;
            return (
              <Link
                key={citySlug}
                href={`/panchang/${panchangSlug}`}
                className="rounded-lg border border-[#c5a059]/25 px-3 py-1.5 text-xs text-[#f7f2ea]/85 hover:border-[#c5a059]"
              >
                {resolved?.name ?? citySlug}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
