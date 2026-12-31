# Shoonaya Agent Instructions

This file is for Codex and other coding agents.

Before changing files, follow `SHOONAYA_WORKFLOW.md` and `SHOONAYA_RULES.md`.


## Shoonaya Project Standards

### 1. Two-Repository Contract Ownership
- Treat `Sanatan Sangam/Shoonaya` as the backend/PWA repository and
  `shoonaya-mobile` as the Native repository.
- Any shared route, DTO, auth, content, notification, profile, or calendar
  change must be audited in both repositories.
- State explicitly which repository owns the canonical contract.
- Never maintain manually edited duplicate catalogues when a generated,
  versioned snapshot can provide Native offline support.

### 2. Calendar Governance
- Never derive an observance date in UI code when canonical,
  profile-qualified occurrence data exists.
- Never change `masaName`, evaluator flags, materialisation flags, council
  decisions, locked rows, or manual overrides outside an explicitly scoped
  calendar task.
- Never publish, notify, award karma, or present a final date for unresolved,
  disputed, fallback, unaudited, unverified, or withheld occurrences.
- Distinguish astronomical instant, local civil date, spiritual date,
  calendar profile, sampradaya, location and timezone.
- Calendar migrations must be tested against a shadow/Supabase branch before
  production.
- Apply committed, file-backed migrations with `supabase db push --linked`
  only after the shadow check and production preflight. Do not apply the SQL
  file through a migration API that assigns its own timestamp: that creates a
  remote history version different from the filename and can make a later
  `db push` replay a guarded data migration. After every application, run
  `supabase migration list --linked` and
  `node scripts/assert-supabase-migration-version.mjs <version>`; confirm the
  newly applied version matches locally and remotely, and review other
  one-sided entries before any `db push`. If an authorized direct application already registered another
  version, first verify the exact SQL and data result, then align the local
  filename to the recorded remote version and update all references; never
  blindly repair or delete migration history.

### 3. Spiritual Content Integrity
- Never fabricate scripture, mantra, quotation, translation, ritual rule,
  source, page number, source tier, rights status or council approval.
- Separate verbatim public-domain text, licensed text, sourced translation
  and Shoonaya-curated explanation.
- Unsupported content must remain withheld or explicitly labelled, never
  filled with generic prose.
- Tradition-specific claims must carry applicable tradition, sampradaya,
  region and source metadata.
- A public-domain original does not make a modern English translation of it free.
  Quote scripture English verbatim from a translation whose rights allow it and name
  the translator. Origin: on 2026-12-22 Dhammapada English was found following
  Buddharakkhita's (c) 1985 translation. Guard:
  `src/lib/__tests__/dhammapada-translations.test.ts`.
  Same class, 2026-12-27: the Gita 2.47 English in the Gita Jayanti story, the reader demo and `ai-personalise` followed a modern copyrighted
  translation. It is now Annie Besant's (4th edition, 1922), read on Wikisource. Guard: `src/lib/__tests__/gita-translations.test.ts`.
  Still open: `packages/sadhana-engine/supabase/seed/gita-full.json` and the `scripture_chunks` rows loaded from it carry that kind of wording
  under a "public domain" label nobody has checked.

### 4. Database and Auth Safety
- Derive user identity server-side; never trust a request-body user ID.
- Shared Native/PWA routes must explicitly support Bearer and cookie auth
  through the established helper.
- Private writes must be atomic, idempotent and protected by database
  constraints, not only application checks.
- Every migration requires RLS review, privilege review, rollback guidance,
  generated type updates and applied/unapplied environment reporting.
- **Mandatory Migration Root Cause & Impact Warning (ROC Pre-Flight)**:
  Before requesting approval or applying any database migration to production, always present a clear **Root-Cause Risk Assessment** covering:
  1. **Function Overload Trap (`PGRST203`)**: Does the migration alter argument types, names, defaults, or parameter order of an existing PostgreSQL function? In Postgres, `CREATE OR REPLACE FUNCTION` silently leaves the old signature intact if parameter types or positions change, creating an overload. PostgREST resolves RPCs by named arguments and will fail with `PGRST203` (HTTP 500) whenever two overloads share argument names. Any redefined function MUST explicitly include `DROP FUNCTION IF EXISTS <old_signature>` in the same migration.
  2. **Caller Contract & Mobile Client Compatibility**: Do active client versions (Android, iOS, web, background cron jobs) invoke this function or table with arguments matching the new signature? A breaking signature or return type change immediately breaks production devices.
  3. **User Data & Opt-Out Safety (Rule 6)**: Does the migration alter column defaults or execute data updates? Blanket updates (`WHERE col = false OR col IS NULL`) overwrite explicit user opt-outs and are strictly prohibited. Report pre-flight counts of `true`/`false`/`NULL` before any update.
  4. **Lock Contention & Concurrency**: Does the migration execute heavy DDL on active production tables (`ALTER TABLE ... ADD COLUMN NOT NULL`, index creation without `CONCURRENTLY`) that could cause statement timeouts or block live user traffic?
  5. **Rollback & Reversibility**: Verify that a tested, matching rollback file exists in `supabase/rollbacks/`.
- Never expose service-role credentials or production secrets.
- Don’t run `supabase db push`. It would push every unapplied migration, and production already has history drift. Apply migrations individually or through reviewed target scripts only when explicitly approved.
- Private Native API responses must stay `private, no-store`. For backend
  dependency failures, log an allowlisted operation stage, provider error code,
  duration and middleware request ID; never log raw provider messages, tokens,
  user content or user IDs. Return a stable retryable error code and preserve
  the request ID so it can be matched to the Native API-diagnostic record.

### 5. Cache and Identity Isolation
- Every persisted client cache must define its key dimensions: user, guest,
  profile, tradition, timezone/location, language and content version.
- Clear private caches on sign-out or account switch.
- Never display one user's cached profile-qualified data to another user.
- Offline data must disclose when timing/date information may be stale.

### 6. Notification Delivery
- Trace notification creation through eligibility, canonical occurrence,
  user preference, OS permission, local timezone, quiet hours, dedupe,
  database insertion, provider send, receipt checking and tap routing.
- Distinguish in-app notification creation from OS push delivery.
- Never claim delivery from token registration or a successful provider
  ticket alone.
- D-7, D-1 and D0 keys must not overlap with legacy tithi or OneSignal keys.
- Real-device evidence is required before calling Android/iOS push
  release-ready.
- A reminder-preference column must distinguish "never asked" from "asked
  and declined." A migration that changes a column's default may only
  backfill rows that are `NULL`. It must never touch a row already holding
  an explicit `false` — that value is a user's own prior choice, not a
  legacy artifact, and a blanket `WHERE column = false` backfill destroys
  the only record that choice ever existed. Before writing any such
  migration, run a count of `true`/`false`/`NULL` for every row first, so
  the number of real opt-outs at risk is known before the write runs, not
  discovered after.
- OS push permission and an in-app notification category are two separate
  consents. The system permission prompt answers only "can this app push at
  all"; it must never be read as an answer for every individual reminder
  category (quiz, japa, Brahma Muhurta, family remembrance, etc.), each of
  which needs its own default appropriate to how intrusive it is — a 4 AM
  wake reminder is not the same decision as a 10 AM quiz nudge, and
  defaulting both identically ignores that.
- Rolling a new default out to existing users (as opposed to new signups)
  must be a visible, dismissible in-app prompt, never a silent write to
  their row. The prompt preserves real consent; a backfill only overwrites
  the record of what consent existed.
- Why this rule exists: on 2026-10-25/26, two migrations
  (`20261025232000_default_quiz_reminder_enabled`,
  `20261026113000_default_all_notifications_enabled`) backfilled nine
  reminder columns with `UPDATE ... SET x = true WHERE x = false OR x IS
  NULL`, unconditionally overwriting any user's explicit opt-out alongside
  genuinely unset rows, with no way afterward to tell which rows had been
  which. One of the reversed columns, `wants_brahma_muhurta_reminders`, had
  been added as a deliberate opt-in (`20261011133334_brahma_muhurta_reminder_opt_in`)
  two weeks earlier specifically because waking someone at 4 AM needs real
  consent -- this silently reversed that decision without noting it was
  doing so. The project's free tier has no point-in-time recovery, so the
  prior values are unrecoverable. The matching Native-side defect --
  `getNotificationPersistencePayload` setting every reminder flag `true`
  regardless of whether the user tapped "Not now" on the OS prompt -- is
  recorded in shoonaya-mobile's AGENTS.md. This applies equally to human and
  AI-agent contributors.

- **The daily cadence limits live twice and must agree exactly.** The resolver
  (`src/lib/notification-cadence-policy.ts`, `notification-resolver.ts`) and the
  database (`notification_cadence_limit`, `notification_cadence_class` and the
  three functions that call them) enforce the same numbers. Change both in one
  commit; `src/lib/notification-cadence-parity.test.ts` reads the SQL and fails
  if they differ. If the resolver accepts a row the trigger refuses, the persist
  call raises and the WHOLE claimed batch, every user's candidates, returns to
  pending and retries every ten minutes until the offending candidate expires.
  Deploy a resolver that is stricter than or equal to the database before
  applying a migration that tightens the database, never after.
- **Classify history by type AND key, and classify only what both sides can
  see.** A generic bell row (`type = general`) carries its real type in its
  `notification_key`. A row that carries no `local_date` (the Mandali triggers
  write none) is invisible to the resolver, so it must be exempt on both sides
  or loaded on both; counting it on one side only is a standing disagreement.
  An unknown type is counted ("other"), never silently free.
- A new notification type is counted against the single daily "other" nudge
  until a person decides otherwise. Adding it to an exempt list is a product
  decision that needs the founder, because exempt rows are never suppressed.
- Why this rule exists: on 2026-11-10 the move from "five shared pushes a day"
  to "one other nudge a day" (engagement-cadence-v3) tightened the allowance
  from five to one, which turned every latent difference between the two sides
  into a batch-wide stall. Building it found two: the resolver classified
  `notifications` history by raw type while the database used type plus key (so
  a `japa:` bell row counted as an engagement push in the resolver only), and
  Mandali reaction rows were counted by the database while the resolver could
  not see them. Both were closed in the same change and are pinned by the parity
  test. This applies equally to human and AI-agent contributors.

- **A reset must not confuse unchanged values with unchanged choices.** The
  November 2026 reminder reset uses a preflight cohort count, one backup, and
  exact post-update row versions. Restore only columns touched by the reset,
  and skip any profile subsequently updated, including a same-value opt-out.
  Before cadence SQL changes, pause and drain the resolver; the v3 cron route
  verifies the database policy before claiming. Guards: the notification
  scratch migration harness and the resolver route compatibility tests.

- **A save must cost the same for an old user as for a new one, and one user per
  transaction.** The cadence readers filter `notification_schedule` and
  `notifications` by the stored `cadence_local_date`; never work a row's day out
  while reading history to count one day. That column is written by the
  `*_zz_cadence_date` triggers, which must run after the cadence guard (BEFORE
  row triggers run in name order). The resolver claims and saves one user at a
  time; a failure is recorded, a user that keeps failing while others succeed is
  parked, and nobody is parked when nothing at all could be saved. A resolver
  that saves nothing must tell a person: a pg_cron success only means the HTTP
  request was queued. Guards: `scripts/db-tests/verify-notification-resolver-redesign.sh`
  (old and new functions must decide identically), the "cadence readers stay
  limited to one day" tests, and the "one user per save" pipeline tests.
- Why this rule exists: found 2026-12-04. Every reminder in a batch was saved in
  one transaction that read each user's whole history, and from about 02:21 UTC
  on 28 November and 1-4 December the morning batches exceeded the 8 second
  statement timeout. The same rows were reclaimed and failed until they expired:
  28-30 quiz candidates a day since at least 23 November. Nothing recorded or
  reported it. This applies equally to human and AI-agent contributors.

### 7. Platform and Build Precision
- Keep these states distinct: committed, pushed, deployed, built, installed,
  launched and smoke-tested.
- Distinguish local Android APK/AVD, EAS preview standalone APK,
  Play production AAB, local iOS Simulator build and App Store/TestFlight IPA.
- Never claim an AVD or Simulator is updated without reporting the installed
  artifact/build identity.
- iOS Simulator cannot prove remote push delivery.

### 8. UI and Motion Verification
- Preserve established Shoonaya tokens and shared components.
- Do not redesign unrelated Home, Hero, navigation or profile surfaces.
- Verify Android and iOS, light/dark mode, text scaling, reduced motion,
  loading/error/empty/offline states and 44px touch targets.
- Do not claim pixel parity between PWA and Native; require equivalent
  content, actions, states, accessibility and platform-appropriate quality.
- Do not add animation dependencies or decorative loops without measured need.
- In Native flex rows, any text alongside an icon, badge, or sibling element must
  carry `flex: 1` (or `flexShrink: 1`) and explicit `lineHeight` so it bounds
  within parent padding without clipping or border bleeding.

### 9. Performance Evidence
- Measure before and after: request count, query count, render/mount count,
  bundle impact, cache behavior and server timing.
- Do not claim 60fps, 120Hz, lower CPU, lower memory or better battery life
  without repeatable device profiling.
- Prefer removal of redundant work over adding caching or infrastructure.

### 10. Delivery and Repository Hygiene
- Inspect both working trees before editing.
- Preserve unrelated and parallel changes.
- One scoped objective and one scoped commit per prompt.
- Report every changed file and prove unrelated dirty files were not staged.
- Never push, deploy, apply production migrations, trigger production
  notifications or start paid infrastructure without explicit approval.
- Report test results as passed, failed and skipped; never present only the
  passed count as the full denominator.

### 11. AI Provider Scope — Sarvam Only
- Sarvam is the sole active AI inference provider (`src/lib/ai/providers/inference.ts`,
  `packages/pramana-serve/src/provider-selector.ts`). `self-hosted` exists as a
  configured-but-optional fallback; no other provider is registered.
- Never add, re-add, or wire in Gemini, OpenAI, Claude-as-a-provider, or any
  other AI provider without an explicit, current request from the founder in
  chat. This has been decided and reverted multiple times across this
  project's history — a Gemini provider class, config fields, and a
  `google-gemini` fallback slot were silently reintroduced at least twice
  after removal, most recently 2026-08-24, before being deleted again. Do
  not treat the mere presence of old provider code, comments, or a stray
  file as license to restore it.
- Before touching `inference.ts`, `provider-selector.ts`, or `pramana-serve/src/providers/`,
  re-check this rule is still true (`grep -ri "gemini\|openai" packages/pramana-serve/src
  src/lib/ai` should return nothing but incidental comments/docstrings) rather
  than assuming a partially-present provider is intentional.

### 12. Image and Binary Asset Integrity
- An image's real format must match its file extension. Browsers and Next's
  image optimiser sniff content, so a JPEG named `.png` appears to work on the
  web, but the Native app copies assets from `public/relics/`, and Android's
  resource compiler (AAPT2) rejects such a file and fails the whole release
  build. Re-export the file in the format its name claims; for an opaque photo
  the matching extension (`.jpg`) is the right fix.
- Cut-out art (`public/relics/`, `public/images/clay-relics/`) must be a real
  PNG or WebP with a true alpha channel. Never commit a generator's
  checkerboard "transparency" preview, a screenshot or a flattened JPEG; open
  the file on a contrasting background before committing it. JPEG cannot carry
  transparency, so renaming cut-out art is not a fix.
- `npm run check:assets` runs first in `prebuild`, so a new offender fails the
  Vercel build instead of reaching users. Run it before committing or copying
  any image, in either repository; `npm run check:assets -- --strict` also
  lists the known offenders.
- Do not report image work as done, or call assets "transparent" or "verified"
  in a commit message, until the check passes and the art has been viewed on
  the page that uses it, in light and dark. A green test suite does not cover
  assets (see 7: committed is not built is not smoke-tested).
- Record provenance for generated or third-party art: tool, date and rights
  status (see 3). Assets copied between repositories carry their defects with
  them; run the check in both.
- `KNOWN_BROKEN_IMAGES` in `src/lib/image-asset-scan.ts` may only shrink. Never
  add a file to it; fix the artwork and delete the entry
  (`src/lib/image-asset-integrity.test.ts` enforces both directions).
- Art that arrives with a baked-in checkerboard is cut out with the Native app's
  `scripts/relic-cutout/` (shoonaya-mobile), then must pass `npm run check:assets`
  and be viewed over a bright contrast colour. Prefer the generator's original
  export with a real alpha channel.
- This is the twin of shoonaya-mobile's `lib/assetFormat.ts` and its AGENTS.md
  section 11; keep the rules in step.
- Why this rule exists: Android production build 46 of the Native app
  (2026-10-06) failed after a ~3 hour EAS queue because eight JPEGs named
  `.png`, each with a checkerboard baked into its pixels, had been copied from
  `public/relics/`. They entered this repository on 2026-05-14 (`1723fa6`) and
  are referenced by `public/landing.html`, the about page, the journal and
  marketing config, the festival emblem map and the kosh page; the live about
  page serves them as fully opaque JPEGs with grey or dark checker backgrounds
  (pixel-checked 2026-10-07). No step checked them. They were replaced with real
  transparent cut-outs on 2026-10-08. This applies equally to human and AI-agent
  contributors.

### 13. Client-Supplied Dates, and What an Error May Say
- A date or time that comes from a client is validated with `src/lib/iso-date.ts`
  (`parseIsoDate`, `isRealIsoDate`, `parseClockTime`) before it is stored,
  queried or computed on. Never accept a date on its shape
  (`/^\d{4}-\d{2}-\d{2}$/`), and never accept one because `new Date(x)` is not
  `NaN`: JavaScript rolls `2025-02-31` over to 3 March, so both let days that do
  not exist through. Bounds belong to the field (a date of birth is 1900 or
  later and not in the future); say so in the response.
- An engine that takes civil dates must refuse impossible ones itself, not rely
  on its callers. `birthLocalToUTC` does. Without that, the astrology engine
  computes a normal-looking chart for the rolled-over date and nothing fails: a
  wrong Kundali must be an error, never a quiet substitute.
- Reject with 400 and a machine-readable `code` and `reason`
  (`INVALID_DATE_OF_BIRTH`, `INVALID_TIME_OF_BIRTH`, `INVALID_DATE`,
  `INVALID_VALUE`). Postgres data exceptions (SQLSTATE class 22) and check or
  not-null violations (`23514`, `23502`) mean the client sent a value the column
  cannot hold: a 400, not a 500.
- Never return `error.message` from a database, provider or engine failure. It
  can carry table, column, query and value detail. Log the code and message
  server-side and return generic text. A `RangeError` that an engine raises on
  purpose for a bad input is the one safe message to show.
- Test the impossible days for every date field: 31 February, 29 February in a
  non-leap year (and in 2100), 31 April, month 13, day 0, a year before the
  minimum, and a future date. Store the normalised value, not the raw text.
- Why this rule exists: on 2026-10-09 a new Android build could not finish
  onboarding. The Native app sent `18081991` to `profiles.date_of_birth` and
  Postgres rejected it (22008). Auditing the server for the same class showed it
  was looser than the client: the profile route used `new Date(...)`, so
  `2025-02-31` passed and failed in Postgres as a 500 carrying the database's
  text; `calendar/day` and `journal/entry` checked shape only; and the chart
  route checked only that a date was present, so the engine computed a chart
  for the rolled-over date (`1991-02-30` became 2 March 1991) and only Postgres
  rejecting the raw value stopped it being saved; a path that computes without
  storing, such as the web Kundali page, would show it with no error. The Native
  app now validates before it sends (shoonaya-mobile AGENTS.md section 12); the server must not depend on
  that, because old builds, the web client and direct calls exist. This applies
  equally to human and AI-agent contributors.

### 14. Dharma Mitra Must Give the Same Answer Twice
- A person who asks Dharma Mitra the same question twice must get the same answer. People act on these answers, so
  two different answers to one question is a credibility defect, not a style variation.
- `/api/ai/chat` therefore (a) generates with `CHAT_TEMPERATURE` (0), never the provider default; (b) remembers, per
  person, the answer it gave (`ai_chat_answer_cache`, 14 days, first writer wins) and returns it for the same question
  without generating, charging the daily allowance or running retrieval; and (c) answers a request to *choose a date*
  for a wedding, home entry, business start or journey with one fixed, tradition-neutral reply
  (`src/lib/ai/decision-intent.ts`) directing the person to a trusted, qualified teacher or elder. The model never picks
  a date for a decision.
- The remembered-answer key (`buildAnswerCacheKey`) must contain everything that can change the answer: the
  normalised conversation, language settings, the profile fields the prompt uses, the system-prompt fingerprint, the
  grounding corpus version and the model. When you add an input to the prompt or the retrieval, add it to the key.
  When the grounding corpora are re-indexed or replaced, bump `GROUNDING_CORPUS_VERSION`, otherwise people keep being
  served answers written from the old text. The calendar date is in the key only for date-relative questions.
- Remembered answers are never shared between people. The `mode` requests (Dharam Veer, festival rules) and the
  deterministic upcoming-vrat list are not remembered. The question/context are represented by a hash rather than
  stored in plaintext; answer text is stored and may echo user-provided details. A failing or missing cache table must
  never fail a question: the route falls back to generating.
- A repeated first-turn question in the same chat may reuse its original context-free answer only while that first turn
  remains at the start of the submitted history. Do not reuse that answer for a contextual follow-up or infer that a
  truncated history starts at the beginning of a conversation.
- Do not "fix" a wrong remembered answer by shortening the expiry. Correct the cause (prompt, corpus, model) and let
  the fingerprint or corpus version change the key.
- Why this rule exists: on 2026-10-29 the founder raised that the same question could get two different answers. The
  cause was in the code: the Sarvam provider samples at 0.3 by default, nothing remembered an earlier answer, and
  decision questions went to free generation. Temperature 0 alone does not make a hosted model repeat itself word for
  word, which is why the memory exists. Not covered: a person who rephrases the question, or asks it in another
  language, may still get a differently worded answer. The Hindi and Punjabi decision replies need review by a
  native speaker. Rephrased questions, contextual repeats, or a first turn no longer present in submitted history may
  still receive a newly generated answer. This applies equally to human and AI-agent contributors.

## Required Behavior

- Read the relevant `.claude/agents/*.md` role file before implementing specialized work.
- Keep edits scoped to the user request.
- Preserve existing working flows and completion logic.
- Do not revert unrelated user or Claude changes.
- Use existing local patterns before introducing abstractions.
- For reviews, lead with findings, risks, and file references.

## Verification

Run targeted checks for touched files. For code edits, also run `graphify update .` after the change.

If full TypeScript is blocked by the known `ProfileClient.tsx` issue, say that directly and still run useful narrower checks.

## Reporting

Final responses must include what changed, checks run, and remaining risk. Do not claim a clean build unless it was actually verified.

## Calendar Engineering Rules

Binding for anything touching `packages/panchang-engine`, `packages/panchanga-core`,
`packages/dharma-rules`, `src/lib/calendar/*`, or the `observance_*` tables.

Specifications are authoritative: `docs/calendar-domain-model.md`,
`docs/astronomy-conventions.md`, `docs/calendar-profiles.md`,
`docs/festival-rule-schema.md`, `docs/calculation-examples.md`,
`docs/CALENDAR_RULES_AND_VERIFICATION.md` (supersedes the archived
`docs/archive/source-governance.md`). Current state and open work:
`docs/CALENDAR_ENGINE_ASSESSMENT.md`.

1. **Never hard-code Gregorian festival dates.** A date belongs in an occurrence row
   produced by a rule, or in a council-approved `manual_date_override` — nowhere else.
   Two recorded exceptions: `FOUNDER_DATES` in `src/lib/calendar/founder-dates.ts`, two
   dates the founder set on 24 December 2026 (only the founder adds one), and rules of family
   `published_dates`, whose dates are read off another calendar's own list (last section).
2. **All astronomical timestamps are stored in UTC.** ISO-8601 with `Z`.
3. **All displayed times must use an IANA timezone.** Fixed offsets like `+05:30`
   are forbidden in storage and in computation.
4. **Calculation location and tradition region are separate concepts.** Never derive
   a calendar profile from GPS; never compute a user's timings from a region's
   reference city.
5. **Festival rules must be represented as versioned data**, not code. Adding a
   regional or sampradāya variant must never require an engine change.
6. **Every occurrence must include its rule version and explanation.** An occurrence
   without `versions`, `reasons`, `profile`, and `location` must not be persisted or
   displayed.
7. **Never silently choose between recognised traditions.** Return all recognised
   variants; mark the user's as primary; never imply another is wrong.
8. **Do not modify astronomical conventions without updating the ADR.** Anything
   marked `[C]` in `docs/astronomy-conventions.md` is a breaking change requiring a
   version bump, re-materialisation, and a golden re-run.
9. **Every rule change requires golden test cases.** A rule at `approved` without a
   sourced golden fixture fails CI.
10. **A passing unit test does not prove religious correctness.** Items marked `[S]`
    require a named human reviewer's ratification (`docs/CALENDAR_RULES_AND_VERIFICATION.md`);
    engineering may implement and flag, never ratify.
11. **Do not label a calendar result universal unless it is astronomical data.**
    Layer A is universal; Layers B and C are always profile-qualified.
12. **Use appropriately precise calculations.** Respect the tolerance budget in
    `docs/astronomy-conventions.md` §1.2 — tithi boundaries to ≤ 60 s. Never return
    an estimated boundary; return `null` and a diagnostic.

13. **One concept, one implementation.** Do not add a second copy of astronomy,
    a constant table, a solver, or a data source. If a transitional duplicate is
    genuinely unavoidable (e.g. a corrected implementation beside a load-bearing
    buggy one), you **must** register it in `docs/CALENDAR_ENGINE_ASSESSMENT.md`
    §7 with an explicit retirement gate, and say so in your report. **An
    unregistered duplicate is a defect** — a fix applied to one copy silently
    misses the other, which is exactly how defects D1/D2 were created.

14. **Every change and every review runs `docs/REVIEW_CHECKLIST.md`.** It is the
    coverage contract. §2 is the evidence rule: every reported number must be
    printed by a committed script runnable with one command, no hardcoded
    conclusions, and a source is a citation with query parameters — not a label.
    §3 is the standing invariant list: cardinality, detection capability, both
    directions, detection-vs-behaviour, degenerate inputs, frames and units,
    compensation, scope honesty. Checking a change against its own task
    description is **not a review** — that is a closed loop, and it is how D15's
    cardinality gap, D26 and D28 all reached `main` past a green suite. Sign off
    per §5: for each §3 heading, clear / finding / not-applicable-because.
    **Silence is not an answer.**

15. **Never hand-write physics; always own the dharma.** Every astronomical
    calculation delegates to `astronomia` through the astronomy adapter — the
    only file permitted to import it. Ayanāṁśa, tithi/nakshatra/yoga/karana,
    muhurta windows, the Vedic day boundary, civil-date ownership, §8 policies
    and all of Layers B and C are ours and always will be. **The test:** if it
    would be identical for an observatory in Chile, it belongs to astronomia.
    If a Hindu calendar concept appears in its name or reasoning, it is ours.
    Where astronomia genuinely lacks something, that is a documented exception
    recorded in `docs/CALENDAR_ENGINE_ASSESSMENT.md` §7. See
    `docs/ASTRONOMY_BOUNDARY_PLAN.md`. **All 11 defects D18–D28 were in physics
    we wrote; none were astronomia's** — this rule exists because of that
    evidence, not on principle.

Additional hard constraints:

- **Layer discipline:** Layer A must not import Layer B or C; Layer B must not import
  Layer C. A violation is a defect even if the output looks correct.
- **Before adding a helper, grep for it.** `normalizeAngle`, `computeAstronomy`,
  month-name arrays and boundary solvers already exist. Import, do not redefine.
- **The mobile vendored tarball is a release artefact, not a copy to edit.**
  Re-vendor from source; never hand-modify `vendor/*.tgz` contents.
- **Swiss Ephemeris** must not be enabled without a recorded commercial-licence
  decision. Keep the existing `licenseMode: 'undecided'` guard.
- **No scraping** of commercial panchāṅga services. See
  `docs/CALENDAR_RULES_AND_VERIFICATION.md` ("No scraping, no bulk import").
- **LLM output is never a source.** Triage signal only; it may not set
  `review_status` or write a published date.

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost)

## Notification Target Integrity (2026-10-30)
- Notification URLs carry event context: weekly summaries open `/my-progress`; Pitru Paksha candidates carry the reviewed occurrence civil date in `/panchang?date=YYYY-MM-DD`. Never replace that date with the delivery/tap date. The legacy producer preserves its existing calculation-context date; this is not a new calendar approval or a change to its eligibility rules.
- Mandali locators are not access grants. `/api/mandali/notification-target` rechecks the current profile, membership, both block directions, mutes, hidden content, comment parent/deletion and connection participants before returning an item. Failure to read safety state must fail closed, never become empty exclusions. Use public usernames, not private legal names.
- Trigger-generated `action_url` flows to push `data.url` unchanged. Unknown legacy target formats and block/report acknowledgements open the recipient's own notification receipt; never guess a post from an undocumented key or reveal blocked/reported content.
- Key formats are read from the writing trigger, not assumed. `trg_notify_mandali_comment` (AFTER INSERT on `post_comments`) writes type `mandali_comment`, key `mandali_comment:<comment_id>`; there is no `mandali_mention` type. The definition of `notify_mandali_comment` exists only in production, not in `supabase/migrations`: a drift to close separately. A connection-request view describes the other person (`counterparty`), never the requester.
- Origin: the 2026-10-29 notification review found weekly summaries still opening Home, dated Pitru notifications losing their event date, and all Mandali targets opening the hub. The implementation review also found `getUserSafetyState` discarded query errors, which could bypass block/mute/hidden exclusions when resolving a notification. Guards live in `mandali-notification-target.test.ts`, the producer tests, and `scripts/notification-routing/verify-migration.sh`. Device delivery remains a separate release gate.

## Notification Tap Records (2026-11-10)
- A tap row (`notification_taps`) holds the account, the notification key, its type, when, whether the app was already open, app version and platform. It never holds a title, body, URL, route or any client-chosen text, and the route refuses a body that carries a user id or a type. The account comes from the session; the **type and the send time come from our own send log** (`notification_deliveries`), and a key that does not match a push actually sent to that account records nothing. Do not add a field the client can fill with free text, and do not take the type from the request.
- Whether a tap may be recorded is decided in one function, `notification_tap_recording_allowed`, and fails closed. It follows the product-measurement consent (`consent_product_analytics`, plus `consent_religious_data` for anything that could reveal practice, and any type nobody has classified). Changing that rule is a policy decision for the founder and needs the privacy wording changed with it; never widen it in the route or the app.
- The push payload carries each recipient's `notificationKey`, built with the same expression as the delivery audit, and a caller's own `data.notificationKey` never wins. If the audit key and the payload key ever differ, every tap silently becomes "unmatched".
- Rows are kept 90 days (purge at 21:45 UTC), cascade with the account, are purged when consent is withdrawn, and are in the data export. The operator summary returns counts only and never a smaller group than 5 accounts. The live policy promises 20 for product measurement; do not quote a number from the summary without saying which floor applied.
- Why this rule exists: on 2026-11-07 the notification audit found nothing recorded that any notification was tapped, so no change to cadence or wording could be judged. Building the recorder found the first draft clamped an impossible timestamp (a tap stamped before its own send) up to the send time, which would have invented zero-latency taps; the SQL test now refuses it. Guards: `supabase/tests/notification_tap_tracking.test.sql`, `src/app/api/native/notification-taps/route.test.ts`, `src/lib/push-server-tap-key.test.ts`.
- Not verified: a Supabase branch, concurrency between a tap and a consent withdrawal (the row lock is checked in the source only), and any device.

## A Deleted Account Is Not an Outage (2026-10-30)
- Bearer tokens are verified locally against the pinned JWKS, so a deleted account's token stays valid until it expires. A native route that must have a profile row (`home-summary`, `progress-summary`, `profile/bootstrap`, `shloka/today`) repairs a missing one through `resolveAuthProfile` (`src/lib/auth-profile.ts`). When that insert fails with SQLSTATE `23503` naming `profiles_id_fkey`, the database has said the `auth.users` row is gone: answer **401 `AUTH_REQUIRED`** through `getDeletedAccountResponse()` so the client refreshes, is refused, and signs out. Every other failure -- a stalled read, a timeout, a missing client, any other constraint or code -- stays a retryable **503 `PROFILE_UNAVAILABLE`**. A slow database must never sign anybody out; match the constraint name, never the code alone, and never infer "deleted" from "the profile read failed".
- `ensureAuthProfile` stays as a wrapper returning `null` for every non-ready outcome. The web sign-in callbacks (`auth/callback`, `auth/destination`) keep it: they handle freshly authenticated users, who cannot be deleted accounts. A new route that repairs a profile for an existing session uses `resolveAuthProfile`, not the wrapper.
- A screen that needs one slice of Home (today's shloka, a streak) calls a route that computes only that slice. It must not call `home-summary` and discard the rest: a slow calendar, observance or Dharm Veer query then holds an unrelated screen open. `shloka/today` returns the same `sacredText` that `home-summary` builds, from the same `buildDailySacredText(profile, getDayOfYear())` call, with no calendar work.
- Origin: on 2026-10-30 (23:30-23:34 UTC) a Supabase stall made `home-summary` answer 503 for every user, and at 23:36:04 UTC a separate session for a deleted account (profile insert failing `profiles_id_fkey`) was answered with the same retryable 503, so the app retried it forever. The Shloka screen, which read only `sacredText` from `home-summary`, hung with it. Guards: `src/lib/auth-profile.test.ts`, the deleted-account cases in `home-summary.test.ts`, `progress-summary.test.ts`, `api-auth-routes.test.ts` and `shloka/today/today.test.ts` (each mutation-checked: matching any `23503`, never reporting `user_deleted`, or answering 401 for a stall makes one fail).
- Not verified: a deleted account's device actually reaching the sign-in screen. Reading `@supabase/auth-js` 2.110.0 shows a non-retryable refresh failure removes the session and emits `SIGNED_OUT`; that has not been observed on a device.

## A Day Is Named From the Calendar, Not From the Tithi of One Hour (2026-12-22)

- "Pradosh Today", "Ekadashi Today" and the like come from `observance_occurrences`. Never name a day, or send a message
  about one, from `tithiIndex` at noon, at 05:00 or at send time: each has its own day rule (evening for Pradosh, night for
  Shivaratri). Home and the reminders go through `src/lib/tithi-day-names.ts`.
- Sikh, Buddhist and Jain days with no calendar rows are still named from the tithi, each in its own tradition's words
  only. Everyone else, including a profile with no tradition, hears of a day only when the calendar holds it. A gap in the
  calendar therefore shows as nothing; fix the gap.
- Masik Shivaratri has no calendar rows, so it is not named or sent. Add rows by a book rule before bringing it back.
- Origin: 2026-12-22. Home said "Pradosh Today" because Trayodashi still ran at noon; the calendar had the 21st. In 2027
  at Ujjain the noon rule names Pradosh on 8 wrong days of 25, and the 08:00 rule sends Masik Shivaratri on 9 of 13 days
  with no Chaturdashi at the coming midnight. Sikh users were also sent "Worship Ganesha today". Guard:
  `src/lib/__tests__/tithi-day-names.test.ts` (4 request tests proven red with the fix reverted). Not verified on a device
  or in production.
- Not covered: the retired web screens still call `getTodaySpiritualPulses` directly.

## Retired Notification Types (2026-11-10)
- A notification type that is retired is refused at delivery (`RETIRED_NOTIFICATION_TYPES` in `src/lib/notification-delivery-policy.ts`, reason `notification_type_retired`), not only stopped at its producer. Removing a producer leaves rows already queued, and a retirement that waits for the queue to empty, or for a data fix, is not a retirement.
- The daily digest (`daily_digest`) is retired. It sent AI-written "facts" about deities and tithis, which no council had reviewed and which carried no source, to every account with no setting to turn it off. It must not return without sourced, reviewed content and a preference that is off by default. `src/lib/content-generation-invariants.test.ts` fails if a digest cron, route, catalogue entry or any source naming the type reappears.
- Removing a cron means removing its `CRON_CATALOGUE` entry in the same change, or the admin view reports a missed run.
- Origin: the 2026-11-07 notification audit found the digest was the largest counted sender (331 queued in 30 days) with no switch; on 2026-11-10 it was retired and its 713 stored digests and 362 variants purged with the founder's approval. Not verified: a deploy, and that the production cron stops (see `docs/notifications/DAILY_DIGEST_RETIREMENT.md`).

## Sanskara Public Error Reasons (2026-10-31)
- Map Sanskara refusals by both SQLSTATE and the exact reason. SK409 includes version conflicts, reused request IDs and duplicates; SK422 includes limits and other rule refusals. An unknown reason gets generic text for its SQLSTATE, never raw database text.
- A new reason in a Sanskara migration must have reviewed public text in SANSKARA_REASON_ERRORS; native-sanskara.test.ts scans the migrations and fails when coverage is missing. Origin: Native prompt preparation found version conflicts were reported as reused request IDs and every rule refusal as a limit.
- save-private uses the private row version, or 0 when no private row exists. Never substitute the record version.

### Saved Golden Fixtures Never Verify a Date
- `verify:calendar` compares the engine with `public.golden_fixtures`. If that read fails in CI, the check fails. A retry may ride out a short blip, but CI never falls back to a saved copy, because a passing run would then say nothing about the current ratified dates.
- `packages/dharma-rules/__fixtures__/cache/` is for offline local work only, behind `DHARMA_FIXTURES_OFFLINE=1`, and such a run says that it verifies nothing. A normal test run neither reads nor rewrites those files.
- A push skips `verify:calendar` only when nothing it imports changed (`scripts/ci/calendar-check-scope.mjs`); if the changed files cannot be worked out it runs, and it runs in full every night, because golden fixtures can change in the database with no commit. `packages/dharma-rules/harness/calendar-check-scope.test.ts` fails if the check comes to import a file the scope does not cover.
- Origin: on 2026-11-06 `faa3969` made the harness fall back to the saved copies on any database failure, including in CI, so the calendar check could go green during an outage. Guard: `packages/dharma-rules/harness/fixture-loader-offline.test.ts`.

### The Homepage Calendar Is a Daily Snapshot, Not a Live Query
- `public/landing.html` reads `GET /api/public/calendar/upcoming`, never `/api/calendar/upcoming`. The route takes no cookies or auth, and serves a snapshot (`src/lib/calendar/public-calendar-snapshot.ts`) cached for 24 hours and built from the guest response of `/api/calendar/upcoming`, so there is one governed source for dates. Only `resolved` and `reviewed` occurrences with a valid civil date enter it.
- A failed refresh throws, so the last good copy keeps serving. Past 7 days a copy is refused and the page says the calendar could not load. A copy older than 36 hours says "as of <date>" on its cards, and dates that have passed are dropped in the browser. The browser gives up after 8 seconds.
- Any route that can change a published occurrence calls `invalidatePublicCalendarSnapshot()` in the same change. A withdrawn date then disappears within the 5-minute CDN time. A write made outside these routes (a script, a migration, a console edit) does not invalidate: follow it with the admin flush-cache route, or it can stay visible for up to a day.
- What would make this stop working: a new write path without the invalidation; caching the route longer at the CDN; or personalising it. With the database down and no cached copy yet (a first request after a deploy or an invalidation), the preview shows the could-not-load message rather than dates.
- Why this rule exists: on 2026-11-05 the homepage sat on "Loading reviewed observances…" for about 90 seconds and then failed on repeated requests, because each CDN miss queried the database while Supabase was timing out (Cloudflare 522 from the project, statement timeouts from about 08:00 UTC). Guard: `src/lib/calendar/__tests__/public-calendar-snapshot.test.ts` (4 checks proven red with the homepage and one write route reverted). The failure path was checked in a local browser with the database down; a successful refresh against the real database and the behaviour on Vercel's cache are not yet verified.

## Lock-Screen Discretion (2026-11-12)
- A person who switched on `profiles.notification_discreet_mode` is sent only the neutral line ("Shoonaya" / "You have a new notification.") in place of a push's title and body. It is applied in `src/lib/push-server.ts`, the only code that talks to Expo, so no producer can bypass it. Never rely on the phone's own preview or lock-screen settings for this: the app cannot force them.
- Read the preference immediately before each Expo batch. For regular notifications, full text requires an explicit false. A missing profile, missing column or failed read uses the neutral line. Security notices are the one exempt type. The authenticated readiness endpoint must ship with this sender; the column alone cannot enable the Native switch.
- Only `title` and `body` are replaced. The tap destination and type travel in `data`, are not displayed, and must survive, or a tap opens the wrong screen. Do not put wording in `data` that you would not show on a lock screen if a platform ever displays it.
- A new notification type is covered automatically. Adding a type to `DISCREET_EXEMPT_TYPES` shows its text to people who asked for discretion and needs the founder's decision.
- Never send a new Android `channelId` to an app that has not created it: Expo does not display the notification at all. See `docs/notifications/LOCK_SCREEN_DISCRETION.md`, section 6.
- Why this rule exists: founder queue item 4 (2026-11-08). Not verified: a device, or how the neutral line looks on a locked screen or watch. Guards: `src/lib/push-server-discreet.test.ts`, `src/lib/discreet-recipients.test.ts` (19 mutations each proven red).

## Admin Pages Are Dark Glass: Colours Go Through One Policy (2026-11-14)
- Every admin route except the overview and the login page is shown inside `.admin-pages` (`AdminShell`, chosen by `src/lib/admin-surface.ts`). The scope is made of three layers: dark tokens and the site card classes (`src/app/admin/admin-pages.css`), and one generated rule per hard-coded palette colour class (`src/app/admin/admin-pages.generated.css`, built from `src/lib/admin-dark-pages.ts`). The older light-theme overrides in `globals.css` (grey and amber text forced dark, some with `!important`; cards forced white) still exist and are out-weighed, not removed, so the generated text rules are `!important` and tripled in specificity.
- A fill and a text colour of the same shade need different dark values, so the policy is per property (`bg-amber-100` becomes a dark tint, `text-amber-800` becomes a light amber, `bg-emerald-600` stays). Change a number in the policy and run `npx tsx scripts/generate-admin-dark-pages.ts`; never edit the generated file.
- Adding or changing a palette colour class on an admin page (`bg-lime-50`, `text-gray-700`...) makes `src/lib/admin-dark-pages.test.ts` fail until the generated file is regenerated: that is the check that a new class has a dark value. Colours built at run time (`bg-${x}-100`) cannot be seen by it; write the whole class name. A new CSS variable an admin page uses needs a dark value in `.admin-pages`, or its fallback is used.
- A preview that imitates what a recipient sees (an email, a social post, a chat bubble) must stay light: mark its container `admin-light-island` (the marketing campaign previews are). The colour rules skip it and `admin-pages.css` restores the light tokens inside it.
- A route that cannot be made readable goes in `LIGHT_SHEET_ROUTES` (`src/lib/admin-surface.ts`) and is shown on the light panel again; the list is empty.
- Why this rule exists: 2026-11-14, the admin was restyled to a dark glass scene with the older pages (58 files, 4,857 colour classes, 589 distinct) still written for a light surface. Rewriting the class names was rejected (huge diff, and a same-shade fill and text need different values anyway). Guard: `admin-dark-pages.test.ts` and `admin-surface.test.ts` (six mutations proven red). Checked in a local browser on mock data: 27 admin screens (most in empty or sparse states) and the Users page at phone width. Follow-up the same day rendered the marketing campaign detail, tirtha chapter, tirtha review and social post pages on mock data (found and fixed the recipient previews turning dark). Not checked: real admin data, other browsers, the reduced-transparency fallback.

## A Stale Page Reloads Once After a Deploy (2026-11-15)
- A visitor whose page was loaded before a deploy can ask for a JavaScript chunk the new deployment no longer serves: webpack throws "Loading chunk N failed" (`ChunkLoadError`). Re-rendering cannot fix it, because the page still carries the old build's file names; only a full reload fetches the new ones. `src/lib/chunk-load-recovery.ts` recognises the error and reloads the tab once; `ClientErrorReporter` (window errors and unhandled rejections), `src/app/global-error.tsx` and `src/app/(main)/home/error.tsx` call it before they report.
- A recovered failure is not reported as a crash. A repeat inside one minute in the same tab is not a deploy, so the guard refuses the second reload, the error page stays (its button then reloads rather than re-rendering) and the failure is reported as before. With no usable `sessionStorage` it never reloads, because it could not prove it is not a loop.
- What would make this stop working: a new error boundary or handler that reports without calling `recoverFromChunkLoadError` first; changing the message patterns (webpack's wording is the contract, a new bundler may change it); or removing the guard.
- Why this rule exists: on 2026-11-15 a HIGH "New Client Crash: ChunkLoadError on /features/mandali" alert was raised at 05:33:56 UTC, about seven minutes after the 05:26 UTC commits to main. Probable cause: a deploy under an open tab (not confirmed against Vercel's deploy log; Vercel Skew Protection was not checked and is a project setting). The app had no recovery: the error page's "Try again" re-rendered the same old bundle. Guard: `src/lib/chunk-load-recovery.test.ts` (5 mutations each proven red). Not verified in a real browser against a real deploy.

## Sikh Dates Come Only From a Printed SGPC Edition (2026-11-25)
- For every `tradition: sikh` rule except `lohri` and `sahibzade-shaheedi-diwas` the engine emits only dates printed in a loaded SGPC edition (`isSgpcOnlySikhRule`, `NanakshahiHandler`; today only Samvat 558, 2026-27). In both `buildOccurrencesMap` and `buildOccurrencesMapCorrected`:
  a rule with no printed row emits nothing and is never calculated (a calculated date would carry no SGPC provenance); and a printed date is emitted even for a rule-year listed in
  `disputed_years`, because the dispute concerns the lunar calculation Sikh rules do not use. The SGPC lookup runs BEFORE the publication gate. Founder decisions 2026-11-25 ("ignore those that don't have a printed row"; "for Sikhs always keep SGPC for now").
- Origin: commit 7ebdf70 (2026-11-20, "resolve SGPC scope") let a rule with no printed row fall through to a calculated date (guru-ravidas-jayanti 2026-02-01, outside every loaded edition, no provenance) and moved the gate in front of the SGPC lookup,
  which also withheld the printed 2027-02-20. `sikh-sgpc-only-engine.test.ts` failed on main from then until this fix; it names the one printed date that rides on a disputed year so a change there is a decision, not a silent drop.
- "For now": when a second edition or a calculated Sikh policy is adopted, change this rule, the engine and the test together. Not verified: what the publication and approval steps downstream of the engine do with the newly emitted 2027-02-20 occurrence.
- Amended 2026-12-24. Every writer of a Sikh row leaves SGPC proof on it, or the read check hides a correct date: the on-demand writer adds it after its upsert
  (`addMissingSgpcProof`), and the daily writer also adds it to a row whose date did not move. Proof is only added where a row has none (`sgpcProofToAdd`), never
  rewritten, and never on a locked or overridden row. The read gate (`filterWithheldJoinedRows`) lets a proven, printed date through a disputed year, as the engine does; a deferred or not-computable rule stays held there.
  Origin: 24 correct rows had been saved without proof since 2026-11-12, and Guru Ravidas Jayanti 20 February 2027 was still held back. Guard:
  `__tests__/sikh-sgpc-proof.test.ts`. A data clean-up the same day removed 145 old Sikh rows and stamped those 24 (production, founder-approved).

## Public Pages Say Only What Is True of That Page (2026-11-26)

- A lunar month shown to a person comes from `lunarMonthLabel` (`src/lib/calendar/lunar-month-label.ts`), never from `PanchangData.masaName`. That field is the legacy solar-derived index (D1), one to two months off, and stays byte-identical for the legacy rule path. Śukla paksha has one name; Kṛṣṇa paksha shows both, marked (Amanta) and (Purnimanta). If the month cannot be solved, or there is no festival date, show nothing. A Nanakshahi month is solar: never show a lunar month as one.
- Structured data on a page describes what a visitor can read on that page. No FAQ, SearchAction or app store listing in the site-wide block; a marked-up question and answer match the visible text exactly. Add the App Store back when the listing is live.
- A title, description or introduction promises only what the page it leads to shows. The festival list and festival pages offered "Muhurta" and "puja windows" that no city page gives (removed 2026-12-24; guard: `marketing-page-layout.test.ts`).
- The text version of a page (`api/content-negotiation`) gives the page's own date and facts, never today's times under a festival's name (the festival city text did until 2026-12-24, with no date at all; guard: `festival-city-markdown.test.ts`).
- `lastModified` in `sitemap.ts` is a real date or absent, and every `/features/*` link names a `marketingFeatures` slug. A FAQ answer is in the server HTML, hidden with `hidden`, not left out until opened.
- A page about a yearly festival names the upcoming year (`selectUpcomingFestival`, `festival-city-facts.ts`), never `new Date().getFullYear()`. It picks among published dates only; a year with none published says so in the title, summaries and body.
- A made-up address is refused in the middleware (`isUnknownPublicPath`, `festival-routes.ts`), which answers before any page work. It was added because `app/loading.tsx` streamed every page until 2026-12-24, so a `notFound()` inside a page was sent with status 200. A new public page family with a slug still adds its check there.
- Origin of those two: found 2026-12-13, fixed and not released, redone 2026-12-23. Passed festivals were titled 2026 and `/festivals/<anything>/<city>` rendered an indexable page. Guards: `upcoming-festival.test.ts`, `festival-routes.test.ts`, `middleware.test.ts`.
- Origin: an SEO audit of 2026-11-26 found "Masa: Kartika" on the Gita Jayanti city pages. All 300 city pages, `/panchang/today` and the embed printed `masaName`; every page carried four FAQ entries and an App Store link that returns 404; 14 of 16 FAQ answers were missing from the HTML; 780 of 792 sitemap entries had one shared build-time date. Guards, each proven red with its fix reverted: `lunar-month-label.test.ts`, `festival-city-facts.test.ts`, `public-page-seo.test.ts`. Not closed: city pages still compute their own festival dates (founder decision), and Native's Panchang screen still shows `masaName`.

## A Cached Answer Belongs to the Release That Made It (2026-12-23)

- Next's data cache outlives a deployment. A cache of anything the code decides (published dates, eligibility gates)
  has the release in its key (`serverReleaseIdentity().sha`) and carries `PUBLIC_CALENDAR_TAG`, so every write that
  calls `invalidatePublicCalendarSnapshot()` clears it. The homepage snapshot keeps its last good copy across releases
  on purpose, so that a stalled database cannot empty the preview.
- The public navigation bar is fixed and 80px tall: a page under it starts its own content below that.
- An opacity modifier on a `var()` colour (`bg-[var(--x)]/95`) produces no CSS in Tailwind 3 and fails silently. The
  navigation bar was see-through from this until 2026-12-24, unreadable on dark pages. Use a variable that carries its
  own alpha, or `color-mix`. Many other uses of the form remain and render without that colour.
- Origin: after the 2026-12-23 release made Guru Purnima publishable, `/festivals` showed 18 Jul 2027 while
  `/festivals/guru-purnima` still said 2026 with no date, from an answer cached under the previous release, which had
  withheld it. The gate was right both times and was not changed. The same day, headings were found under the bar on the
  three festival page types and `/kumbh-2027`, and `/festivals` said 15 metros beside 69 cities. Guards:
  `festival-cache.test.ts`, `marketing-page-layout.test.ts`. A release with no database answering now has no earlier
  copy of a festival date to fall back on, as already happens each day at midnight IST.

## Privileged Profile Fields and Family Membership Are Written by the Server Only (2026-12-07)

- `profiles.is_admin`, `is_banned`, `ban_reason`, `is_pro` and `kul_id` are changed only by the service role or a SECURITY DEFINER function. The trigger `guard_profile_privileged_fields` refuses a change or a privileged insert from `authenticated` and `anon`. A new column that grants access, a status or an entitlement joins that trigger and its probes in the same migration.
- `kul_members` rows are created by `create_kul` / `join_kul` or the service role. Never give an API role INSERT on a table whose rows grant access to other people's data when the only check is `user_id = auth.uid()`: that lets a person choose the group.
- A TypeScript allow-list is not protection: anyone signed in can call the database directly. Review column privileges, policies and triggers, not the route.
- Origin: the 2026-12-07 security review and a read-only production catalog check found any signed-in person could make themselves admin, lift their own ban, point their profile at another family or join any family as guardian. Production showed no sign of it (0 admins, 0 banned, every membership a self-created Kul), which does not prove it never happened. Guard: `scripts/test-privileged-profile-guard.sh` (local Postgres, not part of CI).
- Scores, karma, streak and entitlement columns are covered too (migrations `20261207200000` then `20261207201000`; check the production migration list before calling them applied). A route that awards anything uses the service-role client with the id from the verified session; `increment_*` are not callable by signed-in users; `karma_ledger` and `nitya_karma_streaks` take no user writes. Never take an award size from the request body (`/api/quiz/practice` accepted any `questions_correct`). Guards: `scripts/test-reward-lock.sh`, `src/lib/reward-writes-server-only.test.ts`.
- Still open, each a product decision: practice sets and sankalpa completions can be repeated for more karma; quiz and practice results are self-reported, and their history rows are the person's own to write.
- The same day, the `(main)` layout fix: a failed profile read must never be treated as a missing profile (guard: `src/app/(main)/layout.test.ts`).
- A database function with no `authenticated` EXECUTE grant is called with the service-role client, never the user's, and a refused award must be logged where someone will see it. Pay a one-off reward through `awardKarmaOnce` (`src/lib/karma-once.ts`): `award_karma` caps per reason per day, so on its own it pays the same lesson again tomorrow. Origin: on 2026-12-08 `karma_ledger` had no row from Pathshala, challenge or Satsang routes; every call had been refused, and `deduct_karma` also wrote a column that does not exist (migration `20261207202000`). Guards: `src/lib/karma-awards-server-client.test.ts`, `scripts/test-deduct-karma.sh`.
- `/api/karma/award` is still refused, on purpose: the caller chooses the reason and the amount (1 to 100, 500 a day for each of 22 reasons). Before it is switched on, each reason needs a server-set amount and limit.

## A Sampradaya Choice Always Resolves to a Date Method (2026-12-08)

- A profile's `sampradaya` holds a `tradition_subcategories` key; the festival-date method lives in `tradition_profiles`, whose slugs
  differ. Every read goes through `src/lib/calendar/tradition-profile-lookup.ts`: `iskcon` is looked up as `gaudiya_iskcon`, and a
  Hindu choice with no row of its own falls back to `unspecified` (Smarta, labelled unspecified). Never `.eq('slug', sampradaya)`.
- All candidate slugs are read in one query. A failed read stays a failure (method unknown, dates held for review); it must never become
  the Smarta fallback, which would show Smarta dates to someone who chose a Vaishnava tradition.
- `/api/traditions` sends each Hindu choice's method (`date_method`, `date_method_is_fallback`) from the same lookup, so Native says it
  without a copy of the mapping. A new sampradaya key needs a `tradition_profiles` row or an entry in the lookup's translation table, or
  it is shown as the Smarta fallback.
- Origin: 2026-12-08 review. Six of the ten Hindu choices (ISKCON, Vaishnava, Arya Samaj, Veerashaiva, Advaita Vedanta, Other) matched no
  row, so the method was unknown and Janmashtami and Yogini Ekadashi showed no date: worse than choosing nothing. No user was affected (the
  only stated sampradaya was Shaiva). Founder decisions the same day: plain Vaishnava gets the Vaishnava method (migration 20261209100000
  adds the row) and the unused `kannada_telugu_amanta` calendar profile is removed. Guards: `request-profile.test.ts` (5 tests proven red
  against the old lookup) and `tradition-profile-lookup.test.ts`. Not verified against the deployed API or on a device.

## An Era Year Turns on Its Own New Year (2026-12-21)

- The year beside a tradition's calendar comes from `src/lib/calendar/era-year.ts`, never from a fixed offset added to
  the Gregorian year. Nanakshahi turns on 1 Chet as SGPC prints it (`docs/sources/nanakshahi-new-years.json`); Vira
  Nirvana Samvat on the day of Kartika Shukla 1 that the calendar gives Jain New Year. No Buddhist Era year is shown:
  countries count it differently and no reckoning has been chosen. A day no source settles shows no year (0), never a
  calculated or guessed one.
- Origin: found 2026-12-21. The three strategies added -1468, +527 and +544 all year, so on 5 January 2027 the Sikh page
  would have said 559 while 558 was running. Guards: `era-year.test.ts` and `PanchangDetail.era.test.ts`.
- The website's Vikram Samvat turns on Chaitra Shukla Pratipada at the sunrise of the place on screen (Dharmasindhu;
  the earlier day when no sunrise or both hold it; in a year with an added Chaitra, from the added month, though Gudi
  Padwa stays in the regular one). Not checked by a pandit. Until 2026-12-21 it turned on 1 April.
- The rule lives once, in the engine (`vikramSamvatYear`, engine 0.2.7), and the website calls it. Native gets it only
  with a re-packed engine. Before 0.2.7 the engine turned the year at the new moon, a day early in 15 of the 22 years
  2024-2045 at Ujjain.
- Not closed: neither side shows Gujarat's Kartika reckoning, and the engine's `vikram_gujarat` still turns at the new
  moon (no screen asks for it).

## A Printed Source Credit Is Checked Against the Text (2026-12-22)

- A verse is printed with a book, page or stanza credit only after that locator has been opened and the line read there
  (Gurbani: the BaniDB database; other texts: a named edition). A credit that could not be checked says so. "Verified" or
  "ratified" wording over a file or a list is not evidence for any line in it.
- A line that cannot be found as written is withdrawn, not replaced from memory: a story may have no verse and a card no
  mantra (section 3). The unpublished story drafts in `observance_story_translations` were copied from the card file, so
  check them against this before publishing any.
- Origin: 2026-12-22, checking the held festival mantras. The Lohri card and story printed two lines that are not in
  Gurbani as written, the story crediting Guru Granth Sahib Ang 652; the Har Krishan line was credited to Bhai Gurdas,
  who died before that Guru was born; the Bandhi Chhor line said Vaar 24 and is in Vaar 26. All sat under a header saying
  every story had been verified and ratified. Guard: `withdrawn-gurbani-line.test.ts`.
- Card verses, checked the same day: none of the 25 shown on the Ekadashi cards was in the Padma Purana chapter it was
  credited to, and one ended with words not found anywhere searched. A story source being right says nothing about the
  verse beside it. The credits were removed, Devshayani's verse was set to the book's own (Uttara Khanda 64.15) and
  translations were cut back to what the Sanskrit says. Guard: `card-verse-credits.test.ts`; record:
  `docs/content-reviews/card-verse-check-2026-12-22.md`.
- Not closed: only the Sikh credits listed in `docs/content-reviews/mantra-check-2026-12-22.md` were checked. The Hindu,
  Jain and Buddhist story credits, the two Dasam Granth page numbers, the Rehat Maryada citation and the Sri Gur Sobha
  couplet were not.

- A book named inside card text is a credit too. A card that names a Purana credits that Purana on the same field, and
  the chapter is read before either is written. Origin: 2026-12-28, fourteen Ekadashi cards credited Padma Purana chapters
  while their stories named another Purana, which none of those chapters names, and reading the chapters found story
  details they contradict. A Purana read only as another book quotes it is credited as "quoting the ... Purana" in the
  locator (Jagannath Rath Yatra). Guard: `card-purana-credits.test.ts`; record:
  `docs/content-reviews/card-approval-2026-12-28.md`.
- The story file the AI answers from (`python/ai_pipeline/corpus/manifests/katha_chapter_2.json`) follows the same rule:
  an Ekadashi story names and cites only what its card credits, and rebuilding `katha_index_dense.json`
  (`npx tsx scripts/build-dense-embeddings.mts katha`, a local model, no key) goes with a new
  `GROUNDING_CORPUS_VERSION`. Origin: 2026-12-29, six stories there named other books and told events the chapter does
  not have. Guard: `ai-katha-card-sources.test.ts`.
- The story pages people read (`src/lib/katha-library.ts`) follow the same rule, and a source note names a person or
  tale only when the chapter does. Origin: 2026-12-29, the Prabodhini, Devshayani and Kamika pages told tales their
  chapters do not have, and the Devshayani and Apara source notes named kings chapters 53 and 50 never mention. The
  three pages were rewritten from chapters 61, 53 and 54 with the founder's approval; no pandit has read them. The
  Mokshada, Mohini and Vijaya pages have not been compared with their chapters. Guard: `ekadashi-public-katha.test.ts`.

## A Published Story Never Gets Around the Card (2026-12-28)

- A published story is a second copy of a festival's text. Any route that sends story text to a person passes it through
  `gatePublishedStory` (`src/lib/observance-story-gate.ts`) with the observance's card: a story that repeats a withheld
  tagline or significance, or whose card text was approved over it (`replacesStory`), is not sent; withheld rituals and
  verses are dropped from it. Card text is never put in its place, because the story lists its own sources under it.
- The rule mirrors Native `lib/festival-content-helpers.ts`, which the app's festival page applies to the stories it
  reads straight from the database. Change the two together. A server fix does not reach that page.
- Origin: 2026-12-28. Home's story card printed the published story as stored, so the Aja Ekadashi story kept naming the
  Brahmavaivarta Purana after the card was corrected to the Padma Purana chapter. Sweep: Home's builder was the one
  place sending stories that a screen reads (`/api/native/home-summary` and `/api/calendar/upcoming`); only Aja and
  Dussehra had an approved source and so could appear. `/api/observance-content` sends story text raw but no app or web
  code calls it. Guard: `src/lib/__tests__/observance-story-gate.test.ts`.
- Open: the Aja story's only source names the Brahmavaivarta Purana and links to a page of this site that returns 404.
  Story rows are a database write and need the founder's yes.

## A Source With No Recorded Rights Is Unverified (2026-12-22)

- A passage's rights status comes from the source file it was taken from (`python/ai_pipeline/corpus/manifests`), per
  passage or for the whole file. A file that records nothing is `restricted_or_pending`: the chat and Pathshala explain
  treat it as study material awaiting a source check, never as approved canon. No code, index builder or index file
  may fill in `public_domain` or `rights_cleared` by default (section 3).
- Recording rights for a source is what lifts the label: add the status to the source file, with its translator and
  source, or with a `rights_basis` saying who decided and on what. `src/lib/ai/retrieval-rights.test.ts` fails if an
  indexed passage has no recorded status.
- Founder decision 2026-12-22: the twelve sources below are approved (`rights_cleared`) because the original works are
  public domain. Their English names no translator and nobody has checked it against the originals. Not covered by that
  decision: wording that is someone's copyrighted translation. 35 of the 109 Dhammapada passages followed Acharya
  Buddharakkhita's ((c) 1985 Buddhist Publication Society) closely and now quote Max Muller's public-domain one. Before
  adding or approving English wording, compare it with the translations in print, verse by verse and by overlap, not by
  one exact phrase: old originals do not make new English free. The first pass here looked for identical five-word
  runs and found 3 of the 35.
- Origin: 2026-12-22. Twelve source files recorded nothing (Buddhist, Jain, Kabir, Kashmir Shaivism, Dasam Granth,
  three Tamil, Shanti Parva) and both the search and the index builder defaulted to `public_domain`, so the chat quoted
  them as "source-backed scriptural passages". A status note had said they were withheld. Guard:
  `src/lib/ai/retrieval-rights.test.ts`.
- Not covered: whether each of the other sources' recorded status is correct, the Dharm Veer source (already unverified
  by default), and the archive.org finder for Dharm Veer drafts, which labels by publication year for a human reviewer.

## A Job Reads Every Page, and Never Writes Beside a Date a Person Decided (2026-12-24)

- A Supabase request returns at most 1000 rows and does not say that it stopped. A job or route that reads a table which
  can hold more, and then decides what to write, reads every page (`readAllRows`, `src/lib/calendar/read-all-rows.ts`,
  with a stable `order`).
- The yearly writer of the other traditions' dates calculates for Ujjain, so it reads Ujjain's rows only. Another place's row never stands in.
- A date that is locked, manually set, given by the founder or verified by hand is not moved, not deleted, and gets no
  second row beside it, also when it is filed under the old reading name `legacy-default`.
- One refused write costs only its own observance. The run goes on, nothing of the refused one is retired, and the run
  still answers 500 so it shows as failed.
- Origin: 2026-12-24, 07:30 IST. The daily job read the stored dates with one request (1000 of 6019), tried to insert a
  reviewed Hanuman Jayanti date that already existed, and that one refusal ended the run: no 2027 dates, no new places,
  and a second 2026 date beside the reviewed Gudi Padwa and Ugadi. The failure reason was stored as `[object Object]`.
- Guard: `src/lib/calendar/__tests__/materialize-whole-table.test.ts` (a stand-in database with the 1000-row limit and
  the unique key; six of its tests fail against the previous writer) and `route.test.ts` beside the cron route.
- A test's stand-in database for one of these reads answers the page asked for (it honours `range`). One that returns its
  rows whatever is asked never ends the read. Origin: 2026-12-29, `same-fast-lists.test.ts` ran out of memory: the
  calendar-file feed had begun reading every page on 2026-12-28 and the stand-in had not. CI did not run the root
  `vitest run`, so nothing showed it; it does now (`npm test` in `.github/workflows/ci.yml`). A red check still does not
  stop the live deploy, which Vercel makes on every push to `main`, so run the tests before pushing. Guard: that test
  hands out one row a request and fails after ten.
- A new CI step that can fail goes after the calendar check and the build, or in its own job: a failed step skips every
  step after it. A test's time limit stops a hung test and does not measure speed, so there is one, in
  `vitest.config.ts`; calendar tests take no shorter one. Origin: 2026-12-31, the first GitHub run of `npm test` stopped
  at a Sikh calendar test that took 127 to 139 s against its own 120 s limit (58 s alone on a Mac), and because the step
  came before them, the calendar fixture check and the build did not run.
- A list for one viewer reads one place: `calendar/day`, `month` and `upcoming` narrow the query to the viewer's place
  (`whereCalculationPlace`, `src/lib/calendar/response-location.ts`) and then read every page of it, ordered by `date` and
  `id`. The festival admin list, both AI date checks and the calendar health check read the reference place the same way,
  so dates stored only for other places are not in them.
- The batch completeness lookup, the series family reads, the published-date matrix in `admin/observance-content` and the
  hand-entered rows in `admin/calendar-dates` keep every place and read every page.
- A new read of `observance_occurrences` or `observance_materialisation_batches` does one of these two. A test double for
  such a read answers `range`, or the paged read never ends.
- Origin: 2026-12-24, the sweep after the job failure. Stored dates for 30 places passed 1000 in most date windows (up to
  2,329 for a 60-day list), so the public lists dropped arbitrary rows for past-2026 dates, and the admin and scheduled
  readers saw 2026 only up to 19 March. `admin/notification-resolver-stats`, listed here before, already read in pages.
  Guard: `src/lib/calendar/__tests__/whole-table-reads.test.ts`.

## A Date With a Person's Note Is Theirs, and the Reference Calendar Has One Writer (2026-12-24)

- A published occurrence carrying a `review_notes` the date writer did not write (`hasPersonReviewNote`,
  `src/lib/calendar/hand-decided.ts`) is not moved, deleted, re-marked or given a second row by the writer. Writing a
  note on a published row is therefore how a date is settled. A withheld row's note does not count: it is waiting to be
  worked out again. A migration that writes a note on published rows freezes their dates.
- A settled row filed under the old reading name (`legacy-default`) is the main reading (`standard` or `smarta`) on its
  day: no second row is written beside it.
- For the traditions other than Hindu, the reference calendar (`legacy-ujjain` at Ujjain) belongs to the daily writer. The
  per-place writer (`ensureYearMaterialized`) fills a year of it only when nothing at all is stored for it. Hindu dates
  have one writer for every place: see the next section.
- Origin: 2026-12-24. A date approved on the admin page keeps the engine's writer name and source and gets no lock, so
  the writer treated it as its own. Replayed on a copy of the stored dates, the run due at 07:30 IST on 25 December
  would have replaced the founder-corrected Diwali, Dhanteras and Karwa Chauth 2027 with new unreviewed rows and listed
  30 names twice on a day, and the first run of 2027 would have moved Govardhan Puja 2028, which the founder had put on
  hold. Guard: `src/lib/calendar/__tests__/materialize-approved-dates.test.ts`.

## The Hindu Calendar Has One Generator and One Writer (2026-12-24)

- `buildHinduCalendar(year, place)` (`src/lib/calendar/hindu-calendar.ts`) works a year out from the rules and reads no
  stored row. `saveHinduCalendar` (`save-hindu-calendar.ts`) is the only code that writes a Hindu date: the daily job, the
  admin button and a place opened in the app all call it. Nothing else inserts, moves or deletes a Hindu occurrence.
- After a save, the days from today on are the generator's and nothing else. A stored day that is still right keeps its row
  and its approval; every other one is deleted. A day a person fixed (`isFixedByPerson`) stays and takes the place of the
  generator's nearest day of that name. Days before today are history.
- A year is one statement, so Hindu rows have no batches or manifests. What is stored is worked out again when
  `hinduCalendarVersion()` changes: by itself for `rules.json` and the founder's dates, by a new `RULE_ENGINE_VERSION`
  when only code changed.
- Where Smartas and Vaishnavas keep different days both are stored, labelled `smarta` and `vaishnava...`. A person sees the
  day of the sampradaya they chose; everybody else, a guest and a job that writes to no one in particular included, the
  Smarta day (founder decision). The other day is not sent at all, not even under `alternatives` (founder decision,
  2026-12-27); a second day a family keeps by custom still is. A new reader of stored dates goes through `ownReading` or `ONLY_MAIN_READING`
  (`own-reading.ts`), or it shows people two fasts. A reminder passes `onlyIfSure`.
- The monthly fasts and every named Ekadashi are approved for reminders as they are written (founder decision). Every other
  name waits for a person on the admin pages.
- Pitru Paksha is the fourteen named shraddhas and Mahalaya. Its series counts days, not shraddhas (`numberedBy: 'date'`),
  because two can share a day and a day can have none. Its text is the approved cards' own; a test keeps the two equal.
- A list that ships with the code (`festival-fallback.generated.ts`) comes from the same generator. Rebuild it with
  `scripts/generate-festival-fallback.ts` when a rule or a founder date changes.
- Origin: 2026-12-24. Two writers saved Hindu dates under different names, neither deleted what an earlier rule had left,
  and every approval had to be defended from both. The founder asked for one generator and nothing left from before it.
  Guards: `hindu-calendar.test.ts`, `hindu-calendar-city.test.ts`, `save-hindu-calendar.test.ts`, `own-reading.test.ts`,
  `same-fast.test.ts`. Production moved over on 2026-12-26 with
  `scripts/switch-hindu-calendar.mts` (2,982 old rows deleted, 6,656 written, copy kept outside the repository because it
  holds members' places). It is not run again: the daily job keeps the years up to date.

## The AI Date Check Leaves a Settled Date Alone (2026-12-24)

- A row that is `verified`, locked, corrected by hand (`manual_date_override` or `final_date_source = manual_override`) or
  written by a `HAND_DECIDED_WRITER` is not written by the AI date check at all. The check still reports what it found.
- "At all" includes `audit_status`: the public reviewed lists need it `completed` as well as `verification_status`
  `verified`, and the check used to set it to `skipped` or `failed` on rows whose verified status it left untouched.
- Every AI write goes through `applyAiCheckResults` (`src/lib/calendar/ai-check-write.ts`). The write repeats the
  conditions, so a row a person settles while the check is running is not overwritten.
- Origin: 2026-12-24. Earlier runs had written their own status over dates marked reviewed: 18 rows of 2026 carried
  `not_checked`, `uncertain`, `mismatch` or `manual_review` (there is no history to say which were `verified` before).
  The run due on 2027-01-05 would have rewritten verified Sikh dates, and every verified date if the model failed.
  Guard: `src/lib/calendar/__tests__/ai-check-guard.test.ts` (20 of its 24 tests fail against the previous routes).

## A Read of a Few Occurrences Chooses a Place (2026-12-24)

- `observance_occurrences` holds the same festivals once for every place that was ever calculated, and a visitor's own
  calculation adds a town. A read that takes a few rows (`.limit`, `.single`) without a place gets whichever sort first.
  It goes through `whereReferenceCalendar` (`src/lib/calendar/reference-calendar.ts`) when there is no viewer place, or
  `whereCalculationPlace` when there is one. A screen in the browser uses `/api/calendar/upcoming` instead.
- When rows for one observance disagree, review status decides only between rows within two days of the earliest. A
  well-reviewed row next month never replaces the date the viewer's own place has today.
- An observance the reference calendar has no published row for shows no date. Another town's date is not a fallback.
- Origin: on 2026-12-24 the chat listed one Purnima five times, on Kolkata's day; the home page's thirty rows were three
  observances; the Tirtha map read the 160 oldest rows, so it never showed a coming festival. Guard:
  `reference-reads.test.ts`, which also fails for a new limited read that chooses no place.
- The same holds for a read that fetches a whole day and takes its first row. Origin: on 2026-12-26, minutes after every
  member's place had been saved, the social post job drafted a Sankashti post for 27 December from Kolkata's row; at the
  reference place it was the 26th.
- Deleting an occurrence empties `source_occurrence_id` in `social_posts` and `marketing_campaigns`. A script that deletes
  occurrences copies those links first.

## A Release Never Asks Google for Its Fonts (2026-12-26)

- The fonts `next/font/google` uses are saved in `src/fonts/google` and `next.config.js` points the build at them. After
  changing a font, weight or style, add its address to `scripts/save-google-fonts.mjs` and run it. A checkout whose path
  holds a bracket still asks Google: `next/font` cannot read such a path.
- After a push, check that Vercel's deployment is Ready before calling anything live. A failed one leaves the old site up.
- Origin: on 2026-12-26 three production builds in a row failed in `next/font` ("Cannot read properties of null (reading
  '1')") before a fourth of the same commit passed, and the scheduled CI build had failed the same way that morning. The
  error means Google sent a font address with no known file ending; from a Mac 100 of 100 answers were right.
  Next.js 15.5.31 does not handle them either. Guard: `src/fonts/google/saved-fonts.test.ts`.

## A Day on Hold in the Main Calendar Is on Hold Everywhere (2026-12-27)

- Buddhist, Jain and Sikh days are held or approved once, in the reference calendar. A place saves such a day as on hold
  when the reference calendar has it (within two days) and no published row for it, and the daily job brings places already
  stored in line both ways (`src/lib/calendar/main-calendar-holds.ts`). A new writer of other places' rows asks it first.
- It never holds a date SGPC prints, a row a person settled at that place, or a Hindu day (those have their own writer).
  It lifts only holds it copied itself (`COPIED_HOLD_NOTE`).
- Approving a rule (`launch_status`) does not lift a stored hold: a person publishes the day. Compare the date with a source
  for that year first.
- Origin: 2026-12-27. `20260908164500` held these days while their rules were deferred; the rules were approved on
  2026-11-19 and the holds stayed. Other places' rows never looked at a hold and took the column's default, `published`:
  eleven days of 2027 at one other place, among them Losar on 9 March (7 February) and Ullambana on 17 August (the
  16th). Guard: `main-calendar-holds.test.ts` and the daily job's `route.test.ts` (eleven breaks each proven red).

## A Day Kept by Another Calendar Is Read From That Calendar (2026-12-27)

- Losar, Ullambana and the Thai days (Magha Puja, Vesak, Asalha Puja, Vassa, Pavarana, Loy Krathong) follow the Tibetan,
  Chinese and Thai calendars. Their rules (`rule_family: 'published_dates'`) carry that calendar's published dates with
  the source and the day it was read. A year that is not in the list gives no date. Never add a year from a Hindu month
  and tithi, and never without the source open: Losar and Ullambana run to 2046, the Thai days to 2029.
- Samvatsari is the day of Rishi Panchami and Paryushana starts seven days before it. Jain Kartik Purnima is the Hindu one.
- The 43 names in `APPROVED_FESTIVALS` (`src/lib/calendar/save-hindu-calendar.ts`) are approved for reminders in every
  year by the Hindu writer itself. Only the founder adds a name. Navratri and Ganeshotsav days, shraddha days, monthly
  sankrantis and Shravan Mondays are shown without a reminder on purpose.
- The 18 names in `APPROVED_JAIN_BUDDHIST` (`src/lib/calendar/materialize.ts`) are approved the same way by the daily job
  (founder, 30 December 2026). It never approves a day gone by, a hidden day or a date a person corrected. Kathina and
  Paryushana days 2 to 7 stay out. The founder's "Approve all" of 27 December covered these days for 2027 and 2028 only,
  and unfinished code already said it covered every year: a comment that records an approval is checked against what was
  asked. Guard: `src/lib/calendar/__tests__/jain-buddhist-yearly-approval.test.ts`.
- Changing what a rule gives means a new `RULE_ENGINE_VERSION`, or places already worked out keep the old day.
- Origin: 2026-12-27. The founder asked for every date of 2027 and 2028 in one list and approved it. Hindu month rules had
  put Losar 2027 on 9 March (7 February), Samvatsari 2027 on 5 September (4th) and Asalha Puja 2028 a month late. These
  rules are founder-approved, not council ratified. Guard: `src/lib/calendar/__tests__/jain-buddhist-dates.test.ts`.

## A Member Is Never a Stand-in, and Paid AI Work Has a Ceiling

- A row that needs an owner is owned by the person who made it or by the configured system account, never by whichever profile is read first. A report with no author to moderate has `content_author_id` null. Slack gets labels and ids, not what the person wrote, their contact or their device.
- A route that does paid AI work without sign-in has a shared daily ceiling (`checkAiDailyBudget`), not only the per-instance limiter, or generates once and caches. A route with no caller is removed.
- Origin: 2026-12-27. `/api/feedback` filed guest feedback under the first profile and sent the full message to Slack; `ai/marketing`, `ai/mandali/ground` and `jyotish/reading` had no caller and only a per-instance limit; `community/insight` could generate on every request. Guards: `src/app/api/feedback/route.test.ts`, `src/lib/ai/ip-budget.test.ts`.

## A Reminder Names the Day of the Member's Own Town (2026-12-27)

- A job that reminds people of a festival or vrat reads its days with `fetchMemberObservances`
  (`src/lib/member-observances.ts`), never `fetchReviewedObservancesForNotifications` alone: that one is the reference
  calendar, whose date is a day off for about half of the observances in Los Angeles. The town is found as Home finds it
  (`resolveObservanceLocationBucket`): stored places are rounded, so a member's exact coordinates match no row.
- Approval stays in one place. A day is sent only when the reference calendar has the same observance approved within three
  days and its series is complete. A town's Hindu day that is not approved there is sent only if it is the approved date
  itself. A town with no stored calendar gets nothing until the daily job saves it; another town's date is not a fallback.
  Days printed in a calendar (Sikh, Buddhist, Jain) come from the reference calendar where a town has no row.
- `vrat-reminder` and `festival-reminder` run every hour and send between 09:00 and 11:59 on the member's own clock. A job
  that runs once a day and then checks the local hour reaches only the time zones that share that hour. The notification
  key stops the later runs, so it must not change between them: it uses the town row's own id.
- Origin: 2026-12-27, checking the claim "reminders for your city" before it went into a social bio. Everyone was reminded
  of Ujjain's dates, and the two jobs ran at 04:20 and 05:30 UTC, so in the 30 days before no member in Los Angeles,
  Singapore or Madrid had received a festival or vrat reminder. Guard: `src/lib/member-observances.test.ts` (runs the real
  jobs hour by hour; 20 breaks proven red). Not seen on a phone.
- The festival e-mail (`festival-email`) reads the same days since 2026-12-28, three days ahead on the member's own date. It is
  not scheduled in `vercel.json` and has never sent one; switching it on is the founder's decision. Guard: its `route.test.ts`.

## A Calendar Feed Looks Up the Stored Town, Not the Saved Point (2026-12-27)

- Dates are stored at places rounded by `resolveObservanceLocationBucket`. A request's `effectiveCalculationLocation` is
  that stored place (`storedPlaceOf`, set once in `resolveRequestProfile`); `observanceLocation` keeps the exact point the
  member saved. Never query stored dates with the exact point: it matches no row and the list comes back empty, not wrong.
- A feed reads its rows with `readViewerRows` (`src/lib/calendar/viewer-days.ts`): the town's own rows, plus the Sikh,
  Buddhist and Jain days the town does not hold, from the reference calendar. A Hindu day is never filled in from another town.
- Origin: 2026-12-27. `upcoming`, `day`, `month`, `occurrence` and the calendar file asked for the exact point, and 18 of the
  19 members with a saved location matched no stored row. Found in the code and the database, not reported from a phone. The
  earlier tests all used Ujjain, the one place stored unrounded. Guard: `src/lib/calendar/viewer-days.test.ts`.
- Open: a member with a time zone but no saved city still gets Ujjain's days in these feeds, while Home and the reminders use
  the time zone's reference town. A city nobody has saved before has an empty list until Home or the daily job stores it.

## A Public Page Arrives Whole (2026-12-24)

- No `loading.tsx` above a public page: not in `app/`, not in `app/(main)/`, not in any folder above a page that `sitemap.ts`
  lists. Next.js wraps the page in a Suspense boundary for it, sends the loading screen first and the page afterwards inside
  a `hidden` block that only a script reveals. This happens to pages built in advance too, not just to per-request pages.
  Sections that need a sign-in may keep their own (`home`, `japa`, `mandali`, `my-progress`, `nitya-karma`, `profile`,
  `quiz`, `settings`, and `admin` and the sign-in pages, which re-export `components/ui/RouteSplash.tsx`). A page built in
  advance that reads the address with `useSearchParams` needs a boundary, or the build fails; give its private section one.
- A `<Suspense>` around a page's main content does the same, and the guard does not see it. To check a page, fetch it
  without a browser: its `<h1>` must not be inside an element with `hidden`.
- The cost, accepted: a page rendered per request now sends nothing until its data is ready. A slow database shows as a
  slow page, not as a loading screen, so every server read on a public page stays bounded by a timeout.
- Origin: on 2026-12-24 a check of how AI search tools see the site found the article hidden behind the loading screen on
  every public page sampled except the homepage, also when fetched under OpenAI, Anthropic, Perplexity and Google crawler
  names. Guard: `src/lib/seo/public-pages-unstreamed.test.ts` (fails with the ten removed files restored). Not verified: how
  any AI tool treats hidden text.

## A Bound Must Not Add Load, a Failed Read Is Not a Missing Row, and Recording Must Not Page (2026-11-15)
- Supabase clients that a person waits on are bounded (`src/lib/supabase-timeouts.ts`): 10 s for the signed-in clients and routes that serve the app, 55 s for crons that
  declare a 60 s `maxDuration` and for multi-step writes, 125 s for batch jobs. A bound frees the function; it does NOT cancel work already running in Postgres, so a write can
  commit after the caller was told it failed. Before bounding a write, check that a repeat is safe: `award_karma` is not idempotent (+10 per call, capped at 500 a day per reason)
  and the Mandali push claims a row before it sends, so both keep the longer limit; so do the support-ticket create and reply writes (a ticket is inserted, then its messages, in separate calls). The send log (`notification-delivery-audit.ts`) is unbounded on purpose.
- The bound aborts with an `AbortError`, never a `TimeoutError`: postgrest-js retries a failed GET or HEAD three more times (1+2+4 s) unless the error is named `AbortError`, so a stuck
  read was sent four times and took about 47 s at a 10 s limit. Test the helper through the real client (`supabase-timeouts-client.test.ts`), not alone.
- A route is not bounded if its libraries are not: `supabase-timeouts-reach.test.ts` walks each bounded route's imports and fails on any reachable client without `timeoutMs`
  that is not listed with a reason. Never list a file to make it pass without writing why.
- A failed read is not a missing row. The `(main)` layout treated a failed profile read as "no profile" and ran an upsert that overwrote tradition, language and onboarding,
  or signed the person out. A repair inserts only if the row is missing (`ignoreDuplicates`), and a failed read or failed repair throws to the "Try again" page. A suspended
  account must never pass because the suspension could not be read. In `src` the layout was the only `upsert` on `profiles`.
- Recording a cron run writes exactly one row and pages no one (`withCronTelemetry`, `recordCronTelemetry({ emit: false })`). The default `emit` also queues a second insert of the
  same row and posts a Slack alert for every 5xx, which during a database stall is one page per failing run. A refused call (401/403) is never recorded. A run still going after
  55 s writes a 504 "still running" row at once, because a run the platform ends never reaches the normal record; that row is written immediately, never through `after()`.
- Origin: the 2026-11-15 end-to-end review of the 2026-11-13 request-bound and duration-recording work found the retry amplification, the double rows and alerts, and the layout overwrite.
- Closed 2026-11-18: every `createAdminClient()`/`createServiceRoleSupabaseClient()` in `src` now passes `timeoutMs` (10 s for pages and app-facing routes, 55 s for crons, admin, user/calendar/ai routes and
  shared libraries, 125 s for 300 s crons) and every cron route that builds its own service-role client uses `supabaseGlobalOptions`. `supabase-timeouts-reach.test.ts` scans the whole tree, so a new
  unbounded client fails the build. Only the send log stays unbounded. Run in `next dev` against a fake Supabase: a failed profile read renders the error page with no repair write and no sign-out; a missing
  row is inserted with `ignore-duplicates`; a hung read ends at 10.09 s with one request received; a failing cron run leaves one P1 row and no second row.
- `monitoring_events` has no retention by founder decision (2026-11-01: the purge was unscheduled because the table holds the only record of AI-provider usage; a daily rollup comes before any raw-row
  deletion). Do not schedule a purge without that rollup. At the current rate the table grows by about 60 rows a day (about 4.8 MB at 3,278 rows on 2026-11-18).
  Not verified: any of this against production or a live deploy.

## E-mail Is Readable, Says Where to Write, and Names the Day (2026-12-28)
- Every app e-mail goes through `buildPremiumHtml` (`src/lib/email.ts`). The body keeps its paragraphs and renders
  Markdown, escaped first (campaigns are written in Markdown). Button and small print hold 4.5:1. The footer and the
  reply address are `SUPPORT_EMAIL`; `SHOONAYA_EMAIL_FROM` overrides the sender, whose default is on `mail.shoonaya.com`.
- An e-mail about a date names the date. Never "tomorrow" or "in 3 days": it is often read later.
- A message about an observance reaches only members of that tradition, or everyone for a day kept by all:
  `isObservanceForTradition`. A new job uses it.
- Cancelling an account deletion e-mails the person. `payload.noticeKind = 'cancelled'` is the only deletion e-mail the
  worker sends to an account that is not being deleted.
- The files in `supabase/templates/` change nothing live until they are pasted into the Supabase dashboard.
- Every e-mail ends with the one footer in `src/lib/email-footer.ts` (founder request, 2027-01-01): moon, promise, social
  pages, help, policies. Only friendly and optional mail offers the app. Tables and inline styles only, and the words must
  stand without the pictures in `public/email/`. After a change, rewrite the sign-in templates with
  `UPDATE_EMAIL_FOOTERS=1 npx vitest run src/lib/auth-email-templates.test.ts` and paste them again, after the website
  that holds the pictures is live. Add the App Store link when its page opens (404 on 2027-01-01).
- Why: a review on 2026-12-28 found bodies collapsed into one paragraph with the Markdown marks showing, a festival
  e-mail with no tradition filter, white on `#C5A059` (2.46:1), no address to write to, nothing sent after a cancelled
  deletion, and most sign-in warnings being about a member's own first device.

- Still one request, so they see only the first 1000 rows when more match: `admin/calendar-dates`, `admin/festivals`,
  `admin/verify-festivals`, `cron/verify-festival-dates`, `cron/calendar-health` and `admin/notification-resolver-stats`.
  The public calendar lists (`calendar/day`, `month`, `upcoming`) are not limited by place in the query and will need
  the same care as more places are stored.

## Kutumb Birthday and Anniversary Reminders (2026-12-24)
- Sent the day before and on the day, for `birthday` and `anniversary` rows in `kul_events`, only to members who turned on `profiles.wants_family_occasion_reminders` (default off, existing accounts included). It never reuses `wants_family_remembrance_reminders`, which is on for most accounts only because of that column's default.
- The text never names anyone and never carries an event title: it shows on a lock screen. English and Hindi (Hindi not reviewed by a native reader); Punjabi profiles get English.
- Nothing for a linked family member marked as passed away, nothing for an anniversary when either partner is, and nobody is told of their own birthday: a linked account, or a Gregorian birthday on the day and month of their own `date_of_birth` (the app links no family member to an account today, so the second is what works).
- `/api/cron/kul-family-occasions` runs hourly and queues only what is due within 72 hours. It needs `NOTIFICATION_CANDIDATE_MODE_FAMILY_OCCASION=candidate` and the resolver. One reminder per person, send day and "day before / on the day": a newer one supersedes the queued one in the database, and a cancelled one is planned again under a new `.rN` revision. Once one has gone out, nothing more is queued for that person, day and kind, so a later change of time, time zone or language cannot send it twice. Event instances carry no colon, because notification keys are split on it.
- The database (`validate_family_occasion_candidate`) refuses a candidate whose consent or family data changed after it was read, so the job inserts one at a time and carries on past a refusal. A rule added to the builder about who may be reminded is added to that function in the same change.
- A new profile switch is read by the dispatcher on its own query, not added to the shared column list: the list falls back in steps when a column is missing, and one more column there would switch other reminders off until the migration is applied.
- What would make it stop: the environment setting missing (that is why the family remembrance reminder has never queued anything in production), a failed job (503, nothing queued), or a lunar date for a family with no calendar place (counted as unresolved in the job's summary).
- Origin: 2026-12-24. The app saved birthdays and anniversaries but nothing reminded anyone; only repeating death anniversaries had a reminder. Guards: `src/lib/kul-family-occasion-candidate.test.ts`, `src/app/api/cron/kul-family-occasions/route.test.ts`, `scripts/db-tests/verify-kul-family-occasion-migration.sh` (local PostgreSQL; not run by `npm test`). Not verified: production, a deploy or a real device.
- `POST /api/native/kul/family` stores `isAlive` and `spouseId`; an app that sends neither gets a living, unlinked
  person as before. Until 2026-12-26 both were dropped, so a relative added as passed away was stored as living and
  their birthday would have been reminded. Guard: `src/app/api/native/kul/family/route.test.ts`.

## A Verse's Line Breaks Are Real Line Breaks (2026-12-31)

- A verse in `src/lib/sacred-texts/*.ts` breaks its lines with the single escape `\n` in a quoted string, never the doubled `\\n`. Both apps print the string
  as it comes, so a doubled escape shows the two characters backslash and "n" between the halves of the verse. No consumer converts them back.
- Origin: 2026-12-31, seen on the Native Home and Pathshala verse cards for Gita 2.47. 234 strings in `hindu.ts` (121 `original`, 113 `transliteration`,
  196 verse fields) had carried the doubled escape since `e230a02` (2026-11-13, the 365-verse expansion); `jain.ts` and `universal.ts` were already right. Only the
  break character changed in the fix (the file is identical to the old one once every break escape is removed from both). Guard:
  `src/lib/sacred-texts/sacred-texts.test.ts` ("verse text holds line breaks, never a literal backslash": every field of every pool, `SHLOKAS`, and what
  `getDailySacredText` serves; red against the old file with 196 named fields, red again with one escape put back).
- Sweep 2026-12-31 (every `.ts`, `.tsx`, `.json`, `.js`, `.mjs`, `.sql` and `.py` file under `src`, `packages`, `python`, `scripts`, `supabase/seed`, `content`, `public`):
  the only other content hit is `src/lib/upanishads-full-data.ts`, which is a different defect (below). The rest are code (an ICS escape, a PEM-key regex, a regex over source text, scripts).
- Upanishad full texts (closed the same day): the 13 texts are the scan of Hume's 1921 translation, and 31 backslashes of the scan were left in them. 14 stood alone before a
  space or a line break: a lost clause mark, never text. They are removed in the data and in `scripts/generate-upanishads-full.mjs` (`cleanSlice`), so a regeneration keeps
  the result; nothing was put in their place, so the fix asserts nothing about the book. The other 17 sit inside words or against signs (`\Vell-dressed` for "Well", `I\Iitra`
  for "Mitra", `fa\t>red` for "favoured"): a letter was misread, which letter is a fact of the book's page, and none was guessed (AGENTS.md section 3 of the Native repository).
  They stay, counted by a ceiling that only goes down. Guard: `src/lib/upanishads-full-data.test.ts` (red against the old data with the 14 named). Not checked against the book's pages.
- Native holds no copy of these strings (`lib/guestShlokas.ts` uses the single escape), so it needed no change; the fix reaches phones when the backend is deployed.
  Not verified on a device after the fix. Nothing was written to the database: the verse text is in the code, not in a table.

## One Brand Voice, From One File (2027-01-01)

- Before writing anything a person outside the team reads (a page, metadata, an e-mail, a share text, a post, store text, an AI writer's prompt), read
  `docs/marketing/BRAND_MESSAGING.md`. Promise first: "Know when tomorrow is sacred." Signature last: "Find your infinite." Code takes the lines from
  `src/lib/brand.ts`; the raw HTML of `public/landing.html` holds them as text and `jsonld.test.ts` keeps the two equal.
- "A daily spiritual sanctuary", "Ancient foundation, modern doorway", "spiritual companion" (for the app) and "ad-free" are retired. "Sanctuary" stays only as
  the name of a real thing (The Sanctuary Journal). Never put a retired line back to match an older page: change the page.
- Origin: 2027-01-01, one audit found four different taglines across the website, Google Play, Product Hunt and the app, and the approved promise in none of the
  documents other AI sessions read, so each new draft revived an old line. Guard: `src/lib/marketing/brand-voice.test.ts`.
