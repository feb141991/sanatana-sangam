import type { Metadata } from "next";
import Link from "next/link";
import { Clock } from "lucide-react";

import { AppStoreBadges } from "@/components/marketing/AppStoreBadges";
import { MarketingPageHero } from "@/components/marketing/MarketingPageHero";
import {
  PANCHATANTRA_HUB_PATH,
  RETELLING_NOTICE,
  SITE_ORIGIN,
  listPublicPanchatantraStories,
  panchatantraStoryPath,
} from "@/lib/panchatantra-public";

const HUB_URL = `${SITE_ORIGIN}${PANCHATANTRA_HUB_PATH}`;
const TITLE = "Panchatantra Stories in English and Hindi | Shoonaya";
const DESCRIPTION =
  "Classic Panchatantra fables retold in English and Hindi, each with its moral. पंचतंत्र की कहानियाँ हिंदी और अंग्रेज़ी में।";

const FIVE_TANTRAS = [
  {
    name: "1. Mitrabheda (The Separation of Friends)",
    focus: "Discernment, court intrigue, and how trust breaks when counsel is misused.",
  },
  {
    name: "2. Mitralabha (The Gaining of Friends)",
    focus: "Cooperation, alliance-building, and loyalty across unlikely companions.",
  },
  {
    name: "3. Kakolukiyam (Of Crows and Owls)",
    focus: "Strategy, counsel, war and peace, and judging an opponent cleanly.",
  },
  {
    name: "4. Labdhapranasa (Loss of Gains)",
    focus: "Presence of mind versus foolishness, pride, or carelessness after success.",
  },
  {
    name: "5. Aparikshitakarakam (Ill-Considered Action)",
    focus: "Why acting in haste or anger without checking facts brings deep regret.",
  },
] as const;

const PANCHATANTRA_FAQS = [
  {
    question: "What are the five books (Tantras) of the Panchatantra?",
    answer:
      "The Panchatantra is organized into five books: Mitrabheda (The Separation of Friends), Mitralabha (The Gaining of Friends), Kakolukiyam (Of Crows and Owls), Labdhapranasa (Loss of Gains), and Aparikshitakarakam (Ill-Considered Action).",
  },
  {
    question: "Who composed the Panchatantra stories?",
    answer:
      "Traditional Sanskrit accounts attribute the Panchatantra to Pandit Vishnu Sharma, who arranged the animal fables to teach practical wisdom (niti), ethics, and statecraft through memorable stories.",
  },
  {
    question: "Are Shoonaya's Panchatantra stories available in English and Hindi?",
    answer:
      "Yes. Each illustrated story on Shoonaya is retold in both English and Hindi with a clear moral, alongside a broader collection of classic Panchatantra fables in the Bhakti Katha library and Android app.",
  },
] as const;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: HUB_URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: HUB_URL, type: "website" },
};

export default function PanchatantraHubPage() {
  const stories = listPublicPanchatantraStories();

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Panchatantra Stories",
      description: DESCRIPTION,
      url: HUB_URL,
      inLanguage: ["en", "hi"],
      publisher: { "@type": "Organization", name: "Shoonaya", url: SITE_ORIGIN },
      hasPart: stories.map((story) => ({
        "@type": "Article",
        headline: story.title,
        url: `${SITE_ORIGIN}${panchatantraStoryPath(story.slug, "en")}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: PANCHATANTRA_FAQS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];

  return (
    <main className="w-full overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <MarketingPageHero
        eyebrow="Panchatantra stories"
        title="Panchatantra stories, retold."
        intro="Classic animal fables, each with its moral, in English and Hindi. पंचतंत्र की कहानियाँ, हर कथा के साथ उसकी सीख।"
      />

      <section className="px-6 py-14 sm:px-10 lg:px-14 xl:px-20 lg:py-20">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center">
            <div className="max-w-3xl">
              <h2 className="font-display text-2xl font-semibold text-[var(--text-cream)]">What is the Panchatantra?</h2>
              <p className="mt-4 text-lg leading-8 text-[var(--text-muted-warm)] [text-wrap:pretty]">
                The Panchatantra is an ancient collection of Sanskrit animal fables in five books, traditionally attributed
                to Vishnu Sharma. Each tale teaches a lesson about wisdom, friendship, trust or foolishness, which is why it
                has been told to children and kings alike for centuries.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-dim)]">{RETELLING_NOTICE.en}</p>
            </div>

            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)] p-6">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary-strong)]">
                  For Schools, Homeschoolers & Educational Blogs
                </span>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-[var(--text-cream)]">
                  Embed a free daily rotating Panchatantra story widget on your website with 1 line of HTML.
                </p>
              </div>
              <Link
                href="/stories/panchatantra/embed"
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--brand-primary-strong)] px-5 text-xs font-semibold text-[var(--text-cream)] hover:opacity-90 transition-opacity"
              >
                Get Free Embed Code →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 pb-20 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto max-w-[1440px]">
          <ul className="grid gap-6 md:grid-cols-2">
            {stories.map((story) => (
              <li
                key={story.id}
                className="flex flex-col justify-between rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 sm:p-8"
              >
                <div className="flex items-start gap-4">
                  <span aria-hidden="true" className="text-3xl leading-none">
                    {story.portrait}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display text-xl font-semibold leading-snug text-[var(--text-cream)]">
                      {story.title}
                    </h3>
                    <p lang="hi" className="mt-1 text-base leading-7 text-[var(--text-muted-warm)]">
                      {story.titleHi}
                    </p>
                    <p className="mt-3 text-base leading-7 text-[var(--text-muted-warm)]">{story.moral}</p>
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-[var(--text-dim)]">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {story.durationMin} min read
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link
                        href={panchatantraStoryPath(story.slug, "en")}
                        className="inline-flex min-h-11 items-center rounded-full border border-[var(--card-border)] px-5 text-sm font-semibold text-[var(--text-cream)] transition-colors hover:border-[var(--brand-primary-strong)]"
                      >
                        Read in English
                      </Link>
                      <Link
                        href={panchatantraStoryPath(story.slug, "hi")}
                        hrefLang="hi"
                        lang="hi"
                        className="inline-flex min-h-11 items-center rounded-full border border-[var(--card-border)] px-5 text-sm font-semibold text-[var(--text-cream)] transition-colors hover:border-[var(--brand-primary-strong)]"
                      >
                        हिंदी में पढ़ें
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-14 rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-cream)]">
              The Five Tantras (Books) of the Panchatantra
            </h2>
            <p className="mt-2 max-w-3xl text-base leading-7 text-[var(--text-muted-warm)]">
              Traditional Sanskrit editions arrange the Panchatantra into five books of practical wisdom (niti), friendship, counsel, and discernment:
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FIVE_TANTRAS.map((tantra) => (
                <div
                  key={tantra.name}
                  className="rounded-2xl border border-[var(--card-border)] bg-[var(--surface-soft)] p-5"
                >
                  <h3 className="font-display text-base font-semibold text-[var(--text-cream)]">
                    {tantra.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted-warm)]">
                    {tantra.focus}
                  </p>
                </div>
              ))}
              <div className="flex flex-col justify-between rounded-2xl border border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)] p-5">
                <div>
                  <h3 className="font-display text-base font-semibold text-[var(--text-cream)]">
                    Classic Fables in Bhakti Katha
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted-warm)]">
                    Browse more Panchatantra classics such as The Monkey and the Crocodile, The Lion and the Rabbit, and The Blue Jackal in the Katha library.
                  </p>
                </div>
                <Link
                  href="/bhakti/katha?view=panchatantra"
                  className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--brand-primary-strong)] hover:underline"
                >
                  Browse Full Panchatantra Library →
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-cream)]">
              Frequently Asked Questions
            </h2>
            <dl className="mt-6 space-y-6">
              {PANCHATANTRA_FAQS.map((item) => (
                <div key={item.question} className="border-b border-[var(--card-border)]/60 pb-5 last:border-b-0 last:pb-0">
                  <dt className="font-display text-lg font-semibold text-[var(--text-cream)]">
                    {item.question}
                  </dt>
                  <dd className="mt-2 text-base leading-7 text-[var(--text-muted-warm)]">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--card-border)] bg-[var(--surface-soft)] p-6 sm:p-8">
            <p className="flex-1 text-base leading-7 text-[var(--text-muted-warm)]">
              More Panchatantra stories are in the Shoonaya Android app. iOS coming soon.
            </p>
            <AppStoreBadges size="sm" />
          </div>
        </div>
      </section>
    </main>
  );
}
