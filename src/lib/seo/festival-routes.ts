// Which festival, city and tradition addresses are real. Used by the pages and by the middleware,
// so it must stay small: no database, calendar engine or React imports.
//
// The middleware answers for a made-up address itself. Until 2026-12-24 app/loading.tsx streamed every
// page, so a notFound() inside a page was sent with status 200, and on /festivals/<anything>/<city> the
// page used to render an indexable "<anything> 2026 in New Delhi" page instead.
import festivalRulesJson from '../../../packages/dharma-rules/src/festivals/rules.json';
import { EMBED_POPULAR_CITIES, type EmbedCityPreset } from '@/lib/embed/cities';
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO } from '@/lib/seo/festival-seo-pages';

/** The slugs of config/marketing.ts marketingTraditions, which imports icons; a test keeps the two equal. */
export const TRADITION_SLUGS = ['hindu', 'sikh', 'jain', 'buddhist'] as const;

interface RuleRecord {
  slug: string;
  display_name: string;
}

export function resolveFestivalName(slug: string): string | null {
  const rule = (festivalRulesJson as unknown as RuleRecord[]).find((r) => r.slug === slug);
  if (rule) return rule.display_name;
  return MAJOR_FESTIVAL_SLUGS_FOR_SEO.includes(slug) ? slug.replace(/-/g, ' ') : null;
}

/** Resolve only curated city presets; never silently substitute Ujjain. */
export function resolveFestivalSeoCity(value: string): EmbedCityPreset | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  const slug = decoded.trim().toLowerCase().replace(/\s+/g, '-');
  if (slug === 'delhi') return EMBED_POPULAR_CITIES['new-delhi'];
  return Object.prototype.hasOwnProperty.call(EMBED_POPULAR_CITIES, slug) ? EMBED_POPULAR_CITIES[slug] : null;
}

/** True for an address shaped like one of these pages that names something that does not exist. */
export function isUnknownPublicPath(pathname: string): boolean {
  const festival = pathname.match(/^\/festivals\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (festival) {
    const [, slug, city] = festival;
    return resolveFestivalName(slug) === null || (city !== undefined && resolveFestivalSeoCity(city) === null);
  }
  const tradition = pathname.match(/^\/traditions\/([^/]+)\/?$/);
  return tradition ? !(TRADITION_SLUGS as readonly string[]).includes(tradition[1]) : false;
}
