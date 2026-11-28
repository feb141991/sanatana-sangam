#!/usr/bin/env node
/** Reproduce the source and scope boundaries of the November branch repair. Read-only. */
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
const baseline = process.argv[2] ?? 'de5c0d45a1560aa3347432b8f270209862ad473f';
const valid = spawnSync('git', ['rev-parse', '--verify', `${baseline}^{commit}`], { encoding: 'utf8' });
if (valid.status !== 0) throw new Error('Baseline commit is unavailable; fetch its history before comparing.');
const unchanged = (paths) => spawnSync('git', ['diff', '--exit-code', baseline, '--', ...paths], { encoding: 'utf8' }).status === 0;
const proposal = JSON.parse(readFileSync('docs/calendar-proposals/skipped-first-tithi.json', 'utf8'));
const catalogue = readFileSync('src/config/samagri-catalog.ts', 'utf8');
const reading = readFileSync('src/components/story/StoryEpisodeClient.tsx', 'utf8');
const checks = [
  { name: 'active_rules_and_snapshots_unchanged', pass: unchanged(['packages/dharma-rules/src/festivals/rules.json', 'packages/dharma-rules/__fixtures__/snapshot']) },
  { name: 'approved_corpus_and_study_contract_unchanged', pass: unchanged(['python/ai_pipeline/corpus', 'src/lib/library-content.ts', 'src/lib/library-content-summary.ts', 'src/lib/pathshala-lessons.ts', 'src/lib/pathshala-paths.ts', 'src/lib/ai/chat-answer-cache.ts']) },
  { name: 'current_shell_navigation_and_retired_worker_preserved', pass: unchanged(['src/app/layout.tsx', 'src/app/(main)/home', 'src/app/(main)/kul', 'src/components/layout', 'public/sw.js', 'public/manifest.json', 'package-lock.json']) },
  { name: 'unsupported_public_corpus_expansion_withheld', pass: unchanged(['public/llms.txt', 'src/components/seo/JsonLd.tsx', 'src/app/sitemap.ts']) && !existsSync('src/app/(main)/pathshala/verse/[id]/page.tsx') && !existsSync('scripts/sourcing/generate_rag_manifests.py') },
  { name: 'proposal_has_no_invented_ratification_or_sources', pass: proposal.status === 'withheld' && proposal.ratifiedBy === null && proposal.sourceReferences.length === 0 },
  { name: 'concepts_make_no_stock_price_or_certification_claim', pass: !/"(?:inStock|certifiedPure)": true/.test(catalogue) && !/"price(?:Inr|Usd)": \d/.test(catalogue) },
  { name: 'public_story_does_not_persist_account_independent_history', pass: !/localStorage|sessionStorage/.test(reading) },
];
console.log(JSON.stringify({ baseline: valid.stdout.trim(), passed: checks.filter((check) => check.pass).length,
  failed: checks.filter((check) => !check.pass).length, checks }, null, 2));
if (checks.some((check) => !check.pass)) process.exitCode = 1;
