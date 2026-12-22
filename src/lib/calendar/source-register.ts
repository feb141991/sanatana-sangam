/**
 * What stands behind each observance the calendar lists: a book page, a book rule with no page noted, a printed
 * calendar, only its card's source, or nothing. Built from the rules and cards themselves, so it cannot drift from them; the one thing added by hand is
 * the list of days someone searched for and did not find (docs/content-reviews/searched-no-text.json).
 *
 * A recorded page is not a checked page: nothing here says a pandit has read it.
 */
export type Backing =
  | 'book_page' | 'book_rule_no_page' | 'page_not_read' | 'printed_calendar'
  | 'searched_none' | 'card_only' | 'series_day' | 'nothing_recorded';

export interface RegisterRule {
  slug: string;
  display_name: string;
  tradition?: string | null;
  launch_status?: string;
  window_source?: { source_name?: string; location_in_source?: string; status?: string } | null;
  date_assignment?: { status?: string } | null;
  citation?: string;
  book_rule?: unknown;
}

interface CardField { sourceRefs?: Array<{ sourceName?: string; pageOrSection?: string }> }
export interface RegisterCard { definitionKey: string; significance?: CardField; rituals?: CardField }

export interface SearchedNone { slug: string; searched: string; found: string; on: string; record: string }

/** A day of a longer observance (Navratri, Pitru Paksha) that is listed without a date rule of its own. */
export interface SeriesDay { slug: string; name: string; tradition: string; credits: string[] }

interface Series { tradition?: string; children: Array<{ slug: string; title: string }> }

export function seriesDaysOf(series: readonly Series[], content: unknown, rules: readonly RegisterRule[]): SeriesDay[] {
  const ruled = new Set(rules.map(rule => rule.slug));
  const credits = new Map<string, Set<string>>();
  const walk = (node: any, slug: string | null) => {
    if (!node || typeof node !== 'object') return;
    const own: string | null = typeof node.slug === 'string' ? node.slug : slug;
    if (own && Array.isArray(node.sourceRefs)) {
      const set = credits.get(own) ?? new Set<string>();
      for (const ref of node.sourceRefs) if (ref?.sourceName) set.add(ref.sourceName);
      credits.set(own, set);
    }
    for (const value of Object.values(node)) walk(value, own);
  };
  walk(content, null);
  return series.flatMap(group => group.children
    .filter(day => !ruled.has(day.slug))
    .map(day => ({ slug: day.slug, name: day.title, tradition: group.tradition ?? 'all', credits: [...(credits.get(day.slug) ?? [])] })));
}

export interface RegisterEntry {
  slug: string;
  name: string;
  tradition: string;
  backing: Backing;
  dateChecked: 'founder approved' | 'founder ruling' | 'not recorded';
  detail: string;
}

/** A rule citation that names a printed almanac or calendar, which gives a year's date and not a day rule. */
const PRINTED_CALENDAR = /Rashtriya Panchang|SGPC Nanakshahi/;

/** The rule's own words that no page stands behind its day, beyond the usual "not looked up yet". */
const NO_PAGE_READ = /^UNSOURCED — (?!authority record pending)/;

const clip = (text: string, length = 110) => {
  const line = text.replace(/\s+/g, ' ').replace(/\|/g, '/').trim();
  return line.length > length ? `${line.slice(0, length - 1).trimEnd()}…` : line;
};

export function buildSourceRegister(
  rules: readonly RegisterRule[],
  cards: readonly RegisterCard[],
  searched: readonly SearchedNone[],
  seriesDays: readonly SeriesDay[] = [],
): RegisterEntry[] {
  const bySlug = new Map<string, RegisterRule[]>();
  for (const rule of rules) {
    if (rule.launch_status !== 'included') continue;
    bySlug.set(rule.slug, [...(bySlug.get(rule.slug) ?? []), rule]);
  }

  const fromSeries: RegisterEntry[] = seriesDays.map(day => ({
    slug: day.slug,
    name: day.name,
    tradition: day.tradition,
    backing: day.credits.length ? 'series_day' as const : 'nothing_recorded' as const,
    dateChecked: 'not recorded' as const,
    detail: clip(day.credits.length ? `Its text credits: ${day.credits.join('; ')}` : 'No source on its text.'),
  }));

  const fromRules = [...bySlug.entries()].map(([slug, variants]) => {
    const card = cards.find(c => c.definitionKey === slug);
    const cardSource = [...(card?.significance?.sourceRefs ?? []), ...(card?.rituals?.sourceRefs ?? [])][0];
    const page = variants.map(r => r.window_source).find(w => w && w.status !== 'unsourced' && w.status !== 'disputed');
    const citations = variants.map(r => r.citation ?? '').filter(Boolean);
    const written = citations.find(c => !PRINTED_CALENDAR.test(c));
    const printed = citations.find(c => PRINTED_CALENDAR.test(c));
    const miss = searched.find(s => s.slug === slug);
    const unread = variants.map(r => r.window_source?.source_name ?? '').find(name => NO_PAGE_READ.test(name));

    const [backing, detail]: [Backing, string] =
      miss ? ['searched_none', `${miss.found} (${miss.on})`]
      : unread ? ['page_not_read', unread.replace(NO_PAGE_READ, '')]
      : page ? ['book_page', `${page.source_name ?? ''}: ${page.location_in_source ?? ''}`]
      : written ? ['book_page', written]
      : variants.some(r => r.book_rule) ? ['book_rule_no_page', printed ? `Also matches: ${printed}` : 'Page not noted on the rule.']
      : printed ? ['printed_calendar', printed]
      : cardSource ? ['card_only', `Card: ${cardSource.sourceName ?? ''}, ${cardSource.pageOrSection ?? ''}`]
      : ['nothing_recorded', card ? 'Has a card with no source.' : 'No card.'];

    const statuses = variants.map(r => r.date_assignment?.status);
    const dateChecked = statuses.includes('ratified') ? 'founder ruling' as const
      : statuses.includes('founder_approved') ? 'founder approved' as const
      : 'not recorded' as const;

    return { slug, name: variants[0].display_name, tradition: variants[0].tradition ?? 'all', backing, dateChecked, detail: clip(detail) };
  });

  return [...fromRules, ...fromSeries].sort((a, b) => a.tradition.localeCompare(b.tradition) || a.name.localeCompare(b.name));
}

const SECTIONS: Array<[Backing, string, string]> = [
  ['searched_none', 'Searched for and not found in the books', 'Kept by custom. Someone looked; the note says where.'],
  ['nothing_recorded', 'Nothing recorded', 'No book page, no printed calendar and no source on the card. Nobody has recorded a search either.'],
  ['page_not_read', 'A text is named but no page read gives the day', 'The rule says so itself.'],
  ['series_day', 'A day within a longer observance, with no date rule of its own', 'Navratri and Pitru Paksha days. The sources are those credited on their text, not a check of the date.'],
  ['card_only', 'Only the card has a source', 'A text is credited for what the day is. No page is recorded for which date it falls on.'],
  ['printed_calendar', 'Date taken from a printed calendar', 'An almanac or the SGPC calendar prints the date. No day rule from a book is recorded.'],
  ['book_rule_no_page', 'The day follows a book rule, page not noted', 'The calendar works the day out by a rule taken from the books; the rule does not record the page.'],
  ['book_page', 'A book page is recorded for the date', 'Recorded, not checked by a pandit.'],
];

export function renderSourceRegister(entries: readonly RegisterEntry[]): string {
  const lines = [
    '# What stands behind each observance',
    '',
    'Built by `npx tsx scripts/observance-source-register.ts`. Do not edit by hand: change the rule, the card or',
    '`searched-no-text.json`, then build it again. "Date checked" is the founder\'s approval of the date rule, not a',
    'pandit\'s.',
    '',
    '| Group | Observances | Date approved by the founder |',
    '| --- | --- | --- |',
    ...SECTIONS.map(([backing, title]) => {
      const group = entries.filter(e => e.backing === backing);
      return `| ${title} | ${group.length} | ${group.filter(e => e.dateChecked !== 'not recorded').length} |`;
    }),
    `| All listed | ${entries.length} | ${entries.filter(e => e.dateChecked !== 'not recorded').length} |`,
  ];
  for (const [backing, title, note] of SECTIONS) {
    const group = entries.filter(e => e.backing === backing);
    lines.push('', `## ${title} (${group.length})`, '', note, '', '| Observance | Tradition | Date checked | Note |', '| --- | --- | --- | --- |');
    lines.push(...group.map(e => `| ${e.name} (\`${e.slug}\`) | ${e.tradition} | ${e.dateChecked} | ${e.detail} |`));
  }
  return `${lines.join('\n')}\n`;
}
