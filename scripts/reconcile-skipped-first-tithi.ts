/** Read-only proposal comparison. No database, publication or council-status writes. */
import { CANONICAL_RULES } from '../src/lib/calendar/rules';
import { calculateObservancesForYearCorrected, precomputePanchangCorrectedForYear, toCorrectedRule, ruleIdentityKey,
  LunarTithiHandler, LunarTithiSpanHandler, DEFAULT_LOCATION } from '../src/lib/calendar/engine';
import proposal from '../docs/calendar-proposals/skipped-first-tithi.json';

const args = process.argv.slice(2);
const years = args.length ? args.map(Number) : [2026, 2027, 2028, 2029, 2030];
if (years.some((year) => !Number.isInteger(year) || year < 2000 || year > 2100)) {
  throw new RangeError('Years must be whole numbers from 2000 through 2100.');
}
const slugs = new Set([...proposal.affectedSlugs, ...proposal.relatedSlugs]);
const results = years.map((year) => {
  const days = precomputePanchangCorrectedForYear(year, DEFAULT_LOCATION);
  const active = calculateObservancesForYearCorrected(year, DEFAULT_LOCATION).filter((row) => slugs.has(row.slug));
  return {
    year, location: DEFAULT_LOCATION, profile: 'engine-default-reference',
    variants: CANONICAL_RULES.filter((rule) => slugs.has(rule.slug)).map((rule) => {
      const isProposed = proposal.affectedSlugs.includes(rule.slug);
      const candidate = { ...toCorrectedRule(rule), skipped_tithi_policy: 'previous_day' as const };
      const proposedDates = !isProposed ? [] : candidate.rule_family === 'lunar_tithi_span'
        ? [LunarTithiSpanHandler.resolveSpan(candidate, days, DEFAULT_LOCATION).startDate].filter((date): date is string => date !== null)
        : LunarTithiHandler.evaluate(candidate, days);
      const activeDates = active.filter((row) => row.slug === rule.slug && row.ruleKey === ruleIdentityKey(rule)).map((row) => row.date);
      return { slug: rule.slug, ruleKey: ruleIdentityKey(rule), activeDates, proposedDates,
        result: isProposed ? 'withheld_pending_source_and_named_review' : 'related_observance_for_review',
        differs: isProposed && JSON.stringify(activeDates) !== JSON.stringify(proposedDates) };
    }),
  };
});
console.log(JSON.stringify({ proposal, scope: 'Engine reference calculation only; not production materialisation, all profiles or a final date ruling.', results }, null, 2));
