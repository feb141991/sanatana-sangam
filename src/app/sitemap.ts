import { getAllJournalEssays } from "@/config/journal";
import {
  PANCHATANTRA_HUB_PATH,
  listPublicPanchatantraStories,
  panchatantraStoryUrl,
  publicPanchatantraUrlForKathaId,
} from "@/lib/panchatantra-public";
import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { VRAT_DATABASE } from "@/lib/vrat-data";
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from "@/lib/seo/festival-seo-pages";
import { EMBED_POPULAR_CITIES } from "@/lib/embed/cities";
import { STOTRAMS } from "@/lib/stotrams";
import { ALL_KATHAS, getCanonicalKathaId } from "@/lib/katha-library";
import { getPublishableFestivalSlugs } from "@/lib/festival-data";
import { SEED_PATHS } from "@/lib/pathshala-paths";
import { getSitemapVerseIds } from "@/lib/seo/verse-seo";
import {
  deduplicateSitemap,
  filterSitemapIndexableRoutes,
  readSitemapPages,
} from "@/lib/seo/sitemap-pages";

// Search indexing has one canonical production origin. Do not derive sitemap
// URLs from deployment environment variables, which may point at preview
// domains or a non-canonical hostname.
const BASE_URL = "https://www.shoonaya.com";
export const revalidate = 3600;

// lastModified is set only where a real date is known. A date invented at build
// time is the same on every URL and teaches search engines to ignore the field.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    // Core landing
    { url: `${BASE_URL}/`, changeFrequency: "weekly", priority: 1.0 },
    {
      url: `${BASE_URL}/what-is-shoonaya`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    { url: `${BASE_URL}/sitemap`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE_URL}/faq`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/help`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/features`, changeFrequency: "monthly", priority: 0.9 },
    {
      url: `${BASE_URL}/traditions`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    { url: `${BASE_URL}/community`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/journal`, changeFrequency: "weekly", priority: 0.9 },
    {
      url: `${BASE_URL}/early-access`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/features/sacred-calendar`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/features/japa`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/features/pathshala`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/features/mandali`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/features/tirtha`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/features/family-lineage`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/traditions/hindu`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/traditions/sikh`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/traditions/buddhist`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/traditions/jain`,
      changeFrequency: "monthly",
      priority: 0.8,
    },

    // High search-intent pages — daily content, should rank for panchang/rashiphala queries
    { url: `${BASE_URL}/panchang`, changeFrequency: "daily", priority: 1.0 },
    {
      url: `${BASE_URL}/panchang/today`,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/panchang/embed`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/kumbh-2027`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    { url: `${BASE_URL}/rashiphala`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/kundali`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/vrat`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${BASE_URL}/tirtha-map`, changeFrequency: "weekly", priority: 0.8 },

    // Content / learning
    { url: `${BASE_URL}/bhakti`, changeFrequency: "weekly", priority: 0.8 },
    {
      url: `${BASE_URL}/bhakti/aarti`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/bhakti/browse`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/bhakti/katha`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    { url: `${BASE_URL}/discover`, changeFrequency: "daily", priority: 0.7 },
    {
      url: `${BASE_URL}/play/gyan-chaupar`,
      changeFrequency: "monthly",
      priority: 0.7,
    },

    // Public / legal
    { url: `${BASE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE_URL}/guidelines`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${BASE_URL}/contact`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE_URL}/sources`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const vratRoutes: MetadataRoute.Sitemap = Object.keys(VRAT_DATABASE).map(
    (slug) => ({
      url: `${BASE_URL}/vrat/${slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    }),
  );

  const stotramRoutes: MetadataRoute.Sitemap = STOTRAMS.map((stotram) => ({
    url: `${BASE_URL}/bhakti/stotram/${stotram.id}`,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const kathaRoutes: MetadataRoute.Sitemap = ALL_KATHAS.flatMap((katha) => {
    const canonicalId = getCanonicalKathaId(katha.id);
    if (publicPanchatantraUrlForKathaId(canonicalId)) return [];
    return [
      {
        url: `${BASE_URL}/bhakti/katha/${canonicalId}`,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
    ];
  });

  const pathshalaRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/pathshala`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...SEED_PATHS.map((path) => ({
      url: `${BASE_URL}/pathshala/${path.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...getSitemapVerseIds().map((id) => ({
      url: `${BASE_URL}/pathshala/verse/${encodeURIComponent(id)}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];

  let discoverRoutes: MetadataRoute.Sitemap = [];
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseKey) {
      const client = createClient(supabaseUrl, supabaseKey);

      const discoverRows = await readSitemapPages((from, to) =>
        client
          .from("discover_content")
          .select("slug, created_at")
          .eq("published", true)
          .order("slug")
          .range(from, to)
          .abortSignal(AbortSignal.timeout(10_000)),
      );

      if (discoverRows) {
        discoverRoutes = discoverRows
          .filter((item) => item.slug)
          .map((item) => ({
            url: `${BASE_URL}/discover/${item.slug}`,
            ...(item.created_at
              ? { lastModified: new Date(item.created_at) }
              : {}),
            changeFrequency: "weekly",
            priority: 0.8,
          }));
      }

    }
  } catch (err) {
    console.warn(
      "Warning: could not fetch dynamic routes for build-time sitemap, falling back to static routes:",
      err,
    );
  }

  const rawEntries: MetadataRoute.Sitemap = [
    ...staticRoutes,
    ...pathshalaRoutes,
    ...vratRoutes,
    ...stotramRoutes,
    ...kathaRoutes,
    ...discoverRoutes,
    ...getPublishableFestivalSlugs().map((slug) => ({
      url: `${BASE_URL}/festival/${slug}`,
    })),
    { url: `${BASE_URL}/festivals`, changeFrequency: "weekly" as const, priority: 0.9 },
    ...MAJOR_FESTIVAL_SLUGS_FOR_SEO.map((slug) => ({
      url: `${BASE_URL}/festivals/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...Object.keys(EMBED_POPULAR_CITIES).map((cityId) => ({
      url: `${BASE_URL}/panchang/${cityId}`,
      changeFrequency: "daily" as const,
      priority: 0.85,
    })),
    ...MAJOR_FESTIVAL_SLUGS_FOR_SEO.flatMap((slug) =>
      TOP_DIASPORA_CITIES.map((city) => ({
        url: `${BASE_URL}/festivals/${slug}/${city}`,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }))
    ),
    ...getAllJournalEssays().map((essay) => ({
      url: `${BASE_URL}/journal/${essay.slug}`,
      ...(essay.publishedAt ? { lastModified: new Date(essay.publishedAt) } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${BASE_URL}${PANCHATANTRA_HUB_PATH}`, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${BASE_URL}${PANCHATANTRA_HUB_PATH}/embed`, changeFrequency: "weekly" as const, priority: 0.8 },
    ...listPublicPanchatantraStories().flatMap((story) => {
      const en = panchatantraStoryUrl(story.slug, "en");
      const hi = panchatantraStoryUrl(story.slug, "hi");
      const alternates = { languages: { en, hi } };
      return [
        { url: en, changeFrequency: "monthly" as const, priority: 0.7, alternates },
        { url: hi, changeFrequency: "monthly" as const, priority: 0.7, alternates },
      ];
    }),
  ];

  return filterSitemapIndexableRoutes(deduplicateSitemap(rawEntries));
}
