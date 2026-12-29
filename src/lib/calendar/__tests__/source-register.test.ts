/**
 * Every listed observance says what stands behind it, and the saved list a person reads is never stale.
 * Origin 2026-12-22: the founder asked for a record of days with no book or text mention that are still kept.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import rules from '../../../../packages/dharma-rules/src/festivals/rules.json';
import content from '../../../../packages/dharma-rules/src/festivals/festival-content.json';
import searched from '../../../../docs/content-reviews/searched-no-text.json';
import series from '../../../../packages/dharma-rules/src/festivals/series.json';
import seriesContent from '../../../../packages/dharma-rules/src/festivals/series-content.json';
import { buildSourceRegister, renderSourceRegister, seriesDaysOf } from '../source-register';

const entries = buildSourceRegister(rules as any, (content as any).festivals, searched,
  seriesDaysOf(series as any, seriesContent, rules as any));
const backingOf = (slug: string) => entries.find(e => e.slug === slug)?.backing;

describe('what stands behind each observance', () => {
  it('has a saved register that matches the rules and cards (rebuild: npx tsx scripts/observance-source-register.ts)', () => {
    expect(readFileSync('docs/content-reviews/observance-source-register.md', 'utf8')).toBe(renderSourceRegister(entries));
  });

  it('has no observance with nothing behind it and no search recorded', () => {
    expect(entries.filter(e => e.backing === 'nothing_recorded').map(e => e.slug)).toEqual([]);
  });

  it('keeps a record for every day said to be searched for and not found', () => {
    for (const miss of searched) {
      expect(existsSync(`docs/content-reviews/${miss.record}`), miss.slug).toBe(true);
      expect(miss.searched.length, miss.slug).toBeGreaterThan(0);
      expect(backingOf(miss.slug), miss.slug).toBe('searched_none');
    }
  });

  it('lists the series days that have no rule, such as Dussehra, and not the Pitru Paksha days, which have one', () => {
    expect(backingOf('dussehra')).toBe('series_day');
    expect(backingOf('pratipada-shraddha')).toBe('book_page');
    expect(backingOf('pitru-paksha-day-1')).toBeUndefined();
  });

  it('does not claim a page where the rule says none was read', () => {
    expect(backingOf('vivah-panchami')).toBe('page_not_read');
    expect(backingOf('ahoi-ashtami')).toBe('page_not_read');
  });

  it('separates a page, a book rule, a printed calendar, a card source and nothing', () => {
    const rule = (slug: string, more: object) => ({ slug, display_name: slug, launch_status: 'included', ...more });
    const built = buildSourceRegister(
      [
        rule('page', { window_source: { status: 'proposed', source_name: 'Dharmasindhu' } }),
        rule('pending', { window_source: { status: 'unsourced', source_name: 'UNSOURCED — authority record pending' } }),
        rule('followed', { book_rule: { id: 'x' }, citation: 'Rashtriya Panchang' }),
        rule('printed', { citation: 'SGPC Nanakshahi 558' }),
        rule('carded', {}),
        rule('left-out', { launch_status: 'deferred' }),
      ],
      [{ definitionKey: 'carded', significance: { sourceRefs: [{ sourceName: 'A text' }] } }],
      [],
    );
    expect(Object.fromEntries(built.map(e => [e.slug, e.backing]))).toEqual({
      page: 'book_page', pending: 'nothing_recorded', followed: 'book_rule_no_page',
      printed: 'printed_calendar', carded: 'card_only',
    });
  });
});
