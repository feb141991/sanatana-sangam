# Skipped-first-tithi proposal: engineering boundary

The proposed previous-day convention remains **withheld** in `skipped-first-tithi.json`. It is not imported by runtime rules, materialisation or notifications. The active festival rules and captured snapshots remain identical to the reviewed integration baseline. No new calendar rule, occurrence, council status, source tier or approval has been invented.

The engine helper fixes month ownership for an explicitly supplied first-tithi policy. Synthetic tests exercise both single-tithi and span handlers, existing defaults, repeated tithis and subsequent span tithis. They demonstrate implementation, not religious correctness. Existing active previous-day Ekadashi policies remain intact. No active first-tithi previous-day policy is added by this change.

Run the read-only comparison:

```sh
npx tsx scripts/reconcile-skipped-first-tithi.ts 2026 2027 2028 2029 2030
```

It prints every matching rule identity and all active matching occurrence dates, proposed handler dates, and the related Gudi Padwa/Ugadi results. A proposed result always carries `withheld_pending_source_and_named_review`; differences are not resolved by choosing a winner. The scope is the engine's default reference location, not all calendar profiles, all locations or production database reconciliation. Recognised traditions need not agree.

Before activation, identify a readable source edition/page and its applicable tradition, calendar profile, location and date convention; distinguish Ghatasthapana timing from civil-day assignment; obtain independent sourced goldens and a named human decision. A source label, commercial-service comparison or engine-generated snapshot cannot supply those approvals. Native consumes the backend's canonical calendar contract; no vendored astronomy package or Native catalogue changes are needed for this isolated helper.

## Coverage sign-off

- Cardinality: each rule identity and every active matching occurrence is retained in the comparison. The diagnostic span start is explicitly one start per rule, not all sub-observances.
- Detection capability: synthetic tests detect handler/policy mistakes; independent religious correctness and astronomical shared errors remain outside their scope.
- Both directions: explicit proposal, absent proposal, normal sunrise tithi and first-versus-later span behaviour are tested.
- Detection versus behaviour: the proposal stays withheld; a detected skip never constitutes religious approval.
- Degenerate inputs: synthetic missing sunrise-tithi and repeated-tithi cases are exercised; polar/DST/tolerance correctness is not newly certified.
- Units, frames and pairs: astronomy stays delegated to the existing engine; the comparison carries the reference coordinates and IANA timezone together.
- Compensation: no second astronomy implementation or catalogue is introduced. The existing skipped-Amavasya mirror case is not claimed fixed.
- Reproducibility: the committed comparison command prints its own dates and differences. No historical date-impact totals are asserted here.
- Scope honesty: rules, snapshots, flags, locks, overrides and production data remain unchanged. No migration is part of this fix.
- Cross-engine consistency: related observance candidates are shown for review; API/database/client agreement is not asserted without their evidence.
