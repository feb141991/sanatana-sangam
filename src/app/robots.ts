import type { MetadataRoute } from 'next';

/**
 * Search & user-initiated assistant agents permitted on public content
 * (`search=yes` / user-requested lookup).
 */
export const AI_CRAWLER_USER_AGENTS = [
  'Googlebot',
  'Bingbot',
  'BingPreview',
  'AdsBot-Google',
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Google-Agent',
  'Google-CloudVertexBot',
  'Google-NotebookLM',
  'GoogleAgent-Mariner',
  'GoogleAgent-URLContext',
] as const;

/**
 * Bulk model-training / indiscriminate scrapers blocked (`ai-train=no`),
 * protecting origin capacity and Vercel CDN edge budget.
 */
export const AI_TRAINING_USER_AGENTS = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'Google-Extended',
  'GoogleOther',
  'GoogleOther-Image',
  'GoogleOther-Video',
  'Applebot-Extended',
  'Amazonbot',
  'cohere-ai',
  'Bytespider',
] as const;

const PRIVATE_PATHS = ['/api/', '/admin/'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      {
        userAgent: [...AI_CRAWLER_USER_AGENTS],
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      {
        userAgent: [...AI_TRAINING_USER_AGENTS],
        disallow: '/',
      },
    ],
    sitemap: 'https://www.shoonaya.com/sitemap.xml',
  };
}
