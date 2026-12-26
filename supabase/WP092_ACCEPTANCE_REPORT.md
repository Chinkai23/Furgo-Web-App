# WP09.2 local acceptance

**PASS within local mock scope.** T-01 and the owner-approved owned-pet requirement are corrected for both services. Acceptance spending protection is implemented and locally qualified. Real OpenAI access/pricing/counting/billing, hosted qualification and production activation remain unapproved. Text is Priority 1; image qualification follows operational text under Priority 2, with every image requirement retained.

## Correction and minimum additive migration

The old Nutritionist general no-pet request could omit p_pet from context RPC JSON because its value was undefined. It now passes explicit null. The owner's new policy also requires an owned profile for either service. An authenticated eligibility RPC drives the shared empty state: **Add Your Pet** / **Add a pet profile to start using Furgo AI.** / **Add Pet Profile**, using `#pet-profile?mode=add&from=home`. No interface redesign was introduced. No-pet composers and Energy actions are hidden, automatic welcome reward prompting is suppressed, generation controls fail closed, and Settings/privacy and existing history areas remain available. Emergency guidance remains available.

The approved additive migration guards request insert and dispatch-state admission, locks a qualifying owned profile during the transaction, and adds the owned-pet predicate to final execution authorization. Existing consent, rollout, selected-pet ownership, context generation fencing and Energy checks remain. Existing requests are not rewritten. Last-pet deletion blocks new generation; addition restores profile eligibility subject to all other controls. Existing in-flight outcomes and retained holds are not force-refunded.

Migration: `20261226120000_wp092_pet_eligibility_acceptance.sql`

SHA-256: `b7d4f1acf271c2176ff57ac3aa6c5dce001aa422fca5e4f2bfea80ea3c063577`.

All 188 prior hashes match; migration inventory is **189**. Final migration application passed on a clean copy of the accepted WP08 local database. No hosted migration was applied.

## Spending controls and actual acceptance

A private, disabled-by-default lifetime acceptance round shares USD 0.50 authorized exposure and 100 requests across both services. No real pricing/authorization certificate is installed. The real handler always selects real provenance; custom test factories use mock provenance. Admission fails before Energy reservation when the round or a reliable matching certificate is unavailable. Certification requires trusted evidence for the exact model, verified rates and a defensible maximum including all billable categories/premiums; its text field is an operator evidence reference, not proof by itself. The existing byte estimate is not promoted to verified tokenization. Live configuration must remain closed until that proof is available.

Atomic admission locks the round, reserves conservative exposure and Energy in one database transaction, and inserts a unique execution permit. A separate one-shot claim plus final authorization precedes the provider call. Duplicate delivery never grants another dispatch. Durable permits retain all authorized exposure after a crash, unknown outcome or even known settlement; unused allowance is not recycled. There is no reset/release API or timer. Disabling the round blocks a pending claim. Aggregate token usage computes actual mock USD from frozen rates; out-of-bound usage/observed overage is recorded and disables new admission. Real-provider invoice/cost-category reconciliation remains a separate production gate. No absolute provider-side cap is claimed. Production Budget Alert Only functions were not changed.

Actual completed results:

- SQL: both services with one/multiple pets, deletion of one/last pet, request and reservation rejection without an execution or Energy loss, and eligibility restored after adding a pet. Private table access denied to authenticated clients.
- Cross-service concurrency: **110 attempts / 16 workers → 100 admissions, 10 limit denials, USD 0.50 authorized**. Independent dollar-only and request-only boundary cases rejected. Eight concurrent claims produced one true result. All 100 uncertain permits retained their exposure.
- Financial: synthetic usage input20/cached5/output10 reconciled to **USD 0.00000655**, with Energy settlement exactly once and authorized USD 0.005 retained. No real certificate produced no execution and unchanged Energy. Observed overage closed admission and remained recorded. Missing terminal usage retained Energy as unknown, created no settlement entry and preserved acceptance exposure.
- Actual application handler plus actual local SQL RPC contracts: both services generated through mock providers with one/multiple profiles and after addition; deleting one preserved operation; stale/direct last-pet requests returned403 with no provider call or reservation; emergency checks remained available. Eight normal mock calls, zero live OpenAI calls. Missing-usage mock also passed separately.
- Browser: actual page/interface modules with offline mocked SDK/RPCs passed both empty states, approved route/wording, no automatic reward claim, preserved privacy dialog, eligibility refresh and last-pet rejection. Unaffected Pet Chat shortcut source/route was preserved; Pet Assistant destination was exercised. No unrelated UI suites repeated.
- Modified handler TypeScript check and modified JavaScript syntax checks passed. Both TypeScript image capabilities and both SQL image-accounting eligibility controls remain false. Text mock generation passed independently.

Evidence and reproducible focused runners are in [tests/wp092](tests/wp092/). `focused-results.txt`, `concurrency-results.json`, `application-results.json`, `browser-results.json`, `additional-results.txt`, `real-admission-denial.txt` and `migration-install.json` record the completed runs. Initial test-environment restore and offline SDK setup failures were corrected in isolated fixtures before acceptance; no product checks were weakened. No broad WP01–WP08 suites were rerun.

## Preservation and time

Approved HEAD `c17795dfb74c13795dd1c7d60907341ce5770f5f` and branch remain. Read-only comparison matched all **184** prior protected container identities, states (excluding health logs) and mounts. Additional existing QA environments were not mutated; the only test writes were in the newly created `furgo-wp092-db` container. Retained WP08 snapshot remains **2547.82750000 available Energy, 33.26250000 held Energy, 37 Coins and 500 reserved Storage bytes**, matching prior evidence. Original-main workspace, original quarantines/manifests and prior evidence were not written. New synthetic holds in WP09.2 fixtures remain as test evidence.

Measured wall window from first implementation-file creation through preservation verification: **572.0 seconds** (initial read-only preparation was not instrumented). The SQL/concurrency runner itself took **13.53 seconds**. This is observed local time, not a future production estimate.

## Exact changed files

- `js/furgo-ai-interface.js`
- `js/pages/pet-assistant.js`
- `supabase/functions/_shared/furgo-ai-engine.ts`
- `supabase/functions/_shared/furgo-ai-execution-store.ts`
- `supabase/functions/_shared/furgo-ai-handler.ts`
- `supabase/migrations/20261226120000_wp092_pet_eligibility_acceptance.sql`
- `supabase/WP092_ACCEPTANCE_REPORT.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/tests/wp092/additional-results.txt`
- `supabase/tests/wp092/application-results.json`
- `supabase/tests/wp092/application.mjs`
- `supabase/tests/wp092/browser-results.json`
- `supabase/tests/wp092/browser.cjs`
- `supabase/tests/wp092/concurrency-results.json`
- `supabase/tests/wp092/focused-results.txt`
- `supabase/tests/wp092/focused.sql`
- `supabase/tests/wp092/migration-install.json`
- `supabase/tests/wp092/preservation-results.json`
- `supabase/tests/wp092/real-admission-denial.txt`
- `supabase/tests/wp092/run.py`

## Gates and next package

T-01 is CLOSED on verified local evidence under the new owned-pet policy. P-04 is CONDITIONAL: local controls pass; real pricing, defensible authorization bounds, provider billing and hosted configuration are still mandatory. P-03 remains OPEN for real streaming/Stop/uncertain-outcome qualification, with local missing-usage evidence added. No image gate was closed.

Remaining text blockers: exact model/account access and pricing/counting/usage; robust real-provider streaming/Stop/billing/provenance; immutable financial retention and full application account deletion; legacy Coin/wallet compatibility; main migration/customer-document writers and cache integration; legal consent; backup/restore; hosted secrets, authorization, monitoring and independent deployment controls. Any live round still requires separate authorization and must stop at USD 0.50 or100 requests, whichever first; further paid testing requires new approval.

Recommended next package: **WP09.3 text lifecycle and financial-retention implementation/qualification**, beginning with the owner's retention/deletion policy and the supported account-deletion contract. No next package has started. No hosted operations, paid calls, activation, staging, commits, merges or pushes occurred.
