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
**CONDITIONAL · critical**. Original source: [WP06A4R_PET_DEPENDENCIES.md](WP06A4R_PET_DEPENDENCIES.md).

Reconcile complete main graph, 0139→0142→0143→0145, versioned writers and duplicate 0027/0035 prefixes against hosted history. WP09.3 inspection: 164 byte-identical shared migration names plus 25 integration-only and 25 original-main-only files; all 189 integration hashes preserved. Original-main-only files are untracked; hosted inventory remains unknown. Do not replay whole chain.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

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
**BLOCKED · critical** | Source/evidence: [WP06_FINAL_GATE_REGISTER.md](WP06_FINAL_GATE_REGISTER.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': True, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Inventory DB/Auth, independent Storage, functions/config, production Git; take protected backups and rehearse restore. Evidence: Verified checksums, isolated restore, customer/pet/order/booking/Coin/wallet and object reconciliation. Dependencies: see roadmap sequence. Qualification: hosted+owner. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

## D-02 — Shared frontend and service worker integration
**CONDITIONAL · high**. Original source: [WP07_FINAL_CONSOLIDATED_REVIEW.md](WP07_FINAL_CONSOLIDATED_REVIEW.md).

Review main shared-file changes and UI01, cache-version strategy and stale-client compatibility. WP09.3 read-only committed merge preview: app.js overlaps but auto-merges with zero text conflict markers. Main untracked Icon-36 differs from approved UI01; preserve both versions for owner selection and retain approved Pet Chat asset. CSS and service worker have no two-sided committed conflict; stale-client/cache integration still needs focused verification.

Current evidence: [WP09.3 integration preparation](WP093_INTEGRATION_PREPARATION_REPORT.md). Original acceptance remains reusable within its recorded scope; no new tests or gate closure are claimed. Remaining structured fields are in the JSON register.

## D-03 — Infrastructure secrets rollout and alerting
**BLOCKED · critical** | Source/evidence: [WP084_AUTOMATION_REPORT.md](WP084_AUTOMATION_REPORT.md) | Components: both
Text: blocks activation pending resolution; image: blocks activation pending resolution. Financial/privacy: Financial, privacy or operational consequences require assessment in acceptance.
Block flags: {'deployment': True, 'text_activation': True, 'image_activation': True, 'optional_feature_only': False}. Resolution: Configure company Project, independent credentials, Edge secrets, FX, private bucket, scheduler, alert delivery and emergency controls. Evidence: Secret inventory without values, rotation drill, role denial and independent service disable tests. Dependencies: see roadmap sequence. Qualification: hosted+owner. Owner: Required for hosted, paid, policy, release and any separately scoped implementation; see roadmap. Effort: 3–6d.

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

## WP09.6E — Stage 1 standard text-only preparation

Focused local acceptance PASS:42 application tests and46 SQL assertions. Exact models/modes retained;provider pins Standard and explicit caching without breakpoints,rejecting unexpected profile/cache/usage before disclosure or settlement. Conditional no-cache USD ceilings:Instant0.0006,Think0.008;existing SQL Instant certificate minimum remains conservatively0.0008. These are not real-provider/token-bound qualification. Real certificate/admission remains unavailable/disabled. No new SQL;all196 migration hashes preserved;25 hosted SQL steps reused. Both text functions require separately approved disabled redeployment,not performed here.

Stage2 cache-write parsing/tracking,versioned pricing,reservation/settlement,reconciliation and separately approved additive migration/acceptance are DEFERRED,not passed. All Stage3 image and Account Deletion/Auth-recovery deferrals remain. UI,financial rules,safety/consent/authorization and image implementation unchanged. Owner Furgo/Furgo AI billing/key handoff remains pending;profile/token/all-cost certification and controlled hosted/provider/legal qualification remain Stage1 blockers. See [focused acceptance and exact inventory](tests/wp096e/acceptance.json);the existing WP096A report contains detailed disposition. Stop pending owner approval;no hosted mutation,live API,push or activation.
