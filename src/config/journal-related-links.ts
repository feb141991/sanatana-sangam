/** Navigation only: callers must supply the already-publication-gated catalogue. */
export type RelatedEssayNode = { slug: string; relatedSlugs: readonly string[] };

/**
 * Keep two editorial recommendations and one stable discovery edge per essay.
 * The sorted-slug cycle makes every published essay reachable from another;
 * it is not a claim that a newly linked essay has passed any content review.
 */
export function buildJournalRelatedLinks(essays: readonly RelatedEssayNode[]): Map<string, string[]> {
  const slugs = [...new Set(essays.map((essay) => essay.slug))].sort();
  const available = new Set(slugs);
  const count = Math.min(3, Math.max(0, slugs.length - 1));
  return new Map(essays.map((essay) => {
    if (!count) return [essay.slug, []];
    const next = slugs[(slugs.indexOf(essay.slug) + 1) % slugs.length];
    const editorial = [...new Set(essay.relatedSlugs)]
      .filter((slug) => available.has(slug) && slug !== essay.slug && slug !== next)
      .slice(0, count - 1);
    const links = [...editorial, next];
    for (const slug of slugs) {
      if (links.length >= count) break;
      if (slug !== essay.slug && !links.includes(slug)) links.push(slug);
    }
    return [essay.slug, links];
  }));
}
