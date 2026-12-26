/** @type {import('next').NextConfig} */
const path = require('path');
const kathaAliases = require('./src/lib/katha-aliases.json');
const packageJson = require('./package.json');

// The fonts come from src/fonts/google, not from Google at build time: Google sometimes answers a build server with font
// addresses next/font cannot read, and the release then fails (2026-12-26, three builds in a row). next/font cannot read a
// folder with a bracket in its name either, so a checkout in one still asks Google.
if (!/[()]/.test(__dirname)) {
  process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES ||= path.join(__dirname, 'src/fonts/google/responses.js');
}

const releaseIdentity = {
  NEXT_PUBLIC_RELEASE_SHA:
    process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || 'local',
  NEXT_PUBLIC_DEPLOYMENT_URL:
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'local',
  NEXT_PUBLIC_APP_VERSION: packageJson.version,
  NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
};

const nextConfig = {
  output: 'standalone',
  env: releaseIdentity,
  async redirects() {
    return [
      {
        source: '/beta/android',
        destination: '/early-access',
        permanent: true,
      },
      {
        source: '/blog',
        destination: '/journal',
        permanent: true,
      },
      {
        source: '/site-map',
        destination: '/sitemap',
        permanent: true,
      },
      {
        source: '/darshan',
        destination: '/live-darshan',
        permanent: true,
      },
      {
        source: '/panchatantra',
        destination: '/stories/panchatantra',
        permanent: true,
      },
      {
        source: '/play/panchatantra',
        destination: '/stories/panchatantra',
        permanent: true,
      },
      {
        source: '/bhakti/panchatantra',
        destination: '/stories/panchatantra',
        permanent: true,
      },
      // Canonical apex redirect: shoonaya.com -> www.shoonaya.com for all routes
      // except /.well-known/* so Digital Asset Links & AASA verify with HTTP 200 (no redirects).
      {
        source: '/:path((?!\\.well-known/).*)',
        has: [
          {
            type: 'host',
            value: 'shoonaya.com',
          },
        ],
        destination: 'https://www.shoonaya.com/:path',
        permanent: true,
      },
      {
        source: '/landing.html',
        destination: '/',
        permanent: true,
      },
      {
        source: '/vichaar-sabha/:path*',
        destination: '/mandali',
        permanent: true,
      },
      {
        source: '/vichaar-sabha',
        destination: '/mandali',
        permanent: true,
      },
      ...Object.entries(kathaAliases).map(([alias, canonicalId]) => ({
        source: `/bhakti/katha/${alias}`,
        destination: `/bhakti/katha/${canonicalId}`,
        permanent: true,
      })),
    ];
  },
  async headers() {
    return [
      // ── Verified Native app associations ────────────────────────────────
      {
        source: '/.well-known/apple-app-site-association',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
      {
        source: '/.well-known/assetlinks.json',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
      // ── Agent-Readiness & Machine Context Directives ────────────────────
      {
        source: '/.well-known/mcp/server-card.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
      {
        source: '/.well-known/mcp.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
      {
        source: '/llms.txt',
        headers: [
          { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
          { key: 'Vary', value: 'Accept' },
        ],
      },
      {
        source: '/llms-full.txt',
        headers: [
          { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
          { key: 'Vary', value: 'Accept' },
        ],
      },
      {
        source: '/robots.txt',
        headers: [
          { key: 'Content-Signal', value: 'search=yes, ai-train=no' },
        ],
      },
      // ── PWA static assets — long cache ───────────────────────────────────
      {
        source: '/icons/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/splash/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/manifest.json',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
      // ── Service worker — never cache so updates are instant ───────────────
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
      // ── All pages — security & discovery headers ─────────────────────────
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Link',
            value: '</llms.txt>; rel="describedby", </llms.txt>; rel="alternate"; type="text/markdown", </.well-known/mcp/server-card.json>; rel="service-desc"',
          },
          {
            key: 'Vary',
            value: 'Accept',
          },
          {
            key: 'Content-Signal',
            value: 'search=yes, ai-train=no',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://pagead2.googlesyndication.com https://partner.googleadservices.com https://tpc.googlesyndication.com https://www.googletagservices.com https://adservice.google.com https://www.googletagmanager.com https://vercel.live https://www.clarity.ms https://*.clarity.ms",
              "connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://api.sarvam.ai https://tts.bhashini.ai https://overpass-api.de https://overpass.kumi.systems https://nominatim.openstreetmap.org https://api.geoapify.com https://pagead2.googlesyndication.com https://adservice.google.com https://www.google-analytics.com https://vitals.vercel-insights.com https://*.clarity.ms https://c.bing.com",
              "font-src 'self' data:",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://*.supabase.co https://img.icons8.com https://i.ytimg.com https://*.tile.openstreetmap.org https://pagead2.googlesyndication.com https://tpc.googlesyndication.com https://www.google.com https://www.gstatic.com https://www.google-analytics.com https://*.clarity.ms https://c.bing.com https://api.producthunt.com https://ph-files.imgix.net",
              "media-src 'self' data: blob: https://*.supabase.co https://assets.mixkit.co https://commons.wikimedia.org https://upload.wikimedia.org",
              "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://tpc.googlesyndication.com https://googleads.g.doubleclick.net",
              "frame-ancestors 'self'",
              "report-uri /api/csp-report",
            ].join('; ')
          }
        ],
      },
      // ── Embeddable widgets (allow iframe embedding on any external domain) ──
      {
        source: '/embed/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "img-src 'self' data: blob:",
              "frame-ancestors *",
            ].join('; '),
          },
        ],
      },
    ];
  },
  outputFileTracingRoot: __dirname,
  // The social card renderer reads its font files from disk at run time, so they must ship with those routes.
  outputFileTracingIncludes: {
    '/api/admin/marketing/social/morning-cards': ['./src/assets/social-fonts/**/*'],
    '/api/admin/marketing/social/morning-cards/**': ['./src/assets/social-fonts/**/*'],
    '/api/admin/marketing/social/posts': ['./src/assets/social-fonts/**/*'],
    '/api/admin/marketing/social/posts/**': ['./src/assets/social-fonts/**/*'],
    '/api/cron/social-pipeline-tick': ['./src/assets/social-fonts/**/*'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'img.icons8.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: '*.googleusercontent.com',
      },
    ],
  },
  webpack: (config) => {
    // Resolve engine workspace packages via src/index.ts during dev
    config.resolve.alias = {
      ...config.resolve.alias,
      '@sangam/sadhana-engine': path.resolve(__dirname, 'packages/sadhana-engine/src/index.ts'),
      '@sangam/pathshala-engine': path.resolve(__dirname, 'packages/pathshala-engine/src/index.ts'),
      // Force every import of these to the exact same file, regardless of
      // which chunk (main bundle vs the lazily-loaded @react-three/fiber
      // chunk) requests it. A single `npm overrides` dedupe on disk was not
      // enough -- Next's own chunk-splitting still bundled a second, private
      // copy of `scheduler` (and therefore a disconnected React internals
      // object) into the async DivineDiyaCanvas chunk, which is what threw
      // "Cannot read properties of undefined (reading 'ReactCurrentBatchConfig')"
      // on Home 100% of the time that component mounted (incidents
      // ce_ce629613, ce_fca6e023, ce_f254a5ad, ce_0d941ade, ce_a678bf20,
      // ce_9499b8ef). Aliasing to an absolute resolved path makes webpack
      // treat it as one module identity across every chunk, which npm
      // overrides alone cannot guarantee once code-splitting is involved.
      // The '$' suffix anchors this to an EXACT-match specifier only --
      // without it, webpack treats the alias as a prefix match and it also
      // hijacks subpaths like 'react/jsx-runtime' and 'react-dom/client',
      // which breaks the build entirely (every file using JSX fails to
      // resolve react/jsx-runtime).
      react$: require.resolve('react'),
      'react-dom$': require.resolve('react-dom'),
      scheduler$: require.resolve('scheduler'),
    };
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      '.js': ['.ts', '.tsx', '.js'],
    };
    if (!workflowEnabled) {
      const workflowStub = path.resolve(__dirname, 'src/workflows/local-stubs.ts');
      config.resolve.alias['workflow/api$'] = workflowStub;
      config.resolve.alias['@/workflows/account-deletion$'] = workflowStub;
      config.resolve.alias['@/workflows/push-notifications$'] = workflowStub;
      config.resolve.alias[path.resolve(__dirname, 'src/workflows/account-deletion.ts')] = workflowStub;
      config.resolve.alias[path.resolve(__dirname, 'src/workflows/push-notifications.ts')] = workflowStub;
    }
    return config;
  },
  experimental: {
    optimizePackageImports: ['framer-motion', 'lucide-react', 'date-fns'],
    optimizeCss: true,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

// Enable Workflow transforms only by explicit opt-in. Vercel sets VERCEL_URL
// for every build, but the Workflow package also expects its own runtime
// path/config; enabling transforms just because a build runs on Vercel causes
// /.well-known/workflow page-data collection to fail.
const workflowEnabled = Boolean(
  process.env.ENABLE_VERCEL_WORKFLOWS === 'true' ||
    process.env.ENABLE_WORKFLOW_LOCAL === 'true'
);

module.exports = workflowEnabled ? require('workflow/next').withWorkflow(nextConfig) : nextConfig;
