import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { calculatePanchang } from '@/lib/panchang';
import { lunarMonthLabel } from '@/lib/calendar/lunar-month-label';
import { EMBED_POPULAR_CITIES } from '@/lib/embed/cities';
import { resolveFestivalSeoCity, formatCityCoordinates } from '@/lib/seo/festival-city-facts';
import { extractPanchangGeo } from '@/lib/seo/geo-extractors';
import { GeoMicroSummary } from '@/components/seo/GeoMicroSummary';
import { BreadcrumbJsonLd, JsonLd, PanchangPageJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';

export const revalidate = 3600;

interface Props {
  params: Promise<{ city: string }>;
}

const getCityPanchang = cache((citySlug: string) => {
  const resolved = resolveFestivalSeoCity(citySlug);
  if (!resolved) return null;
  const now = new Date();
  const panchang = calculatePanchang(now, resolved.lat, resolved.lon, resolved.tz);
  // The month is solved for the same instant as the tithi. The engine's old month field is never shown (lunar-month-label).
  return { city: resolved, panchang, month: lunarMonthLabel(now)?.text ?? null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const data = getCityPanchang(city);
  if (!data) notFound();

  const { city: resolved, panchang } = data;
  const canonicalUrl = `https://www.shoonaya.com/panchang/${resolved.id}`;
  const title = `Panchang Today in ${resolved.name} (${panchang.date}) — ${panchang.tithi} | Shoonaya`;
  const description = `Aaj Ka Panchang & today's Hindu Panchang for ${resolved.name}: Tithi ${panchang.tithi} (${panchang.paksha}), Nakshatra ${panchang.nakshatra}, Sunrise ${panchang.sunrise}, Rahu Kaal ${panchang.rahuKaal}.`;

  return {
    title,
    description: description.slice(0, 160),
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title: `Panchang Today in ${resolved.name} — ${panchang.tithi}`,
      description: description.slice(0, 160),
      type: 'website',
      url: canonicalUrl,
    },
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default async function CityPanchangPage({ params }: Props) {
  const { city } = await params;
  const data = getCityPanchang(city);
  if (!data) notFound();

  const { city: resolved, panchang } = data;
  const canonicalUrl = `https://www.shoonaya.com/panchang/${resolved.id}`;
  const festivalCitySlug = resolved.id === 'new-delhi' ? 'delhi' : resolved.id;

  const geo = extractPanchangGeo({
    date: panchang.date,
    cityName: resolved.name,
    timezone: resolved.tz,
    tithiName: `${panchang.paksha} ${panchang.tithi}`,
    nakshatraName: panchang.nakshatra,
    yogaName: panchang.yoga,
    karanaName: panchang.karana,
    sunriseTime: panchang.sunrise,
    sunsetTime: panchang.sunset,
    rahuKaalTime: panchang.rahuKaal,
    brahmaMuhurtaTime: panchang.brahmaMuhurta,
  });

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: geo.qa.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  const rows: Array<[string, string]> = [
    ['Tithi', `${panchang.paksha} ${panchang.tithi} (until ${panchang.tithiUpto})`],
    ['Nakshatra', `${panchang.nakshatra} (until ${panchang.nakshatraUpto})`],
    ['Yoga', `${panchang.yoga} (until ${panchang.yogaUpto})`],
    ['Karana', `${panchang.karana} (until ${panchang.karanaUpto})`],
    ['Vara (Day)', panchang.vara],
    ['Lunar Month / Samvat', [data.month, `Vikram Samvat ${panchang.samvatYear}`].filter(Boolean).join(' · ')],
    ['Sunrise & Sunset', `${panchang.sunrise} / ${panchang.sunset}`],
    ['Brahma Muhurta', panchang.brahmaMuhurta],
    ['Abhijit Muhurat', panchang.abhijitMuhurat],
    ['Rahu Kaal', panchang.rahuKaal],
  ];

  const otherCities = Object.values(EMBED_POPULAR_CITIES).filter((c) => c.id !== resolved.id);

  return (
    <div className="min-h-screen bg-[#0d0905] text-[#f7f2ea] px-4 py-8 max-w-4xl mx-auto">
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Panchang', url: 'https://www.shoonaya.com/panchang' },
          { name: resolved.name, url: canonicalUrl },
        ]}
      />
      <PanchangPageJsonLd
        url={canonicalUrl}
        name={`Hindu Panchang for ${resolved.name} on ${panchang.date}`}
        description={`Astronomy-backed daily Panchang for ${resolved.name} (${resolved.tz}) using Lahiri ayanamsha.`}
        city={{
          name: resolved.name,
          lat: resolved.lat,
          lon: resolved.lon,
          country: resolved.country,
          nearbyAreas: resolved.nearbyAreas,
        }}
      />
      <JsonLd data={faqSchema} />

      <header className="mb-8 border-b border-[#c5a059]/20 pb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[#c5a059]">
          {resolved.region}, {resolved.country} · {formatCityCoordinates(resolved)} · {resolved.tz}
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-serif font-bold text-[#c5a059]">
          Panchang Today in {resolved.name} ({panchang.date})
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#f7f2ea]/85 leading-relaxed">
          Aaj Ka Panchang for {resolved.name} ({panchang.date}): the prevailing lunar day is{' '}
          <strong>
            {panchang.paksha} {panchang.tithi}
          </strong>{' '}
          with <strong>{panchang.nakshatra}</strong> Nakshatra, sunrise at{' '}
          <strong>{panchang.sunrise}</strong>, and Rahu Kaal from{' '}
          <strong>{panchang.rahuKaal}</strong>. All timings are computed for {resolved.name}{' '}
          coordinates using Lahiri ayanamsha.
        </p>
        {resolved.nearbyAreas && resolved.nearbyAreas.length > 0 && (
          <p className="mt-2 text-xs text-[#f7f2ea]/70">
            Also valid for nearby areas: {resolved.nearbyAreas.join(', ')} (within ~60 km of{' '}
            {resolved.name}; local sunrise and sunset shift by at most ~2–3 minutes).
          </p>
        )}
      </header>

      <section aria-label="Daily Panchang Timings" className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-[#c5a059]/25 bg-[#16100a] p-4"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#c5a059]/80">{label}</div>
            <div className="mt-1 text-sm font-semibold text-[#f7f2ea]">{value}</div>
          </div>
        ))}
      </section>

      <GeoMicroSummary geo={geo} />

      <section className="mt-8 rounded-2xl border border-[#c5a059]/20 bg-[#16100a] p-5">
        <h2 className="text-lg font-serif font-semibold text-[#c5a059]">
          Related Timings &amp; Festival Calendars for {resolved.name}
        </h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <Link href="/panchang" className="underline text-[#c5a059]">
            Full Panchang &amp; Kundali Hub
          </Link>
          <Link href="/vrat" className="underline text-[#c5a059]">
            Vrat &amp; Ekadashi Rules
          </Link>
          <Link href={`/festivals/diwali/${festivalCitySlug}`} className="underline text-[#c5a059]">
            Diwali in {resolved.name}
          </Link>
          <Link href={`/festivals/maha-shivaratri/${festivalCitySlug}`} className="underline text-[#c5a059]">
            Maha Shivaratri in {resolved.name}
          </Link>
          <Link href="/festivals" className="underline text-[#c5a059]">
            All City Festival Timings
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-serif font-semibold text-[#c5a059] mb-3">
          Panchang for Other Cities
        </h2>
        <div className="flex flex-wrap gap-2">
          {otherCities.map((other) => (
            <Link
              key={other.id}
              href={`/panchang/${other.id}`}
              className="rounded-lg border border-[#c5a059]/25 bg-[#16100a] px-3 py-1.5 text-xs text-[#f7f2ea]/85 hover:border-[#c5a059]"
            >
              {other.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
