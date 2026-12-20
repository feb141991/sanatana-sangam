import { createServerSupabaseClient } from '@/lib/supabase-server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import VratClient from './VratClient';
import { lookupVratData } from '@/lib/vrat-data';
import { EMBED_POPULAR_CITIES } from '@/lib/embed/cities';
import { getRelatedWisdomForVrat } from '@/lib/seo/related-wisdom';
import type { Metadata } from 'next';
import { GeoArticleJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { extractVratGeo, fitDocumentTitle, trimMetaDescription } from '@/lib/seo/geo-extractors';

const VRAT_LOCAL_CITY_IDS = [
  'new-delhi',
  'mumbai',
  'bengaluru',
  'varanasi',
  'london',
  'new-york',
  'san-francisco',
  'toronto',
  'sydney',
  'singapore',
  'dubai',
  'kathmandu',
] as const;

interface Props {
  params: Promise<{ id: string }>;
}


export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const decodedId = decodeURIComponent(p.id);
  const vrat = lookupVratData(decodedId);
  
  if (!vrat) return { title: 'Vrat | Shoonaya' };

  const description = trimMetaDescription(
    `${vrat.tagline}. Learn its meaning, fasting rules, puja practice, parana guidance and mantra.`,
  );
  
  return {
    title: fitDocumentTitle(`${vrat.name}: Fasting Rules, Puja & Mantra`),
    description,
    openGraph: {
      title: `${vrat.name}: Meaning, Rules & Puja`,
      description,
      type: 'article',
      url: `https://www.shoonaya.com/vrat/${decodedId}`,
    },
    alternates: {
      canonical: `https://www.shoonaya.com/vrat/${decodedId}`
    }
  };
}

export default async function VratPage({ params }: Props) {
  const p = await params;
  const decodedId = decodeURIComponent(p.id);
  const vratData = lookupVratData(decodedId);
  const supabase = await createServerSupabaseClient();

  if (!vratData) {
    notFound();
  }

  const { data: { user } } = await supabase.auth.getUser();
  const profile = user
    ? (await supabase
        .from('profiles')
        .select('app_language, meaning_language, transliteration_language, show_transliteration, scripture_script')
        .eq('id', user.id)
        .single()).data
    : null;

  const geo = extractVratGeo(vratData);
  const canonicalUrl = `https://www.shoonaya.com/vrat/${decodedId}`;
  const relatedWisdom = getRelatedWisdomForVrat(decodedId);

  return (
    <>
      <GeoArticleJsonLd geo={geo} url={canonicalUrl} />
      <BreadcrumbJsonLd items={[
        { name: 'Home', url: 'https://www.shoonaya.com' },
        { name: 'Vrat', url: 'https://www.shoonaya.com/vrat' },
        { name: vratData.name, url: canonicalUrl }
      ]} />
      <VratClient
        vrat={vratData}
        originalSlug={decodedId}
        geo={geo}
        relatedWisdom={relatedWisdom}
        isAuthenticated={!!user}
        appLanguage={(profile as any)?.app_language ?? 'en'}
        meaningLanguage={(profile as any)?.meaning_language ?? 'en'}
        transliterationLanguage={(profile as any)?.transliteration_language ?? 'en'}
        showTransliteration={(profile as any)?.show_transliteration ?? true}
        scriptureScript={(profile as any)?.scripture_script ?? 'original'}
      />

      <section
        aria-label="Local Sunrise and Timing by City"
        className="mx-auto max-w-4xl px-4 pb-10 pt-4 border-t border-[#c5a059]/20"
      >
        <h2 className="font-serif text-base font-semibold text-[#c5a059]">
          Check Local Sunrise &amp; Parana Timing by City
        </h2>
        <p className="mt-1 text-xs text-[#f7f2ea]/70">
          Vrat observance and Parana windows follow local sunrise and prevailing tithi. View today&apos;s Panchang for your city:
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {VRAT_LOCAL_CITY_IDS.map((cityId) => {
            const city = EMBED_POPULAR_CITIES[cityId];
            if (!city) return null;
            return (
              <Link
                key={cityId}
                href={`/panchang/${cityId}`}
                className="rounded-lg border border-[#c5a059]/25 bg-[#16100a] px-3 py-1.5 text-xs text-[#f7f2ea]/85 hover:border-[#c5a059]"
              >
                {city.name}
              </Link>
            );
          })}
          <Link
            href="/festivals"
            className="rounded-lg border border-[#c5a059]/40 px-3 py-1.5 text-xs font-medium text-[#c5a059] hover:border-[#c5a059]"
          >
            All 61 Countries →
          </Link>
          {(decodedId === 'purnima' || decodedId === 'amavasya') && (
            <Link
              href="/journal/purnima-and-amavasya-dates-2027-lunar-calendar"
              className="rounded-lg border border-[#c5a059]/40 bg-[#c5a059]/10 px-3 py-1.5 text-xs font-medium text-[#c5a059] hover:border-[#c5a059]"
            >
              2027 Purnima &amp; Amavasya Dates →
            </Link>
          )}
          {decodedId.includes('ekadashi') && (
            <Link
              href="/journal/ekadashi-dates-2027-complete-calendar-and-parana"
              className="rounded-lg border border-[#c5a059]/40 bg-[#c5a059]/10 px-3 py-1.5 text-xs font-medium text-[#c5a059] hover:border-[#c5a059]"
            >
              2027 Ekadashi Calendar →
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
