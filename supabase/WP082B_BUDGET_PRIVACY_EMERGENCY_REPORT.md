# WP08.2B — Budget, Notifications, Privacy and Emergency Controls

**Focused local implementation/acceptance PASS.** Budget Management, Budget Notifications, Privacy Management and Emergency Stop are operational in the existing nine-tab Manage AI page. Statements remains unavailable for WP08.3. The owner-defined 1–7-calendar-day reward requirement is implemented, not waived. Production remains unapproved; T-01 and all WP09 gates remain open. No WP08.3 work.

Branch `codex/furgo-ai-integration`, HEAD unchanged at `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. No hosted operations, real OpenAI/FX calls, paid resources, staging, commits, merges or pushes.

## Contracts and authority

One additive migration: `20261222170000_wp082b_management_controls.sql` (186 total). All 185 previous migration hashes preserved.

Budget versions seed the approved Overall 10/300, Pet Assistant 6/180 and Nutritionist 4/120 MYR defaults. The original immutable budget table is retained as dashboard_budget_initial; dashboard_budgets becomes the latest-version private projection consumed by the existing financial dashboard. save_budget validates positive finite eight-decimal amounts, locks scope/expected version and permanently audits old/new values. Budget Protection is always **Alert Only**; no budget check is added to dispatch, claim or exchange.

Manual Director evaluate_alerts reads authoritative recorded cost (not held Energy), evaluates 80/90/100% for daily/monthly MYT periods across all three scopes, and inserts existing portal_notifications inbox rows for authoritative current Directors. Private immutable threshold-event/delivery keys prevent duplicate alerts even across budget edits or repeated evaluations. Alerts preserve usage, budget/version, scope and period snapshots. FX failure and configured-unavailability categories are included; configuration unavailability is explicitly not an actual provider-health probe. A restrictive RLS policy hides AI alerts after Director demotion, even for the original recipient. New links reuse the existing Admin Portal inbox; AI events do not trigger the client browser-notification path. No email/WhatsApp/SMS or new delivery service. Scheduling/automated delivery remains WP08.4.

Privacy shows independent current required versions/disclosures, current valid grant counts and historical withdrawal-event counts. Record administration exposes opaque event IDs, service, version, state, time and review status, with immutable review acknowledgment; no grant/withdraw/reset authority for Directors. Drafts are explicitly unpublished. The private owner-provisioned legal_approvals registry has no application write or approval RPC. Major activation requires an exact approved version/text/kind and a new version, causing reauthorization through the existing consent gate. Ordinary corrections require exact owner approval under the same major version and change display text without resetting grants. Both new and old publication paths are guarded. Existing legal texts are only snapshotted as approved on migration; **no new legal text is approved or published by installation/UI**. New legal approval provisioning remains a separate owner decision. Configuration and direct legacy major publication receive permanent audits. Customer balances, history and deletion after withdrawal remain protected.

Emergency controls use the existing versioned configure/rollout contract and its server-side gates, independently per AI: Disabled, Internal Testing, All Eligible Customers. Confirmation records old/new rollout and version through the permanent configuration audit. No force-release, counter repair, duplicate execution, model-validation override, deployment flag or image enablement is added. Existing in-flight/unknown executions remain intact; settlement recovery is unchanged. Production dispatch still requires the separate server deployment environment gate, and image eligibility remains false. Internal eligibility retains the approved existing portal-staff rule.

All new privileged RPCs use is_director() and authenticated-only EXECUTE grants; private tables/views have no application or service-role grants. settings_audit and new records are immutable. No wallet adjustment capability.

## Approved calendar reward intervals

Owner clarification in this task authorizes independent integer 1–7 MYT calendar days, default 1, with next eligibility at midnight on claim_date + interval, next-day configuration effect and frozen existing boundaries.

Implementation uses immutable reward_intervals and reward_cycles, while preserving reward_versions, existing wallet/ledger/claim identity and welcome/consent rules. Existing claims get their original next-day boundary without modifying their immutable rows. A successful new claim freezes the applicable interval and next eligible date in the same transaction. The existing wallet lock serializes claims. No retroactive awards, accumulated missed rewards or reset after a setting change.

Interval versions take effect **the next MYT day independently of queued reward-amount versions**. Multiple interval edits effective that day select the latest version. Existing amount-scheduling behavior remains intact. Customer status exposes configured interval and locked next date; Energy Card and claim wording adapt without a layout redesign. Directors confirm interval changes and get permanent old/new interval audit entries. Midnight opening is enforced for Energy; Coin seven-day check-in retains its separate daily contract.

## Actual acceptance

Actual local Auth/PostgREST/PostgreSQL and full Admin Portal, deterministic mock-only provider checks. Reused accepted WP08.1R/WP08.2A security and settlement/image evidence; no exhaustive unrelated rerun.

- SQL: all 18 scope/period/threshold combinations at 80%, then 90%, then 100%; deduplication across configuration edits; authoritative budget projection and stale/invalid rejection.
- Actual reserve admission succeeds above the configured budget. Reward and Coin exchange also succeed while exceeded (+200 Nutritionist Energy / −1 Coin in rollback QA).
- Independent stop/internal/recovery; other AI stays enabled; original in-flight/unknown execution hashes unchanged. Production handler remains 503 with deployment gate off; free local emergency response remains available; deterministic mock executes once without network.
- Privacy: unapproved publication denied through both new and old RPCs, ordinary approved correction retains grants, approved major version requires reauthorization, services remain independent. Legacy approved publication audited. Withdrawal preserves balances; owner history and clear-chat remain available. Director customer-history read, private table read and service-only image authorization are denied.
- RLS: demoted Director cannot read prior own AI alert rows. FX failure/configured-availability categories deduplicate.
- Connected browser: 13 checkpoints pass, including confirmation cancellation/saves, actual Director website inbox rendering, unpublished drafts/review, independent stop/internal/recovery, interval form, mobile 390 / desktop 1440, and new read/write RPC denials for Customer/Manager/Executive/Marketplace Store/Driver/anonymous. No page exceptions or document overflow.
- Real customer Energy Card shows **Every 3 calendar days**. Two concurrent database claims produce exactly one 100-Energy credit; other receives 23505. Its locked next date remains 2026-12-25 after a future interval reduction. A separate rollback fixture verifies an older 3-day boundary is not shortened by a later 1-day interval and no retroactive credit is created.

Connected acceptance found and corrected a new projection bug: consent events use occurred_at, not created_at. Final migration contains the correction. Legal approval storage permits multiple ordinary corrections for one major version without indexing full legal text. No old migration or accepted evidence changed.

## Financial reconciliation

Durable mock fixture retains recorded API cost **RM0.001245**, settled charges **10 Energy**, held unresolved reservation **12 Energy**, Coins **7**, and original config3/pricing1/FX1 request anchors. Initial wallets total 1978 plus exactly one successful concurrent-claim credit of 100 = **2078 Energy**. One new financial-ledger credit and one frozen three-day cycle; no actual Coin exchange or new API execution persisted. Eighteen private threshold events delivered once to each of two Directors = **36 inbox rows**. Rollback exchange/claim/reserve/privacy tests leave no persistent financial changes. Accepted synthetic arbitrary charges remain projection fixtures, not provider invoice verification.

## Evidence and preservation

[Browser results](tests/wp082b/browser-results.json), [SQL contracts](tests/wp082b/contracts.log), [reserve/cycle/private-access/RLS checks](tests/wp082b/additional.log), [privacy history/audit](tests/wp082b/privacy.log), [alert categories](tests/wp082b/alert-categories.log), [deployment/emergency/mock gates](tests/wp082b/gates.log), [interval concurrency](tests/wp082b/interval-concurrency.json), [financial reconciliation](tests/wp082b/financial-reconciliation.json), [preservation](tests/wp082b/preservation.json), [exact changed files](tests/wp082b/changed-files.json).

Screenshots: [budget desktop](tests/wp082b/tab-4-1440.png), [budget mobile](tests/wp082b/tab-4-390.png), [notifications desktop](tests/wp082b/tab-5-1440.png), [notifications mobile](tests/wp082b/tab-5-390.png), [privacy desktop](tests/wp082b/tab-7-1440.png), [privacy mobile](tests/wp082b/tab-7-390.png), [emergency desktop](tests/wp082b/tab-8-1440.png), [emergency mobile](tests/wp082b/tab-8-390.png), [Director interval form](tests/wp082b/tab-2-390.png), [customer three-day Energy Card](tests/wp082b/customer-3-day-energy-card.png). Local Realtime is unprovisioned; the standard disconnected banner does not affect actual RPC snapshots/inbox reads.

All **185 old migrations**, prior QA evidence and **164 preexisting containers** preserve hashes/identities/states/start times/mounts (ordinary health-check timestamps excluded). Retained databases, quarantines and reservations received no writes. All 483 original main-workspace tracked files preserve hashes. Only preexisting files changed this stage: js/pages/admin-ai.js, js/pages/admin-ai-settings.js, js/portal-notifications.js and js/furgo-ai-interface.js (owner-authorized dynamic reward text only; no WP07 redesign). Controls module, migration, report and targeted evidence are additive.

Remaining: owner provision of any new approved legal revision; WP08.4 scheduled evaluation/delivery and actual FX integration; inherited fixed model budgets/provider validation restrictions, T-01 and every WP09 gate. Production activation stays disabled. Stop after WP08.2B; WP08.3 not begun.
