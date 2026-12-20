import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import festivalRulesJson from '../../../../../packages/dharma-rules/src/festivals/rules.json';
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from '@/lib/seo/festival-seo-pages';
import {
  getCachedPublishedFestivalDate,
  resolveFestivalSeoCity,
} from '@/lib/seo/festival-city-facts';
import { formatFestivalDate } from '@/lib/seo/festival-city-faq';
import { festivalCityAbout } from '@/lib/seo/festival-city-copy';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';
import { fitDocumentTitle, trimMetaDescription } from '@/lib/seo/geo-extractors';

export const revalidate = 86400;

interface RuleRecord {
  slug: string;
  display_name: string;
}

interface Props {
  params: Promise<{ slug: string }>;
}

function resolveFestivalName(slug: string): string | null {
  const rules = festivalRulesJson as unknown as RuleRecord[];
  const rule = rules.find((r) => r.slug === slug);
  if (rule) return rule.display_name;
  if (MAJOR_FESTIVAL_SLUGS_FOR_SEO.includes(slug)) {
    return slug.replace(/-/g, ' ');
  }
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const festName = resolveFestivalName(slug);
  if (!festName) notFound();

  const year = new Date().getFullYear();
  const title = fitDocumentTitle(`${festName} ${year} Dates & Timings by City`);
  const description = trimMetaDescription(
    `Compare ${festName} ${year} local sunrise, lunar month, and puja windows across London, New York, Toronto, Sydney, Delhi, Mumbai, and more.`,
    160,
  );
  const canonicalUrl = `https://www.shoonaya.com/festivals/${slug}`;

  return {
    title,
    description,
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
    },
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default async function FestivalCityHubPage({ params }: Props) {
  const { slug } = await params;
  const festName = resolveFestivalName(slug);
  if (!festName) notFound();

  const year = new Date().getFullYear();
  const canonicalUrl = `https://www.shoonaya.com/festivals/${slug}`;
  const publishedDate = await getCachedPublishedFestivalDate(slug, year);
  const formattedDate = publishedDate ? formatFestivalDate(publishedDate) : null;
  const about = festivalCityAbout(slug);

  return (
    <div className="min-h-screen bg-[#0d0905] text-[#f7f2ea] px-4 py-10 max-w-5xl mx-auto">
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Festivals', url: 'https://www.shoonaya.com/festivals' },
          { name: festName, url: canonicalUrl },
        ]}
      />

      <header className="mb-8 border-b border-[#c5a059]/20 pb-6">
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#c5a059]">
          {festName} {year} Timings by City
        </h1>
        {formattedDate && (
          <p className="mt-3 inline-flex items-center rounded-lg border border-[#c5a059]/35 bg-[#c5a059]/10 px-3 py-1.5 text-sm font-medium text-[#f7f2ea]">
            Published date (Ujjain reference): <strong className="ml-1.5 text-[#c5a059]">{formattedDate}</strong>
          </p>
        )}
        <p className="mt-3 text-sm sm:text-base text-[#f7f2ea]/80 max-w-3xl">
          Select your city below to view local sunrise, sunset, and astronomical tithi context for{' '}
          {festName} {year}
          {about ? (
            <>
              , or read the full{' '}
              <Link href={about.href} className="underline text-[#c5a059]">
                {festName} significance and practice guide
              </Link>
            </>
          ) : null}
          .
        </p>
      </header>

      <section aria-label="Cities" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TOP_DIASPORA_CITIES.map((citySlug) => {
          const resolved = resolveFestivalSeoCity(citySlug);
          return (
            <Link
              key={citySlug}
              href={`/festivals/${slug}/${citySlug}`}
              className="block rounded-xl border border-[#c5a059]/25 bg-[#16100a] p-4 hover:border-[#c5a059]/60 transition-colors"
            >
              <h2 className="font-serif text-base font-semibold text-[#f7f2ea]">
                {festName} in {resolved?.name ?? citySlug}
              </h2>
              <p className="mt-1 text-xs text-[#f7f2ea]/70">
                {resolved ? `${resolved.country} · ${resolved.tz}` : citySlug}
              </p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
