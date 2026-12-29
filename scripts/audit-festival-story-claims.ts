import rules from '../packages/dharma-rules/src/festivals/rules.json';
import { FESTIVAL_STORIES, getFestivalStory } from '../src/lib/festival-stories';

function wordCount(value: string): number {
  return value.trim() ? value.trim().split(/\s+/u).length : 0;
}

const structurallyIncomplete = FESTIVAL_STORIES.filter((story) =>
  !story.origin.trim() ||
  !story.significance.trim() ||
  story.rituals.length === 0 ||
  (story.shloka !== undefined && (
    !story.shloka.text.trim() ||
    !story.shloka.translation.trim() ||
    !story.shloka.source.trim()
  ))
).map((story) => story.slug);

const outsideAdvertisedWordRange = FESTIVAL_STORIES.map((story) => ({
  slug: story.slug,
  words: wordCount(`${story.origin} ${story.significance}`),
})).filter(({ words }) => words < 480 || words > 580);

const storiesWithVerse = FESTIVAL_STORIES.flatMap((story) => (story.shloka ? [{ slug: story.slug, shloka: story.shloka }] : []));
const storiesWithoutVerse = FESTIVAL_STORIES.filter((story) => !story.shloka).map((story) => story.slug);

const attributionOnlySources = storiesWithVerse
  .filter((story) => !/\d/u.test(story.shloka.source))
  .map((story) => ({ slug: story.slug, source: story.shloka.source }));

// Unresolved classification tags or placeholder provenance labels
const placeholderSources = storiesWithVerse
  .filter((story) =>
    ['Tier', 'Canonical Source', 'Canonical Liturgy'].some((label) => story.shloka?.source.includes(label))
  )
  .map((story) => ({ slug: story.slug, source: story.shloka?.source }));

// Radha Ashtami is calendar-visible while its narrative remains pending
// source review. Keep that gate closed rather than invent story content.
const pendingStorySlugs = new Set(['radha-ashtami']);
const unresolvedIncludedRules = rules
  .filter((rule) => rule.launch_status === 'included')
  .filter((rule) => !pendingStorySlugs.has(rule.slug))
  .filter((rule) => !getFestivalStory(rule.slug, rule.display_name))
  .map((rule) => rule.slug);

console.log(JSON.stringify({
  storyCount: FESTIVAL_STORIES.length,
  structurallyIncomplete,
  storiesInside480To580Words: FESTIVAL_STORIES.length - outsideAdvertisedWordRange.length,
  outsideAdvertisedWordRange,
  storiesWithoutVerse,
  locatorBearingSourceLabels: storiesWithVerse.length - attributionOnlySources.length,
  attributionOnlySources,
  placeholderSources,
  includedRuleRows: rules.filter((rule) => rule.launch_status === 'included').length,
  unresolvedIncludedRules,
  verification: 'This audit checks structure only. It does not show that a verse is in the source named.',
}, null, 2));

if (
  structurallyIncomplete.length > 0 ||
  outsideAdvertisedWordRange.length > 0 ||
  attributionOnlySources.length > 0 ||
  placeholderSources.length > 0 ||
  unresolvedIncludedRules.length > 0
) {
  process.exitCode = 1;
}
