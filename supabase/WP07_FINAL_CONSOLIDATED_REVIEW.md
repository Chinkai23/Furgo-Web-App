# WP07 — Independent Final Consolidated Review

**Current disposition: owner visual acceptance PASSED for both services; independent WP07 local commit explicitly APPROVED.** The exact inventory covers all accepted implementation and subsequent owner-requested corrections. Commit message: `Complete WP07 Furgo AI customer interfaces and approved UI UX`.

Credential/inventory checks cover all 558 paths. All 183 migration hashes are preserved, including the 181 unchanged WP06 committed migrations. Production image controls remain disabled; retained environments, reservations, original workspace and all WP08/WP09 gates remain protected. No additional product/backend changes or acceptance-suite reruns are part of this commit preparation.

The existing T-01 Nutritionist no-pet context limitation remains open and documented; local commit approval does not fix or silently close it. WP08 development requires separate authorization. Earlier pending-approval wording below records historical review checkpoints and is superseded by this explicit owner disposition.

## Historical review and correction record

**Verdict: local implementation and focused visual QA PASS; renewed owner visual acceptance and final commit approval remain pending.** Accepted WP07.1/R, WP07.2 and WP07.3 evidence stands. R-01 stays closed: the exact owner-approved guidance is now inside the Add Images popup requested in the subsequent visual corrections. No processing, token accounting, financial or backend behavior changed. The owner subsequently rejected visual acceptance; the requested shared UI corrections and latest screenshots are recorded in [the current approved-reference restoration report](WP07_APPROVED_DESIGN_RESTORATION.md).

The exact proposed inventory is ready for owner visual acceptance and final local commit approval. Neither approval is assumed; nothing is staged or committed. WP08 has not begun. The original independent review found no new local blocking financial, ownership, privacy-isolation or duplicate-execution defect within its accepted scope; its dependencies remain unchanged.

Branch: `codex/furgo-ai-integration`. Unchanged HEAD/WP06 starting commit: `73762b95d179171987c38561c3742a4e9a469302`, “Complete WP06 Furgo AI image processing, secure storage and multimodal integration.”

## Evidence and requirements checklist

The explicit WP07 task requirements, the accepted phase reports and the inherited [WP06 gate register](WP06_FINAL_GATE_REGISTER.md) are the review basis. The owner subsequently supplied authoritative screenshots A/B/C and exact model descriptions. The latest shared UI restoration follows those references; owner visual sign-off remains pending. Earlier review evidence remains accepted within its original scope.

| Requirement | Independent disposition | Supporting evidence |
| --- | --- | --- |
| Independent Pet Assistant / Nutritionist pages and Energy wallets | Complete locally. Exact decimal server accounting, whole-number downward display; no cross-wallet exchange or transfers. | WP07.1R contracts and financial records; WP07.2/3 reconciliation. |
| Welcome and daily rewards | Complete. One manual service/day claim; welcome is the same daily claim, not an extra reward. Server Malaysian day/version boundary, duplicate protection and refreshed eligibility; redeemed opportunity hidden. | WP07.1R SQL/connected groups; WP07.3 fresh never-consented customer flow. |
| Versioned consent / withdrawal | Complete locally. Unchecked consent, existing legal links, independent service consent, withdrawal blocks generation/rewards/exchange; owner history/view/delete and balances preserved. | WP07.1R consent/ACL tests; WP07.3 immediate stale-control fix and Chrome/WebKit regressions. |
| Add Energy | Complete under latest owner reference B: inline minus / Add Energy / plus, initial 1 Coin, authoritative Coin bounds, 100 Energy/Coin, explicit atomic submission; terminal/recovery result retained. | Latest Chrome/WebKit connected inline exchange and lost-response/replay checks; existing financial contracts unchanged. |
| Durable Coin exchange recovery | Complete locally. Stored immutable identity/amount, authoritative ledger result, current balance separately, same-operation explicit retry and terminal acknowledgement. No fresh exchange on ambiguity. | WP07.1R SQL + actual lost-response/relogin/device checks; atomic existing financial functions reused. |
| Instant / Think and independent defaults | Complete locally. Safe server display names/availability, version-checked durable per-service default; unavailable choice retained without a pricing substitution. | WP07.1R contracts, final preference check and WP07.3 relogin workflow. |
| AI Settings popup | Complete locally. No route departure; consent/default/history controls, accessible heading, modal scrolling and explicit focus restoration. | WP07.3 Chrome/WebKit final Settings evidence; clean-tree owner preview. |
| Approved layout/assets / Copy-only | Complete against accepted local design. Existing orange/green cards, pet/character response imagery, multilingual formatting, Copy only. Registry/navigation and lifecycle controls are separate. Owner visual acceptance remains pending. | Accepted WP07.2/3 screenshots plus fresh clean-tree captures. |
| Streaming | SSE lifecycle/metadata/text/state transport complete. Text remains safety-buffered before disclosure, not unrestricted token-by-token streaming. This accepted safety boundary was not removed. | Actual handler/engine/safety source; WP07.2/3 mock SSE runs. |
| Stop / request recovery | Complete fail-closed UI locally; operational automatic recovery is deferred. Both retained unknown reservations stay held. Customer status and wallet recover from authoritative reads without redispatch. | Hold analysis below; WP07.3 read-only polling/wallet regressions and disposable recovery. |
| Continue Response | Complete locally. Durable pause/limit discovery across refresh/device, explicit child, immutable original pet/mode, current price snapshot and fresh image authorization. Duplicate children protected. | WP07.2 text and fresh-image continuation; WP07.3 duplicate-click integration. |
| Private history / pagination / Clear Chat | Complete locally. Per-pet assistant and customer-wide Nutritionist canonical history, 20-message cursors/order/scroll; confirmation, generation fences and no stale resurrection. | Accepted history/clear/session tests; WP07.3 Chrome/WebKit 20+16 paging. |
| Nutritionist conversational pet selection | Complete locally. Owned pet clarification/switch within conversation; no permanent switcher; earlier context immutable. | Connected WP07.2/3 pet and isolation assertions. |
| Images: preparation / preview / removal / history | Complete for the authorized local mock scope. Up to three JPEG/PNG, 10 MiB each, real WASM ≤1280 pixels, progress/failure/removal, fresh IDs, signed historical view/delete. Original MiB and processed dimension bound are shown; exact processed-byte metrics are not projected. Production dispatch remains gated/QA-only as below. | WP07.2 actual three-image/private Storage flow; WP07.3 real image + WebKit retrieval; closed writer/receipt/cleanup records. |
| Pre-generation counting/rejection guidance | **Complete after R-01 correction.** Exact owner-approved pre-generation counting/limit-rejection guidance appears within the existing image help area on both services. Free preparation/preview text and unavailable state are preserved. | `js/furgo-ai-chat.js:51`; inherited gate 07-02. |
| Smart Action Links / safety | Complete for local contract scope. Server registry reconstruction and click-time ownership, static free clinic action, no arbitrary model links/mutations, free local emergency replies and medical filtering. Actual vision/semantic safety remains WP09. | Accepted action/emergency/unsafe-output/isolation groups and source review. |
| Responsive / mobile usability | Complete representative browser scope: Chrome/WebKit 390/768/1440, short viewport, five-line input, safe-area CSS, scroll, popups/focus, reduced motion. Physical keyboard/notch/device qualification is not claimed. | WP07.3 14 browser groups; fresh 390/1440 clean-tree checks. |
| Reference Energy estimates | Explicitly deferred to WP08; honest unavailable state and exact approved disclaimer preserved. No fabricated estimates. | Customer projection reason `wp08_historical_reference_required`; accepted Add Energy screenshots. |

Accepted totals are not newly rerun suites: WP07.1R's 38 named SQL assertions/15 denial checks, 13 reused UI groups and 12 connected groups; WP07.2's 13 browser groups/14 named SQL checks; WP07.3's nine Chrome groups, five WebKit groups, 12 Portal route checks and disposable recovery cases. Scope-specific claims remain in their original reports; these counts are not one exhaustive combined security certification.

## R-01 — closed by owner-approved wording correction

The final review identified that simplified wording omitted the explicit explanation required by inherited gate 07-02. The owner approved this exact replacement:

> Images are checked and counted before generating a response. If a request exceeds the allowed limits, it may be rejected before an AI response is generated.

The initial wording-only correction replaced the prior help sentence. Under the subsequent owner visual correction instruction, the full approved wording and upload limits now live in the shared Add Images popup opened by the composer plus icon. Existing free preparation/preview wording remains. No legal or backend behavior changed; unavailable uploads stay disabled.

Focused verification covers both pages at 390 and 1440 pixels, exact wording in the existing paragraph, no horizontal overflow/composer overlap, and both production-unavailable presentations with uploads disabled. No uploads, generation, claims, exchange, model preference saves or recovery operations are part of these checks. Syntax and diff checks also pass. Accepted suites were not rerun. [Focused R-01 evidence](tests/wp07-r01-evidence/guidance-results.json)

Owner visual acceptance and final commit approval remain pending. This section supersedes the original conditional R-01 disposition; the original review and phase evidence remain preserved.

## Financial/security review and both retained reservations

| Retained environment | Request | State | Reserved Energy | Trusted usage / terminal entry |
| --- | --- | --- | ---: | --- |
| WP07.2 | `bdcb36c0-5a77-454c-91e4-e6244e7cfe69` | unknown, Stop recorded | 33.06318750 | usage null; no terminal entry |
| WP07.3 | `5b29dc1d-8d16-410b-9f7f-32705d3f1839` | unknown, Stop recorded | 26.70806250 | usage null; no terminal entry |

These are **expected fail-closed test outcomes under the existing Stop/disclosure fence**, not evidence that duplicate settlement occurred or that a customer refund/recovery RPC failed. The engine's disclosure check includes the stop fence; rejection while processing buffered output can take the catch/`markUnknown` path before trusted terminal capture. It does not invent usage, deduct a second charge, infer provider completion or redispatch. No scheduler is installed; the accepted tests deliberately excluded both retained rows from their scoped recovery workers.

That distinction is essential: the financial primitives work, while general automatic operational recovery remains incomplete by the approved WP08/WP09 assignment. Neither hold proves production cancellation/usage recovery is solved. Reliable terminal usage propagation for real cancellation must be verified, not inferred from a stopped browser/worker.

Independent read-only recomputation of the retained private snapshots confirmed wallet conservation, unique terminal entries, both exact holds, Stop markers, null usage and absence of terminal settlement entries. No retained database/container was started, aged or written. [Sanitized hold review](tests/wp07-review-evidence/retained-reservations.json)

Existing contracts reviewed:

- `furgo_ai_capture_response` validates current generation/authorization and records verified usage through the privileged capture path. Captured/settled replay is controlled; no client capture grant exists.
- `furgo_ai_settle_execution` locks the execution, accepts captured state, calculates from immutable prices/FX, caps customer charge to the reservation, refunds only the remainder and writes one unique entry. Terminal replay returns without another entry. Actual provider overage cost is separate from the customer cap.
- `furgo_ai_release_stale` is privileged, locks the same execution and only permits dispatched/unknown state older than the existing five-minute boundary. It creates a zero-charge terminal release once. It is not a Storage writer-closure contract.
- `furgo_ai_recovery_candidates` is service-only and bounded to 100; `recoverExecutions` invokes existing settle/release operations and never a provider. The module explicitly installs no scheduler.
- Accepted WP07.3 disposable fixtures prove trusted mock usage settlement, early release refusal, approved stale release, duplicate worker/release safety, denied customer settlement/refund and authoritative UI/wallet updates. These are separate fixtures, not forced reconciliation of either retained hold.

No new local blocking financial, authorization, privacy-isolation or duplicate-execution defect was found within the accepted local scope. R-01 is now closed by the exact approved wording correction. Existing stateless JWT and hosted/privacy/provider limitations are still open gates; this statement does not certify production readiness.

Financial/Storage evidence remains unchanged: WP07.2 reconciles 143.92125000 charged Energy plus its held reservation and eight closed/cleaned writers; WP07.3 reconciles 70.59375000 charged Energy, three terminal policy releases, its held reservation and one closed/cleaned writer. Both final Storage records show zero remaining objects/reserved bytes and zero discrepancy. The two databases are independent test scopes and are not combined into a real customer wallet.

## Migration, branch, inventory and clean-tree review

- HEAD is the expected WP06 commit, not an intervening WP07 commit. Nothing is staged.
- All **181 committed migrations match HEAD byte-for-byte**. The WP07.1R and WP07.2 additions make **183**, and every current migration hash is preserved.
- `20261221090000_furgo_ai_customer_interface.sql` adds private preference/exchange-intent envelopes and narrow authenticated projections. It delegates to existing reward/exchange accounting; it does not replace the ledger.
- `20261221093000_furgo_ai_chat_interface.sql` adds owner-scoped discovery and service-only metadata persistence and preserves history ownership/generation fences. Discovery is correctly volatile because authorization uses locks.
- Fresh clean-tree installation applies all 183 in filename order. The effective catalog confirms seven new customer RPC grants exclude anonymous access; metadata writing is service-only; both new private tables have RLS and no direct customer/service SELECT grant. Both SQL image controls remain false.
- Existing inherited duplicate filename version prefixes `0027` and `0035`, real hosted migration history and main customer-document compatibility remain WP09 **09-06**. Local filename-ordered batch success is not hosted CLI history approval. No migration was renamed or rewritten.

The proposed production/contracts inventory is exactly **11 files**:

1. `js/furgo-ai-client.js`
2. `js/furgo-ai-interface.js`
3. `js/furgo-ai-chat.js`
4. `js/pages/pet-assistant.js`
5. `js/pages/ai-nutritionist.js`
6. `styles.css`
7. `supabase/functions/_shared/furgo-ai-actions.ts`
8. `supabase/functions/_shared/furgo-ai-handler.ts`
9. `supabase/functions/furgo-ai-image/index.ts`
10. `supabase/migrations/20261221090000_furgo_ai_customer_interface.sql`
11. `supabase/migrations/20261221093000_furgo_ai_chat_interface.sql`

Accepted phase reports, privacy-safe synthetic QA sources/fixtures/evidence and new review artifacts are individually listed, with final hashes, in [the exact proposed inventory](WP07_FINAL_COMMIT_INVENTORY.json). [Plain path list](WP07_FINAL_COMMIT_PATHS.txt). These are proposals, not staged files. Credentials, raw private snapshots/paths, temporary environments, dependency/browser caches, `.temp` data and unrelated changes are excluded. A literal JWT/provider-key/private-key/password-URL scan found no credentials in the proposed text files. This is not a claim that arbitrary private test state may be committed.

Clean-checkout method: read-only `git archive HEAD` plus proposed paths into a disposable `/tmp` tree, without `.git` or dependency-cache copies. The committed tooling manifests installed offline outside the tree (SDK 2.120.1, TypeScript 6.0.3). Strict production/QA TypeScript, all six vendored WASM integrity files, 33 direct relative imports, actual customer browser rendering/popups/local preview/unchecked consent and the fresh effective catalog pass. The new review fixture had **zero financial ledger rows, executions and image writers**. Accepted exhaustive suites were not repeated. [Clean-tree verification](tests/wp07-review-evidence/clean-checkout.json)

## Exact carry-forward boundaries

**WP08, after owner authorization:**

- Approved privacy-safe historical reference dataset/methodology and customer estimate projection per service/mode, compatible with immutable pricing/FX. Preserve exactly: “Energy estimates are for reference only. Actual usage may vary depending on the conversation.”
- Explicitly scheduled, bounded privileged recovery using durable reliable usage/candidate state, retries/backoff, duplicate workers, crash/late-receipt cases, age/backlog monitoring and alerts. Apply the existing terminal policy only where permitted; do not rewrite either retained record under this review. After a final policy release, late provider bills require approved reconciliation; no automatic redispatch, re-reservation or retroactive customer charge is introduced.
- Existing **08-01..08-04** Storage capacity/cleanup/writer monitoring, discrepancy and uncertain-age/backlog projection, privacy-safe alerts/operator escalation, read-only bounded scans, separately authorized cleanup/expiry scheduling and exhausted-quarantine policy. Energy stale release cannot settle an uncertain Storage writer. No object-absence/timeout/age-based closure, physical-headroom assertion or automatic limit increase.

**WP09 — all existing gates 09-01..09-15 remain open:** hosted writer closure; gateway retries/redirects; verifier/HMAC deployment; accounting scale; account deletion/immutable retention; main migrations/customer-document compatibility; full C/configuration and rollout review; physical accounting; actual multimodal counting; real image billing; real vision/prompt-injection safety; least-privilege private input and production dispatch; CPU/memory/worker reuse; JWT lifecycle/revocation; vendored delegate redistribution obligations. See the unchanged WP06 gate register for exact acceptance criteria.

Production preparation remains fail-closed and the production handler still rejects image attachment payloads; image-aware dispatch is exercised only through the accepted isolated QA composition. **Enabling flags alone is not a production implementation or approval.** Real provider input/count/generation wiring and cancellation/usage/billing recovery must satisfy 09-09..09-14 first. Both application `imageCapability(...).eligible` and SQL `image_accounting_eligible(...)` remain false. No provider configuration or rollout was activated.

## Owner visuals and preservation

[Concise local preview and screenshot index](WP07_OWNER_VISUAL_PREVIEW.md). A separately named isolated mock fixture is running for owner visual acceptance; no protected environment was started. The owner sign-in form uses generated synthetic credentials stored only in a mode-600 temporary file. There is no live provider transport. Physical mobile-device and hosted-origin qualification remains unclaimed.

At review start there were **140 retained environments**, including all 133 required by the instruction and the seven accepted WP07.3 environments. All their states/mounts remain unchanged. All accepted phase evidence, 183 migration hashes, quarantine evidence, both unresolved holds and the original main workspace are preserved. The original R-01 correction and subsequent owner-authorized shared UI restorations are documented in their separate reports; the preview utility also now waits for database readiness before starting dependent QA services. A fresh isolated visual-preview instance runs at port 18775 for owner inspection. The former disposable preview is stopped with its additional visual-test Stop hold retained; all 140 protected environments remain unchanged. Stop commands are in the preview instructions. [Original review preservation](WP07_FINAL_PRESERVATION.json) · [R-01 preservation](tests/wp07-r01-evidence/preservation.json)

**Await owner visual acceptance and final approval of the exact commit inventory. R-01 is closed.** No staging, commit, merge, push, hosted/paid/provider operation or WP08 work was performed. The latest owner-authorized changes affect only the three shared frontend files listed in the current restoration report. All backend/migration/evidence preservation remains verified. Stop after these corrections and await owner approval.

Current visual correction: **PASS locally in Chrome/WebKit for both services**, with exact approved descriptions and reference A/B/C structures. [Current result, reconciliation, screenshots and exact changed files](WP07_APPROVED_DESIGN_RESTORATION.md). The active port-18775 mock fixture stays running; all 154 container states/starts/mounts and all 183 migration hashes match this correction’s baseline.


## Latest targeted owner correction disposition

[Final targeted UI report](WP07_FINAL_TARGETED_UI_REPORT.md): both services PASS the focused Chrome/WebKit UI checks at 320/390/768/1440px. The model popover is charcoal, Enter and IME use the same validated submit path, bubbles use contrast-qualified service colors, the bottom disclaimer fits one line, and local help is free/independent with actual Pet Clinic route navigation. Energy Card, AI Settings and all backend contracts remain unchanged.

**T-01 remains open outside this UI-only authorization:** a general Nutritionist request without a selected conversational pet omits the required `p_pet` context RPC argument. Read-only evidence confirms the existing invocation mismatch; no execution, reservation or charge was created in the two diagnostic cases. Existing selected-pet workflows pass. This finding requires separate owner disposition before an unconditional overall WP07 readiness/commit claim. Prior accepted evidence is retained, and no backend fix or automatic WP08 assignment is made.

Renewed visual acceptance, T-01 disposition and final exact-inventory approval remain outstanding. No staging or commit.


[Pet-selection layout correction](WP07_NUTRITIONIST_PET_LAYOUT_REPORT.md): Chrome/WebKit PASS; normal reply width, choices below AI replies, one current pet action, preserved context/history and zero financial changes. Owner visual acceptance and existing T-01 disposition remain pending.
