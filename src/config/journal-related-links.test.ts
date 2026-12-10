import { describe, expect, it } from 'vitest';
import { buildJournalRelatedLinks, type RelatedEssayNode } from './journal-related-links';

const nodes: RelatedEssayNode[] = [
  { slug: 'a', relatedSlugs: ['a', 'held', 'd', 'd', 'c', 'b', 'e'] },
  { slug: 'b', relatedSlugs: ['a', 'c', 'd', 'e'] },
  { slug: 'c', relatedSlugs: [] },
  { slug: 'd', relatedSlugs: ['a'] },
  { slug: 'e', relatedSlugs: ['a', 'b'] },
];

describe('publication-gated journal navigation graph', () => {
  it('bounds recommendations and excludes duplicate, self and absent targets', () => {
    const graph = buildJournalRelatedLinks(nodes);
    expect(graph.get('a')).toEqual(['d', 'c', 'b']);
    for (const [slug, links] of graph) {
      expect(links).toHaveLength(3);
      expect(new Set(links).size).toBe(3);
      expect(links).not.toContain(slug);
      expect(links).not.toContain('held');
    }
  });
  it('gives every published essay an incoming discovery edge, including new entries', () => {
    const expanded = [...nodes, { slug: 'f', relatedSlugs: [] }];
    const graph = buildJournalRelatedLinks(expanded);
    const incoming = new Set([...graph.values()].flat());
    expect(expanded.every((essay) => incoming.has(essay.slug))).toBe(true);
  });
  it('is independent of input order and does not modify editorial source lists', () => {
    const before = structuredClone(nodes);
    const forward = buildJournalRelatedLinks(nodes);
    const reversed = buildJournalRelatedLinks([...nodes].reverse());
    for (const { slug } of nodes) expect(reversed.get(slug)).toEqual(forward.get(slug));
    expect(nodes).toEqual(before);
  });
  it('handles zero, one and two published essays without invented destinations', () => {
    expect([...buildJournalRelatedLinks([])]).toEqual([]);
    expect(buildJournalRelatedLinks([{ slug: 'a', relatedSlugs: ['held'] }]).get('a')).toEqual([]);
    const pair = buildJournalRelatedLinks([{ slug: 'a', relatedSlugs: [] }, { slug: 'b', relatedSlugs: [] }]);
    expect(pair.get('a')).toEqual(['b']);
    expect(pair.get('b')).toEqual(['a']);
  });
});
