import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it, vi } from 'vitest';
import FestivalsPage, { generateMetadata as festivalsMetadata } from '@/app/(marketing)/festivals/page';
import FestivalHubPage, { generateMetadata as hubMetadata } from '@/app/(marketing)/festivals/[slug]/page';
import FestivalCityPage from '@/app/(marketing)/festivals/[slug]/[city]/page';
import KumbhPage from '@/app/(marketing)/kumbh-2027/page';
import { NotchNavbar } from '@/components/ui/notch-navbar';
import { TOP_DIASPORA_CITIES } from '@/lib/seo/festival-seo-pages';
import tailwindConfig from '../../../tailwind.config';

vi.mock('next/navigation', () => ({ usePathname: () => '/festivals', notFound: () => { throw new Error('not found'); } }));
vi.mock('@/lib/seo/festival-city-facts', async (load) => {
  const real = await load<typeof import('@/lib/seo/festival-city-facts')>();
  const upcoming = { year: 2027, date: '2027-10-29' };
  return {
    ...real,
    getUpcomingFestivals: async (slugs: readonly string[]) => Object.fromEntries(slugs.map((slug) => [slug, upcoming])),
    getFestivalCityFacts: async (_slug: string, city: string) => real.computeFestivalCityFacts(city, 2027, upcoming.date),
  };
});

const params = (value: Record<string, string>) => ({ params: Promise.resolve(value) }) as never;

/** Tailwind's spacing step is 4px. Only the unprefixed classes apply on the narrowest screen. */
function topSpace(classes: string): number {
  let padding = 0;
  let margin = 0;
  for (const name of classes.split(/\s+/)) {
    const match = name.match(/^(p|pt|py|m|mt|my)-(\d+(?:\.\d+)?)$/);
    if (!match) continue;
    const pixels = Number(match[2]) * 4;
    // A side class (pt-28) wins over the axis or all-round class it sits with, as in the stylesheet.
    const side = match[1].endsWith('t');
    if (match[1].startsWith('p')) padding = side ? pixels : padding || pixels;
    else margin = side ? pixels : margin || pixels;
  }
  return padding + margin;
}

/** How far below the top of the page its first words start, from the padding and margin around them. */
function firstTextOffset(markup: string): { offset: number; text: string } {
  const open: number[] = [];
  const tokens = markup.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').match(/<[^>]+>|[^<]+/g) ?? [];
  for (const token of tokens) {
    if (token.startsWith('</')) open.pop();
    else if (token.startsWith('<')) {
      if (/^<(?:br|img|input|meta|link|hr|source)\b|\/>$|^<!/.test(token)) continue;
      open.push(topSpace(token.match(/\sclass="([^"]*)"/)?.[1] ?? ''));
    } else if (token.trim()) return { offset: open.reduce((sum, space) => sum + space, 0), text: token.trim() };
  }
  throw new Error('The page has no text.');
}

async function render(page: ReactElement | Promise<ReactElement>) {
  return renderToStaticMarkup(await page);
}

const navMarkup = renderToStaticMarkup(createElement(NotchNavbar, { items: [], cta: { href: '/get', label: 'Get' } }));
const navClasses = navMarkup.match(/<header class="([^"]*)"/)![1].split(' ');
const NAV_HEIGHT = Number(navClasses.find((name) => /^h-\d+$/.test(name))!.slice(2)) * 4;

describe('a public page starts below the fixed navigation bar', () => {
  it('has a bar that is fixed over the page', () => {
    expect(navClasses).toContain('fixed');
    expect(NAV_HEIGHT).toBeGreaterThan(0);
  });

  it.each([
    ['/festivals', () => FestivalsPage()],
    ['/festivals/diwali', () => FestivalHubPage(params({ slug: 'diwali' }))],
    ['/festivals/diwali/london', () => FestivalCityPage(params({ slug: 'diwali', city: 'london' }))],
    ['/kumbh-2027', () => KumbhPage()],
  ])('%s', async (_path, page) => {
    const { offset, text } = firstTextOffset(await render(page()));
    expect(offset, `"${text}" starts ${offset}px down, under the ${NAV_HEIGHT}px bar`).toBeGreaterThanOrEqual(NAV_HEIGHT);
  });
});

describe('/festivals counts the cities it serves', () => {
  it('gives one number in the introduction, the cards and the search description', async () => {
    const visible = (await render(FestivalsPage())).replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ');
    const description = String((await festivalsMetadata()).description);

    for (const text of [visible, description]) {
      const counts = [...text.matchAll(/(\d+)\s+(?:[A-Za-z]+\s+(?:and\s+[A-Za-z]+\s+)?)?(?:cities|metros)\b/g)]
        .map((match) => Number(match[1]));
      expect(counts.length).toBeGreaterThan(0);
      expect([...new Set(counts)]).toEqual([TOP_DIASPORA_CITIES.length]);
    }
  });
});

describe('the fixed navigation bar', () => {
  // The menu is the same on light and dark pages, so it needs its own surface. A class in the
  // markup is not enough: Tailwind silently emits nothing for some forms, so compile it.
  it('has a background of its own in the built stylesheet', async () => {
    const bar = navMarkup.match(/<header [^>]*><div class="([^"]*)"/)![1];
    const { css } = await postcss([tailwindcss({ ...tailwindConfig, content: [{ raw: bar, extension: 'html' }] })])
      .process('@tailwind utilities;', { from: undefined });

    expect(css).toContain('background-color');
  });
});

describe('the festival pages promise only what a city page shows', () => {
  // A city page gives sunrise, sunset, tithi, nakshatra and lunar month. No muhurta or puja window.
  it.each([
    ['/festivals', () => FestivalsPage(), () => festivalsMetadata()],
    ['/festivals/diwali', () => FestivalHubPage(params({ slug: 'diwali' })), () => hubMetadata(params({ slug: 'diwali' }))],
  ])('%s', async (_path, page, metadata) => {
    const visible = (await render(page())).replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ');
    const { title, description, openGraph } = await metadata();

    for (const text of [visible, title, description, openGraph?.title, openGraph?.description]) {
      expect(String(text)).not.toMatch(/muh[uo]rt|(puja|pooja) (window|timing)/i);
    }
  });
});
