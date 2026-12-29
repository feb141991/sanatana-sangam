import { describe, it, expect } from 'vitest';
import { CANONICAL_RULES } from '../rules';
import { calculateObservancesForYear } from '../engine';

/**
 * Baseline tripwire (docs/REVIEW_CHECKLIST.md #3.8 pattern), not a pass/fail
 * content gate. Confirmed 2026-09-24 via
 * scripts/audit-rule-approval-and-source-evidence.ts -- see
 * docs/audits/rule-approval-and-source-evidence-2026-09-24/receipt.json.
 * Re-confirmed 2026-11-07 after commit 99320ce ("promote 9 deferred Ekadashi
 * rules and unwithhold 25 Ekadashis under council review
 * founder:pt-prince-20261031", 2026-11-01 -- see
 * docs/content-reviews/ekadashi-series-2026-v1.md and
 * docs/reviews/RATIFICATION_PT_PRINCE_20261031.md) had already landed
 * before this baseline was next updated. Re-ran the audit script; the new
 * numbers below are that commit's real, ratified effect, preserved as a
 * second dated snapshot at
 * docs/audits/rule-approval-and-source-evidence-2026-11-07/receipt.json
 * (the 2026-09-24 one is left untouched as history, not overwritten).
 * total_rules 117->124 (+7, all landing in the implicit-default bucket, none
 * reclassified as requires_tradition_profile/externally_curated -- the two
 * blocked rules are still exactly pavarana-end-of-vassa and kathina, see the
 * next test). included 70->80 (+10); missing-citation 57->65 (+8, all 8 new
 * ekadashi-named slugs -- vaikunta/pausha-putrada/shattila/jaya/varuthini/
 * mohini/indira/papankusha-ekadashi -- consistent with every pre-existing
 * ekadashi rule also lacking a citation; nothing here fabricates one).
 *
 * Updated 2026-11-12: total_rules 124->127 (+3: the two Sikh Sahibzade
 * identities and rangwali-holi, all implicit-default); included 80->86 (+6:
 * guru-amar-das, guru-ram-das, guru-har-krishan and the two Sahibzade rules,
 * promoted because SGPC Nanakshahi 558 prints them and the founder decided
 * nothing is withheld; narasimha-jayanti, promoted with the founder-approved
 * sayahna window); missing-citation 65->66 (+1: narasimha-jayanti, whose window
 * source is recorded as unsourced; the five SGPC rules carry citations).
 *
 * Updated 2026-11-19: included 86->116 (+30: vasant-panchami, gudi-padwa,
 * ugadi, hanuman-jayanti, akshaya-tritiya, vinayaka-chaturthi, sankashti-chaturthi,
 * gita-jayanti, hartalika-teej, rangwali-holi, kartik-purnima, akshaya-tritiya-jain,
 * das-lakshana-dharma-begins, jain-new-year-pratipada, kartik-purnima-jain,
 * bodhi-day, parinirvana-day, sangha-day-loy-krathong, jain-diwali-nirvana-ladnun,
 * chintpurni-mata-chaitra-navratri, chintpurni-mata-sharad-navratri, onam,
 * shravan-somvar, mangala-gauri-vrat, vesak-buddha-purnima, magha-puja, asalha-puja,
 * vassa-begins-rains-retreat, ullambana-ancestor-day, losar-tibetan-new-year promoted
 * to launch_status: included under founder sign-off Pt. Prince Sharma 2026-11-19;
 * mahalaya-amavasya remains deferred per pitru-paksha-publication guard);
 * missing-citation 66->96 (+30).
 *
 * Updated 2026-12-04: total_rules 127->131 and implicitDefault 116->120.
 * Commit 7d3bf8c added four deferred Ekadashi definitions: padmini-ekadashi,
 * parama-ekadashi, mokshada-ekadashi and vaikunta-ekadashi-dhanurmasa. They
 * have no explicit derivability field, so they enter the implicit-default
 * count. This reconciles the test with origin/main, not a publication decision:
 * all four remain deferred, the blocked set is unchanged, and included/missing-
 * citation counts remain 116/96. No rule, date, source or approval is altered.
 *
 * Updated 2026-12-13 (founder asked for engine rules): shani-jayanti and vivah-panchami moved from
 * externally_curated (10->8) to computed and included; ahoi-ashtami added (total_rules 131->132).
 * implicitDefault 120->123, included 116->119, missing-citation 96->97 (shani-jayanti is a custom date with
 * no text to cite; vivah-panchami cites Mithila Varsha Kritya and ahoi-ashtami cites Narada Purana 1.117 for
 * the vrat, not for its day). None is council ratified.
 *
 * Updated 2026-12-15 (books decide the dates): 23 Vaishnava Ekadashi variant rules added (22 named and the
 * recurring one, total_rules 132->155), each computed and included: implicitDefault 123->146, included
 * 119->142, missing-citation 97->120. Their source is Hari Bhakti Vilasa; none is pandit reviewed.
 *
 * Updated 2026-12-15 (occasions the books date): the seven rules that were entered by hand are computed and
 * included (externally_curated 8->1, only pavarana-end-of-vassa left), Sarva Pitru is switched on, and 74 rules
 * were added (total_rules 155->229): implicitDefault 146->227, included 142->223, missing-citation 120->201.
 * Their day rules are readings of Dharmasindhu (the Mahadvadashis of Hari Bhakti Vilasa); none is pandit
 * reviewed and none of the new ones has card text.
 *
 * Updated 2026-12-27 (founder approved the list of 2027 and 2028 dates): pavarana-end-of-vassa takes its day from the
 * published Thai calendar, so it is computed and included. requiresTraditionProfile 1->0, implicitDefault 227->228,
 * included 223->224, missing-citation 162->163 (its source is in published_dates, not in citation).
   *
 * Updated 2026-12-22 (parked rules sorted by the books): mokshada-ekadashi moved from deferred to included
 * and gained its Vaishnava variant (total_rules 229->230): implicitDefault 227->228, included 223->225.
 * Both rows name their book (Dharmasindhu, Hari Bhakti Vilasa), so missing-citation is unchanged at 162.
 * Padmini, Parama and Dhanurmasa Vaikunta stay deferred; Pavarana and Kathina stay blocked.
   * Both 12-22 and 12-27 changes together: implicitDefault 229, included 226, missing-citation 163.
 *
 * These numbers are expected to CHANGE as scholar/product work classifies
 * more rules and sources more citations -- a change here is real progress
 * or a real regression, not drift to silently absorb. When this test goes
 * red, re-run the audit script, update the expected numbers, and say in the
 * commit message which rules moved and why (mirroring the harness
 * 988->574 reconciliation in CALENDAR_ENGINE_ASSESSMENT.md #3.8).
 */
describe('rule approval / source-evidence baseline (tripwire, not a content gate)', () => {
  it('derivability classification counts', () => {
    const counts = { explicit: 0, implicitDefault: 0, requiresTraditionProfile: 0, externallyCurated: 0 };
    for (const r of CANONICAL_RULES) {
      if (r.derivability === 'requires_tradition_profile') counts.requiresTraditionProfile++;
      else if (r.derivability === 'externally_curated') counts.externallyCurated++;
      else if (r.derivability === 'computed') counts.explicit++;
      else counts.implicitDefault++;
    }
    expect(counts).toEqual({
      explicit: 0,
      implicitDefault: 229,
      requiresTraditionProfile: 0,
      externallyCurated: 1,
    });
  });

  it('the only blocked rule is kathina', () => {
    const blocked = CANONICAL_RULES
      .filter((r) => r.derivability === 'requires_tradition_profile' || r.derivability === 'externally_curated')
      .map((r) => r.slug)
      .sort();
    expect(blocked).toEqual(['kathina']);
  });

  // Behavioral proof, not just a data check: the derivability gate
  // (engine.ts:176) must actually exclude it from the engine's real
  // computed output, in the actual production entry point -- not just be
  // classified correctly in rules.json. One real year, not two -- a second
  // year added rigor but roughly doubled this already-expensive
  // (full-astronomy, ~100s+) test's cost; confirmed it pushed this test
  // over even a 240s budget when run alongside the rest of the suite under
  // load. One year is already non-vacuous (see the both-directions check
  // below) and is the same scope materialize-commit.test.ts's own
  // full-year integration test uses.
  it('the blocked rule never appears in calculateObservancesForYear output (fail-closed, both directions)', () => {
    const occurrences2026 = calculateObservancesForYear(2026);
    const blockedSlugs = new Set(['kathina']);
    for (const occ of occurrences2026) {
      expect(blockedSlugs.has(occ.slug)).toBe(false);
    }
    // "Both directions" (#3.3): confirm the assertion above could actually
    // fail -- a rule that's ALLOWED through (derivability 'computed'/
    // undefined) genuinely does appear, proving this isn't vacuously true
    // because the whole engine call returned nothing.
    expect(occurrences2026.length).toBeGreaterThan(0);
  }, 360000);

  it('included rules missing a citation', () => {
    const included = CANONICAL_RULES.filter((r) => r.launch_status === 'included');
    const missing = included.filter((r) => !r.citation);
    expect(included.length).toBe(226);
    // 2026-12-20: 201 -> 162. The 39 Ekadashi rows now name the book their date rule follows (Dharmasindhu for
    // Smarta, Hari Bhakti Vilasa for Vaishnava). The citations say the readings are proposed, not pandit-checked.
    expect(missing.length).toBe(163);
  });
});
