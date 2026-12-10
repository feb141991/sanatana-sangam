/** Dry-run by default. Paid synthesis requires explicit execution, cost consent and a bounded limit. */
import { buildAudioCatalogue } from '../src/lib/tts/audio-catalogue';

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string) => args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
  const type = option('--type');
  const lang = option('--lang');
  if (type && !['katha', 'stotram', 'mantra'].includes(type)) throw new Error('Invalid type');
  if (lang && !['en', 'hi', 'pa', 'sa'].includes(lang)) throw new Error('Invalid language');
  const limit = Number(option('--limit') ?? 10);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error('Limit must be between 1 and 500');
  const all = buildAudioCatalogue().filter((task) => (!type || task.type === type) && (!lang || task.lang === lang));
  const unique = [...new Map(all.map((task) => [task.cacheKey, task])).values()];
  const tasks = unique.slice(0, limit);
  const execute = args.includes('--execute') && !args.includes('--dry-run');
  process.stdout.write(`${JSON.stringify({ dryRun: !execute, matchingParts: all.length, uniqueParts: unique.length, selected: tasks.length, types: [...new Set(tasks.map((task) => task.type))] })}\n`);
  if (!execute) return;
  if (!args.includes('--confirm-costs') || !option('--limit')) throw new Error('Execution requires --confirm-costs and explicit --limit');
  const base = option('--base-url');
  if (!base) throw new Error('Execution requires --base-url');
  const url = new URL('/api/tts', base);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new Error('Use HTTPS or local development');
  }
  for (const task of tasks) {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({ text: task.text, language: task.lang, quality: task.quality, rate: task.rate,
        pipelineTags: { content_type: task.type, audio_mode: task.type === 'katha' ? 'story' : 'recitation', delivery_intent: 'background_precompute' } }),
    });
    if (!response.ok) throw new Error(`Synthesis stopped with HTTP ${response.status}`);
    await response.arrayBuffer();
    process.stdout.write(`Prepared ${task.type}:${task.id}:${task.part}/${task.parts}\n`);
    // Existing live route is limited to 20 requests/minute. Stop on errors rather than retry paid work blindly.
    await new Promise((resolve) => setTimeout(resolve, 3500));
  }
}
void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Audio warming failed'}\n`);
  process.exitCode = 1;
});
