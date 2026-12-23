import type { Metadata } from 'next';
import Link from 'next/link';
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from '@/lib/seo/festival-seo-pages';
import { getUpcomingFestivals } from '@/lib/seo/festival-city-facts';
import { resolveFestivalName, resolveFestivalSeoCity } from '@/lib/seo/festival-routes';
import { GUIDES_2027 } from '@/config/guides-2027';
import { Guide2027Links } from '@/components/marketing/Guide2027Links';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';

export const revalidate = 86400;

/** Each listed festival with its upcoming year; null when the published calendar cannot be read. */
async function loadUpcoming() {
  try {
    return await getUpcomingFestivals(MAJOR_FESTIVAL_SLUGS_FOR_SEO);
  } catch (error) {
    // Name no year and no date rather than a wrong one (AGENTS.md section 18).
    console.warn('Upcoming festival dates are unavailable for /festivals:', error);
    return null;
  }
}

/** "2027", or "2026–2027" while some of this year's festivals are still to come. */
function yearSpan(upcoming: Awaited<ReturnType<typeof loadUpcoming>>): string {
  if (!upcoming) return '';
  const years = [...new Set(Object.values(upcoming).map((festival) => festival.year))].sort();
  return years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : `${years[0]}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const span = yearSpan(await loadUpcoming());
  const years = span ? `${span} ` : '';
  const title = `Hindu & Dharmic Festivals ${years}by City: Timings & Muhurta | Shoonaya`;
  const description = `Upcoming ${years}festival dates, local sunrise rules, and puja windows across ${TOP_DIASPORA_CITIES.length} cities including London, New York, Toronto, Sydney, Delhi, and Mumbai.`;
  return {
    title,
    description,
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title: `Festivals ${years}by City | Shoonaya`,
      description,
      url: 'https://www.shoonaya.com/festivals',
      type: 'website',
    },
    alternates: {
      canonical: 'https://www.shoonaya.com/festivals',
    },
  };
}

const formatCivilDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));

export default async function FestivalsCityDirectoryPage() {
  const upcoming = await loadUpcoming();
  const span = yearSpan(upcoming);
  // Soonest first; festivals without a published date keep their order at the end.
  const festivalItems = MAJOR_FESTIVAL_SLUGS_FOR_SEO.map((slug) => ({
    slug,
    name: resolveFestivalName(slug) ?? slug.replace(/-/g, ' '),
    year: upcoming?.[slug]?.year,
    date: upcoming?.[slug]?.date ?? null,
  })).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));

  return (
    <div className="min-h-screen bg-[#0d0905] text-[#f7f2ea] px-4 pt-28 pb-10 max-w-5xl mx-auto">
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Festivals by City', url: 'https://www.shoonaya.com/festivals' },
        ]}
      />

      <header className="mb-8 border-b border-[#c5a059]/20 pb-6">
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#c5a059]">
          Festivals {span} by City: Local Timings &amp; Muhurta
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#f7f2ea]/80 max-w-3xl">
          Festival dates and puja windows depend on your local sunrise, sunset, and prevailing
          lunar tithi. Choose a festival below to view city-specific timings across{' '}
          {TOP_DIASPORA_CITIES.length} cities in India and abroad.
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
              {fest.name} {fest.year}
            </h2>
            {fest.date && (
              <p className="mt-1 text-sm text-[#f7f2ea]/80">{formatCivilDate(fest.date)} (Ujjain)</p>
            )}
            <p className="mt-1 text-xs text-[#c5a059]">
              View timings across {TOP_DIASPORA_CITIES.length} cities →
            </p>
          </Link>
        ))}
      </section>

      <div className="mb-10">
        <Guide2027Links guides={GUIDES_2027} />
      </div>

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
