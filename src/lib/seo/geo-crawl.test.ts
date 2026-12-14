import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import robots, { AI_CRAWLER_USER_AGENTS, AI_TRAINING_USER_AGENTS } from '@/app/robots';
import type { FestivalContent } from '@/lib/festival-data';
import { extractFestivalGeo, extractVratGeo, extractJournalGeo } from './geo-extractors';
import { buildLlmsFull } from './llms-full';

const reviewedText = (value: string) => ({
  value: { en: value },
  status: 'reviewed_editorial' as const,
  sourceRefs: [],
  applicability: { universal: true },
  reviewRef: 'review:test',
});

const reviewedList = (value: string[]) => ({
  value: { en: value },
  status: 'reviewed_editorial' as const,
  sourceRefs: [],
  applicability: { universal: true },
  reviewRef: 'review:test',
});

describe('AI crawler discovery', () => {
  it('allows search/assistant crawlers with private-path exclusions and blocks bulk AI training scrapers', () => {
    const rules = robots().rules;
    const aiRule = Array.isArray(rules) ? rules[1] : undefined;
    const trainRule = Array.isArray(rules) ? rules[2] : undefined;

    expect(aiRule?.userAgent).toEqual([...AI_CRAWLER_USER_AGENTS]);
    expect(aiRule?.allow).toBe('/');
    expect(aiRule?.disallow).toEqual(['/api/', '/admin/']);

    expect(trainRule?.userAgent).toEqual([...AI_TRAINING_USER_AGENTS]);
    expect(trainRule?.disallow).toBe('/');
  });

  it('serves the same crawler policy from the middleware robots.txt as from robots.ts', () => {
    // The live /robots.txt is written by src/middleware.ts; robots.ts is the declared policy. Keep them equal.
    const middleware = readFileSync('src/middleware.ts', 'utf8');
    const ruleFor = (agent: string) => {
      const match = new RegExp(`"User-agent: ${agent}",\\s*"(Allow|Disallow): /"`).exec(middleware);
      return match?.[1];
    };
    expect(AI_CRAWLER_USER_AGENTS.filter((agent) => ruleFor(agent) !== 'Allow')).toEqual([]);
    expect(AI_TRAINING_USER_AGENTS.filter((agent) => ruleFor(agent) !== 'Disallow')).toEqual([]);
    // Founder decision 2026-12-15: Gemini may ground answers on public pages.
    expect(AI_CRAWLER_USER_AGENTS).toContain('Google-Extended');
  });

  it('keeps the committed full corpus in sync with canonical public content', () => {
    const indexContent = readFileSync('public/llms.txt', 'utf8');
    const committedFullContent = readFileSync('public/llms-full.txt', 'utf8');

    expect(committedFullContent).toBe(buildLlmsFull(indexContent));
    expect(committedFullContent).not.toContain('pending_source');
  });

  it('builds Article and FAQ-ready facts only from publishable festival copy', () => {
    const festival = {
      definitionKey: 'reviewed-festival',
      emoji: '🪔',
      tradition: 'hindu',
      name: reviewedText('Reviewed Festival'),
      tagline: reviewedText('A reviewed public guide'),
      significance: reviewedText('Reviewed significance.'),
      rituals: reviewedList(['Reviewed ritual.']),
      dos: reviewedList(['Reviewed recommendation.']),
      donts: reviewedList(['Reviewed caution.']),
      pujaItems: reviewedList(['Reviewed item']),
    } satisfies FestivalContent;

    const geo = extractFestivalGeo(festival);

    expect(geo.canonicalUrl).toBe('https://www.shoonaya.com/festival/reviewed-festival');
    expect(geo.qa).toEqual(expect.arrayContaining([
      expect.objectContaining({ question: 'What is the significance of Reviewed Festival?' }),
      expect.objectContaining({ question: 'How is Reviewed Festival observed?' }),
    ]));
  });

  it('extracts tradition-aware fasting rules and Parana guidance for observances', () => {
    const nirjalaVrat = {
      id: 'nirjala-ekadashi',
      name: 'Nirjala Ekadashi',
      tagline: 'The most austere Ekadashi',
      emoji: '💧',
      mantra: 'Om Namo Bhagavate Vasudevaya',
      significance: 'Equal to observing all twenty-four Ekadashis.',
      practice: 'Waterless fasting for 24 hours.',
      fastingType: 'nirjala' as const,
      breakFastTime: 'Next day during Parana window after sunrise.',
      dos: ['Chant Om Namo Bhagavate Vasudevaya'],
      donts: ['Do not consume water or food'],
    };

    const geo = extractVratGeo(nirjalaVrat);
    const fastingQA = geo.qa.find((q: { question: string }) => q.question.includes('fasting rule'));

    expect(fastingQA).toBeDefined();
    expect(fastingQA?.answer).toContain('complete waterless fasting (Nirjala)');
    expect(geo.provenance).toBe('Sanatan Dharma (Vedic Tradition)');
  });

  it('extracts structured citations and practice guidance from journal essays', () => {
    const sampleEssay = {
      slug: 'sacred-time',
      title: 'Sacred Time and Circadian Alignment',
      subtitle: 'How ancient timekeeping aligns with human chronobiology',
      tradition: 'Sanatan Dharma',
      traditionColor: 'text-amber-500',
      readTime: '6 min read',
      author: 'Dr. Shastri',
      authorRole: 'Vedic Astrometry Researcher',
      authorBio: 'Researcher in chronobiology.',
      publishedDate: 'November 2026',
      emblem: '/relics/shankha-conch.png',
      excerpt: 'Exploring circadian rhythm and Brahma Muhurta.',
      keyTakeaways: ['Wake during Brahma Muhurta', 'Align with solar dawn'],
      sections: [{ heading: 'Circadian Phase', paragraphs: ['The pre-dawn window has lowest ambient noise.'] }],
      practiceGuidance: { title: 'Dawn Routine', steps: ['Wake 48 mins before sunrise', 'Drink warm water'] },
      citations: [{ reference: 'Surya Siddhanta 1.12', text: 'On divisions of solar time' }],
      relatedSlugs: [],
      publicationStatus: 'published' as const,
    };

    const geo = extractJournalGeo(sampleEssay);

    expect(geo.canonicalUrl).toBe('https://www.shoonaya.com/journal/sacred-time');
    expect(geo.qa.length).toBeGreaterThanOrEqual(3);
    expect(geo.provenance).toContain('Surya Siddhanta 1.12');
  });
});

describe('verified Native app associations', () => {
  it('associates the canonical web domain with the production iOS app', () => {
    const association = JSON.parse(
      readFileSync('public/.well-known/apple-app-site-association', 'utf8'),
    ) as { applinks: { details: Array<{ appIDs: string[]; components: Array<{ '/': string }> }> } };
    const detail = association.applinks.details[0];

    expect(detail.appIDs).toContain('3K78ST7PG3.com.shoonaya.app');
    expect(detail.components.map(component => component['/'])).toEqual(expect.arrayContaining([
      '/panchang',
      '/vrat/*',
      '/festival/*',
      '/bhakti/*',
      '/pathshala/*',
    ]));
  });

  it('associates the canonical web domain with the EAS-signed Android app', () => {
    const statements = JSON.parse(
      readFileSync('public/.well-known/assetlinks.json', 'utf8'),
    ) as Array<{ relation: string[]; target: { package_name: string; sha256_cert_fingerprints: string[] } }>;

    expect(statements[0].target.package_name).toBe('com.shoonaya.app');
    expect(statements[0].relation).toContain('delegate_permission/common.handle_all_urls');
    expect(statements[0].relation).toContain('delegate_permission/common.get_login_creds');
    expect(statements[0].target.sha256_cert_fingerprints).toContain(
      '44:C4:9E:E8:73:BD:B1:94:EB:53:62:64:90:82:D9:D9:B0:03:9B:FE:74:CD:BD:FC:6D:34:97:93:EE:31:B8:9A',
    );
    expect(statements[0].target.sha256_cert_fingerprints).toContain(
      'DE:25:49:CC:03:06:52:E9:9E:94:C3:7F:8F:73:82:A3:CF:FA:10:B9:32:76:C0:0D:A7:E6:A4:88:D4:5E:44:13',
    );
  });
});
