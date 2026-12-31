/**
 * Root vitest config.
 *
 * Exists so app-level tests under `src/` can run. The workspace packages are
 * consumed through TypeScript path aliases rather than package `main`/`exports`
 * fields — `@sangam/dharma-rules` has neither — so Node cannot resolve them and
 * vitest fails at import time without the same aliases mirrored here.
 *
 * Keep in step with `compilerOptions.paths` in tsconfig.json. The package suites
 * (`verify:harness`, `verify:calendar`) run inside their own workspaces and are
 * unaffected by this file.
 */
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

const r = (p: string) => resolve(__dirname, p);

export default defineConfig({
  // tsconfig sets `jsx: preserve` for Next, which leaves JSX untransformed and makes Vitest fail to parse any module
  // that contains it (Vite 8 transforms with oxc). Compile JSX here so a test can import a layout or component (see src/app/(main)/layout.test.ts).
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: {
      // MUST precede the bare '@sangam/dharma-rules' entry. Vite string aliases
      // are PREFIX replacements, so the bare key rewrites
      // '@sangam/dharma-rules/src/festivals/rules.json' into
      // '<...>/conditions/index.ts/src/festivals/rules.json', which cannot
      // resolve -- the reason app-level tests touching the observance formatter
      // failed to load at all.
      '@sangam/dharma-rules/src': r('./packages/dharma-rules/src'),
      '@sangam/dharma-rules': r('./packages/dharma-rules/src/conditions/index.ts'),
      '@sangam/panchang-engine': r('./packages/panchang-engine/src/index.ts'),
      '@sangam/sadhana-engine': r('./packages/sadhana-engine/src/index.ts'),
      '@sangam/pathshala-engine': r('./packages/pathshala-engine/src/index.ts'),
      '@sangam/pramana-core': r('./packages/pramana-core/src/index.ts'),
      '@': r('./src'),
    },
  },
  test: {
    // Only app-level tests. The packages own their suites; picking them up here
    // would run them twice under different resolution and invite drift.
    include: ['src/**/*.{test,spec}.ts'],
    // These contract checks deliberately use node:test and run through the
    // dedicated test:node-contracts script below; Vitest reports them as
    // "No test suite found" if it tries to load them as Vitest suites.
    exclude: [
      '**/DharmVeerClient.test.ts',
      '**/apple-auth-service.test.ts',
      '**/client-error-contract.test.ts',
      '**/japa-completion-contract.test.ts',
      '**/japa-context-reminder-contract.test.ts',
      '**/native-api-diagnostic-contract.test.ts',
      '**/native-auth-diagnostic-contract.test.ts',
      '**/native-telemetry-contract.test.ts',
      '**/public-source-disclosures.test.ts',
      '**/three-fiber-scheduler-dedupe.test.ts',
      '**/web-consent.test.ts',
      '**/age-guidance.test.ts',
    ],
    environment: 'node',
    // Commit-mode materialisation computes a full year of panchanga per run, so
    // a single test can legitimately take tens of seconds. The default 5 s is
    // for unit tests; these are integration tests against a constraint oracle.
    // The limit is there to stop a hung test, not to measure speed: on GitHub's
    // shared runners, with every file running at once, the slowest tests take
    // well over two minutes. Do not give a test a shorter limit of its own.
    testTimeout: 360_000,
  },
});
