# Shoonaya Knowledge Base

Auto-curated decisions, architecture choices, and reasoning from working sessions.
Updated by the `shoonaya-knowledge-curator` agent.

## Structure

| Folder          | What lives here                                                         |
| --------------- | ----------------------------------------------------------------------- |
| `decisions/`    | Why we chose X over Y — product, technical, UX calls                    |
| `architecture/` | System design: data models, API patterns, component contracts           |
| `product/`      | Feature design rationale, user psychology, progressive disclosure logic |
| `rituals/`      | Dharmic/spiritual correctness decisions — tradition-specific choices    |

## Key Documents

- [Follow the books for day rules](decisions/follow-the-books-for-day-rules.md) — Which day, time or form a rite follows is answered by the text (Dharmasindhu first), recorded as proposed, not put to the founder each time
- [Reviewed branch publication boundaries](decisions/reviewed-branch-publication-boundaries.md) — Samagri/source withholding, isolated calendar proposals and current-shell Kanu integration

### Architecture

- [Native App Marketing Gateway](architecture/native-app-marketing-gateway.md) — Shoonaya.com is the premium multi-page public doorway; the native app is the canonical product experience
- [Native Launch Before Platform Consolidation](architecture/native-launch-before-platform-consolidation.md) — Launch and stabilise iOS/Android before PWA retirement or a history-preserving monorepo migration
- [Share Cards](architecture/share-cards.md) — Canvas rendering, card types, viral loop design
- [Location Persistence](architecture/location-persistence.md) — Save GPS on most-visited screen (HomeDashboard), not profile page
- [Ashrama Duty Persistence](architecture/ashrama-duty-persistence.md) — localStorage for grihastha, sessionStorage for other stages
- [AI Report — content_reports Reuse](architecture/ai-report-content-reports-reuse.md) — AI chat reports reuse content_reports table; empty-string sentinel for AI author; metadata jsonb column; separate AI reason constants
- [Dharma Mitra — Language-Aware](architecture/dharma-mitra-language-aware.md) — Language prop chain from layout to FAB; API fallback order; MUST directive in system prompt; supported codes en/hi/pa
- [Home Performance Patterns](architecture/home-performance-patterns.md) — Single range query for sadhana history; unstable_cache for 4 public tables; concurrent Promise.all grouping; dynamic imports for interaction-gated components
- [Admin Auth Patterns](architecture/admin-auth-patterns.md) — Server actions re-verify HMAC independently; content_reports status union; postgrest-js v2 .update() never bug workaround; Next.js 15 searchParams must be awaited
- [API Auth JWKS Latency and Rotation](architecture/api-auth-jwks-latency-and-rotation.md) — Pin the current public project key to avoid cold-start JWKS latency while preserving unknown-key lookup and a deployment-backed emergency revocation path
- [Notification Target Context](architecture/notification-target-context.md) — Event dates, exact Mandali targets, current access checks, and safe receipt fallbacks
- [Mandali Daily Prompt Materialization](architecture/mandali-daily-prompt-materialization.md) — Atomic daily identity, UTC rotation, trusted official attribution, localization, and immutable published prompts
- [Dharma Mitra RAG Source Governance](architecture/dharma-mitra-rag-source-governance.md) — Explicit source intent overrides profile tradition; prompt wording follows source status; pending corpora fail closed
- [Observance-First Notification Delivery](architecture/observance-first-notification-delivery.md) — Reviewed observances use the existing durable scheduler; the candidate ledger is source-only infrastructure until staged migrations and cutover review
- [Notification Cadence and Atomic Reservation](architecture/notification-cadence-atomic-reservation.md) — Candidate persistence takes per-user/local-date transaction locks, but legacy direct sends and queue writers remain outside the app-wide cadence guarantee
- [Native Push Registration Recovery — Local Implementation](architecture/native-push-registration-recovery.md) — Uncommitted Native/backend recovery, generation-guarded cleanup, and distinct delivery evidence; migration, final behavioral validation, deployment, and physical-device proof remain pending
- [Daily Quiz Reminder Delivery](architecture/daily-quiz-reminders.md) — Explicit opt-in, local-time availability and evening stages, completion rechecks, cadence controls, and gated rollout
- [Native App Update Policy and Lifecycle](architecture/native-app-update-lifecycle.md) — Backend-owned public store policy, Native-owned prompts, separate OTA/store release paths, and the new-binary requirement for changing Expo launch-check behavior
- [Separate Activity Personalization Consent](architecture/activity-personalization-consent.md) — Practice-history recommendations and Sankalpa midpoint reminders each require their own explicit opt-in and use the central notification pipeline
- [Engagement Notification Cadence](architecture/notification-cadence-atomic-reservation.md) — Shared five-per-day cap, three-hour local spacing, exemption boundaries, and database-atomic admission

### Product

- [Dinacharya System](product/dinacharya-system.md) — Full-day rhythm architecture and progressive disclosure
- [Waitlist Funnel](product/waitlist-funnel.md) — 3-step form, duplicate-email handling, unified hero + CTA forms
- [Onboarding Name Auto-fill](product/onboarding-name-autofill.md) — Pre-fill name from waitlist table to avoid double-ask
- [AI Report UX Pattern](product/ai-report-ux-pattern.md) — Inline dropdown (not modal), permanent local hide after success, prevUserText threading via array walk
- [FirstWeekGuide — Tradition-Aware](product/first-week-guide-tradition-aware.md) — 5-act onboarding guide with tradition-aware vocabulary, localStorage progress, visibility conditions
- [Greeting System Conventions](product/greeting-system-conventions.md) — Empty-string userName fallback, comma-guard, 3-tier greeting pool fallback chain; tradition × time-of-day greeting matrix (Hindu sampradayas, Sikh, Buddhist, Jain); `sai` sampradaya added; greeting edit discoverability hint; new user welcome card
- [Native Rashiphal — Six-Graha Editorial Scope](product/native-rashiphal-editorial-scope.md) — Six selected transit positions, neutral editorial reflections, truthful review provenance, House 1 decision, and no PWA feature work

### Rituals

- [Nitya Karma Sequence](rituals/nitya-karma-sequence.md) — Correct Hindu morning order and tradition-aware sequence constraints

### Decisions

- [Search Console Evidence and Indexing Triage](decisions/gsc-indexing-evidence.md) — classify URLs by intent and reported state; treat submissions as requests, and evaluate changes only from refreshed GSC evidence
- [Shoonaya Brand Positioning](decisions/shoonaya-brand-positioning.md) — approved tagline and descriptor, daily sacred-time job, tradition-distinct voice, and claims to avoid
- [Shoonaya Agent Operating Model](decisions/shoonaya-agent-operating-model.md) — How role agents, graphify, and knowledge curation support the team
- [Marketing Feature Routing](decisions/feature-card-routing.md) — Feature cards link to public detail pages and convert through the verified Android beta gateway
- [Nav and Footer Branding](decisions/nav-footer-branding.md) — river-light-horizontal.png is canonical; no text fallbacks
- [Nitya Karma Error Boundaries](decisions/nitya-karma-error-boundaries.md) — Route-level error.tsx on /insights and /plans; reset() + Go Back recovery; never a single parent boundary
- [Calendar Launch Governance](decisions/calendar-launch-governance.md) — Neutral launch defaults, unresolved-date withholding, profile-selected variants, and deferred scholarly scope
- [Festival Content Provenance Gate](decisions/festival-content-provenance-gate.md) — Backend-owned drafts remain withheld until exact sources, rights, and durable human review evidence exist
- [Pitru Paksha Publication Scope](decisions/pitru-paksha-publication-scope.md) — Founder-approved 2026 Ujjain civil journey, truthful review authority, complete sibling eligibility and exclusive reminder delivery
- [Free Launch Without App Subscriptions](decisions/free-launch-no-app-subscriptions.md) — All current app features are free, legacy payment routes fail safely, historical billing records are preserved, and calendar-feed subscriptions remain separate

## How to add entries

Run the knowledge curator agent after any session with significant decisions:

```
use agent: shoonaya-knowledge-curator
"Capture decisions from this session"
```

If a PostToolUse hook is added later, it should remind the operator to run the curator
after significant sessions. At the moment, curation is manual.
