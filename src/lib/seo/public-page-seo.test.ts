import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { FaqClient } from '@/app/(marketing)/faq/FaqClient';
import { SitemapClient } from '@/app/(marketing)/sitemap/SitemapClient';
import { metadata as helpMetadata } from '@/app/(marketing)/help/page';
import { generateMetadata as festivalsMetadata } from '@/app/(marketing)/festivals/page';
import { metadata as guidelinesMetadata } from '@/app/guidelines/layout';
import { metadata as dataDeletionMetadata } from '@/app/data-deletion/page';
import { metadata as pricingMetadata } from '@/app/pricing/page';
import { metadata as whatIsShoonayaMetadata } from '@/app/what-is-shoonaya/page';
import { fitDocumentTitle, trimMetaDescription } from '@/lib/seo/geo-extractors';
import { publicPanchatantraUrlForKathaId, listPublicPanchatantraStories } from '@/lib/panchatantra-public';
import PanchangHub from '@/app/(main)/panchang/PanchangHub';
import { OrganizationJsonLd } from '@/components/seo/JsonLd';
import { marketingFeatures } from '@/config/marketing';

type Node = Record<string, unknown>;
const landingHtml = readFileSync(resolve(process.cwd(), 'public/landing.html'), 'utf8');

describe('site-wide structured data (on every page)', () => {
  const markup = renderToStaticMarkup(createElement(OrganizationJsonLd));
  const graph = (JSON.parse(markup.match(/>([\s\S]*)<\/script>/)![1]) as { '@graph': Node[] })['@graph'];

  it('carries no FAQ and no site search that does not exist', () => {
    expect(graph.length).toBeGreaterThan(2);
    expect(graph.map((node) => node['@type'])).not.toContain('FAQPage');
    expect(markup).not.toContain('SearchAction');
  });

  it('claims no App Store listing while there is none', () => {
    const app = graph.find((node) => node['@type'] === 'MobileApplication');
    expect(app?.operatingSystem).toBe('Android');
    expect(markup).not.toContain('apps.apple.com');
    expect(markup).toContain('play.google.com/store/apps/details?id=com.shoonaya.app');
  });
});

describe('homepage structured data', () => {
  const json = landingHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
  const graph = (JSON.parse(json) as { '@graph': Node[] })['@graph'];
  const visible = landingHtml.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&').replace(/&(?:#39|apos|rsquo);|’/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1');

  it('marks up only questions a visitor can read on the page', () => {
    const faq = graph.find((node) => node['@type'] === 'FAQPage') as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    expect(faq.mainEntity.length).toBeGreaterThan(0);
    for (const { name, acceptedAnswer } of faq.mainEntity) {
      expect(visible).toContain(` ${name} `);
      expect(visible).toContain(acceptedAnswer.text);
    }
  });

  it('claims no App Store listing while there is none', () => {
    expect(json).not.toContain('apps.apple.com');
  });
});

describe('FAQ page', () => {
  it('has every answer in the server HTML', () => {
    const html = renderToStaticMarkup(createElement(FaqClient));
    const questions = html.match(/aria-controls="faq-answer-[^"]+"/g) ?? [];
    const answers = html.match(/<div id="faq-answer-[^"]+"[^>]*><p[^>]*>[^<]{20,}/g) ?? [];
    expect(questions.length).toBeGreaterThan(10);
    expect(answers).toHaveLength(questions.length);
  });
});

describe('feature links', () => {
  const real = new Set(marketingFeatures.map((feature) => `/features/${feature.slug}`));

  it('sitemap.xml, the FAQ and the site map page link only to features that exist', async () => {
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    const html = renderToStaticMarkup(createElement(FaqClient)) + renderToStaticMarkup(createElement(SitemapClient));
    const links = [...paths, ...[...html.matchAll(/href="([^"#?]+)/g)].map((match) => match[1])]
      .filter((path) => path.startsWith('/features/'));
    expect(links.length).toBeGreaterThan(5);
    expect(links.filter((path) => !real.has(path))).toEqual([]);
  });
});

describe('sitemap.xml dates', () => {
  it('never gives a page the time the sitemap was built', async () => {
    const before = Date.now();
    const dated = (await sitemap()).filter((entry) => entry.lastModified);
    for (const { url, lastModified } of dated) {
      expect(new Date(lastModified!).getTime(), url).toBeLessThan(before);
    }
    expect(dated.length).toBeGreaterThan(0);
  });
});

describe('individual pages', () => {
  it('/help is canonical to itself', () => {
    expect(helpMetadata.alternates?.canonical).toBe('https://www.shoonaya.com/help');
  });

  it('/what-is-shoonaya keeps title <=60 chars and clarifies spiritual Panchang app in description', () => {
    expect(String(whatIsShoonayaMetadata.title).length).toBeLessThanOrEqual(60);
    expect(String(whatIsShoonayaMetadata.title)).toContain('Sacred Days & Panchang App');
    expect(String(whatIsShoonayaMetadata.description).length).toBeLessThanOrEqual(160);
  });

  it('fitDocumentTitle and trimMetaDescription stay within SERP snippet bounds cleanly', () => {
    expect(fitDocumentTitle('The Gullible Carpenter: Panchatantra Story')).toBe(
      'The Gullible Carpenter: Panchatantra Story | Shoonaya',
    );
    expect(fitDocumentTitle('The King and the Wise Minister: Panchatantra Story')).toBe(
      'The King and the Wise Minister: Panchatantra Story',
    );
    const trimmed = trimMetaDescription(
      'The Gullible Carpenter — Panchatantra story in English & Hindi with moral: A person determined to believe something can be talked out of truth.',
      95,
    );
    expect(trimmed.length).toBeLessThanOrEqual(95);
    expect(trimmed.endsWith('…')).toBe(true);
    expect(trimmed).not.toContain('determin…');
  });

  it('/festivals, /guidelines, and /data-deletion each declare their own self-canonical URL', async () => {
    expect((await festivalsMetadata()).alternates?.canonical).toBe('https://www.shoonaya.com/festivals');
    expect(guidelinesMetadata.alternates?.canonical).toBe('https://www.shoonaya.com/guidelines');
    expect(dataDeletionMetadata.alternates?.canonical).toBe('https://www.shoonaya.com/data-deletion');
  });

  it('retired /pricing shell is marked noindex so non-redirecting crawlers do not index it', () => {
    expect(pricingMetadata.robots).toEqual({ index: false, follow: true });
  });

  it('root layout does not force homepage canonical onto unrelated child routes', () => {
    const rootLayoutSource = readFileSync(resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(rootLayoutSource).not.toMatch(/alternates:\s*\{\s*canonical:\s*['"]https:\/\/www\.shoonaya\.com\/?['"]/);
  });

  it('next.config.js does not redirect /festivals away from its sitemap-listed hub page', async () => {
    const requireFromCwd = createRequire(import.meta.url);
    const nextConfig = requireFromCwd(resolve(process.cwd(), 'next.config.js')) as {
      redirects: () => Promise<Array<{ source: string; destination: string }>>;
    };
    const redirects = await nextConfig.redirects();
    expect(redirects.some((rule) => rule.source === '/festivals')).toBe(false);
  });

  it('consolidates overlapping Panchatantra katha routes to /stories/panchatantra/* and omits duplicates from sitemap', async () => {
    expect(publicPanchatantraUrlForKathaId('panchatantra-lion-and-bull')).toBe(
      'https://www.shoonaya.com/stories/panchatantra/lion-and-bull',
    );
    expect(publicPanchatantraUrlForKathaId('dhamma-kisa-gotami')).toBeNull();

    const paths = new Set((await sitemap()).map(({ url }) => new URL(url).pathname));
    for (const story of listPublicPanchatantraStories()) {
      expect(paths.has(`/stories/panchatantra/${story.slug}`)).toBe(true);
      expect(paths.has(`/bhakti/katha/${story.id}`)).toBe(false);
    }
  });

  it('/panchang has exactly one H1 in its source', () => {
    expect(PanchangHub).toBeTypeOf('function');
    const source = readFileSync(resolve(process.cwd(), 'src/app/(main)/panchang/PanchangHub.tsx'), 'utf8');
    expect(source.match(/<h1\b/g)).toHaveLength(1);
  });
});
