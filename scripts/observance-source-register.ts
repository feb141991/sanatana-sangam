/** Rebuilds docs/content-reviews/observance-source-register.md. See src/lib/calendar/source-register.ts. */
import { writeFileSync } from 'node:fs';
import rules from '../packages/dharma-rules/src/festivals/rules.json';
import content from '../packages/dharma-rules/src/festivals/festival-content.json';
import searched from '../docs/content-reviews/searched-no-text.json';
import series from '../packages/dharma-rules/src/festivals/series.json';
import seriesContent from '../packages/dharma-rules/src/festivals/series-content.json';
import { buildSourceRegister, renderSourceRegister, seriesDaysOf } from '../src/lib/calendar/source-register';

writeFileSync(
  'docs/content-reviews/observance-source-register.md',
  renderSourceRegister(buildSourceRegister(rules as any, (content as any).festivals, searched,
    seriesDaysOf(series as any, seriesContent, rules as any))),
);
console.log('written docs/content-reviews/observance-source-register.md');
