# Ekadashi audit follow-up

The engine now selects one day per lunar cycle for named Ekadashi rules. The
year-end regressions cover Pausha Putrada and Saphala. The materializer counts
both dates, and the reader groups dates by their stored instance key. The scheduled writer retains its protection for locked and manually set dates. The evaluator replaces only its own
canonical rule identity, which preserves Smarta Yogini and the separate
publication gate for the disputed 2026 dates.

Panchang memoization now uses exact instants, coordinates and timezone. The
warm-cache regression checks Dashami and Ekadashi across the audited transition.

Padmini, Parama, Mokshada and Dhanurmasa Vaikunta are deferred candidates.
Padmini and Parama use the adhika flag across month names. The regional Vaikunta
candidate tests sidereal Sagittarius at sunrise. Temple-specific Shuddha and
solar-month boundary conventions still need a ratified policy. The existing
Vaikunta alias remains available to preserve existing links and content.

The review calculator exposes the eight Mahadvadashi classifications without
settling competing candidates. It supports ordinary Hari Vasara and the
Vyanjuli Dvadashi Parana bound. The remaining special Parana rules, case
precedence, profile-specific time inputs, and live UI and reminder integration
remain pending. Printed pages 9–12 of the source calendar describe a different
sunrise convention, so its dates and windows cannot automatically become live
results for the existing engine.

The previous generic-versus-named differences include genuine differences
between rules and explicit repeated-tithi review items. These review holds
remain in force. Verified tradition policies and fixtures are required before
changing the affected generic selections. This change does not backfill,
overwrite or approve stored dates. Reconcile affected profile/location batches
when applying the corrected engine to production.

## Verification

A post-change Ujjain run with
`tsx scripts/audit-ekadashi-coverage.ts --years=2027 --out=/tmp/ekadashi-postfix-2027.json`
returned both Saphala dates (3 January and 23 December) and both Yogini readings
(30 June). No named instance was missing from the final calculated output in
that year. The generic 3 March date remained in review.

- Rule schema and custom rules through `tsx scripts/validate-rules.ts`.
- Named-cycle, materialization and display regressions under
  `src/lib/calendar/__tests__/`.
- Cache verification under `src/lib/panchang/precomputed-grid.test.ts`.
- Source links are recorded on the proposed rules and in the review module.

## Checklist

- Cardinality and scope. Distinct cycles survive on opt-in named rules.
- Detection capability. Tests catch lost second dates and a replaced sibling
  variant. They cannot verify astronomical accuracy or religious authority.
- Both directions. Repeated daily hits collapse within a cycle, ordinary
  annual rules keep their existing selection, and deferred candidates stay gated.
- Detection versus behavior. Adhika classification drives new candidate names.
  Generic review holds remain a separate concern.
- Boundaries and units. The grouping uses civil date adjacency. Cache keys
  distinguish exact UTC instants and IANA timezones. A full geographic,
  cross-year sunrise and polar matrix was outside the regression checks.
- Compensation. Existing skipped-tithi and review policies remain in force.
- Cross-engine consistency. Candidate and live dispatch coverage are tested
  separately. External multi-profile fixture verification remains open.
