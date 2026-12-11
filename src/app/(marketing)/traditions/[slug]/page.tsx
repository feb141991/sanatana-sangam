import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Calendar, Check, FileText } from "lucide-react";
import { notFound } from "next/navigation";

import { MarketingPageHero } from "@/components/marketing/MarketingPageHero";
import { BreadcrumbJsonLd, JsonLd } from "@/components/seo/JsonLd";
import { OFFICIAL_STORE_LINKS } from "@/config/official-links";
import { findMarketingTradition, marketingTraditions } from "@/config/marketing";
import { getTraditionHubData } from "@/lib/seo/tradition-hub";

type TraditionPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return marketingTraditions.map((tradition) => ({ slug: tradition.slug }));
}

export async function generateMetadata({
  params,
}: TraditionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tradition = findMarketingTradition(slug);

  if (!tradition) return {};

  const canonicalUrl = `https://www.shoonaya.com/traditions/${tradition.slug}`;
  const title = `${tradition.name} Path: Scripture, Practice & Calendar | Shoonaya`;

  return {
    title,
    description: tradition.description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description: tradition.description,
      url: canonicalUrl,
      type: "website",
    },
  };
}

export default async function TraditionPage({ params }: TraditionPageProps) {
  const { slug } = await params;
  const hub = getTraditionHubData(slug);

  if (!hub) notFound();

  const { tradition, paths, essays, observances } = hub;
  const canonicalUrl = `https://www.shoonaya.com/traditions/${tradition.slug}`;
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${tradition.name} Path on Shoonaya`,
    description: tradition.description,
    url: canonicalUrl,
    publisher: {
      "@type": "Organization",
      "@id": "https://www.shoonaya.com/#organization",
      name: "Shoonaya",
    },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: [
        ...paths.slice(0, 12).map((path, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: path.title,
          url: `https://www.shoonaya.com/pathshala/${path.id}`,
        })),
        ...essays.slice(0, 12).map((essay, index) => ({
          "@type": "ListItem",
          position: paths.slice(0, 12).length + index + 1,
          name: essay.title,
          url: `https://www.shoonaya.com/journal/${essay.slug}`,
        })),
      ],
    },
  };

  return (
    <main>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://www.shoonaya.com" },
          { name: "Traditions", url: "https://www.shoonaya.com/traditions" },
          { name: `${tradition.name} Path`, url: canonicalUrl },
        ]}
      />
      <JsonLd data={collectionJsonLd} />

      <MarketingPageHero
        eyebrow={tradition.nativeName}
        title={`${tradition.name} path`}
        intro={tradition.description}
      />

      <section className="px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.65fr_1.35fr]">
          <div>
            <p className="font-display text-6xl text-[var(--brand-primary-strong)] sm:text-7xl">
              {tradition.nativeName}
            </p>
            <p className="mt-6 text-lg leading-8 text-[var(--text-muted-warm)]">
              {tradition.summary}
            </p>
          </div>
          <div className="rounded-[2.5rem] border border-[var(--card-border)] bg-[var(--card-bg)] p-8 sm:p-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--brand-primary-strong)]">
              Our product commitments
            </p>
            <ul className="mt-8 space-y-6">
              {tradition.commitments.map((commitment) => (
                <li key={commitment} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary-strong)]">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                  <span className="pt-1 text-lg leading-8 text-[var(--text-muted-warm)]">
                    {commitment}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {observances.length > 0 && (
        <section className="border-t border-[var(--card-border)] bg-[var(--surface-soft)] px-5 py-16 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--brand-primary-strong)]">
              <Calendar className="size-4" aria-hidden="true" />
              <span>Sacred Calendar & Observances</span>
            </div>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[var(--text-cream)]">
              {tradition.name} Observances & Guides
            </h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {observances.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 transition-colors hover:border-[var(--brand-primary)]/50"
                >
                  <h3 className="font-display text-lg font-semibold text-[var(--text-cream)] group-hover:text-[var(--brand-primary-strong)]">
                    {item.label}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted-warm)]">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {paths.length > 0 && (
        <section className="border-t border-[var(--card-border)] px-5 py-16 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--brand-primary-strong)]">
                  <BookOpen className="size-4" aria-hidden="true" />
                  <span>Pathshala Structured Study</span>
                </div>
                <h2 className="mt-2 font-display text-3xl font-semibold text-[var(--text-cream)]">
                  {tradition.name} Scripture Courses ({paths.length})
                </h2>
              </div>
              <Link
                href="/pathshala"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-strong)] hover:underline"
              >
                All Pathshala courses
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {paths.map((path) => (
                <Link
                  key={path.id}
                  href={`/pathshala/${path.id}`}
                  className="group rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 transition-colors hover:border-[var(--brand-primary)]/50"
                >
                  <h3 className="font-display text-lg font-semibold text-[var(--text-cream)] group-hover:text-[var(--brand-primary-strong)]">
                    {path.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted-warm)] line-clamp-2">
                    {path.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {essays.length > 0 && (
        <section className="border-t border-[var(--card-border)] bg-[var(--surface-soft)] px-5 py-16 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--brand-primary-strong)]">
                  <FileText className="size-4" aria-hidden="true" />
                  <span>The Sanctuary Journal</span>
                </div>
                <h2 className="mt-2 font-display text-3xl font-semibold text-[var(--text-cream)]">
                  {tradition.name} Essays & Source Guides ({essays.length})
                </h2>
              </div>
              <Link
                href="/journal"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary-strong)] hover:underline"
              >
                All journal essays
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {essays.slice(0, 12).map((essay) => (
                <Link
                  key={essay.slug}
                  href={`/journal/${essay.slug}`}
                  className="group rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 transition-colors hover:border-[var(--brand-primary)]/50"
                >
                  <h3 className="font-display text-lg font-semibold text-[var(--text-cream)] group-hover:text-[var(--brand-primary-strong)]">
                    {essay.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted-warm)] line-clamp-2">
                    {essay.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-[var(--card-border)] px-5 py-14 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link
            href="/traditions"
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--text-muted-warm)]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All traditions
          </Link>
          <a
            href={OFFICIAL_STORE_LINKS.googlePlay}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--brand-primary-strong)]"
          >
            Download on Google Play
            <ArrowRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    </main>
  );
}
