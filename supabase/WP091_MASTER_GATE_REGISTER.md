# WP09.1 master production gate register

This preliminary register consolidates the evidence reviewed so far; complete source-by-source reconciliation and gate-specific financial/privacy impact and dependency review are still required before treating it as authoritative. It is not approval to deploy. Impact flags are conservative: deployment means the proposed integrated production deployment, not an assertion that every code-only disabled release is inherently impossible. Estimates overlap and are not additive. Hosted/provider evidence and policy decisions remain outstanding.

Current counts after final WP09.4R: {'status': {'OPEN': 15, 'DEFERRED': 1, 'CONDITIONAL': 7, 'BLOCKED': 9, 'CLOSED': 2, 'SUPERSEDED': 3}, 'severity': {'critical': 21, 'high': 14, 'medium': 1, 'low': 1}}

## 09-01 — Writer termination and accepted uploads with lost response
**OPEN · critical** | Source/evidence: [WP06_FINAL_GATE_REGISTER.md](WP06_FINAL_GATE_REGISTER.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Obtain a supported general Storage closure guarantee or approve a sustainable fail-closed operating architecture; retain uncertain reservations. Evidence: Provider contract and destructive-free interrupted-write and terminal-receipt tests. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 5–12d.

## 09-02 — Gateway retries redirects and writer provenance
**OPEN · critical** | Source/evidence: [WP06A8B1_WRITER_FOUNDATION.md](WP06A8B1_WRITER_FOUNDATION.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Qualify every accepted writer, redirects, retry identity, duplicates and lost responses; no implicit redispatch. Evidence: Hosted transport trace matched to durable permits and verified terminal receipts. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## 09-03 — Verifier and scanner secret lifecycle
**OPEN · critical** | Source/evidence: [WP06_FINAL_GATE_REGISTER.md](WP06_FINAL_GATE_REGISTER.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Provision separated private verifier and scanner keys, immutable key references, rotation and fail-closed handling. Evidence: Hosted least-privilege, wrong-key, rotation and identity-continuity tests. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 2–4d.

## 09-04 — Accounting scale under singleton lock
**OPEN · high** | Source/evidence: [WP06A9_GLOBAL_CAPACITY_RECONCILIATION.md](WP06A9_GLOBAL_CAPACITY_RECONCILIATION.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Measure recomputation, lock contention and bounded recovery without stale clean totals or automatic repairs. Evidence: Production-scale concurrency latency and drift-denial report. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## 09-05 — Full application account deletion and account-specific financial retention — owner-deferred
**DEFERRED · critical**. Original source: [WP06A7_ACCOUNT_CASCADE.md](WP06A7_ACCOUNT_CASCADE.md).

Separate future Furgo Account Deletion package: full app deletion; account-deletion Coin/Credit/Energy handling and retention policy; account-level AI image cleanup. Not passed. Existing pet deletion, customer isolation, normal wallet compatibility and independent privacy rights remain mandatory under L-01/L-02/L-03.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## 09-06 — Main migration history and document writer compatibility

Status:**CONDITIONAL** — selected hosted SQL complete;broader runtime qualification pending.

WP09.6B COMPLETE:25/25 exact approved SQL files manually executed by owner on Furgo Dev(oefhrnzwyocslrtpgnia);all supplied per-step function fingerprints/signatures/ACLs and table/RLS/catalog/config results reconciled.196 migration hashes and25 execution manifest hashes unchanged.Seven matching document/pet prerequisites not replayed;no whole-chain push or history repair.Final round disabled,0 requests/USD0 authorized,0 certificates/permits;USD0.50/100 constraints verified.Both text rollouts disabled;SQL image eligibility false/capacity0/no verifier keys;legacy cutover/chat inactive;8 automation jobs disabled/idle/unattempted,0 AI cron schedules.No Edge deployment,live provider call,activation or Git operation as part this package. Main dependency integration/local focused compatibility and prior hosted prerequisite fingerprints are accepted evidence. Manual history absence handled by approved schema-based selection and explicit execution manifest;no history fabricated. Broader activation qualification remains conditional:retain hosted-only pet restriction/Pet Taxi policy disposition and targeted hosted Auth/document/pet/wallet/data-writer compatibility requirements from WP095. No gate-wide release closure or new corrective migration is inferred.

## 09-07 — Hosted image authorization and private Storage policy
**OPEN · critical** | Source/evidence: [WP06C4_IMAGE_AUTHORIZATION_PRIVACY_ACCEPTANCE.md](WP06C4_IMAGE_AUTHORIZATION_PRIVACY_ACCEPTANCE.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Qualify private bucket, RLS, staff/customer/dual-role matrix, gateway and deployment policy. Evidence: Hosted authenticated matrix, private retrieval and lifecycle tests. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–5d.

## 09-08 — Physical Storage capacity and unknown objects
**OPEN · high** | Source/evidence: [WP06A9_GLOBAL_CAPACITY_RECONCILIATION.md](WP06A9_GLOBAL_CAPACITY_RECONCILIATION.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Obtain supported physical accounting/consistency contract or safe independent admission protection; quarantine unknown objects. Evidence: Hosted mutation-scan and provider capacity evidence with no blind deletion. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–7d.

## 09-09 — Exact model multimodal count
**BLOCKED · critical** | Source/evidence: [WP06B_FINAL_SECURITY_REVIEW.md](WP06B_FINAL_SECURITY_REVIEW.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Verify exact configured models, aliases, detail modes, all frozen inputs, count/generation equivalence, limits and 60-second ticket behavior; no guessed formulas. Evidence: Approved synthetic real-provider count and eventual usage comparisons. Dependencies: see roadmap sequence. Qualification: real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## 09-10 — Real image usage and billing settlement
**BLOCKED · critical** | Source/evidence: [WP06B3_IMAGE_ENERGY_INTEGRATION.md](WP06B3_IMAGE_ENERGY_INTEGRATION.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Reconcile actual aggregate, cached, reasoning, cache writes, premiums and locked pricing/FX with Energy and overage. Evidence: Real provider usage and billing evidence, exact once reservation settlement and release. Dependencies: 09-09, P-01, P-04. Qualification: real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## 09-11 — Real vision and multimodal injection safety
**BLOCKED · critical** | Source/evidence: [WP06B4_MULTIMODAL_SAFETY_ACCEPTANCE.md](WP06B4_MULTIMODAL_SAFETY_ACCEPTANCE.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Test both services and modes, visual and multilingual injection, medical limits, private-data claims and unsafe partials. Evidence: Owner-reviewed synthetic real-provider adversarial matrix. Dependencies: 09-12, P-04. Qualification: real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## 09-12 — Production image reader and provider dispatch
**OPEN · critical** | Source/evidence: [WP06C5_END_TO_END_ACCEPTANCE.md](WP06C5_END_TO_END_ACCEPTANCE.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Implement reviewed least-privilege integrity reader and real counter/provider over identical immutable authorized input. Evidence: Local then hosted auth/consent/revocation/failure and provenance tests. Dependencies: 09-01, 09-02, 09-03, 09-09. Qualification: local+hosted+real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 5–10d.

## 09-13 — Hosted WASM CPU memory and worker reuse
**OPEN · critical** | Source/evidence: [WP06C2_VALIDATION_RESOURCE_ACCEPTANCE.md](WP06C2_VALIDATION_RESOURCE_ACCEPTANCE.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Measure 10 MiB, 12 MP, 8192 edge, three-image supported workload, cold and reused workers, malformed input and concurrency under actual limits. Evidence: Hosted per-worker and shared-process CPU memory/OOM matrix; approved limits intact. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 4–8d.

## 09-14 — JWT lifecycle and revocation boundary
**OPEN · high** | Source/evidence: [WP06C4_AUTHORIZATION_MATRIX.md](WP06C4_AUTHORIZATION_MATRIX.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Agree token lifetime, gateway and revocation behavior, including stateless preflight and Auth revalidation. Evidence: Hosted expired invalid revoked token matrix and policy sign-off. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 2–4d.

## 09-15 — WASM licenses and redistribution
**OPEN · high** | Source/evidence: [WP06C3_PRODUCTION_WASM_PACKAGING.md](WP06C3_PRODUCTION_WASM_PACKAGING.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Identify linked delegates and satisfy Apache and any LGPL/dual-license source/relinking and notice obligations. Evidence: Legal review and verified packaged notices/materials. Dependencies: see roadmap sequence. Qualification: local+owner. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 2–5d.

## T-01 — Owned-pet admission for both services and Nutritionist null-pet RPC argument — locally corrected
**CLOSED · high**. Original source: [WP07_FINAL_CONSOLIDATED_REVIEW.md](WP07_FINAL_CONSOLIDATED_REVIEW.md).

Local correction accepted under owner-approved no-pet policy; reuse focused evidence. Hosted deployment remains D-03/D-04.

Evidence: [WP09.2 acceptance](WP092_ACCEPTANCE_REPORT.md). WP092_ACCEPTANCE_REPORT.md and tests/wp092/ local SQL, application and browser PASS. Remaining impact, dependencies and qualification fields are recorded in the synchronized JSON.

## P-01 — Exact model and account availability
**BLOCKED · critical** | Source/evidence: [WP04_AI_ENGINE.md](WP04_AI_ENGINE.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Confirm gpt-6-luna none and gpt-6.1-terra low, service modes, actual Project access and current terms. Evidence: Dated official documentation and separately authorized account/provider evidence. Dependencies: see roadmap sequence. Qualification: real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 1–2d.

## P-02 — Text pricing counting and provider accounting
**BLOCKED · critical** | Source/evidence: [WP04_AI_ENGINE.md](WP04_AI_ENGINE.md) | Components: text+image
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Verify official prices, cached input, cache writes, reasoning, all premiums and actual usage versus byte-based estimate; prevent underreservation. Evidence: Real text samples and reconciled immutable price FX Energy and actual provider bills. Dependencies: see roadmap sequence. Qualification: real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## P-03 — Streaming partials Stop and uncertain execution
**OPEN · critical**. Original source: [WP08_FINAL_CONSOLIDATED_REVIEW.md](WP08_FINAL_CONSOLIDATED_REVIEW.md).

Qualify real streaming, interruptions, provider errors, stop and uncertain acceptance without unsafe redispatch or unsupported release. WP09.2 locally verifies missing usage retains Energy and acceptance exposure; real streaming/Stop/provider-outcome qualification remains open.

Evidence: [WP09.2 acceptance](WP092_ACCEPTANCE_REPORT.md). Provider request IDs, terminal/partial traces and reconciled holds. Remaining impact, dependencies and qualification fields are recorded in the synchronized JSON.

## P-04 — Acceptance spending enforcement
**CONDITIONAL · critical**. Original source: [WP082B_BUDGET_PRIVACY_EMERGENCY_REPORT.md](WP082B_BUDGET_PRIVACY_EMERGENCY_REPORT.md).

Local atomic permit and cost authorization controls accepted with mock evidence. Before any live round, owner must separately approve hosted configuration and real-provider qualification, establish reliable exact-model pricing and a defensible all-cost input/output authorization certificate, and enable the round. No real certificate or provider-side hard cap is established.

Evidence: [WP09.2 acceptance](WP092_ACCEPTANCE_REPORT.md). Local 110-attempt concurrency, duplicate-claim, independent cap, null-usage and observed-overage PASS; actual provider billing/bound evidence still required. Remaining impact, dependencies and qualification fields are recorded in the synchronized JSON.

## P-05 — Provider provenance and historical estimates
**OPEN · high** | Source/evidence: [WP084_AUTOMATION_REPORT.md](WP084_AUTOMATION_REPORT.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Implement verified provider usage provenance and preserve unavailable estimates absent eligible real samples. Evidence: End-to-end trace and P50 30-day weekly minimum-100 exact-group validation. Dependencies: P-01, P-02. Qualification: local+hosted+real-provider. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–5d.

## S-01 — Physical cleanup scheduler and unresolved reservations
**OPEN · high** | Source/evidence: [WP08_FINAL_GATE_REGISTER.md](WP08_FINAL_GATE_REGISTER.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Qualify scheduler-to-Storage cleanup and lost acknowledgements; escalate unresolved work without timeout release or deleting unknown objects. Evidence: Hosted interrupted retries and receipt-bound exactly-once cleanup. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## S-02 — Quarantine admission and monitoring policy
**OPEN · high** | Source/evidence: [WP06_FINAL_GATE_REGISTER.md](WP06_FINAL_GATE_REGISTER.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Approve exhaustion policy, thresholds, retention, unknown-provenance handling and alert response. Evidence: Hosted alert drills and fail-closed admission with text isolation. Dependencies: see roadmap sequence. Qualification: local+hosted+owner. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 2–4d.

## L-01 — Consent legal and privacy activation
**BLOCKED · critical**. Original source: [WP03_AI_LEGAL_PROPOSAL.md](WP03_AI_LEGAL_PROPOSAL.md).

Owner/legal approve versions, AI disclosures, counting-before-generation, privacy, retention and Terms compatibility. WP09.3 deferral does not waive privacy rights: verify an owned operational contact/request process for access, correction, withdrawal and deletion requests with applicable retention exceptions before activation. Existing published privacy policy provides a contact route, not proof of AI request handling. No full self-service account-deletion feature is required by this roadmap decision.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## L-02 — Pet deletion and shared Nutritionist isolation
**CONDITIONAL · high**. Original source: [WP06A4S_PET_ISOLATION.md](WP06A4S_PET_ISOLATION.md).

Preserve existing pet-deletion protection, shared Nutritionist isolation, selected-pet/generation fences and authorized privacy controls. Qualify integrated delete_pet_with_care with current writers and realistic legacy financial references. Only full account-level deletion/cleanup is deferred; no existing pet contract is deferred.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## L-03 — Coin wallet and Energy preservation
**OPEN · critical**. Original source: [WP02_AI_FINANCIAL_FOUNDATION.md](WP02_AI_FINANCIAL_FOUNDATION.md).

Reconcile legacy references and preserve Coin/wallet/holds; isolate synthetic test Energy from customers. Only account-deletion-specific balance/retention decisions are deferred. Ordinary Coin/Credit/Energy compatibility, existing financial immutability, legacy pet-reference behavior, safe cutover and retained holds remain text activation gates.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## L-04 — Director authorization and data-source limits
**CONDITIONAL · high** | Source/evidence: [WP08_FINAL_CONSOLIDATED_REVIEW.md](WP08_FINAL_CONSOLIDATED_REVIEW.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Repeat role/session fencing on hosted environment and preserve unavailable invoice, historical split and unanchored wallet labels. Evidence: Hosted role matrix and reviewed source completeness limitations. Dependencies: see roadmap sequence. Qualification: hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 2–4d.

## D-01 — Backups and restore rehearsal

Status: **CONDITIONAL**; original Auth-secret recovery limitation **DEFERRED**, not verified or passed.

WP09.6B explicitly authorized by owner under accepted residual recovery risk. Prior DB/Storage recovery PASS is retained; original Auth secret copies/real-secret recovery remain DEFERRED, not passed. Owner attests Google Cloud,Resend,Meta,Supabase Auth access and notification backup availability. D-01 is CONDITIONAL:does not block only this25-file manual SQL deployment under owner exception; does not assert complete secret recoverability or release readiness. No Auth/Vault/notification credential changes in selected files; notification schema/policy additions in22/24 retained.0/25 execution results received. Production AI/images/automation/acceptance remain disabled.

## D-02 — Shared frontend and service worker integration
**CONDITIONAL · high**. Original source: [WP07_FINAL_CONSOLIDATED_REVIEW.md](WP07_FINAL_CONSOLIDATED_REVIEW.md).

Review main shared-file changes and UI01, cache-version strategy and stale-client compatibility. WP09.3 read-only committed merge preview: app.js overlaps but auto-merges with zero text conflict markers. Main untracked Icon-36 differs from approved UI01; preserve both versions for owner selection and retain approved Pet Chat asset. CSS and service worker have no two-sided committed conflict; stale-client/cache integration still needs focused verification.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## D-03 — Infrastructure secrets rollout and alerting

Status:**BLOCKED** — C metadata exception accepted;D company project/configuration and all-cost readiness pending.

WP09.6D:C version metadata delta explicitly owner-accepted;10 functions ACTIVE,code/JWT/configuration and old secret digests match accepted postC state;8 existing endpoints answered expected non-delivery OPTIONS responses(200/204/403/405).Positive Auth/email/SMS/WhatsApp behavior remains unverified,no delivery tests.Furgo company OpenAI project does not yet exist(owner confirmed);only Personal/Default visible,not used.Billing USD5/manual recharge/OFF Auto Recharge/USD75 AlertOnly is approved but NOT configured/verified;both new keys absent.Official modelIDs gpt-6-luna(none),gpt-6.1-terra(low) and base rates match source;account access unverified.Cache-write bill category is missing from current usage/cost contracts;owner decision/focused correction and reliable all-cost certificate needed before WP09.7.No paid request,billing/key/secret change,SQL,Git operation or activation.

## D-04 — Hosted cutover SQL and owner acceptance
**BLOCKED · critical** | Source/evidence: [WP08_FINAL_GATE_REGISTER.md](WP08_FINAL_GATE_REGISTER.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': True, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Approve reviewed migration selection, preflight, targeted rollback, deployment order and separate service activations. Evidence: Owner-approved SQL, postflight, regression and explicit rollout decision. Dependencies: 09-06, D-01, D-03. Qualification: hosted+owner. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## C-01 — Actual local WASM processing and packaging
**CONDITIONAL · high** | Source/evidence: [WP06C3_PRODUCTION_WASM_PACKAGING.md](WP06C3_PRODUCTION_WASM_PACKAGING.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Retain local accepted fixture and hash/packaging proof while completing 09-13 and 09-15. Evidence: Existing actual WASM and source-free bundle evidence plus hosted tests. Dependencies: see roadmap sequence. Qualification: local+hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: included in 09-13.

## C-02 — Local private image HTTP and signed retrieval
**CONDITIONAL · high** | Source/evidence: [WP06C4_IMAGE_AUTHORIZATION_PRIVACY_ACCEPTANCE.md](WP06C4_IMAGE_AUTHORIZATION_PRIVACY_ACCEPTANCE.md) | Components: image
Text: no direct activation block identified; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': True, 'optional_feature_only': False}. Resolution: Preserve local acceptance; close hosted policy and JWT gates 09-07 and 09-14. Evidence: Existing connected matrix and hosted repeat. Dependencies: see roadmap sequence. Qualification: local+hosted. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: included in 09-07.

## C-03 — WP07 customer UI and UI01 acceptance
**CLOSED · medium** | Source/evidence: [WP07_FINAL_CONSOLIDATED_REVIEW.md](WP07_FINAL_CONSOLIDATED_REVIEW.md) | Components: both
Text: no direct activation block identified; image: no direct activation block identified. Financial/privacy: Locally resolved or superseded within stated scope.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': False, 'optional_feature_only': False}. Resolution: Preserve approved designs and commit; integration regressions remain D-02 and T-01. Evidence: WP07 review and WP08 UI01 regression evidence. Dependencies: see roadmap sequence. Qualification: local. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: included in D-02.

## C-04 — Old shared Nutritionist pet-isolation defect
**SUPERSEDED · high** | Source/evidence: [WP06A4R_PET_DEPENDENCIES.md](WP06A4R_PET_DEPENDENCIES.md) | Components: image
Text: no direct activation block identified; image: no direct activation block identified. Financial/privacy: Locally resolved or superseded within stated scope.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': False, 'optional_feature_only': False}. Resolution: WP06A4S correction supersedes original defect locally; integrated lifecycle remains L-02. Evidence: WP06A4S_PET_ISOLATION.md and associated evidence. Dependencies: see roadmap sequence. Qualification: local. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: included in L-02.

## C-05 — WP08 local commit approval wording
**SUPERSEDED · low** | Source/evidence: [WP08_FINAL_GATE_REGISTER.md](WP08_FINAL_GATE_REGISTER.md) | Components: both
Text: no direct activation block identified; image: no direct activation block identified. Financial/privacy: Locally resolved or superseded within stated scope.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': False, 'optional_feature_only': False}. Resolution: Owner-approved commit c17795d supersedes historical pending-commit wording; no production approval follows. Evidence: Git HEAD and approved ancestry. Dependencies: see roadmap sequence. Qualification: local. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: none.

## C-06 — WP04 initial recovery wording
**SUPERSEDED · critical** | Source/evidence: [WP04_AI_ENGINE.md](WP04_AI_ENGINE.md) | Components: both
Text: no direct activation block identified; image: no direct activation block identified. Financial/privacy: Locally resolved or superseded within stated scope.
Block flags: {'deployment': False, 'text_activation': False, 'image_activation': False, 'optional_feature_only': False}. Resolution: Use later WP08 unknown hold preservation; historical automatic release wording must not authorize release. Evidence: WP084_AUTOMATION_REPORT.md and WP08 final review. Dependencies: see roadmap sequence. Qualification: local. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: none.

## WP09.4 integration checkpoint

09-06 is BLOCKED pending owner-approved inclusion of missing uncommitted main migration dependencies. Committed branches merged on the separate text-integration branch; branch inventory189, candidate union214. D-02 has partial syntax/type evidence only; no complete integration pass. See [WP09.4 report](WP094_LOCAL_INTEGRATION_REPORT.md). Account deletion remains DEFERRED; all image gates and text-first priority remain. Current counts: {'status': {'OPEN': 16, 'DEFERRED': 1, 'BLOCKED': 10, 'CLOSED': 2, 'CONDITIONAL': 5, 'SUPERSEDED': 3}, 'severity': {'critical': 21, 'high': 14, 'medium': 1, 'low': 1}}

## WP09.4R checkpoint

09-06 remains BLOCKED.196-migration install PASS after seven approved byte-identical imports; first focused0142 row assertion fails with registration-incomplete synthetic actors. Remaining acceptance stopped; no code/schema corruption conclusion or gate closure. See [current report](WP094_LOCAL_INTEGRATION_REPORT.md).

## Final WP09.4R acceptance

09-06 and D-02 are CONDITIONAL: focused local acceptance PASS; hosted migration/data/cache qualification remains. Favorites failure resolved as enrolled-fixture visibility, with explicit unenrolled denial preserved.196 migration hashes verified. All account-deletion/image deferrals remain. See WP094_LOCAL_INTEGRATION_REPORT.md. Current counts: {'status': {'OPEN': 15, 'DEFERRED': 1, 'CONDITIONAL': 7, 'BLOCKED': 9, 'CLOSED': 2, 'SUPERSEDED': 3}, 'severity': {'critical': 21, 'high': 14, 'medium': 1, 'low': 1}}

## WP09.5 actual hosted preflight

09-06 is BLOCKED by absent hosted migration history/baseline reconciliation. Existing prerequisite RPCs match; do not replay seven imports.25-file AI unit is only a candidate after approval. D-01 plan/recovery entitlement unknown; D-03 target designation and absent text endpoints recorded. See [deployment plan](WP095_HOSTED_DEPLOYMENT_PLAN.md). No gate closed or deferred scope waived. Current counts: {'status': {'OPEN': 15, 'DEFERRED': 1, 'BLOCKED': 10, 'CLOSED': 2, 'CONDITIONAL': 6, 'SUPERSEDED': 3}, 'severity': {'critical': 21, 'high': 14, 'medium': 1, 'low': 1}}

## WP09.6A backup and recovery checkpoint

WP09.6A continuation:running Storage API recovery PASS,7/7 buckets and46/46 object reads/size/SHA256 checks.42 public objects anonymously readable;4 private objects denied via public URLs, anon and unrelated synthetic user. Vault root-key portability explains ciphertext failure; synthetic create/decrypt/update/decrypt PASS in rolled-back transaction,2 original rows preserved. D-01 remains BLOCKED solely pending owner-held recovery-source confirmation for existing push retry/webhook/VAPID and current Auth/provider settings; real production secrets not recovered or exported.25 unchanged SQL files have no Vault dependency; prepared but not cleared until D-01 resolved and owner separately approves WP09.6B.196 migration hashes preserved, no Git commands or hosted mutations. Account Deletion and image qualification remain deferred. See [existing report](WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md) for procedure, private evidence and timing.

WP09.6B request checkpoint: WP09.6B manual guidance requested conditionally on D-01:owner belief is tentative; consolidated exact notification/Auth recovery-source checklist pending.25 files do not change Vault/Auth provider configuration, but files22/24 extend portal_notifications event checks and restrictive Director policies. Existing order/verification queries retained; no execution results yet. Definite owner confirmation will be attested availability, not tested real-secret recovery.

Current Auth recovery-source checkpoint: Current Auth source checkpoint:notification-secrets.env explicitly owner-confirmed for all5 notification entries, not opened/tested. Dashboard confirms Email/Phone/Google enabled;site URL and3 redirects recorded;enabled email/SMS hooks use furgo-send-auth-email/furgo-send-whatsapp;direct SMTP/Twilio and disabled providers N/A for active path. Only owner-held Google OAuth and custom Email/Resend + Phone/Meta/OTP/shared Auth usage secret/config recovery sources remain unconfirmed. D-01 remains BLOCKED; no backup/test repetition, settings change or SQL execution. See current WP096A report.

Current WP09.6B owner authorization: WP09.6B explicitly authorized by owner under accepted residual recovery risk. Prior DB/Storage recovery PASS is retained; original Auth secret copies/real-secret recovery remain DEFERRED, not passed. Owner attests Google Cloud,Resend,Meta,Supabase Auth access and notification backup availability. D-01 is CONDITIONAL:does not block only this25-file manual SQL deployment under owner exception; does not assert complete secret recoverability or release readiness. No Auth/Vault/notification credential changes in selected files; notification schema/policy additions in22/24 retained.0/25 execution results received. Production AI/images/automation/acceptance remain disabled.
Current gate status counts: {'OPEN': 15, 'DEFERRED': 1, 'BLOCKED': 9, 'CLOSED': 2, 'CONDITIONAL': 7, 'SUPERSEDED': 3}

Current09-06 hosted SQL checkpoint: WP09.6B step01 owner reports initial schema NULL and unchanged migration SUCCESS. All9 function signatures/ACLs match source, and all9 reported definition MD5 values match offline canonical serialization of the exact source (typed DEFAULT NULL casts included). Corrected configure fingerprint1896f09b9164d836cf9cd572341a01f9 used. Eight-relation result remains PENDING;step01 overall verification incomplete.1/25 executed,0/25 fully verified. Migration02 not executed;hold until relation/RLS results reviewed. No automated hosted SQL or repeated tests.

Current09-06 hosted SQL checkpoint: Migration01 PASS:owner supplied all8 expected relations, each non-null and RLS enabled;9 signatures/ACLs/source-derived definition fingerprints already matched.1/25 executed and verified. Next authorized manual step is unchanged Migration02 financial foundation followed by VERIFY_02.sql (13 relations,21 distinct function names). No legacy cutover/reset RPC is to be called. Migration02 execution/results pending;no migration02 pass inferred. No automated hosted SQL, repeated backup/recovery/acceptance suite, Git operation or activation.

Current09-06 hosted SQL checkpoint: Migration02:owner supplied21 function catalog entries.All21 source-derived definition MD5 values, argument signatures and ACLs MATCH.Only missing13-relation/RLS and disabled cutover/rollout output;explicit execution-success confirmation requested with that output. Step02 overall not yet passed;Migration03 on hold. Do not rerun Migration02 or invoke cutover. No hosted query/migration, repeated historical test or Git operation by assistant.

Current09-06 hosted SQL checkpoint: Migration02 PASS:all21 source definition fingerprints/signatures/ACLs matched;owner returned all13 expected relations with RLS=true,legacy cutover inactive/activated_at null,and both rollouts disabled.2/25 executed and verified. Next owner manual step03 consent/conversations,then VERIFY_03.sql. Existing VERIFY03 catalog checks consolidated into one JSON result retaining all7 table and21 function checks,adding new-table RLS and disabled legacy chat/cutover/rollout fields;no migration content changed. No legacy chat activation/import or financial cutover is authorized. Migration03 pending;no automated hosted SQL,Git operation or repeated backup/recovery suite.

Current09-06 hosted SQL checkpoint: Migration03 PASS:owner attachment supplies21 functions;all exact source-derived definition MD5s,argument signatures and ACLs match.Seven expected new relations exist with RLS enabled.Legacy chat and financial cutover inactive,activated_at null,both service rollouts disabled.3/25 executed and verified.Next unchanged Migration04 updates only public.furgo_ai_pet_context;VERIFY04 expects1 function row,no new tables.Migration04 pending.No automatic hosted SQL,Git operations,backup/recovery repetition or activation.

Current09-06 hosted SQL checkpoint: Migration04 PASS:public.furgo_ai_pet_context signature,source-derived MD5 658575469b516dd6764c3366feee1083 and retained postgres/service_role ACL match.4/25 executed and verified.Next Migration05 execution foundation (4 new tables,17 distinct function names),then existing VERIFY05 now combined into one JSON result with new-table RLS flags;all original catalog checks retained.No approved migration modified.Migration05 pending;no automated hosted SQL,provider calls,Git operations or repeated local tests.

Current09-06 hosted SQL checkpoint: Migration05 owner result:all17 exact source-derived MD5s,argument signatures and ACL states match;all4 new tables exist with RLS enabled.Null proacl on furgo_ai.clear_stream_checkpoints matches source creation defaults;it means default permissions,not no privileges.A narrow hosted schema-USAGE check for anon/authenticated/service_role is pending because existing output does not verify that boundary.Expected allfalse per Migration01 schema revocations.No product defect established;do not modify approved SQL.Migration06 on hold pending this check.No repeated backup/restore/acceptance suite,hosted SQL execution by assistant,Git operation or activation.

Current09-06 hosted SQL checkpoint: Migration05 PASS:17 exact source-derived function definitions/signatures/ACL states match;all4 new relations have RLS;owner confirms anon/authenticated/service_role each lack furgo_ai schema USAGE.Null default ACL on clear_stream_checkpoints therefore reconciled without code/permission change.5/25 executed and verified.Next unchanged Migration06 safety/nutrition actions then VERIFY06:1 new RLS relation(local_responses),5 distinct function names.Catalog checks consolidated into one JSON result,all original checks retained.No migration modification,automatic hosted SQL,Git operation,provider call,activation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration06 PASS:all5 definition MD5s match exact source-derived canonical definitions;argument signatures and ACLs match;local_responses relation present with RLS=true.6/25 executed and verified.Next unchanged Migration07 pet-switch safety followed by existing VERIFY07 (3 function names,no new tables).Migration07 approved source hash matches manifest.No repeated backup/recovery or historical acceptance,Git operation,automated hosted SQL,provider call or activation.

Current09-06 hosted SQL checkpoint: Migration07 PASS:all3 source-derived MD5s,signatures and retained/explicit ACLs match.7/25 executed and verified.Next unchanged Migration08 private image foundation remains in approved text-first dependency sequence;it creates private furgo-ai-images bucket and4 private RLS tables,12 function names,zero capacity(limit_bytes=0,reserved_bytes=0).No image activation or production qualification authorized.VERIFY08 retains original catalog checks in one JSON result with new RLS/private-bucket/capacity checks.Migration08 pending.No automated hosted SQL,Git operation,provider call or repeated historical testing.

Current09-06 hosted SQL checkpoint: Migration08 PASS:all12 exact source-derived MD5s/signatures/ACL states match;4 new relations have RLS;furgo-ai-images bucket private with10485760-byte JPEG limit;image capacity/reservations both0.Three private helper null ACLs source-consistent;reuse unchanged hosted schema-access denial evidence,no repeat test.8/25 executed and verified.Next unchanged Migration09 pet/image isolation,then VERIFY09:1 new RLS relation(image_retirement_context),4 function names,in one JSON result.All original catalog checks retained;no approved migration edited.Images remain disabled and production qualification deferred.No automated hosted SQL,Git operation,provider call or historical test repetition.

Current09-06 hosted SQL checkpoint: Migration09 PASS:all4 exact source-derived definition MD5s,argument signatures and retained/default ACL states match;image_retirement_context exists with RLS enabled.Prior private-schema access evidence reused without repeat.9/25 executed and verified.Next unchanged Migration10 retirement/message fencing replaces only furgo_ai.retire_pet_context;VERIFY10 expects1 function row,no new tables.Migration10 pending.No pet-deletion/runtime acceptance test,hosted SQL by assistant,Git operation,provider call or activation.

Current09-06 hosted SQL checkpoint: Migration10 PASS:retire_pet_context source-derived MD5 f80e304ca849c47e688e144f8e897cda,no-argument signature and retained postgres-only ACL match.10/25 executed and verified.Next unchanged Migration11 creates3 reconciliation indexes and1 service-role read-interface function,no new tables.VERIFY11 retains original function catalog check and includes3 source-created index definitions/valid/ready fields in one JSON result.Catalog only,no scanner/RPC invocation.Migration11 pending;no approved migration modified or repeated historical test,hosted SQL by assistant,Git operation,provider call or activation.

Current09-06 hosted SQL checkpoint: Migration11 PASS:reconciliation_read exact source-derived MD5 ec126ffa85c1b42183228f6eec3dc5ae,signature and postgres/service_role ACL match.All3 source-created btree object_path indexes target correct tables with C collation,valid=true,ready=true.11/25 executed and verified.Next unchanged Migration12 image writer provenance:4 new RLS tables,5 function names,no initial receipt verifier key.VERIFY12 retains original checks in one JSON result plus RLS and verifier count(0) without selecting secrets.No key provisioning,writer/receipt operation,image qualification or activation authorized.Migration12 pending.No hosted SQL by assistant,Git operations or repeated historical tests.

Current09-06 hosted SQL checkpoint: Migration12 PASS:all5 exact source-derived function MD5s,signatures and ACLs match;all4 new tables have RLS;receipt_verifier_count=0.12/25 executed and verified.Next unchanged Migration13 existing account-cascade retirement guard replaces only retire_pet_context;VERIFY13 expects1 no-argument trigger function,retained postgres-only ACL,no new tables.This preapproved lifecycle dependency does not implement/activate full Account Deletion or its financial policies;those remain deferred.No deletion/runtime test,automated hosted SQL,Git operation,provider call,key provisioning or activation.Migration13 pending.

Current09-06 hosted SQL checkpoint: Migration13 PASS:retire_pet_context exact source-derived MD5 1ff8b3bf52eb45408b57bb3f4aaad6a4,no-argument signature and retained postgres-only ACL match.13/25 executed and verified.Next unchanged Migration14 image accounting defines accounting RPC and replaces register RPC,no new tables;existing VERIFY14 expects2 distinct function names.Catalog verification only,no accounting/register invocation or image qualification.Migration14 pending;no hosted SQL by assistant,Git operation,provider call,activation or repeated historical test.Account Deletion remains deferred.

Current09-06 hosted SQL checkpoint: Migration14 PASS:both exact source-derived function MD5s,signatures and postgres/service_role ACLs match.14/25 executed and verified.Next unchanged Migration15 image lock order/sweep bound updates3 functions,no new tables;existing VERIFY15 expects image_writer_live,image_authorize,image_cleanup_candidates.Catalog only,no writer/cleanup invocation or runtime tests.Migration15 pending.No automated hosted SQL,Git operation,provider call,activation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration15 PASS:all3 exact source-derived MD5s,signatures and ACLs match.15/25 executed and verified.Next unchanged Migration16 image execution foundation introduces image_input_counts(RLS),14 function names and hardcoded immutable image_accounting_eligible=false.No image activation or qualification.VERIFY16 retains original catalog checks in one JSON result plus new-table RLS and evaluates only the pure new false eligibility predicate;no reservation/dispatch/provider execution.Migration16 pending.No approved migration edited,hosted SQL by assistant,Git operation,provider call or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration16 PASS:all14 exact source-derived MD5s,signatures and ACLs match;image_input_counts exists with RLS=true;new immutable SQL image eligibility false as required.16/25 executed and verified.Image production qualification/activation remain deferred.Next unchanged Migration17 history image references replaces only public.furgo_ai_history;existing VERIFY17 expects1 function,no new tables.Catalog verification only,no history/provider/image operation.Migration17 pending.No hosted SQL by assistant,Git operation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration17 PASS:history exact source-derived MD5 0a6d030a05ad3019b95b78096058c4fd,signature and retained postgres/authenticated ACL match.17/25 executed and verified.Next unchanged Migration18 customer interface adds2 RLS tables and8 distinct function names;existing VERIFY18 checks consolidated into one JSON with new-table RLS,no assertions removed.Catalog only;do not prepare/submit/ack financial exchange or invoke customer RPCs.Migration18 pending.No approved migration changed,automated hosted SQL,Git operation,provider call,activation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration18 PASS:all8 exact source-derived MD5s,signatures and ACLs match;customer_exchange_intents and customer_mode_preferences exist with RLS enabled.18/25 executed and verified.Next unchanged Migration19 chat interface updates history and adds chat_state/store_response_metadata;existing VERIFY19 expects3 function names,no new tables.Catalog only,no chat/provider/metadata-write runtime call.Migration19 pending.No automated hosted SQL,Git operation,activation or repeated historical acceptance.

Current09-06 hosted SQL checkpoint: Migration19 PASS:all3 exact source-derived function MD5s,signatures and ACLs match.19/25 executed and verified.Next unchanged Migration20 management dashboard creates dashboard_budgets(RLS),3 scope seed settings(overall10/300,pet_assistant6/180,nutritionist4/120 MYR daily/monthly),1 function;no activation or customer financial mutation.VERIFY20 retains original catalog checks in one JSON with new RLS and non-sensitive seed rows,no management RPC call.Migration20 pending.No approved migration modification,automated hosted SQL,Git operation,provider call or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration20 PASS:dashboard function exact source-derived MD5 108ae3f8bdb4254650298799dfe8552b,no-argument signature and postgres/authenticated ACL match;dashboard_budgets has RLS;all3 exact MYR seed scopes/limits match(10/300,6/180,4/120).20/25 executed and verified.Next unchanged Migration21 model/reward/FX management defines8 functions including approved legacy check-in replacements,2 new RLS tables.VERIFY21 retains all original catalog checks in one JSON plus new-table RLS.No model registration,FX changes,reward/check-in claim,provider call or runtime acceptance.Migration21 pending.No automated hosted SQL,Git operation,activation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration21 PASS:all8 source-derived MD5s,signatures/ACLs match,including retained legacy check-in grants;both new tables have RLS.21/25 executed and verified.Next unchanged Migration22 management controls adds9 RLS tables/17 function names,versioned budget seeds and new restrictive Director notification policy/event types;does not modify notification credentials.VERIFY22 retains original catalog checks in one JSON plus new RLS,policy/constraint,budget seeds and affected rollout disabled checks.No RPC invoked,no consent/privacy publication or rollout authorization.Migration22 pending.No approved migration modification,hosted SQL by assistant,Git operation,provider call or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration22 PASS:18 function signatures across17 names(including2 configure_reward overloads) match exact source-derived MD5s/ACLs;9 new tables have RLS;3 version1 budget settings match;both rollouts disabled.Notification policy authenticated/ALL/RESTRICTIVE and both predicates match;all11 original notification event types preserved plus3 approved AI types,checked only against the existing accepted constraint evidence.No credentials changed or privacy/rollout RPC called.22/25 executed and verified.Next unchanged Migration23 statements adds1 function,no new tables;existing VERIFY23 catalog only.Migration23 pending.Legal activation and deferred Auth secret recovery limitations remain unchanged.No automated hosted SQL,Git operation,provider call or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration23 PASS:statement exact source-derived MD5 8126ee56671ccd4d68cad96ea1b056c9,11-argument signature and postgres/authenticated ACL match.23/25 executed and verified.Next unchanged Migration24 automation DEFINITIONS ONLY:7 RLS tables,16 function names,8 seeded jobs all disabled/idle/attempts0,no AI cron schedules.New automation notification event/Director policy must preserve existing policy and event types.VERIFY24 retains all original checks in one JSON with new RLS,job seed/count and notification catalog fields.No job claim/run,scheduler deployment,FX/provider call or activation authorized.Migration24 pending.No automated hosted SQL,Git operation or repeated historical test.

Current09-06 hosted SQL checkpoint: Migration24 PASS:all16 exact source-derived function MD5s/signatures/ACLs match;7 tables have RLS;8 jobs exactly match source frequencies,disabled/idle/zero attempts/no last activity;AI cron schedule count0.Existing Director notification policy and14 prior event types preserved;new automation event/policy matches.24/25 executed and verified.Final unchanged Migration25 owned-pet eligibility/controlled acceptance adds3 RLS tables,7 function names,disabled singleton acceptance round,USD0.50/100 constraints,no certificates/permits.VERIFY25 retains original checks in one JSON plus new acceptance fields and previously planned final-unit disabled-control postflight.No admission/claim/dispatch,generation/provider call,financial balance query or unrelated suite.Migration25 pending.Stop after final verified results;no Edge deployment/activation/Git operation authorized.

## WP09.6B completed selected SQL

WP09.6B COMPLETE:25/25 exact approved SQL files manually executed by owner on Furgo Dev(oefhrnzwyocslrtpgnia);all supplied per-step function fingerprints/signatures/ACLs and table/RLS/catalog/config results reconciled.196 migration hashes and25 execution manifest hashes unchanged.Seven matching document/pet prerequisites not replayed;no whole-chain push or history repair.Final round disabled,0 requests/USD0 authorized,0 certificates/permits;USD0.50/100 constraints verified.Both text rollouts disabled;SQL image eligibility false/capacity0/no verifier keys;legacy cutover/chat inactive;8 automation jobs disabled/idle/unattempted,0 AI cron schedules.No Edge deployment,live provider call,activation or Git operation as part this package.

Auth secret recovery remains explicitly accepted/DEFERRED,not verified or passed. No production activation gate is closed by catalog checks alone. Current gate status counts: {'OPEN': 15, 'DEFERRED': 1, 'CONDITIONAL': 8, 'BLOCKED': 8, 'CLOSED': 2, 'SUPERSEDED': 3}

## WP09.6C deployed endpoints;preservation discrepancy

WP09.6C:pet-assistant-chat v1 and ai-nutritionist-chat v1 deployed individually to Furgo Dev with verify_jwt=true.Each12-file deployed source package matches approved local source.6 HTTP checks PASS:no/invalid JWT401,valid gateway anon JWT disabled execution503 service_unavailable.Only FURGO_AI_EXECUTION_ENABLED=false added;all old secret digests unchanged.No OpenAI keys created or calls/SQL/balance mutations from probes.However all8 pre-existing function version counters increased by1;source bundle hashes,JWT and all other returned metadata unchanged.Explicit version-preservation requirement FAILED;do not mark whole package passed.No rollback or further hosted write attempted.Owner review needed before further hosted changes/OpenAI configuration.196 migration hashes preserved.

## WP09.6D configuration preparation checkpoint

WP09.6D:C version metadata delta explicitly owner-accepted;10 functions ACTIVE,code/JWT/configuration and old secret digests match accepted postC state;8 existing endpoints answered expected non-delivery OPTIONS responses(200/204/403/405).Positive Auth/email/SMS/WhatsApp behavior remains unverified,no delivery tests.Furgo company OpenAI project does not yet exist(owner confirmed);only Personal/Default visible,not used.Billing USD5/manual recharge/OFF Auto Recharge/USD75 AlertOnly is approved but NOT configured/verified;both new keys absent.Official modelIDs gpt-6-luna(none),gpt-6.1-terra(low) and base rates match source;account access unverified.Cache-write bill category is missing from current usage/cost contracts;owner decision/focused correction and reliable all-cost certificate needed before WP09.7.No paid request,billing/key/secret change,SQL,Git operation or activation.

### WP09.6D resumed handoff and accounting decision

WP09.6D resumed: owner guide finalized for Furgo AI (company organization unresolved; USD5/manual recharge/Auto Recharge OFF; USD75 Alert Only; two restricted Responses keys and secure Supabase entry). Configuration remains pending. Cache-write usage is confirmed missing from the three-category accounting path; no live cost/undercharge observed. Atomic USD0.50/100 authorized-exposure controls are preserved but actual provider-spend certification remains blocked. Minimal proposed no-write text profile could avoid SQL changes if owner-approved and qualified; retained write-enabled accounting requires one separately approved additive migration. No correction, API call, SQL, deployment or Git operation performed.

See the consolidated owner guide and focused accounting clarification in [the existing deployment report](WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md). Required project name is **Furgo AI**. P-01/P-02/D-03 remain blocked within their recorded scopes; P-04 remains conditional. Account Deletion, image qualification and original Auth-secret recovery remain deferred, not passed. No migration is automatically required or approved for the proposed no-write text profile; full write-enabled SQL repair would require separate additive-migration approval. No WP09.7 dispatch approval is implied.

## WP09.6E — Stage 1 standard text-only preparation

Focused local acceptance PASS:42 application tests and46 SQL assertions. Exact models/modes retained;provider pins Standard and explicit caching without breakpoints,rejecting unexpected profile/cache/usage before disclosure or settlement. Conditional no-cache USD ceilings:Instant0.0006,Think0.008;existing SQL Instant certificate minimum remains conservatively0.0008. These are not real-provider/token-bound qualification. Real certificate/admission remains unavailable/disabled. No new SQL;all196 migration hashes preserved;25 hosted SQL steps reused. Both text functions require separately approved disabled redeployment,not performed here.

Stage2 cache-write parsing/tracking,versioned pricing,reservation/settlement,reconciliation and separately approved additive migration/acceptance are DEFERRED,not passed. All Stage3 image and Account Deletion/Auth-recovery deferrals remain. UI,financial rules,safety/consent/authorization and image implementation unchanged. Owner Furgo/Furgo AI billing/key handoff remains pending;profile/token/all-cost certification and controlled hosted/provider/legal qualification remain Stage1 blockers. See [focused acceptance and exact inventory](tests/wp096e/acceptance.json);the existing WP096A report contains detailed disposition. Stop pending owner approval;no hosted mutation,live API,push or activation.

## WP09.6F — hosted Stage1 patch deployed;configuration pending

WP09.6F:approved0e786b3 patch deployed individually to Furgo Dev;pet-assistant-chat v2 and ai-nutritionist-chat v2 ACTIVE/JWTtrue.Each12-file source package matches approved commit;13 unique files plus config verified.6/6 gateway401/disabled503 checks PASS;no DB/provider dispatch from probes.8 existing bundle/JWT/secret integrity unchanged,their versions unchanged duringF.Execution false;196 hashes and25 accepted SQL steps preserved. Owner reports OpenAI setup NOT STARTED;both new secret names absent.Funding/budget/project/key setup pending;no WP09.7 dispatch authority or real-cost certificate.

Minimum WP09.7 sequence is in the existing WP096A deployment report:owner setup→independent defensible profile/token/all-cost proof→separate approval/cohort/certificates→four sequential service/mode cases plus at most Stop/disconnect controls→per-request reconciliation and disable. No certificate or admission until cost proof;no reset/recycle of USD0.50/100 lifetime permits.Stage2 caching,Stage3images,AccountDeletion andAuth-recovery deferrals retained.Not a release pass.No newSQL ordevelopment.No Gitoperation.

## WP09.7 — BLOCKED at pre-dispatch bound qualification

Owner confirms Furgo/Furgo AI billing and restricted-key setup. Metadata verifies both secret names, all old secret digests unchanged, execution false, and unchanged bundle/JWT integrity for all ten functions. AI functions now report v3 after owner secret entry; numerical changes are accepted.

All four cases remain untested: zero OpenAI requests, provider cost, new authorization exposure or Energy charge. The UTF-8 +128 estimate is not established as an exact model/framing bound. Resolve that specific proof or approve a narrowly scoped server-side count/bound correction before real certification and reviewed owner-operated acceptance configuration. Added count requests must have appropriate durable attempt/exposure coverage. No new migration is automatically required or approved. See the existing WP096A report for the exact blocker and financial/control qualifications. All deferrals and accepted historical evidence remain intact; no provider, SQL, code, deployment or Git operation occurred.

## WP09.7R — separate durable-count migration approval required

Counting is officially documented free and exempt from normal inference quota, but must consume a slot in the owner's shared 100-request limit. Existing SQL permits have one generation claim and require an Energy execution; they cannot independently admit a preceding count call or bind its result before qualified-count Energy reservation. No app-only counter or image RPC bypass is acceptable.

Approval requested: one minimum additive migration for a private count-attempt/proof record, atomic shared-round pre-count admission, immutable canonical binding/result, and generation admission using the verified count plus existing financial functions. Preserve USD 0.50/100, all records and all 196 existing migrations; total197 only after approval. Current Responses Write permissions unchanged; endpoint-specific scope/account behavior remains pending protected qualification. No code/migration/deployment or live calls made; all four cases blocked, spending/Energy zero. See the existing WP096A report for concrete scope and exact owner action. All deferrals and disabled controls retained.

## WP09.7R approved implementation — local PASS, manual SQL next

One approved additive migration and five shared modules implement separate durable count/generation attempts, immutable canonical payload proof and qualified-count Energy reservation. Counting is free and never charged to Energy; both attempts consume the same shared100-request counter. ExistingUSD0.50 exposure, settlement/refund rules and all old196 migrations are preserved;total197. Stop extends safely through preflight and duplicate execution states remain compatible.

Local acceptance:73 application tests;72 SQL PASS assertions plus rejection checks;all4 mocked handler service/mode cases;16-worker mixed count/generation admission ends at100 and one-of-eight generation claims;fresh final install preserves8 existing financial/control tables and matches12 function fingerprints/ACL/RLS. No hostedSQL,deploy,OpenAIcall,Gitoperation oractivation. See the existing WP096A report for exact migration SHA,path,27-file inventory and the single read-only VERIFY_WP097R.sql handoff. Stop for owner execution/verification;next package deploys the two corrected functions and resumes genuine controlled provider qualification. All prior deferrals and disabled controls remain.

## WP09.7 counted-text deployment complete; owner acceptance setup pending

The counted-text migration is hosted verified by owner. Both text functions are v4; each 12-file package matches the accepted source. Six disabled/authentication checks pass; all eight other bundle/JWT settings and old secret digests are unchanged. Execution remains false. No OpenAI call or SQL mutation occurred; all 197 migrations and prior acceptance evidence are preserved.

Actual setup gaps: no active pricing or FX, no published AI consent, and an existing three-account internal cohort. Owner must identify the enrolled synthetic account/pet, confirm Global processing, approve the test disclosure/FX/cohort and establish legitimate test Energy funding if needed. The existing report contains the consolidated handoff and one selected-account read-only query. Do not fabricate approvals, bypass enrollment or reset balances. Four real cases remain pending; USD0.50/100 allowance is untouched. All disabled controls and prior deferrals remain. No new migration or feature is automatically proposed.


## WP09.7 initial setup — designated-account approval boundary

Owner confirms Global Furgo AI project and exact FX4.159219 at2026-12-28T00:02:31Z. Targeted account is valid grandfathered customer, owns two pets, no portal role, no new AI wallets/consent; Coin1/legacy Energy100 untouched. Current internal rollout admits three portal users and cannot enforce this single customer; global consent pointer cannot implement test-only account consent. Separate approval needed for one narrow scope/consent migration197→198; none created. Exact disclosure and one-off audited test funding469.47184463 Pet /563.36621355 Nutrition require consolidated approval; normal reward/exchange blocked by prohibited legacy cutover. Approved initial FX/pricing owner-only non-activating SQL is `supabase/tests/wp097r/HOSTED_INITIAL_FX_PRICING.sql` (actual Director UUID required); expected config2/pricing1, disabled. Existing report contains exact checklist, disclosure, funding derivation and stop conditions. All four live cases NOT RUN; attempts/spend/Energy0; allowanceUSD0.50/100. All197 migrations/cohort/history/disabled controls/deferrals preserved. No hosted mutation, code, Git or provider call. Measured continuation 613s.


## WP09.7 consolidated approval implemented — local PASS/manual SQL boundary

All three owner decisions approved. Exactly one new migration `supabase/migrations/20261228053000_wp097_single_account_acceptance.sql` SHA256`b67b58d2f33f2f593e48c3110d410496c0f2022147a4fecbc65687e6c061e414`;197priorhashesunchanged,total198. Fixed-account/pet acceptance guards,scoped normal explicit consent and two audited/idempotent synthetic allocations implemented. Inert installation;no hosted change or pregrant. Global consent/public rollout,three-account cohort/roles,Coins/legacyEnergy untouched. Scoped cleanup preserves unknown holds/counters/history and journals reconciled unused recovery.75focusedSQLchecks,8setup+8cleanupconcurrentworkers,19fingerprints/ACL/RLS,12tablehashes/7algorithm bodies PASS. No Edge change/redeployment;14acceptedv4source/config hashes match. Exact consolidated owner sequence and verification are in existing WP096A report;only manual SQL/private explicit consent now pending,not another approval package. All4realcasesNOTRUN/requests,cost,Energy0;allowanceUSD0.50/100 untouched. Execution/admission/publicrollout/images/automation remain disabled. Public legal/privacy,normalpreservation-safewallettransition andclient/releaseconfiguration remain;all approved deferrals preserved. No Git/provider/hosted operation. Elapsed975s.


## WP09.7 hosted setup accepted;real-window manual controls pending

Owner phaseconsentedPASS records migration198 hostedverified,all19contracts/roles/RLS,cohort3/fingerprint99b101ad972271dc5458b108292ce42c,scopedconsentbothtrue,exactfunding/FX/pricing,zerocounters anddisabledcontrols;no replay. Existingcertificatecount0/admissionfalse stillpreventrealdispatch. One minimal guarded owner transaction `supabase/tests/wp097scope/HOSTED_AUTHORIZE_REAL_WINDOW.sql` installs expiring documentedprofilecostcertificatesLunaUSD.0008/Terra.008 and enablesonlyprivateacceptance;executionsecretstaysfalseuntilassistantresumes. No newapproval/migration/code/deployment. Existing cleanupSQL is included in samehandoff forpost-test owneroperation. FouractualcasesNOTRUN,attempts/tokens/cost/Energy0;allowanceUSD.50/100. Publicrollout/images/automation/cutoverremainoff. Existingreportdetailsactualversuscontractualqualification,sevenchangedfiles andpubliclegal/ordinarywallet/clientremaininggates. Elapsed304s.


## WP09.7 actual run BLOCKED;execution/admission/scope OFF

FirstPetInstant realcountPASS362tokens;oneclaimedgenerationreturnedrecovery_pending/noacceptedusage/text. Stopimmediate;remaining3casesNOTRUN. Counter2/exposureUSD.0008retained;remainingUSD.4992/98. Actualgenerationtokens/USD/MYRunknown,notzero. PetEnergyreserved12.89409881,settledcharged/refunded0,available456.57774582isolated. Ownercleanupverifiedscopeclosed/admissionfalse,Nutritionist563.36621355recovered,wallet0,pendingreconciliationtrue. Coin1/legacyEnergy100/cohort3/fingerprintunchanged;publicrollout/images/automation/cutoveroff. Executionfalsebydigest;all10bundles/JWT/othersecretdigestsunchanged,AIversions6fromapprovedmetadataexception;noredeploy. Exactcausecannotbedeterminedfromretainedterminaldata;existingproviderrequest/usageevidence/privatecompanysigninneeded,nopaidretry. Closedscoperequiresreviewedsupportedfollow-up,nocounterreset/ad-hocreopen. Existingreport/acceptanceJSONcontains6fileinventory,actualreconciliation andlaunchgates.198migrations/deferralspreserved;noGit/unrelatedtests. Elapsed696s.


## WP09.7 existing provider evidence — parser compatibility defect found

Read-only Furgo AI usage CSV confirms one Luna/default generation,362input/60output/422total,zero cache reads/writes/audio/images. Usage-derivedUSD0.0000662/MYR0.0002753402978;roundedDashboardUSD0.000066. Furgoledgerusage/outcome remainsunknown andhold12.89409881unchanged. Existingprovider.ts:81 rejects anynon-nulltool_usage,includingdocumentedall-zerocounters;one-offzero-network/mockdiagnosticreproducesprovider_profile_mismatchwithoutchangingcode. Concretecompatibilitydefect/plausiblefailuremechanism,notprovenexactfirstliveguard:rawresponsewasnotretained;CSVdailyaggregatecannotproveit. Minimumproposalvalidatesknownzerocounterswhilepreservingnonzero/unknowncostguards;noimplementationauthorized. Execution/admission/scopeoff,2attempts/USD.0008retained,98/USD.4992unused;nomodelretry,financialwrite,code/migration/Gitchange. ExistingWP096Areport/acceptanceJSONupdated;CSVprivate0600outsideGit.


## WP09.7R2 final patch and approved continuation ready

Finalv8bothAIfunctions:49providerchecks,4baselineSQLmockcases+missingusage,8recoveryassertions,21continuationchecks/9uncertaintychecks,4continuationscopeSQLmockcases and8setup/8cleanupworkersPASS.12/12packagesources each/JWT/8unrelatedbundles/allsecretdigests preserved;executionfalse. Confirmedzero-toolcompatibilitydefectfixed,sanitizedexactrulediagnosticsadded;originalexactlivefailurestillunproven. OwnerapprovedONEcontinuationmigration `supabase/migrations/20261228071916_wp097r2_scoped_continuation.sql` SHA256`20a5d5598440122e616b8fac48299cefd6000721c5e3806f5c0c01ea14546092`;198oldhashesunchanged,total199local/198hosted,inertinstallation. Originalclosedrow/historyimmutable;fixed45minsessionandoriginalrecovery-linkedrestorationonly. Existingfailed-deliveryreconciliation/cleanupSQLready,notexecuted;hold12.89409881andavailable456.57774582unchanged. Oneconsolidatedmanualsequence inexistingWP096Areport:199→verifyinstalled→reconcile/verify→start/verifyready. All4R2livecasesNOTRUN;original2attempts/USD.0008retained,98/USD.4992unused. Allpublic/image/automation/cutovercontrolsOFF;deferralspreserved. NoGit/livecalls/hostedSQL. Exact33fileinventory inR2acceptanceJSON;instrumentedactiveworkatleast37.0min,wallpauseexcluded.


## WP09.7R2 controlled continuation — BLOCKED, execution disabled

Owner ready verification accepted migration 199: all nine contracts, roles, RLS and recovery-source links passed. The original request is now settled with outcome failed, zero customer charge, recorded provider USD 0.0000662 / MYR 0.0002753402978, and its 12.89409881 Energy reservation returned through the existing audited mechanism. Recovery-linked allocations restored exactly 469.47184463 Pet Assistant and 563.36621355 Nutritionist; cohort, Coin and legacy Energy unchanged. No migration replay.

Only Pet Assistant Instant was attempted. Real counting succeeded at 391 tokens; generation HTTP 200 returned response.completed, Luna / none / default, explicit 30m caching, input 391, output 60, total 451, zero base cache reads/writes. Sanitized diagnostic correlates request efa082d6-6597-48cb-bf0a-808c705fa251 / provider req_570ae6f45cad449aa18ace7da9cf5340 and identifies **tool_image_shape**. It does not retain the image_gen fields, so the missing/unexpected field and all image-tool counters remain unproven. No claim that the original first request failed this exact rule. Application returned recovery_pending and no text; the other three cases were NOT RUN. No retry, code change or validation relaxation.

The new execution remains unknown, usage not posted, charged/refunded zero, held Energy **13.05240908**. Pet available 456.41943555 remains isolated; Nutritionist 563.36621355 awaits supported cleanup. Text-only usage-derived cost is USD 0.0000691 / MYR 0.0002874020329, **not a verified all-cost total or posted settlement** while tool metadata is unresolved. One free count and one generation claim added; lifetime totals 2 counts + 2 generations = **4 attempts / USD 0.0016 authorized exposure**. Remaining **96 attempts / USD 0.4984**. No resets or exposure recycling.

Execution was verified false again at 13:14:13.673607 UTC. All ten bundle hashes/JWT/settings and other secret digests remain unchanged; provider-managed metadata now reports both AI functions v10. Public rollout, images, automation and legacy cutover remain disabled. Owner cleanup is pending through the existing HOSTED_CLOSE_CONTINUATION.sql; it must close admission/scope and retain the uncertain hold, recovering only supported unused funding. No assistant-hosted financial SQL.

The next blocker is the exact image-tool metadata shape and safe cost qualification. Reuse existing provider evidence first; no paid retry or financial release to discover it. If structure is unavailable, a narrowly reviewed structural diagnostic proposal is needed. Real four-case qualification, public legal/privacy consent, ordinary reward/conversion readiness and final release configuration remain open; all approved deferrals remain deferred. No Git operation, unrelated tests, backup, restore, new migration or deployment occurred in this continuation. Exact six report/evidence changes and measured elapsed time are in controlledContinuation within supabase/tests/wp097r2/acceptance.json.


### WP09.7R2 final cleanup verified — 2026-12-28T13:18:39.861179+00:00

Owner ran the supported close transaction: scope_enabled=false, admission_enabled=false, pending_financial_reconciliation=true. Targeted read-only postflight confirms continuation closed/disabled, original scope still closed, round disabled with **4 attempts / USD 0.0016** unchanged. Nutritionist unused **563.36621355** was recovered exactly once and its wallet is zero. Pet available **456.41943555** remains isolated and its **13.05240908** unknown hold is preserved; charged zero, usage/actual MYR remain NULL, no fabricated settlement. Execution stays false. All public rollout/image/automation/cutover controls remain disabled.

Final result **BLOCKED**. Exact live rejection is tool_image_shape, but the raw rejected tool structure is unavailable; no validation relaxation, code patch, redeployment or additional provider call was made. First original failed-delivery settlement is completed with no customer charge; new request-specific financial recovery remains open. Remaining lifetime allowance **96 attempts / USD 0.4984** is retained, not a new authorization or reopened scope. All 199 migrations and approved deferrals preserved. Six existing report/evidence files changed; production source unchanged. This continuation measured **496 seconds** from 13:10:23 UTC through final record, including owner-cleanup waiting. No Git operation. Stop for owner review.


## WP09.7R3 — documented metadata compatibility and safe diagnostics

Status: **focused local acceptance and disabled deployment PASS; four-case live text acceptance remains BLOCKED/conditional**, not marked complete. Reviewed the full current Responses response/usage, cache and approved Luna/Terra contracts against the parser. Sources: [Responses contract](https://developers.openai.com/api/reference/python/resources/responses/methods/create.md), [generated SDK response types](https://raw.githubusercontent.com/openai/openai-python/main/src/openai/types/responses/response.py), [usage types](https://raw.githubusercontent.com/openai/openai-python/main/src/openai/types/responses/response_usage.py), [caching](https://developers.openai.com/api/docs/guides/prompt-caching.md), and both approved model pages.

Confirmed additional defect corrected: optional cache_write_tokens_details now accepts null or omission only after the required aggregate cache-write count is validated as zero. Supplied breakdowns still require exact known zero counters. Image cached_tokens is schema-optional but omitted usage is explicitly unknown under the official contract: omission/null now produces tool_image_cache_unknown, not a misleading shape error, and remains rejected. No unknown cost becomes zero. Existing nullable image detail variants stay compatible. Standard remains exact returned default; missing or changed profile evidence remains unqualified. Models, reasoning, explicit/30m/no-breakpoint inputs, token bounds, unknown/nonzero costs and unsupported tool outputs remain protected.

Latest live failure is confirmed only as tool_image_shape; the original tool object was not retained, so its precise missing/extra field is still unknown. No claim the null-breakdown correction caused that failure or that the next live call is guaranteed to pass. Failure-only diagnostic version2 records static allowlisted metadata field names, presence/types, nested known numeric counters and bounded output-type summaries. Unknown keys are counted rather than printed because keys can themselves contain private content. No prompts, response text, pet data, provider body, credentials, arbitrary strings or exception messages. This is prepared for a future separately authorized bounded run, not invoked live in R3.

**234/234 focused mock tests passed**: all four service/mode combinations;27 optional/null detail combinations each; root tool variants; normal Energy reservation/settlement; missing or malformed terminal usage; unknown/nonzero cost and profile/cache/token drift; immutable counted inputs; no-disclosure uncertainty; diagnostic privacy/bounds; disabled execution/images. Existing SQL/financial/concurrency/security evidence reused; no historical suites or hosted SQL run.

Only pet-assistant-chat and ai-nutritionist-chat deployed, both **v11**, JWT enabled, ACTIVE. Retrieved packages each match all12 accepted local source hashes. Bundles: Pet `0d2671c2b451d638a0db013be587c79552757cea30c212dd34e967c479a558b7`; Nutritionist `3e5526a718041e4d3275bc0c2afdaa7ea723fbca484a549fc7cad03a7f9f7d39`. Eight unrelated bundles/JWT/settings and every secret digest unchanged; execution false throughout. Existing admission, both closed scopes, public rollout/images/automation/cutover disabled status reused; none changed.

Financial preservation: all199 migration hashes unchanged;4 lifetime provider attempts/USD0.0016 exposure;remaining96/USD0.4984. New Pet hold13.05240908 and isolated456.41943555 unchanged;Nutritionist wallet0/recovered563.36621355 unchanged. No customer charge/refund or usage fabricated. Existing failed-delivery capture/settlement/cleanup mechanisms could reconcile once request-specific tool/all-cost evidence qualifies; currently the 391/60 base text estimate is insufficient. The second hold remains. No reconciliation SQL prepared with invented evidence, no manual SQL offered in this package.

### One next owner action — additional migration approval, not execution

No supported no-migration resumption exists for this fixed account: original and continuation scopes are closed, lifecycle triggers prohibit reopening/extending/deleting, the singleton prevents another row, and require_test_scope denies outside an active scope. Certificates, secret changes or manual funding cannot fix that safely. Do not disable guards, reset counters or use another account.

Request approval for **one additive migration,199→200**, introducing expiring audited repeatable sessions for the same approved account/pet/consent, only one active at a time. Preserve all old closures/history, shared lifetime caps/counters, the unresolved hold and isolated balances. Any future restoration must link to actual unused-recovery events with duplicate protection; no fresh duplicate allocations. Install disabled/unfunded; hosted execution remains owner-operated. No migration has been created. This approval is the single next requested owner action; no SQL or paid call is requested now. Future manual SQL will prefill the verified existing Director UUID.

All previous deferrals retained: cache-write accounting, images, Account Deletion/balance-retention policy, original Auth-secret recovery. Remaining blockers are exact live tool metadata/all-cost qualification, second financial reconciliation, safe session continuation and successful four-case real delivery; unchanged public legal/consent, normal customer reward/conversion and release configuration gates remain open. No Git operation or public activation.

Exact changed files (9):

- `supabase/functions/_shared/furgo-ai-provider.ts`
- `supabase/tests/wp097r3/provider-contract.test.mjs`
- `supabase/tests/wp097r3/provider-results.txt`
- `supabase/tests/wp097r2/acceptance.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`

Measured elapsed time: **417 seconds** from13:20:37UTC to2026-12-28T13:27:34.317532+00:00. Private bundle/secret-digest evidence retained outside Git at `/Users/CKdesign/Furgo_Backup/WP097R3-20261228T132225Z-e7ce60`. Stop before paid provider calls, hosted SQL execution or test activation.


## WP09.7R4 — reusable acceptance sessions, LOCAL PASS/manual installation boundary

Owner approved exactly one additive migration199→200: `supabase/migrations/20261228133612_wp097r4_reusable_acceptance_sessions.sql`. SHA256 **`392102f3997b0a4054f04ad361ae8eb168b2e95668215c9f064ccc6bcfa9ab28`**. All199 previous migration hashes unchanged;local200/hosted199. Installation is inert:no session,binding or funding-event rows;no balances,counters,consent,prices,certificates,FX or controls changed. Existing v11 functions and234 compatibility tests reused;no application change or redeployment.

### Reviewed session and funding contracts

`furgo_ai.start_acceptance_session(uuid,integer)` and `furgo_ai.close_acceptance_session(uuid,text)` are private Director-only audited functions. Fixed customer e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8/pet7c496927-3618-499d-8bc3-36523a23766d and existing wp097-synthetic-v1 explicit consent. New session UUIDs permit successive1..60minute windows;the same key is idempotent. One-open partial unique index/global-round lock prevent overlapping sessions. Expired predecessors are closed before succession;closed rows/identity/expiry cannot be rewritten or reopened. Expiration immediately denies requests without scheduled automation. Stale close/start retries cannot alter a newer session.

Requests are immutably bound at admission to their session. Count,Energy reservation,generation claim and disclosure authorization retain existing guards plus the original-session fence;new sessions cannot revive old queued/count/unknown requests. Lifetime counter/exposure are never reset;generation permits count even if dispatch was interrupted before claim. The existing100attempt/USD0.50 constraints and financial algorithms are unchanged.

Funding is conserved against original audited synthetic allocations: **wallet + unresolved held principal + settled charges + recovered pool = original allocation**. Pool derives from immutable original/continuation/session journals;restoration consumes only proven recovered funds,with root/previous-event links and idempotency constraints. Available funds may be recovered/restored across sessions while unresolved holds remain intact. Unproven or legitimate extra funds are never swept as synthetic. Closure disables admission even when a wallet cannot be recovered safely. Existing one-active-execution-per-service index/Wallet busy guard remain intact:an unresolved Pet hold does not block independent Nutritionist tests,but Pet generation requires supported reconciliation first. No fabricated settlement or fresh duplicate allocation.

### Focused acceptance and preservation

**75 checks PASS**:53 lifecycle/authorization/funding/request-isolation checks,11 cumulative-boundary/interrupted-permit checks,8 real-expiry/succession checks,3 final duration/pet/journal boundaries. Eight racing same-key starts,eight closes andeight competing distinct starts prove one active winner/no duplicate funding. Real one-minute expiration was tested without changing clocks or bypassing guards. Attempt101 andUSD.4996+.0008 rejected;new sessions retain counters/exposure. Other owned pets and prior-session requests denied before dispatch. Final60-minute duration uses a shared created/expires timestamp. Fixtures corrected only for service attribution;no production behavior weakened.

Fresh final local installation preserves14 existing table-content hashes,eight financial/count algorithm bodies andthe one-active-wallet index. All10 changed/new function fingerprints,private ACLs,three-table RLS,immutable guards,request trigger andfinal read-only installation query pass. No historical migration audit,backup/restore drill,234-test rerun orunrelated QA suite. New network-none `furgo-wp097r4-db` only;retained QA read-only.

Production evidence remains4 attempts/USD0.0016 exposure;remaining96/USD0.4984;unknown Pet hold13.05240908;isolated456.41943555;Nutritionist wallet0/recovered563.36621355. No hosted SQL,provider call,funding,reconciliation,secret change oractivation. Both closed scopes andall public/image/automation/legacycutover protections remain.

### ONE owner action now

In [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new),execute **only the complete migration200 file**,unchanged. Return SQL success or exact error and stop. Do not run the prepared start/close templates or activate testing. The known Director UUID `b8ef59f6-a404-4d5d-8538-b2591c295953` is prefilled in all owner-operation templates;DDL installation needs no substituted identity.

The reviewed read-only `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql` is prepared and locally passed,but will be provided as the next single action only after the migration result. Expect10contracts/roles/RLS/inert/lifetime/financial/old-scope/control flags true. Later start/close templates are prepared with an explicit idempotency key and Director UUID;start leaves admission/execution disabled. Each later session uses a fresh key,not another migration.

Shortest path:install→verify→fresh session→qualify exact metadata/all-cost behavior using v11 diagnostics within approved bounds→supported Pet hold reconciliation→complete remaining four-case live delivery/settlement→disable/close→owner release review. Independent Nutritionist cases may proceed where safe;do not bypass the Pet wallet guard. Exact rejected tool shape remains unknown;base text estimated cost is not an all-cost proof. All public legal/consent,ordinary reward/conversion andfinal release gates remain open. Cache-write accounting,images,Account Deletion andoriginal Auth-secret recovery remain deferred.

Exact changed-file inventory (23):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097r2/acceptance.json`
- `supabase/migrations/20261228133612_wp097r4_reusable_acceptance_sessions.sql`
- `supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`
- `supabase/tests/wp097r4/HOSTED_START_SESSION.sql`
- `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql`
- `supabase/tests/wp097r4/acceptance.py`
- `supabase/tests/wp097r4/expiry-results.json`
- `supabase/tests/wp097r4/expiry.py`
- `supabase/tests/wp097r4/final-boundaries.py`
- `supabase/tests/wp097r4/final-boundary-results.json`
- `supabase/tests/wp097r4/final-installation-preservation.json`
- `supabase/tests/wp097r4/fixture.sql`
- `supabase/tests/wp097r4/function-contracts.json`
- `supabase/tests/wp097r4/installation-preservation.json`
- `supabase/tests/wp097r4/installation-verification-local.json`
- `supabase/tests/wp097r4/lifecycle-results.json`
- `supabase/tests/wp097r4/limits-results.json`
- `supabase/tests/wp097r4/limits.py`

Measured elapsed time **1241 seconds**,13:33:48UTC–2026-12-28T13:54:29.992597+00:00,including real expiry verification. No Git operations. Stop before hosted execution or paid calls;await the single owner migration result.


### WP09.7R4 owner migration execution result

Owner confirms migration200 executed successfully: “Success. No rows returned”. Hosted count200 recorded;do not replay. Contract/financial/control verification is still pending,not marked passed. The next single owner action is the prepared read-only `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql`. No session start,funding,admission,execution orprovider call is authorized by this result.


### WP09.7R4 hosted verification accepted — package complete

Owner supplied installation_pass=true,all10 function signatures/fingerprints matching the reviewed local manifest,andall RLS/role/immutability/single-open/request-binding/inert/lifetime/financial/old-scope/public-control flags true. Migration200 is HOSTED VERIFIED;do not replay or repeat accepted tests. Admission remains false,4 lifetime attempts/USD0.0016 exposure,remaining96/USD0.4984. Unknown Pet execution still holds13.05240908,usage/actualMYR NULL,charged0. No funded session started or test activation performed. SQL does not expose/verify the execution secret;its accepted false deployment evidence is retained. R4 stops here for owner review. Next scoped continuation must address exact provider metadata/all-cost qualification and supported same-wallet hold reconciliation before completing all four real cases. Reusable sessions now remove migration work solely for restarting after closure/expiry. All approved deferrals and production controls preserved.


## WP09.8 — owner-assisted Nutritionist-only preparation

Owner will send Instant/Think chat messages through the normal integration Customer Portal;Codex prepares controls and reconciles backend results. No custom runner or paid request in preparation. Reused hosted-verified migration200,v11 deployment/diagnostics,75session checks and234compatibility checks;none rerun. Existing loopback preview is running withHTTP200 integration-source matches. Customer Portal and Nutritionist UI visibly render,with send/model selection disabled while the scoped consent window is inactive. PreviewURL `http://127.0.0.1:18977/#ai-nutritionist`;home `http://127.0.0.1:18977/#home?portal=customer`. No message sent.

Single owner action:run the existing updated `supabase/tests/wp097r4/HOSTED_START_SESSION.sql` in Furgo Dev/oefhrnzwyocslrtpgnia and return its session_start result. Director b8ef59f6-a404-4d5d-8538-b2591c295953 is prefilled;fixed idempotency key669d94e1-4621-475e-84ac-0e980a10791b creates a45-minute session for the same approved customer/pet and existing explicit consent. Existing audited recovery pool may restore only Nutritionist563.36621355;Pet available456.41943555/unknownhold13.05240908 must remain exactly unchanged. Counters4/USD0.0016,remaining96/USD0.4984 asserted before/after;rollbackonmismatch. No manufactured Energy,settlement orholdrelease. No hosted SQL executed byCodex.

The transaction does not enable admission/execution,refresh expired certificates,changeFX/pricing ortouchpublicrollout/images/automation/legacycutover. Session mechanism remains fixed-account/pet,not a newly introduced per-service allowlist;onlyNutritionistmanualtesting is authorized. v11 bounded metadata-shape diagnostics remain available on rejection without rawcontent/credentials. After the owner result,only targeted state/readiness checks and the next single instruction will follow;nochatyet. All200migrations andapproveddeferrals preserved;no newmigration,code/deployment,Gitoperation orrepeatedsuite. Measured preparation203seconds through2026-12-28T14:53:36.125129+00:00. Exact seven-file inventory inwp098NutritionistPreparation within the existing acceptanceJSON.


### WP09.8 owner session start accepted;single private-window handoff

Owner session669d94e1-4621-475e-84ac-0e980a10791b is open for the approved account/pet/consent until2026-12-28T15:41:00.078271Z. Rounddisabled4/USD0.0016;remaining96/USD0.4984;Nutritionist563.36621355 restored,Petavailable456.41943555/held13.05240908 unchanged. No hosted query orprovider call repeated.

Next single owner action is `supabase/tests/wp097r4/HOSTED_AUTHORIZE_NUTRITIONIST_WINDOW.sql`,Director prefilled. It guards the current session,explicit consent,unchanged balances/counters/locked modelrates/FX/cohort anddisabled production controls,refreshes only the existing two exact costcertificates to atmost30min/sessionexpiry,and enables private admission. It does not change prices/FX,createfunds,releaseholds,activateexecution orpublicrollouts/images/automation/cutover. Same-session retry cannot extend a valid window. Certificate evidence explicitly distinguishes a bounded qualification authorization from verified live all-cost success. User returns nutritionist_window and waits;nochatyet. Currentexecution remainsfalse. Prepared/read only,not executed byCodex. Recorded2026-12-28T14:58:11.057736+00:00.


### WP09.8 Customer Portal readiness BLOCKED;execution OFF before any message

Owner admission/certificate result accepted:sessionuntil15:41Z,certsuntil15:29Z,4/USD0.0016 unchanged. ExistingCLIworkflow brieflyenabledexecution at15:00:19.034835UTC,then disabledagain at15:01:18.712162UTC after normal CustomerPortal displayed563Energy but “AI modes are currently unavailable” anddisabled model/send controls. No message typed/submitted;no count or generation attempt. Targeted read-only backend evidence confirms bothmode_version2 modes enabled,activeapprovedsession,cutoverfalse,andtheexact hosted customer_status cutover gate. All10bundle/JWT integrity andothersecretdigests preserved;provider-managed AI metadata now13,underlyingacceptedv11codeunchanged.

Confirmed readiness gap:`public.furgo_ai_customer_status(text)` in20261222170000_wp082b_management_controls.sql computes financial=allowed AND legacycutoveractive;both modes.available andcan_generate requirefinancial. NormalUI js/furgo-ai-interface.js andmodepreferenceRPC consume that status. The scoped funded backend test path doesnot itself requirecutover,buttheordinaryCustomerPortal readiness path does. Do not activatelegacycutover,resetfunds,forceenablebuttons orswitchbacktoacustomrunner.

Executionverifiedfalse;newproviderattempts0,lifetime4/USD0.0016,remaining96/USD0.4984,Petunknownhold13.05240908 unchanged. No code or newmigration. The single next owner action is existing Director-prefilled `supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`;returncleanup. It closes admission/scope and moves only proven unused synthetic balances toaudited recovery pools,never releasesheldprincipal. Do not sendmessages.

Minimum subsequent correction requires separateapproval underthecurrent no-migration restriction:oneadditive scoped customer-status compatibility correction200→201,keepingnormalproductiongeneration/reward/exchange/cutovercontracts unchanged. OnlytheapprovedactiveNutritionisttestsession would receivegeneration/modelreadinessfromits existing identity/pet/explicitconsent,versionedmodes/pricing/FX,eligibleEnergy andadmission/certificateguards. Existing modepreferenceRPC thenconsumescorrectedstatus;nofrontendbypass/providerpatchneeded. This is a concreteproposedboundary correction,notimplemented. All deferrals and200migrationhashespreserved;noGit/publicactivation. Recorded2026-12-28T15:03:21.143877+00:00.


### WP09.8 owner cleanup accepted;readiness correction approval boundary

Owner confirms session669d94e1-4621-475e-84ac-0e980a10791b closed=true,admission_enabled=false,pending_financial_reconciliation=true. Execution remains verifiedfalse;no newprovider attempt. Lifetime4/USD0.0016 andremaining96/USD0.4984 retained. Supplied cleanup doesnotinclude finalwallet/poolamounts;do not infer or claim exact balances fromit. Existing close mechanism retains unresolved13.05240908 principal.

Single next requestedowneraction:approve exactly one additive migration200→201 correcting only active scoped Nutritionist generation/model readiness inpublic.furgo_ai_customer_status(text),preservingits originalnormalproduction/reward/exchange/cutoverbehavior andall session/enrollment/pet/explicitconsent/model/pricing/FX/funding/admission/certificate safeguards. Existing modepreferenceRPC consumes thatstatus;no UI bypass,legacyactivation orfinancialredesign. Installationmustbeinert;no funded session,provider call oractivation underthisapproval. No migration/code implemented beforeapproval. All200existingmigrationhashes,financialhistory,approveddeferrals anddisabledproductioncontrols preserved.


## WP09.8 production-path review

Existingcutoverisadestructivereset,notasafecarryover;italsoincompatiblyrequireszero newactivityandR4sessionsrequirecutoveroff. Permanentgeneration/financialreadinessseparation,preservingtransitionandnormalcountedproductionrouting mustbeconsolidated. Nutritionistfirst-useownedpetbootstrapfixedlocally;7offlinechecksPASS. Providerusageaggregationdoesnotyetreconcilewithterminaltokens;Pet13.05240908holdretained. OneownerREADONLYfinancialinventorypending;nonewMigration/hostedSQL/providerdispatch. All200hashesand4/USD0.0016 preserved;deferrals/controlsoff. Detailedflow/impact/12-fileinventoryinexistingWP096Areportandwp098ProductionPath acceptanceJSON. Elapsed869seconds.


### WP09.8 — current Energy transition preflight accepted

Owner-returned read-only evidence at 2026-12-29T00:31:40.73335Z confirms **200 legitimate legacy Energy across two of 11 accounts**, five legacy ledger rows and zero pending legacy reservations. Both available new wallets and the new financial ledger are zero. The existing reset fingerprint matches, and its financial guard would currently permit execution: it would erase all 200 units and carry over none. **Do not execute the existing reset or toggle cutover directly.**

The protected unknown Pet execution still holds **13.05240908**; recovered synthetic pools are Pet **456.41943555** and Nutritionist **563.36621355**. These are separate from legitimate carryover. Admission is disabled; no open sessions; cumulative attempts **4**, exposure **USD0.0016**, remaining **96 / USD0.4984**. Public rollout, images, automation and cutover remain disabled per supplied preflight. Execution has not been changed; last accepted false evidence is retained, not represented as a fresh secret check.

Concrete proposed correction, pending explicit approval: exactly one **inert additive migration200→201**, with directly related code only where required, to (1) snapshot and idempotently carry legitimate legacy units **1:1 into the Pet Assistant wallet only**, without duplicating them into Nutritionist or altering Coins/Credit; preserve and fence legacy history, protect pending/unknown reservations and keep synthetic recovery separate; (2) permanently separate funded generation readiness from reward/exchange cutover readiness, preserving consent/ownership/model/pricing/FX/Stop checks; (3) distinguish normal production counted admission from the bounded acceptance channel using server-owned immutable routing, preserving ordinary Budget Alert Only behavior and all existing Energy/cost authorization, while keeping lifetime acceptance caps and history unchanged. Installation must move no balances and enable nothing. Live cutover requires separate owner review and financial prerequisites; unresolved holds cannot be silently released or reconciled. No additional financial pricing or reward policy is proposed.

Focused acceptance after approval must cover conservation/idempotency, authorization/concurrency, hold and synthetic-pool isolation, unchanged acceptance caps, disabled installation and both customer generation/reward/exchange readiness paths. Existing provider234/session75 and prior financial evidence will be reused where unaffected. No migration201 has been created. All **200 hashes match the retained baseline**; no accepted suites, hosted SQL, provider calls or Git operations were repeated.

Remaining genuine blockers: local permanent readiness/admission/transition correction; authoritative reconciliation of the Pet hold before its wallet can generate; fresh owner-reviewed FX under existing freshness rules; four real service/mode response-and-settlement qualifications; approved public consent and normal reward/exchange release configuration. Nutritionist can proceed independently after readiness correction without releasing the Pet hold. All approved deferrals remain open.

**Exactly one next owner action:** approve the correction scope above for local implementation and focused acceptance only. This approval is required because the current200-migration authorization does not expressly approve another migration or replacement of the financial reset contract. No hosted installation, balance transition or activation is included.

This follow-up changed only the existing deployment report, roadmap, Markdown/JSON gate register, target record and acceptance JSON. Measured follow-up elapsed **115 seconds**, starting2026-12-29T00:37:01Z; prior869-second flow inspection retained separately.


### WP09.8 Migration201 disposition

P-02/P-03 remain blocked by genuine provider qualification and request-specificPet13.05240908recovery evidence. P-04 retains lifetime4/USD0.0016 and96/USD0.4984;new immutable production channel and unchanged acceptancecap locallyPASS. L-03 preserving200-unitcarryover, fundingisolation and normalreward/exchange locallyPASS,hostedtransferpending. D-02 first-useNutritionistchooser7priorchecks reused/previewmatch;publicclientreleasepending. D-04 oneinertMigration201 ready,25contracts/all10flags locallyPASS;not hosted,not activated.44focusedSQL+5racechecks;200oldhashesunchanged;no blanketproduction gate closure. Only owner action is completeMigration201 with embeddedverification;futuretransferSQL awaits separate approval. See existingWP096Areport for exact19-fileinventory,SHAand1819-second elapsed record. Deferrals retained.


WP09.8 hosted201 disposition:ownerverification reconciled25exactfunctioncontracts/all10flags;installationinert/carryover0,rounddisabled4/USD0.0016,remaining96/USD0.4984,unknownholdpreserved. D-04installationrequirement verified;L-03actualpreservingtransition andP-02/P-03realprovider/recovery requirements remain open. Next soleowneraction:approve prepared200Energytransfer;do not execute beforeapproval. No testreplay,hostedassistantoperation oractivation.


WP09.8:owner now explicitly approves preserving200Energytransfer;solecurrentaction is thepreparedDirector-prefilledHOSTED_PRESERVING_TRANSITION.sql withfreshlockedfinancialchecks. Manualresultpending;do notmarkcarryoverpassed oractivateAI. Guard-onlylocalvalidationPASS;noacceptedtest/auditreplay,nohostedassistantmutation/providercall. Prioritizeboundedrealtextacceptance afterownertransitionverification.


WP09.8 gateupdate:hostedpreservingcarryoverPASS(200/twoowners),allprotectedsnapshotsmatch;L-03transitionrequirementverifiedwithoutblanketfinancialreleaseclosure. P-03unknownPet13.05240908stillopen;P-02actualproviderdelivery/allcostqualificationstillopen;P-04lifetime4/USD0.0016and96/USD0.4984unchanged. D-04migration201/transitionverified;publicrelease/consentpending. Read-onlycurrentexecutionfalseconfirmed. OnlynextowneractionisconsolidatedprivateNutritionistsetupwithpresentedfresh4.16761FX;nochat/activationyet. Deferrals retained;noacceptedtest/auditreplay.


WP09.8:FX2/privatewindow ownerverified;executiontemporarilytrueforoneownerNutritionistInstantcase,withlocalcertificate-deadlineoffguard. P-02resultpending;P-03Petunknownholdprotected;P-04lastownerverified4/USD0.0016/remaining96/USD0.4984. All10bundles/JWT/othersecretdigests preserved,numericalAIversions14acceptedmetadataonly. Publicproduction/rollout/images/hostedautomationoff. SoleowneractiononeInstantmessage;noThink/retryyet.


WP09.8caseclarification:P-04scopeguardPASS/Coalrequestnotbound,noattemptconsumption;P-02realprovidercaseNOTRUN. D-02user-onlypetchooserfallbackfourfocusedchecksPASS/liveapprovedpetconfirmed. L-03normalNut100rewardislegitimateandmustremainonsyntheticcleanup. P-03oldPet13.05240908unknown unchanged. Executionfalse;freshenablementauto-reviewdenied;soleownerapprovalpending. Originalallowance4/USD0.0016 and201migrationspreserved.


WP09.8freshInstant:ownerexplicitapprovalreceivedfor小白;reviewblockresolved. Executiontrueverified2026-12-29T02:38:07.675296+00:00,original02:48:35certificate/02:48:05offguardunchanged;all10bundles/JWT/otherdigests preserved,AIversions16metadataonly. NextsoleactiononeownerSendinprepared小白/InstantUI. ZeroCodexproviderrequests;allfinancialhistory/hold/allowancepreserved.


WP09.8actualInstant:P-02BLOCKEDbyrequest-linkedtool_image_cache_unknown;count360/providercompleted360/44confirmed,nottextdelivery/allcostPASS. P-03nowprotectsNut15.49100637andPet13.05240908unknownholds. P-04atomicallowance6/USD.0024,94/USD.4976remaining. L-03legitimate100perwalletmustsurvivecleanup. Executionfalse/publicproductionoff;soleowneractioncurrentsessionclose. Existing201/transitionevidenceandallapproveddeferralsretained;noadditionalimplementation.


WP09.8postcleanup:L-03wallet100each/Coin1verified,unusedsyntheticrecoveriesconserveallocations;P-03unknownPet13.05240908/Nut15.49100637remainopen. P-04disabled6/USD.0024,94/USD.4976remaining. P-02prospectiveno-tools v2profilecandidate74focusedmocktestsPASS/notdeployed;oldunknowncache/allcostrecoveryandreal4casesremainblocked. D-04onlynextownerapprovaldisabledtwo-functiondeployment;no SQL/newmigration/paidcall/holdrelease. All201files/previousdeferralsretained.


## WP09.8 — Approved no-tools patch deployed; recovery evidence remains required

Both functions deployed individually to Furgo Dev/oefhrnzwyocslrtpgnia using pinned authenticated CLI3.5.0: **pet-assistant-chat v19**, bundle SHA256 `78f1bf62655315b64863d7c828f51aafd0f503b637e2ee04fcaec08f4a957213`; **ai-nutritionist-chat v19**, `0c81f715ac25c7da0957941b04a34119192742ebf5b622c1a87f94b95ae5a1b5`. Both ACTIVE/JWTtrue. Retrieved12-file packages match approved source. Other8 bundle hashes/JWT/status and all existing secret digests unchanged. Executionfalse digest verified. Four minimal gateway probes PASS:401 unauthenticated and503 disabled for each function. Existing74 focused tests reused, zero reruns. All201 migration hashes unchanged across deployment. No SQL mutation, new migration, secret change, paid provider call, Git operation or activation.

Read-only financial postflight: admissionfalse/productionfalse;6 attempts/USD.0024 authorized,94/USD.4976 remaining; wallets100 each. Pet13.05240908 and Nutritionist15.49100637 remain unknown/usageNULL/actualcostNULL/charged0. No refunds or fabricated usage. Existing images/public rollout/automation disablement and all deferrals retained.

Current OpenAI Furgo AI dashboard Dec23–29 shows2 Luna generations753input/120output, resolving the old Pet aggregate output mismatch, but omitting the Nutritionist360/44 call. Displayed total USD.00014 and rounded input/output/cache line items are not request-linked all-cost evidence. Responses logs have no retained entries. CSV export attempt timed out; no export accepted as proof. New no-tools profile cannot retroactively supply old missing image-cache counters. Neither text subtotal is promoted to actual all-cost.

Existing audited capture_response(emptytext,verifiedusage,failed) and settle_execution support failed-delivery recovery after reliable specific-execution/full-cost evidence; neither can be invoked safely from estimates. **One next owner action:** obtain OpenAI request-specific complete billed usage/cost confirmation for `req_570ae6f45cad449aa18ace7da9cf5340` and `req_85d01c587b604da5868323bf77a69d42`, including hosted-tool and cache/write charges. Only sanitized billing evidence; no prompts/text/credentials. No owner SQL until evidence supports it. Then guarded audited recovery -> fresh reusable private session/certificates for v2 -> four owner-sent real cases -> disable/close/release review. No restart migration needed.

Existing documentation/evidence changed this deployment package only: `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Approved runtime/test patch retained unchanged; no additional development. Private evidence `/Users/CKdesign/Furgo_Backup/WP098-NoTools-20261229T055347Z`. Measured elapsed **847 seconds** from05:50:03UTC to2026-12-29T06:04:10.450043+00:00 (includes provider-dashboard investigation and export timeout). Deployment PASS; historical recovery and four real deliveries remain BLOCKED, not passed.


## WP09.8 — Owner absorbs failed test costs: supported recovery ready

Owner explicitly designates this account synthetic and accepts failed-delivery provider costs. This **supersedes waiting for OpenAI Support as a prerequisite to customer Energy recovery/new tests**;provider billing reconciliation remains pending,not passed. Existing hosted `furgo_ai_capture_usage(uuid,NULL,'failed')` and `furgo_ai_settle_execution(uuid)` already support zero customer charge/full refund with **usageNULL and actualMYRNULL**. Acceptance trigger leaves actualUSDNULL and never recycles reserved exposure. No release_stale, fakeusage,zero-cost claim,financial-rule change or migration needed.

Prepared guarded owner-only full transaction: `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`, SHA256 `2f1608aab9371ae145519798b82ca3d393813f8dd17a1470d9012265c38e4cba`. Director UUID prefilled. Fixed two historical requests only;requires closed sessions/admissionfalse/productionfalse/publicrolloutsdisabled,6/.0024 lifetime,undeliveredunknownholds and original claimed permits. Append immutable owner-decision audit before existing capture/settlement RPCs. Repeated execution verifies existing proofs and performs no duplicate credits/audits. Postchecks protect legitimate wallets,Coin,reward/exchange ledger,counters and synthetic conservation. Expected refunds **Pet13.05240908/Nut15.49100637**;wallet totals **113.05240908/115.49100637**,of which100each is unchanged legitimate Energy. Provider actuals remainNULL/unverified_pending_reconciliation. Isolated refunds are not new funding.

**6focusedlocalchecksPASS**,using synthetic Unix-socket-only temporary PostgreSQL and exact existing settlement/reconciliation/funding function bodies:both refunds/NULL costs/conservation,idempotent rerun,concurrent reruns,nonDirector denial in synthetic auth fixture,changedcounter rollback,conflictinghold rollback. No repeated prior suites;v19/74test evidence reused. Retained QA untouched;temporary server stopped. Results:`supabase/tests/wp098-provider/failed-test-recovery-results.json`. Hostedreadonlypreflight confirms guards;**no hosted recovery or new paid call executed**. All201 migration hashes still match deployment baseline;no runtimecode/Git changes.

**ONE next owner action:**run the complete SQL file in Furgo Dev/oefhrnzwyocslrtpgnia and return `failed_test_recovery`;execution remainsfalse,do notsendchatyet. Expectedbothsettled/failed/charged0,allactualsNULL,rounddisabled6/.0024,remaining94/USD.4976. After accepted result,the reusable session mechanism can resume four real v19 service/mode cases without another migration. Publicrollout,images,automation and all existing featuredeferrals retained. Four actual visible deliveries and verified liveEnergy settlement remain outstanding;not markedpassed.

This turn's exact8changedfiles: `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`, `supabase/tests/wp098-provider/failed-test-recovery-results.json`, `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Measured **438seconds** from06:30:49UTCto2026-12-29T06:38:07.295778+00:00;initialreads beforefirstclockexcluded.


WP09.8 recovery handoff correction (2026-12-29T07:01:02.376838+00:00): the initial owner execution failed before mutations because rollout is on `config_versions`, not `services`. Hosted read-only proof: zero recovery audits;both original holds unchanged;round6/USD.0024 disabled. Updated existing SQL joins services to its active config and requires both disabled;missing/stale configurations fail closed. Six focused read-only guard cases PASS. Prior synthetic fixture mistakenly included services.rollout;this limitation is recorded explicitly;unchanged financial/idempotence checks reused. Leading ROLLBACK clears any aborted editor transaction. Updated SQL SHA256 `0d26a748f1c0704f21524aac0497e16f511263692590ec7301f724878183951d`. No migration/runtime/provider/financial mutation. Only next owner action: replace editor contents with the complete updated `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`,run in Furgo Dev,and return `failed_test_recovery`;Director prefilled/execution staysfalse. Recovery remains pending until result,not passed.


WP09.8 owner result accepted (2026-12-29T07:09:36.925382+00:00): **both failed test deliveries recovered** through existing audited NULL-usage settlement. Pet13.05240908 and Nutritionist15.49100637 fully refunded;charged0;usage/actualMYR/permitactualUSD remainNULL/unverifiedpending. Wallet113.05240908/115.49100637 includes unchanged legitimate100each plus isolated refunds. Held0;auditedrecoveredpools456.41943555/547.87520718. Lifetime6/USD.0024,remaining94/USD.4976,admissionfalse/productionfalse preserved. Historicalcostreconciliationremainsopen,butdoesnotblocknewowner-fundedtesting.

Updated existing `supabase/tests/wp097r4/HOSTED_START_SESSION.sql` for a fresh reusable session `b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1` (45min),bothservices/bothmodes,v19 explicitno-tools v2,existing FX2unchanged and conservativecertificatesUSD.0008/.008(30min). Existing startprocedure restoresonlyauditedpools;expectedwallet569.47184463/663.36621355,legitimate100each protected. No duplicateallocation/counterreset/closed-sessionreopening. Authorizationauditedwitholdcertificates;unchangedrates/bounds,conditionalnewprofilequalification,notpreviouslivePASS. Executionmustremainfalse;no providercall. SHA256 `cf10d4e24a5be8ac6be3bf8e288fc72de575b1e61651f79d051605ee246165ef`;complete60lines/dollarblockpair/terminalCOMMIT verified. Existing74/v19/sessionfinancialtestsreused;no repeatedQA or newmigration. All201 migrations untouched.

**ONE nextowneraction:**run complete updatedsessionSQLinnewFurgoDevqueryandreturn`four_case_window`;do notsendchatyet. Fouractualservice/modecasesremainpending. Existingpublicrollout/images/automationandfeaturedeferralsretained. Thisturnchangedonlyexisting sessionSQL,WP096Areport,roadmap,gateMD/JSON,TARGET_CONFIRMATIONandwp097r2acceptanceJSON. Measured188secondsfromfirstclock07:06:28UTC;initialreads excluded.


WP09.8 private v19 window accepted(2026-12-29T07:19:47.212972+00:00):ownerSQLresult matches session/account/pet/funding/caps;30min certificatesvaliduntil07:42:43UTC andsession07:57:43UTC. Targetedread-onlypreflight verifies activewindow/consent/modes/publicdisablement. Enabledonly`FURGO_AI_EXECUTION_ENABLED=true`viaexistingCLI3.5.0 workflow;all10bundlehashes/JWT/status andallothersecretdigestsunchanged. Provider-managedAIversionsnow20,sameapprovedv19code. Timerturnsexecutionoff07:41UTC;noSQLautomation. Originalround6/USD.0024,remaining94/USD.4976 unchanged;no newproviderdispatchbyassistant.

Loopbackpreviewrestarted18977;HTTP200exactindex/chat integration source. NormalUIconfirmedconsent,selectedInstant,selectedowned小白andtypedapprovedsynthetic95-characterfeedingprompt;Sendenabledbutnotclicked. No newbug/codechange:initialdisabledpet/sendcontrolsneededexplicitmodelselection(defaultnotset). Readinessbackendallowed/consenttrue,botholdrequeststatesfailed,activeexecutions0.

**Onlynextowneraction:**clickSendonceinpreparedNutritionistInstantpreviewandreporttext/error;no retry/Thinkyet. Fourreallivecasesremainpendinguntilactualdelivery/usage/Energyreconciliation. Publicproduction/rollouts/images/automationremainoff. Existingdeferralsand201migrationsunchanged. Existing6report/gate/evidencefilesupdated,no newplanningreport;privatecontrolrecordsoutsideGit. Measured405secondsfrom07:13:02UTC.


WP09.8 **Nutritionist Instant actual PASS** (2026-12-29T07:23:25.952042+00:00):request`1ddd6af8-820b-4eef-8093-03144cb5aa3d`,approved小白,owner-visibleusabletextplusonepersistedassistantmessage. Officialcount387;executioninputbound387=terminalinput387,cached0/output36;onecount+onegeneration,no retry. Accepteddeployedv19terminalparserenforcesLuna/none,Standard/default,explicit30m,no-breakpoints,notools/inactiveproof,validzero-cachewrite/profile/limits. No rawproviderbody/privatecontentexport. Lockedconfig2/pricing1/FX2=4.16761;Nutritionistmultiplier1.50/Energy10000/buffer1.05. RecordedactualusagecostUSD**.0000567**/MYR**.000236303487**,notindependentinvoicereconciliation. Reserved**15.66823399**,charged**3.54455231**,refunded**12.12368168**,wallet**659.82166124**;fixed-pointarithmeticmatchesDB. Requestcompleted/executionsettled/completed/oneclaimedpermit. Lifetime**8/USD.0032**,remaining**92/USD.4968**. HistoricalfailedcostsremainNULLpending;customerrefundsunchanged.

NormalUIselected**Think**,samepetandconversation;prepared132-character generalsyntheticfood-transitionprompt;Sendenabledbutnotclicked. **Onlynextowneraction:**clickSendonceandreturntext/error;no retries/othercasesyet. NutritionistThinkandbothPetmodesnotyetpassed. Privateexecutionstillenabledwithinexistingwindow;publicproduction/rollouts/images/automationoff;expiryguard07:41UTC. No newSQLmutation,paidcallbyassistant,development,migration,Gitoperation or repeatedsuite.201migrationfilesuntouched. Existing6reports/evidencefilesupdated. Measured141secondsfrom07:21:04UTC.


WP09.8 **Nutritionist Think actual PASS** (2026-12-29T07:30:08.411190+00:00),request`b12926f9-29eb-4f20-a101-bcc6a67e4bbb`. Owner-visibleusabletext;DBoneassistantmessageforapproved小白;ShihTzu/femalereferencesmatchtargetedsyntheticprofile. Terra/low,config2/pricing1/FX2(4.16761). Officialcount**467**=reservedinputbound=terminalinput;cached0/output**76**(limit800);onecount+onegeneration,no retries. Passingv19terminalguardsexactmodel/reasoning,Standard/default,explicit30m,no-breakpoints/no-tools/cacheandcostmetadata;no rawbodyretained. Recordedusagecost**USD.000847/MYR.00352996567**,notindependentinvoicereconciliation. Reserved**293.21324346**,charged**52.94948505**,refunded**240.26375841**,wallet**606.87217619**;decimalreconciliationPASS. BothNutritionistmodesnowPASS;Petbothmodespending. Lifetime**10/USD.0112**,remaining**90/USD.4888**. HistoricalfailedcostsremainNULLpending/customerzero.

NormalUIselectedHomePet小白,openedPetAssistantandselectedInstant. Dismissedfirst-useFreeEnergyclaimdialogwithoutclaim/newfunding. Prepared129-character generalsyntheticenrichmentprompt;Sendenabled/notclicked. **Onlynextowneraction:**onePetAssistantInstantSendandreturnresult;no retry/Thinkyet. Preview`http://127.0.0.1:18977/#pet-assistant`. Privateexecutionwindowretained,automaticoffguardconfirmedrunning07:41UTC;publicrollout/images/automationoff. No newmigration/runtimecode/SQLmutation/providerdispatchbyassistant/Gitoperation or repeatedsuite;all201migrationsuntouched. Existing6evidencereportfilesupdated. Measured152secondsfrom07:27:36UTC.


WP09.8 **PetAssistant Instant actual PASS** (2026-12-29T07:33:16.884991+00:00),request`89430049-9420-4dca-87b7-7fa10739db71`. Ownerconfirmeddisplay;normalpreviewusabletwoindoorenrichmentgameswithShihTzureference;DBoneassistantmessageforapproved小白. Luna/none,config2/pricing1/FX2=4.16761,Petmultiplier1.25. Count**425**=inputbound=terminalinput;cached0/output**50**(max400);onecount+onegeneration/no retry. Successfulv19terminalvalidationprofileprotectionsreused. Recordedcost**USD.0000675/MYR.000281313675**,notindependentinvoicereconciliation. Reserved**13.26472121**,charged**3.51642094**,refunded**9.74830027**,wallet**565.95542369**;decimalreconciliationPASS. Lifetime**12/USD.012**,remaining**88/USD.488**. HistoricalfailedcostsremainNULLpending/customerzero.

ThreeactualcasesPASS;**PetAssistantThinkonlyremaining**. NormalUIselectedThinkfor小白andprepared146-character generalsyntheticroutineprompt;Sendenabled/notclicked. **Oneowneraction:**clickSendonceandreportresponse/error;no retry. Existingprivateexecutionwindow/certificate07:42:43UTC andautomaticoff07:41UTC retained;publicrollout/images/automationoff. No SQLmutation/newmigration/development/providerdispatchbyassistant/Gitoperation/repeatedsuite;201migrationsuntouched. Existing6reports/evidencefilesupdated. Measured90secondsfrom07:31:46UTC.


## WP09.8 — Four real text cases PASS; execution OFF; audited cleanup prepared

FinalPetAssistantThinkrequest`e67ff4f9-01d3-4594-80f6-3c4e026f9a2f`:ownerconfirmsusabletext;DBoneassistantmessagefor小白;requestcompleted/executionsettled/completed. Terra/low;count517=inputbound=terminalinput,cached0/output48,max800;config2/pricing1/FX2=4.16761/multiplier1.25. Exactfixed-pointcost/reservation/settlementreconciled.

| Actual case | Input / output | Recorded USD / MYR | Energy reserved | Charged | Refunded |
|---|---:|---:|---:|---:|---:|
| Nutritionist Instant | 387 / 36 | .0000567 / .000236303487 | 15.66823399 | 3.54455231 | 12.12368168 |
| Nutritionist Think | 467 / 76 | .000847 / .00352996567 | 293.21324346 | 52.94948505 | 240.26375841 |
| Pet Assistant Instant | 425 / 50 | .0000675 / .000281313675 | 13.26472121 | 3.51642094 | 9.74830027 |
| Pet Assistant Think | 517 / 48 | .000757 / .00315488077 | 247.07936361 | 39.43600963 | 207.64335398 |

All4owner-deliveredresponsesandcorrectpetbindings,4qualifiedcountrecords/4claimedgenerationpermits/4assistantmessages,exactinputbindingandzerocachedtokens. Successfulunchangedv19terminalparserenforcesStandard/default,explicit30m/no-breakpoints,emptytools/tool_choice none,approvedreasoning/models,no unexpectedcache/toolcostmetadata;no rawresponsebodyorprivatepromptlogs. Priorconcurrency/security/Stop/financialevidencereused;noextra paidtests. Thesearevalidatedusageatlockedrates,**not independentinvoiceverification**. HistoricaltwofailedcostsremainNULL/pending/Furgoabsorbed/customerzero.

Totals**4count+4generation=8newattempts;1796input/210output;USD.0017282/MYR.007202463602;Energyreserved569.22556227/charged99.44646793/refunded469.77909434**. Lifetime**14attempts/USD.02authorized**,remaining**86/USD.48**;neverreset/recycled. Activeholds0. Originalcohortfingerprintunchanged`99b101ad972271dc5458b108292ce42c`;publicproduction/rollouts/images/automationdisabled.

ExecutionfalseverifiedbysecretdigestafterCLIoff;all10bundlehashes/JWT/statuspreserved;allsecretdigestsreturnedtoprewindownames/digests. AIfunctionsnumericallyv21,sameapprovedv19bundles;expiryfalseguardmayfurtherincrementmetadatawithoutcodechange. All201migrationhashesmatchdeploymentbaseline. No extraSQLmutation/development/migration/Gitoperation/providerdispatchbyassistant.

Finalauditedcleanup **prepared,notexecuted** in existing`supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`;Director/currentnonceprefilled,SHA256`3716db0729bda20984dcec7621e6aafe0ff4ddbdf42fa0b6dc1bbb7d4600099d`. ExistingcloseRPCwilldisableadmission,permanentlyclosesessionandrecoveronly**Pet426.51941406/Nut506.87217619**unusedsyntheticfunds. Legitimatewalletsremain**100each**,Coin1/history/pools/charges/counterspreserved. Expected`final_cleanup_verification`:closedtrue/admissionfalse/heldfalse,historicalprovidercostspending2,round14/.02. **Onlynextowneraction:**runfullupdatedcleanupSQLinFurgoDevandreturnthatresult. Executionalreadyoff;admissionremainsenableduntilownerclosure.

Shortestremainingreleasepath:verifyauditedcleanup/disabledadmission -> approvedpublicprivacy/AIconsentandnormalcustomerreward/exchangehostedreadiness,usingacceptedprior evidence -> reviewedfrontend/releasepreflightandseparateowneractivationapproval. No remainingconfirmedtextresponsecompatibilitydefectfromthese4cases. Stage2cachewrites,Stage3images,AccountDeletionandoriginalAuthsecretdeferralsretained,notpassed. Finalturnexact7changedfiles:`supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`, `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Measured278secondsfrom07:34:50UTC;ownerwindowstarted07:12:43UTC,firstsend07:20:35UTC.


## WP09.8 final disposition — real text acceptance and audited cleanup PASS

Owner`final_cleanup_verification`acceptedat**07:41:52UTC29Dec2026**:session`b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1`permanentlyclosed;admissionfalse;executionfalse(separatelyverifiedoffpluscompletedexpiryguard);no pendingfinancialholds. Publicproduction/rollouts,imagesandautomationdisabled. Originalcohortfingerprintunchanged`99b101ad972271dc5458b108292ce42c`. Legitimatewallets**Pet100/Nut100**preserved. Syntheticavailable/held0;auditedrecoveredpools**Pet426.51941406/Nut506.87217619**,charges**42.95243057/56.49403736**. Exactrootallocation=charges+recovered foreachservice;no duplicates/counterreset/historyloss. Lifetime**14attempts/USD.02authorized**,remaining**86/USD.48**. Historicalfailedprovideractualsremain**2pending**,Furgoabsorbed/customerzero,notfullyreconciledandnotfabricated.

Allfouractualowner-visibletextcasesPASSwithcorrectpetbinding,officialcountmatchingterminalinput,acceptedprofilevalidationandlockedFX/pricing/Energysettlement. Newround**4count+4generation=8attempts**,input**1796**/output**210**;recordedvalidatedusagecost**USD.0017282/MYR.007202463602**. Energyreserved**569.22556227**,charged**99.44646793**,refunded**469.77909434**. Theseareproviderterminalusageatlockedrates,notindependentinvoiceverification. No extraliveStop/concurrencycalls;acceptedmock/security/concurrencyevidenceandactualhistoricaluncertainty/recovery reused. No remainingconfirmedtextresponsecompatibilitydefectfromthese4cases.

**No further owner cleanup action required. STOPforownerreview.** Shortestremainingreleasepreparation:approvedpublicAIprivacy/consent;completeonlyoutstandingnormalcustomerreward/Coin-Energyexchangehostedreadinessusingexistingacceptedtests/evidence;reviewfrontend/productionconfigurationandobtainseparateactivationapproval. No publicactivationhere. Stage2cache-writeaccounting,Stage3images,AccountDeletion/balance-retentionandoriginalAuth-secret-recoverydeferralsretained. All201migrationhashespreviouslyverifiedandunchanged;all10bundles/JWT/allothersecretdigestspreservedacrossexecutiontoggles;numericversionsmayincrementwithoutcodechange. OriginalMain/AIworkspaces,retainedQAandbackupartifactsnotmodified. No Gitoperations.

Measuredcontrolled-acceptancewalltime**1730seconds(28m50s)**from07:13:02UTCfirstwindowreviewto07:41:52UTCownercleanupreceipt,includingownerinteractions;notCPU/Codex-only. Earliermigration/recovery/patchworkexcludedandseparatelyrecorded. Finalizationtimestamp2026-12-29T07:43:01.472055+00:00. Exact6existingfilesupdatedthisfinalization:`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Acrossliveacceptancepreparationalsoonlyexisting`supabase/tests/wp097r4/HOSTED_START_SESSION.sql`and`HOSTED_CLOSE_SESSION.sql`wereupdated;no newmigration/runtimechange/duplicateplanningreport.


## UI-02 — AI chat interaction, owner visual acceptance pending

SharedfrontendimplementedforPetAssistantandNutritionist:immediateuserbubble/clearplaceholder,Thinking...,same-positionStop,automaticread-onlyrecovery/manualCheckonlywhenneeded,guardeddraftrestoration/nouncertainresubmission.50focusedmockchecksPASS;16before/aftermobile/desktopscreenshotsplus8narrowmobile/tabletgeometrycases;normalcomposergeometryandStopboundsunchanged. Exact201migrationhashesandcompletedreal-provider4case/cleanup evidencepreserved;nohosted/API/deployment/Gitoperations. Evidenceandvisualgallery:`supabase/tests/ui02/README.md`and`review.html`;runtimefilesonlychat/clientJSandnarrowCSS. Allapproveddeferralsretained. **STOP:owner visual approval required before release preparation continues.**


UI-02 owner visual acceptance **PASS** for both services (2026-12-29T11:02:37.457093+00:00). Approved implementation and focused test/screenshot evidence preserved; no further UI changes. Release preparation remains paused pending the next owner instruction.


## WP09.10 — current Stage 1 disposition (2026-12-29T11:22:43.297683+00:00)

Preparation complete; release CONDITIONAL, public activation not approved. All4 actual text cases/cleanup and UI-01/UI-02 visual acceptance reused. Normal customer first/daily Energy,MYT intervals,racing duplicate protection,Coin conversion,independent wallets,consent/ownership and Director controls retain accepted WP02/WP08.2B/WP09.4R/WP09.8 evidence;11 current hosted fingerprints match accepted contracts. No suite rerun or new product defect. All201 migration hashes and UI-02 approved source hashes unchanged. Existing deployed AI code remains accepted v19 bundles,numericalv22/JWT true. Lifetime14/USD.02;remaining86/USD.48;no holds;historical2 provider actuals pending/Furgo absorbed,not fabricated and not a new blocker.

Current blockers only:approve/publish exact bilingual public consent/Privacy/Terms via existing legal guards;renew/audit expired production cost certificates with an operating renewal policy;deploy/authenticate and accept only text maintenance recovery/FX/budget/financial/technical schedules;package/review the current integration/frontend candidate and focused deployed-client cache transition;separate final owner production/rollout/execution approval. Estimates may remain unavailable;image retention/Storage jobs remain off. Production stays Budget Alert Only and separate from the bounded acceptance cap.

Main is the ancestor of integration (0/13 divergence);no direct tracked overlap with dirty Main or missing literal relative runtime imports. Seven Main dependency files already match;18 unapproved Main migrations remain excluded. No chain push/replay. Detailed release inventory and exact public wording:`wp0910/RELEASE_INVENTORY.json` and `wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md`;full current disposition appended to existing WP096A report. No new implementation/migration/deployment/publication/Git mutation/paid call. Allpreviousdeferralsretained,includingexpandedmemory/Marketplacerecommendations.

**ONE owner action:**approve or edit the exact bilingual wording;publication/activation remain separate. Measured896s (14m56s),11:07:47–11:22:43UTC. Subsequent schedule/configuration/Git/deployment work needs separate concrete authorization;do not repeat accepted provider or UI suites.


WP09.10 legal follow-through 2026-12-29T11:37:14.846581+00:00:**owner-approved final amendments prepared,unpublished**. Exact EN/MS transfer consent and all3 Energy non-conversion/non-transfer rules incorporated. Standalone Privacy/Terms1.1 registeredpublishedfalse/null dates;current1.0 and registration unchanged. Separate2-serviceai-text-v1 registry/disclosure and version-gated checkbox prepared;prior labels/consent records preserved. Contacts match servedproduction (phoneformat+60 14-361 8699);FurgoOpenAI optional feedback/eval/API sharing allDisabled verifiedread-only. Newmodule/syntaxcheckPASS;no repeatedsuite/paidcall/migration/hostedmutation/Gitmutation.201hashes/UI02/real evidenceunchanged. Full report in existingWP096A;exactinventory`wp0910/LEGAL_PREPARATION.json`. **ONE owner action:**execute complete`wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`inFurgoDev;returnunpublished_legal_preparation(drafts2/approvals2/publicdocs0/preservationtrue). It createsunpublished records only,not consentpublication/grants/registrationadvance/activation. Afterwardsseparatelyapprove coordinatedpublication/frontend,certificate renewal/text operations,and finalactivation. Elapsed408s. Allapproveddeferralsretained.


## WP09.10 — hosted unpublished legal preparation PASS (2026-12-29T13:17:54.269995+00:00)

Owner returned the exact expected`unpublished_legal_preparation`:2 drafts,2 approved service records,0 public documents;acceptance/productiondisabled;existingdocuments/events preserved;publicrequiredversionsunset;registrationversionsunchanged. Accepted as owner-operated hosted evidence for`wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`(SHA256`e4ec19f36989556ee351b5ec47da6aae7442b3b44997e21c07c62fccb1068e95`). No replay,hosted query or repeated test is needed. The two separate`ai-text-v1` service records are prepared,not published;no customer's consent has been granted. Privacy/Terms1.1 remain unpublished,withcurrentregistration/publicpolicies1.0 unchanged.

This closes **unpublished registry/draft preparation only**,not L-01 publication or production activation. Approved English/BahasaMelayu amended wording and previously verifiedcontacts/optionalOpenAIsharingDisabled retained. All201migrations,UI-01/UI-02 and four-case evidence unchanged;no runtime orfinancialwork in this receipt finalization. No assistant-hosted mutation,paidcall,Gitmutation,push,publication oractivation. Historical provider-cost pending items and allapproveddeferrals retained.

Shortest remaining path:focused local release-candidate commit/review from existing exact inventory →separately approved frontend/coordinatedlegalpublication with registration synchronization →qualified certificate renewal and requiredtextmaintenance deployment/verification →separatefinalproductionapproval. These are sequencing notes,not additional owner execution instructions. **ONE next owner action:**Approve a focused local release-candidate commit of the existing approved release inventory, excluding caches/credentials/private data/unrelated Main changes; no push, publication, merge or activation. Proposed localcommitmessage:`Complete Furgo AI text release candidate and approved legal preparation`. Use existing`wp0910/RELEASE_INVENTORY.json`;retain201migrations andacceptedimplementation/evidence;excludeunrelatedMainwork,the18unapprovedMainmigrations,caches,backups,credentials and privateproviderexports. Staged integrity/credential checks must pass before any subsequently authorized commit;no fullQA rerun. No commit is created in this turn.

Receipt finalization elapsed **63s**,from13:16:51UTC to13:17:54UTC;theowner'sSQLexecutionduration is unknown and is not invented. Exact6documentationfiles updated:`supabase/wp0910/LEGAL_PREPARATION.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`.


## WP09.10 — focused local release-candidate commit (2026-12-29T13:22:45.099795+00:00)

Owner authorized a local commit of the finalized release inventory. Candidate baseline`0e786b3b1d8b7989fcbd20d332120dfe48cc7745`,branch`codex/furgo-ai-text-integration`;UI-01 commit`1596766d2a0d039be93c21e30dce9ff8a30a9726`and all prior commits are retained. The candidate includes approved counted-text/provider compatibility,UI-02 and Nutritionist first-use changes,the5 already accepted additive migrations197–201,Energy transition,unpublished legal1.1/ai-text-v1,required focused evidence and deployment records. Existing196 committed migrations are unchanged;201/201 local SHA256 values match the finalized inventory. Runtime source hashes and four-case evidence match approved inventories. No acceptance suite is rerun.

Exact candidate inventory **188 files**,stored in`wp0910/RELEASE_INVENTORY.json.localReleaseCandidate`. Only the2 untrackedCLIcachefiles`supabase/.temp/cli-latest`and`supabase/.temp/linked-project.json`are excluded;they are preserved locally. QA server/fixture sources under accepted evidence directories are reproducibility sources,not cache or private runtime artifacts. No backups,private usage exports,unrelatedMainchanges or18 unapproved Main migrations enter this commit. Approved evidence screenshots are offline synthetic UI fixtures. Credential scans find no private keys,OpenAI keys,JWTs,password-bearing database URIs or backup payloads. Assignment-pattern hits are declared local mock authentication/service-role literals and descriptive authorization notes,not usable credentials. Email/address-field review finds only the approved public support contact and synthetic test domains;no private customer contact records found. Do not treat this focused scan as a claim that arbitrary existing repository history was audited.

Before commit,verify the exact index against188-file allowlist,hash every staged blob against its approved worktree content,recheck all201 staged-tree migration hashes,run staged diff integrity and credential/private-file checks,and ensure originalMainHEAD/status/modified-file hashes remain unchanged. No hook/approval bypass. Commit message:`Complete Furgo AI text release candidate and approved legal preparation`. The full resultingSHA is the Git commit containing this inventory and will be reported directly fromGit;it is not embedded recursively in its own content. Do not add a second documentation-only commit solely to record thatSHA.

All legal1.1 modules remainpublishedfalse/null dates;currentregistration1.0 and independentAIconsentrequiredversionsNULL remain accepted. No hosted operation,provider call,publicconsentpublication or productionactivation is part of this local commit. Lifetime14attempts/USD.02,remaining86/USD.48 and nofinancialholds retain accepted evidence;historical2 unknown provider costs remain pending. Allfeaturedeferrals retained.

Remainingreleaseoperations:separately authorize/protect/deploy existingStage1textmaintenance and its requiredjobs;renew qualifiedcostcertificates with an expiry/requalification policy;review/publishfrontend plus coordinatedlegal1.1/serviceconsent and synchronize registration only then;separatefinalownerapproval for normalproduction/rollouts/execution. **ONE next owner action after the local commit:**approve the existingStage1 text-maintenance deployment/configuration package (recovery,FX,budget,financial,technical only;imagejobs/publicAI/acceptance remain disabled),with precise manualSQL to follow under that authorization. No maintenance or SQL is executed in this commit package.

Measuredcommitpreparationelapsed174s from13:19:51UTCto13:22:45UTC;actualGitcommitcompletion/timing/status reported in the final response. Candidate documentation prepared before staging;final staged integrity must pass before commit.


Local release-candidate staged integrity (2026-12-29T13:24:31.843044+00:00):188-file allowlist,staged blobs,201 migrationSHA256/prior196blobIDs,credential/private-data exclusions and originalMainpreservation checked. Initial whole-indexdiffcheck reported trailing padding/CRLF only in6 exact verbatim evidencefiles:supabase/tests/wp097r2/continuation-focused-results.txt,supabase/tests/wp097r2/continuation-uncertainty-results.txt,supabase/tests/wp097scope/focused-results.txt,supabase/tests/wp097scope/security-funding-results.txt,supabase/tests/wp097scope/uncertain-isolation-results.txt,supabase/wp095/MIGRATION_DEPLOYMENT_INVENTORY.csv. Accepted evidence bytes/hashes are preserved;no whitespace normalization of transcripts/CSV. Every other stagedfile must pass the normaldiffcheck;all stagedcontent is checked for conflictmarkers/credentials. No Gitwhitespaceconfiguration orhook/approval bypass. Details inRELEASE_INVENTORY.json.localReleaseCandidate.stagedIntegrity.


## WP09.10 — Stage1 text-maintenance PASS (2026-12-29T13:47:33.587490+00:00)

Onlyexistingfurgo-ai-automationdeployed,currentv3/JWTtrue/bundle048a81742e915f7abba7f7c76ca540ca52ec6c50dc0860303ac27ce4b072e1d8. Oneprotectedcronjob6`furgo-ai-text-maintenance`everyminute dispatchesrecovery1min,FX08:00MYT,budget5min,financial00:30MYT,technical01:00MYT. All5firstcatch-upsuccess;scheduledminuteHTTP200and13:45budgetcycleverified;simultaneousrequestsduplicateprotected;FXeffectonce(v3,4.16761). Image/optionalestimatejobsremainoff. Existing10functionbundles/JWT,oldsecretdigests,5crons,financialsnapshots/201migrationhashes unchanged;2unknownprovidercostspending. Generation/admission/production/rolloutsremainoff;onlymaintenance/liveFXflagson. No newmigration/code/paidAIcall/Gitmutation/legalpublication. Fullproof`wp0910/TEXT_MAINTENANCE_ACCEPTANCE.json`andcurrentexistingWP096Areport. NoownerSQLrequired. Remainingcostcertificates,coordinatedfrontend/legalpublication/clientcachecheckandfinalactivationapproval. **ONEowneraction:**Approve a seven-day renewable validity window for the two already qualified cost certificates, subject to rechecking unchanged official rates/profile before renewal;no generation,acceptance or public activation. Elapsed868s;releasecandidatee2a93ba3ace260b11db93451610686125a7f77edpreserved. Allpreviousdeferrals retained.


## WP09.10 — certificate renewal pending owner execution (2026-12-30T00:24:56.198304+00:00)

Seven-daypolicyownerapproved;officialrates/reasoning/no-cache-no-toolsStandardprofileandhosted4modes/config2/pricing1stillmatch.CertificatesNOTrenewed:2fullguardedconnectorrequestsexpired;simplifiedretryrejectedforomittedfinancialassertionsandnotexecuted. Fulloriginalassertionsretainedin`wp0910/RENEW_QUALIFIED_TEXT_CERTIFICATES.sql`,DirectorUUIDprefilled;oneguardedmanualownertransactionrequired. Directorwebsiteinboxnoticecreated;noautoRenewbecauseexistingmaintenancelacksanauthoritativeOpenAIrate/profileverifier. Expiryfailclosed,publicgeneration/images/admissionoff;14attempts/USD.02unchanged;201hashes/runtime/realcaseevidence/releasecandidatee2a93ba3ace260b11db93451610686125a7f77edunchanged. No paidcall/tests/migration/Gitmutation/publication. **ONEowneraction:**In Furgo Dev SQL Editor execute the ENTIRE RENEW_QUALIFIED_TEXT_CERTIFICATES.sql and return certificate_renewal. This guarded manual prerequisite must complete before coordinated frontend/legal release. Currentcoordinatedfrontend/legalreleasecannotadvanceuntilrenewalresult. Fullresults`wp0910/COST_CERTIFICATE_RENEWAL.json`andWP096A;walltime31677s includeslongconfirmationwaits,notdevelopmenttime. Allapproveddeferralsretained.


## WP09.10 — owner-executed seven-day cost certificate renewal PASS (2026-12-30T00:33:15.872996+00:00)

Ownerreturnedfull`certificate_renewal`andallrequiredpostconditionsmatch. Auditv1verified`2026-12-30T00:31:14.949198Z`,bothcertificatesvalidthrough **2027-01-06T00:31:14.949198Z (08:31:14.949198MYT)**,exactly7days. LunaUSD.0008/TerraUSD.008boundsand4000input/800certificateoutputlimitsunchanged. `financial_preserved=true`;automaticrenewalfalse;Directorcompletionnotice1. Acceptedasevidenceoftheownerexecutingthefullfinancial-guardSQL;no rerun,connectorretry,providerrequestoradditionalrenewal.

Roundremainsdisabled/14attempts/USD.02;remaining86attempts/USD.48. Production/rollouts/imagejobsdisabled. AutomaticrenewalnotenabledbecauseexistingmaintenancelacksanauthoritativeOpenAIrate/profileverifier;existingexpiryfail-closedandDirectormanualrevalidationnotice retained. Historical2unknownprovidercostsremainpending,not fabricated or promoted toverified. No runtime/migration/financial/secret/publication/Gitmutationbyassistantinthisreceiptfinalization;201migrationchain,releasecandidatee2a93ba3ace260b11db93451610686125a7f77edandacceptedreal/UIevidencepreserved.

Thiscloses thecurrentcost-certificate renewal execution blocker. EarlierBLOCKED/expired status paragraphsarehistoricalattemptrecords;lateststatusis**HOSTED OWNER EXECUTION PASS**. Donotreplay`RENEW_QUALIFIED_TEXT_CERTIFICATES.sql`orresetanycounter. Further renewals requirefreshunchanged-rate/profileverification andauditedauthorizationunderapproved7daypolicy.

Remainingcoordinatedreleaseitems:choosepublication/effectivedateforPrivacy1.1/Terms1.1;preparematchingfrontendpublicationconfigurationandreviewedreleasecandidatewithapprovedbilingualai-text-v1;obtainexplicitGitHub/Cloudflare/publicationauthorization;publishcoherentlyandthensynchronizeregistrationmetadata/exactserviceconsentthroughapprovedmechanisms;focuseddeployedclient/cachecheck;separatefinalpublicAIadmission/rollout/executionapproval. Keepcurrentpolicies/registration1.0andunpublished1.1modules unchangeduntilcoordinatedpublication. Nevergrantconsentoncustomerbehalf.

**EXACTLY ONE nextowneraction:**Confirm30December2026 as the coordinated frontend/Privacy1.1/Terms1.1 publication and effective date. Date confirmation does not itself authorize a GitHub push,legal publication or public AI activation. Proposeddateis thecurrentMalaysia date,not anassertedpublication. No secondmanualsteporpush/publicationrequestisissuedinadvance. Afterdateconfirmation,theconcretereviewablepublicationconfiguration/candidatecanbepreparedwithoutpublishing.

Existingmanifest`wp0910/COST_CERTIFICATE_RENEWAL.json`updatedwithownerresult;roadmap/gateregister/releaseinventoryupdated. Receiptfinalization58s (00:32:17–00:33:15UTC);ownerexecutiondurationnotmeasuredorinvented. Exact6documentationfiles:`supabase/wp0910/COST_CERTIFICATE_RENEWAL.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`. Allapproveddeferralsretained.


## WP09.10 — long-term production pricing correction pending migration approval (2026-12-30T01:16:59.259334+00:00)

Ownerapproveddurableproductionpricingpolicy,not shared7dayacceptanceexpiry. ScopedinspectionconfirmedproductionSQLhelperusesthe2expiringacceptancecertificates,andexistingDirectorprice-saveRPC/formlackmandatoryofficialevidence.Currentfields/confirmation/immutablepricing/snapshotlockingarealreadyimplementedandreused. Oneadditivemigration201→202isindispensableforindependentproductionqualification/lifecycle andserver-enforcedevidence;noad-hocSQLoracceptancecertificateworkaround. Nothingimplementedbeforerequiredseparateapproval. Detailedminimumscope/focusedtestplan inexistingWP096AreportandCOST_CERTIFICATE_RENEWAL.json.productionPricingLifecycleDecision. **ONEowneraction:**Approve exactly one additive migration(201→202)and directly related existing Manage AI pricing-form/RPC changes and focused local acceptance for the production pricing lifecycle described here;stop before hosted SQL/deployment/publication/activation. Preserve14/USD.02/remaining86/USD.48,201hashes,e2a93ba releasecandidate,allUI/legal/realchat evidence;generation/images/publicrolloutoff. ExternalChatGPTmonitor remainsadvisory,no newmonitor/automation. Elapsed229s;no tests rerun/paidcalls/hostedmutation. Aftercorrectionprioritizefrontend/legalrelease/activation.


## WP09.10 — durable production pricing correction locally accepted (2026-12-30T01:54:02.847300+00:00)

Migration202 `20261230012223_wp0910_durable_production_pricing.sql` SHA-256 `d23d06ded8e09540bbd8dd8e43ffc610bdf0bab2f753116158db52541e79d299` prepared;201 previous hashes,release commit/customer UI/legal/real-chat evidence preserved. Existing Manage AI now requires evidenced confirmed Director updates,immutable versions and audited pricing/profile revocation. Production has no calendar expiry;superseded/revoked pricing cannot authorize new paid dispatch;historical settlement stays locked. Acceptance certificates/expiry/14attempts/USD.02/remaining86/USD.48 unchanged. Focused42SQL+4synthetic flows+2profile+5concurrency+17frontend checks PASS;no paid/hosted/Git/deployment/activation operation. NativePG16 focused fixture limitation and exact inventory/results in existing WP096A report and tests/wp202-pricing/results.json. No Edge redeployment required.

**ONE owner action:** In Furgo Dev (oefhrnzwyocslrtpgnia) SQL Editor, execute the complete Migration202 file once and return its pricing_lifecycle_installation result. Director UUID is prefilled. Stop on any error or false safety flag;do not enable generation or replay earlier migrations.

After postflight,prioritize coordinated approved frontend/legal release and separate activation approval. Public production,acceptance,images remain off;maintenance unchanged. All prior deferrals and2 unknown historical provider costs pending retained. Elapsed1949s. Earlier requests for migration approval/seven-day production renewal are superseded;bounded acceptance expiry remains.


## WP09.10 — Migration202 hosted owner verification PASS (2026-12-30T02:01:56.836007+00:00)

Owner returned the full `pricing_lifecycle_installation` result. All13 contracts match;role boundaries/RLS PASS;4 durable qualifications,0 revocations;production calendar expiry false. Production and both public rollouts remain disabled;images disabled. Acceptance remains disabled with14attempts/USD.02 authorized,86attempts/USD.48 remaining. Both bounded acceptance certificates retain exactJan6 expiry andUSD.0008/.008 bounds. Financial preservation is accepted from successful execution of the complete guarded transaction,not an independent new financial audit. SQL does not read the execution secret;no independent secret-read claim is made.

Migration202 is now **HOSTED OWNER-EXECUTED / VERIFIED PASS**. Do not replay it or previous SQL. Local202migration inventory and all201 previous hashes remain unchanged;no assistant hosted operation,provider call,deployment,Git mutation,legal publication or activation. Existing local tests and real-chat/UI evidence reused unchanged. Owner receipt is retained in existing `supabase/tests/wp202-pricing/results.json` and lifecycle entries;no duplicate report. Updated Manage AI frontend still needs the final review/package/release. No Edge redeployment required.

**Exactly ONE next owner action:** Confirm 30 December2026 as the coordinated frontend/Privacy1.1/Terms1.1 publication and effective date. Date confirmation alone does not authorize push,publication or public AI activation.

After date confirmation,prepare the concrete coordinated frontend/legal release candidate and registration synchronization for review;publication/push/activation each remain subject to existing owner authorization boundaries. No new tests or credential operations performed. Existing webhook credential exposure remains recorded without repeating its value or claiming remediation. All approved feature/recovery deferrals and2 unknown historical provider costs remain preserved.


## WP09.10 — final coordinated candidate ready (2026-12-30T02:35:17.657894+00:00)

30December2026MYT confirmed conditional on actual publication that date. Local1.1 metadata/cache candidate prepared;approved legal wording/customer UI/real acceptance and all202 hashes preserved. Hosted publication/AI activation not performed. Dedicated push webhook secret+trigger rotated and verified;old rejected,new accepted with skipped non-delivery probe,38othersecret digests and11bundle/JWT settings preserved. Private current recovery copy updated;original backup remains historical.12focused release/cache checks and rollback-only publication transaction+2guard denials PASS. No full suites/paidcalls/newmigration/push/commit.

Remote/localmain bc277065 remains ancestor of integration e2a93ba(0behind/14ahead);recorded original Main dirty files unchanged. Final 24-file allowlist in RELEASE_INVENTORY.json. Detailed sequence/limitations in existing WP096A report;prepared legal/registration SQL NOT AUTHORIZED to execute. Frontend→served verification→separately approved legal synchronization→separate AI activation;never backdate if30December missed. All prior deferrals and2unknown historical provider costs pending retained.

**ONE next owner action:** Approve the focused final local release-candidate commit from the finalized RELEASE_INVENTORY.json. This authorizes local staging/commit only;no push,merge,legal publication or public AI activation.


## WP09.10 — owner push and served frontend verification PASS (2026-12-30T03:23:02.632686+00:00)

Owner personally pushed reviewed commit `722d4ebd481babef677959a5cc9ece81542180a1` to GitHub main;remote independently matches that exact SHA. The reported credential-helper warning did not prevent the completed push. No assistant push/merge/commit or credential change in this receipt step.

Production `https://furgo.app/` now serves exact committed bytes for6focused files:legal metadata,service worker,Manage AI settings,and3approved AI/legal modules. Browser-read verification confirmed Privacy1.1/Terms1.1 in English andBahasaMelayu,30December2026/30Disember2026 effectiveness/update dates,AI sections/Energy restrictions and no draft-preview banner. Cache code is `furgo-pages-v4-ai-text-20261230`. This is actual served frontend/public Privacy/Terms publication on the confirmed date,not a claim that the still-pending hosted AI registry was published. No Cloudflare deployment ID was queried;served hashes andrendering are the evidence.

Focused read-only hosted state:registration Terms/Privacy remain1.0,required_terms_version NULL;bothAIrequired versions NULL,ai-text-v1publicdocuments0. Production/admission/rollouts/images remain disabled;round14/USD.02 unchanged. Existing execution=false secret digest verified without reading/exposing its value. No provider request,hosted mutation,new migration,paid test or repeated historical suite. Accepted202migration/UI/realchat/credential-remediation evidence preserved.

The publicfrontend/hosted-registration mismatch now needs prompt coordinated synchronization;new registration intentionally fails closed until versions match. The prepared transaction uses only already-approved legal drafts andsettings/audit mechanisms,grants no customer consent,preserveshistorical records/financials and leavesAIoff. It must execute on30December2026MYT;otherwise stop for a revised date. No replay ofMigration202or earlierSQL.

**Exactly ONE next owner action:** Approve the prepared hosted legal/registration synchronization transaction in Furgo Dev (oefhrnzwyocslrtpgnia),using HOSTED_COORDINATED_LEGAL_PUBLICATION.sql;no AI activation or paid calls. The transaction remains unexecuted pending this separate approval.

After separate approval and successful owner execution of that one guarded transaction,only final owner production admission/rollout/execution approval remains. Do not repeat paid acceptance simply to release. All approved deferrals and2unverified historical provider costs remain retained. Existing reports/register updated with this receipt;postcommit documentation is not staged/committed/pushed.


## WP09.10 — hosted legal/registration synchronization verified PASS (2026-12-30T03:30:00.883963+00:00)

With explicit owner authorization,executed the exact reviewed `wp0910/HOSTED_COORDINATED_LEGAL_PUBLICATION.sql` once on Furgo Dev/oefhrnzwyocslrtpgnia (SHA25604d78ce858f4343eb69d9b74be637fa7d44d3a53792cec49daf9e63fb435f079). Complete guarded transaction committed;no schema/migration execution,deployment or paid provider call. Publicfrontend was already verified at722d4eb.

Registration Privacy/Terms/internalpolicy versions now1.1,URLs pointto1.1,effective/update dates30December2026;policy_published=true,required_terms_version remainsNULL. Existing customers were not forced into a new global acceptance rule. New registration nowmatches deployed1.1frontend metadata. Both service consent documents are published asai-text-v1 with approved exactdisclosure MD5 9402f78d76215e06469b93bbf926fb7e and matchingrequired versions. One coordinated publication audit record. No customer consent granted.

Independent read-only postflight:all2existing consent events preserve exact MD5 e03241f5fcba5ed49795f54cdcb8686c;all2historical documents preserve98af0969c563385f42d9a5850d455328;corrections remain0. Financial preservation passed inside the reviewed transaction. Existing202migration hashes unchanged. Bothnewdocuments approved/requiredversionmatches=true,published30December2026MYT.

Execution=false digest verified without reading the secret value;production_enabled=false,bothrolloutsdisabled,acceptance=false,imagesdisabled. Lifetime14attempts/USD.02 unchanged;remaining86/USD.48. No history reset,no activation,no liveAIcall,no Git staging/commit/push. Maintenance and all approved deferrals untouched;2unknown historical provider costs staypending. Structured result/baseline/postflight recorded inexisting RELEASE_INVENTORY.json,LEGAL_PREPARATION.json andgate registry.

**STOPPED before final AI activation.** Separate final owner approval for AI production admission,public rollouts and execution. Stop here;no activation,acceptance dispatch,image activation or paid testing authorized by this synchronization.


## Furgo AI Stage1 production activation PASS (2026-12-30T03:37:30.077859+00:00)

Explicit owner-approved activation completed in Furgo Dev/oefhrnzwyocslrtpgnia at **30December2026,11:37:30MYT**. Existing execution flag istrue;existing audited production setter and both rollout RPCs atomically enabled normal production and `all` customer rollout. Pet Assistant/AI Nutritionist eachconfigurationv3,pricingv1;Instant(gpt-6-luna/none)andThink(gpt-6.1-terra/low)enabled. No additional migration,Edge code deployment,source change orGit staging/commit/merge/push. Only these existing deployment records updated to reflect launch.

Public Privacy/Terms1.1 and eachservice'sai-text-v1remainrequired. Read-only access check under the approved registered owned-pet customer found both modes available/eligible. Without fresh public ai-text-v1consent,can_generate/can_exchange/rewardclaimremainfalse asrequired;historicalsyntheticconsentdoesnot satisfypublicconsent. No customer consent granted byCodex. Existing100Energy manual per-service reward/interval rules,1Coin→100Energy,independentwallets andreservation/settlement/refund/recovery preserved. Existing Director emergency Stop RPC/authorization remains;accepted Stop andconcurrency tests reused,not repeated on liveproduction.

Activation transaction financial/consent snapshots matched. Initial postflight unchanged:3wallets/300Energy/1Coin/7executionentries/2consentevents. Existing202migrationhashes and722d4eb releasecommit/source/approvedUI/legalwording preserved. Durableproductionpricing qualifications4,no calendar-expiry reintroduced;existing production request/rate/cost/profile safeguards retained. Production budget behavior remainsAlertOnly(overallMYR10/day300/month,Pet6/180,Nutritionist4/120);no accidental acceptance cap applied to normal production.

Acceptance remainsdisabled14attempts/USD.02,remaining86/USD.48;no reset. Images remainoff inbothapplicationandSQLeligibility,capacity0,imagejobsdisabled. Standard/global explicit-no-breakpoint no-cache-write/no-tools profile unchanged;unexpectedusage/profile stillfailsclosed. All5approvedtextmaintenancejobshealthy/enabled;optionalestimates/imagejobsstilloff.

Both Edge endpoints ACTIVE/JWTtrue **v26** and unauthenticatedPOSTs rejected401 beforeproviderdispatch. All11functionbundles/JWTsettings unchanged;provider-managed numerical counters increased1 withtheexecution secret configuration (automationv5,etc.),not a code redeploy. Other38secretdigests unchanged. No credentials printed. No paid/provider requests initiated;initial productioncountattempts0/permits0. Fouractualservice/modeacceptance results and allfocusedfinancial/security/UI/pricing evidence reused.

**Stage1activationblockers:none identified.** Customers must giveexplicitconsent andmeetordinaryowned-pet/Energy eligibility;this isrequired access behavior,not a launchblocker. Allapprovedfeature/recoverydeferrals retained;2historicalprovider costs remainpendingwithout inventedreconciliation. Fullactualpostflight/function/customer-access evidence is recorded inexisting RELEASE_INVENTORY.json.stage1ProductionActivation,LEGAL_PREPARATION.json andgate registry. No further owner action required to complete activation.


## WP10 — identity and Director instructions: local PASS,hosted release pending

Canonical selected-pet identity fixes missing name/species and birthday/adoption age qualification. Shared mandatory safety remains authoritative;custom settings and retrieved knowledge cannot grant data/financial permissions. Three private RLS tables/ten restricted RPCs and immutable per-request versions are indispensable because existing prompt functionality had no draft/publication/history store. No historical migration or financial/activation record is modified. New Migration203: `20261230040603_wp10_ai_instructions_identity.sql`,SHA256`2d2c8e9037dfdc3117aa3566c5af012c2d039ef86a7b5f1b04c8269d01d4d26b`. All202historical hashes and accepted four-case provider evidence match. Original Main protected hashes match.

Independent Pet Assistant/Nutritionist identity/rules/data-access drafts;shared/service relevant knowledge CRUD with audit;mock Test,Publish and new-version rollback implemented. Runtime publication applies to subsequent requests without redeployment;in-flight versions remain pinned. Existing nine Manage AI tabs retained plus AI Instructions. Customer layout/Thinking/Stop/recovery preserved;only “Response complete.” success notices removed.

Focused local acceptance:49SQL+25application+10handler+7concurrency+12browser=103PASS,0fail,0provider calls. Complete migration installed in isolated PostgreSQL16.16 clone;hosted17 verification remains pending. No full suites/backups/provider acceptance repeated. Detailed exact file inventory/results in existing RELEASE_INVENTORY.json.wp10Instructions and tests/wp10/RESULTS.json. Measured retained implementation window at this record:1820seconds from 2026-12-30T04:06:03.275096+00:00;earlier investigation start not retained,so this is a lower bound rather than a fabricated total.

**Exactly one current owner action:**run the complete guarded Migration203 once in Furgo Dev/oefhrnzwyocslrtpgnia SQL Editor(actual Director UUID prefilled),return`wp10_installation`. Embedded ten fingerprints/role boundaries/RLS/seed heads/preservation must pass. Production remains on accepted Stage1 until this receipt;no hosted mutation,deployment,commit,push or paid call performed by WP10. Then release only two compatible AI bundles,prepare focused commit/owner push,and verify live served frontend/access. Keep live rollout and text maintenance as accepted;images/cache writes/acceptance disabled. All approved deferrals and pending historical provider costs retained.


## WP10 — Migration203 hosted verified;two AI functions deployed PASS (2026-12-30T06:57:15.754431+00:00)

Owner installation receipt accepted:all10contracts/role boundaries match,RLS=true,threev1/revision0heads,knowledge0,requestbindingtrigger1,oldcontextunchanged,live/financialpreservation=true. No replay or repeated migration validation. OnlytwoAIfunctions deployed individually asv27/JWTtrue. Bundles:Pet`b5e7ed6d2aaec6a794d7cc22f6856ded27c7d0e878c28af7f079018ef20e01cf`,Nutritionist`dbe2c64fd7bdab87fd59aeea83cc0af904aaaea268300e935ac696a992bdf313`. Fourteen downloaded entrypoint/shared sourcefiles match accepted local bytes. Nineunrelated functionbundles/JWT/settings/versions/status and39secretdigests unchanged. Executionremainedtrue;no new secret or activationchange.

Fourmissing/invalidJWTchecks401;twoCORSpreflights200. Focusedread-only hostedstatus retainsproduction=true,bothallrollouts/config3,publicai-text-v1required,fourdurablequalifications/no revocations,acceptance=false14attempts/USD.02,imagesoff,fivetextjobson. Aprivatefunction was correctlydenied totheread-onlyDBrole;usedtable-readstatuswithoutchangingpermissions. No authenticatedpaidWP10semanticbehavior claimed;103localchecks andacceptedfourcaserealproviderevidence reused. Providerdispatches/paidtests/hostedSQLmutationsbyCodex=0.

Detailedreceipt,versions/hashes,sourcepackaging,focusedchecks,timing andlimitations:tests/wp10/HOSTED_RELEASE.json. Deploymentphasewalltimeatthisrecord:8209seconds,includingownerresumeinterruption;activeexecutionnotcontinuouslymeasured. Localimplementationwindowpreviously1820secondsisretained.

Remainingboundary:focusedlocalreleasecommit,oneowner-operatedguardedGitPush,thenproductionfrontendverification. NoadditionalSQL,activation,paidtestorconsentpublicationrequired. KeepStage1liveandallapproveddeferrals/images/cachewrites/acceptancedisablementunchanged.


## WP10 — production release verification PASS (2026-12-30T07:34:46.970344+00:00)

Owner pushed `188cf11d10c506aef19d58a6b1555d9007ebd9b2` to Main;remote ref verified. Commit29files. Production exactbytechecks returned200for`js/furgo-ai-chat.js`,`js/pages/admin-ai.js`,`js/pages/admin-ai-instructions.js`,`service-worker.js`;cache`furgo-pages-v5-wp10-instructions`. Allthreeapproved legalmodulesalso200/unchangedhashes. Productionbrowserrendersloginwithnoobservedconsoleerrors;directAIInstructionsroutecorrectlyredirectssigned-outvisitorstologin. NormalwebclientretrievalpassedafterbarePythonUserAgent403;nohosting/securitysettingchange.

Migration203ownerreceiptandAIv27/JWTtruebackenddeploymentalreadyverified;reuse14packagedsourcechecks,nineunrelatedfunction/39secretdigestpreservation,103focusedlocalchecksandfourpreviousrealchatcases. NoadditionalSQL/deployment/activation/providerrequest/fullsuite. NormalStage1livecontrols/maintenance remainasaccepted;acceptance/images/cachewritesoff;allfinancial/consent/pricing/historyanddeferralsretained. NoauthenticatedDirectorwalkthroughornewpaidWP10identitysemanticgenerationclaimed. Nooutstandingdeploymentblockeridentified.

Fullpostpublicationevidenceinexistingtests/wp10/HOSTED_RELEASE.json,RELEASE_INVENTORY.json.wp10Instructions andgateregister. Finalreceiptupdatesarelocaldocumentationonly;noadditionalstage/commit/push. Originalreleasedcommitandall203migrationfilesremainunchanged. Activeexecutiontimewasnotcontinuouslymeasured;retainedimplementationwindow1820secondsanddeploymentwallwindowincludingresumeinterruptionremainrecordedwithoutmisstatingownerwaitingasactivework. **WP10complete;no furtherowneractionrequiredfordeployment.**


## WP11 — local acceptance complete; Migration204 owner boundary (2026-12-30T08:52:51.340807+00:00)

Single approved additive migration: `supabase/migrations/20261230075620_wp11_personalization_data_context.sql`; SHA-256 `efcaed559b137d136cfe2cf98308565a48483aa714510daa6133f4f5091015bd`. All203 historical migration hashes match; local total204. Installation remains inert and preserves existing live text controls, financial/consent history, request instruction versions and acceptance counters. No hosted SQL or provider calls have occurred in WP11.

Confirmed missing Instant fallback corrected for both services. Completed authorized dated data/aggregation, generic-versus-owned-pet Nutritionist context, optional confirmed per-pet preferences with revision/reset/deletion protection, validated existing-feature/Local Finder navigation and responsive chat refinements. Existing exact counting, Energy and provider safeguards reused unchanged. Food/water quantities remain unknown where sources record only intake counts; no fabricated unit conversion. Optional preferences require explicit confirmation and notice; legal/consent versions unchanged.

Focused local PASS:103application +52SQL +5concurrency +20browser =180checks; final isolated fresh install and nine contracts pass. PostgreSQL16local/17hosted caveat; no new paid semantic or authenticated production walkthrough claimed. Evidence/inventory: `supabase/tests/wp11/README.md`, `RESULTS.json`, `FILE_HASHES.json`, and existing release inventory `wp11Personalization`. Historical accepted real-provider cases and old QA remain preserved.

Only current owner action: execute complete Migration204 once in Furgo Dev and return `wp11_installation`; Director UUID prefilled. Stop on error. Compatible two-function deployment and frontend release follow only after receipt. All approved image/cache-write/Marketplace/automatic-expanded-memory/Account Deletion/Auth-secret-recovery deferrals remain open. Measured wall time since retained baseline: 55.7minutes, including waits; earlier investigation is not included in that lower-bound measurement.


### WP11 hosted backend verified — 2026-12-30T12:41:28.656134+00:00

Owner Migration204 receipt accepted:9contracts/roles match,private RLS/cascade/inert install and protected snapshots pass;production/all rollouts retained,acceptance disabled14/USD0.02,images disabled. No replay. Both AI functions deployed individually asv28/JWTtrue;all14packaged files per function match tested local source. All9unrelated function records preserved and39secret digests unchanged;7Supabase-managed timestamps changed only. Both unauthenticated POSTs401 and production CORS200. Read-only controls confirm published ai-text-v1,4durable qualifications/0revocations and existing5text maintenance schedules;image jobs off. No provider calls or hosted SQL mutations by Codex.

Frontend awaits focused local commit and one owner Git Push from parent188cf11;remote main still188cf11. No additional SQL or activation action required. Existing test/result/historical evidence retained. Exact44-file inventory and deployment evidence are in the existing release inventory and `supabase/tests/wp11/HOSTED_RELEASE.json`. Paid WP11 semantic and authenticated production UI tests are not claimed. Next boundary:owner Git Push,then served-byte/cache/access verification.


### Approved WP11 amendments — 2026-12-30T13:06:18.236466+00:00

Local/backend PASS;frontend publication pending. AI Instructions is second with existing content keys and Director enforcement retained;four AI notification routes corrected. Response Copy buttons and their own spacing/clipboard handler removed;native selection retained. A single canonical shared JavaScript language policy drives immutable server prompt language and local safety/identity/clarification/estimate replies,plus frontend personality/greeting/urgent prompts. Priority is current explicit request,current identifiable customer message,recent authorized customer conversation language,then English. English/Bahasa Melayu/Chinese and mixed messages supported. Unidentifiable server input uses at most3authorized history pages;lookup failure/no established language defaults English. Website,knowledge,profile,personality and editable rules are not language authorities. Established button labels remain unchanged.

Focused amendments only:57language/affected handler +17tab/notification +8offline browser =82PASS/0FAIL. Original180WP11 evidence and204migration hashes unchanged. Exact preflight payload/settlement tested with mock providers in both services/modes;no paid semantic test claimed. No SQL,new migration or paid request. Both functions finalized asv30/JWTtrue with15matching packaged sources each;9unrelated function records and39secret digests unchanged. Initialv29 packaging put the module outside Functions;CLI correctly refused extraction. Moved canonical module to existing_shared path with frontend re-export,then verified finalv30 safely. Existing text generation remains live;no admission,image,cache-write,financial,legal or maintenance control changes.

Evidence and exact inventory:`supabase/tests/wp11/AMENDMENTS.json`;original results remain historical,not overwritten. Measured wall time from first retained amendment artifact:12.5minutes,excluding initial inspection. Focused follow-up commit then ONE owner guarded Git Push from remote main188cf11 covers both local WP11 commits. After owner push,verify production assets/cache/access;no additional owner SQL or paid call required.
