# WP08.5 — Director Management UI/UX and Integrated Acceptance

**Local functional, authorization and responsive acceptance PASS. Owner visual acceptance is pending, and native confirmation-dialog screenshots remain an explicit evidence gap.** No hosted readiness is claimed. Stop at WP08.5; no WP08 Final Review, staging/commit or WP09 work.

Worktree `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`, branch `codex/furgo-ai-integration`, HEAD unchanged at `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. No hosted operations, live provider/external FX requests, paid services, dependency/browser installations, merges or pushes.

## Baseline and design

The [requirements checklist](WP085_REQUIREMENTS_CHECKLIST.md) was created before product edits after reviewing the owner’s WP08 requests/clarifications, six WP08 implementation/connected reports and their evidence, WP07 restoration/captures and the WP06 production gate register. No separate approved Manage AI visual mockup was found. Existing accepted Admin Portal/WP08 layouts, wording and screenshots remain the design baseline. Original WP07 A/B/C source images are unavailable here; accepted final Chrome/WebKit captures are retained. No replacement design was invented.

Exactly nine approved tabs remain. All product corrections are scoped UI changes; no database, execution, pricing, reward, consent, ledger or financial architecture change. No migration added or edited. Customer cards, chat, composer and popups retain their accepted layouts; one estimate paragraph now follows its selected default capability correctly.

## Individual tab results

| Tab | Actual connected acceptance |
| --- | --- |
| Financial Dashboard | PASS: Director login through Admin Home/Advanced Management; exact overall/service projections, cost/charge/held separation, unused Coins and potential-cost assumptions. |
| Dynamic Model Settings | PASS: both services save independently, confirmation cancellation preserves versions, local model registration remains mock-only, selecting a replacement disables availability, enabling an unvalidated replacement is rejected. Fixed token budgets remain read-only under accepted contracts. |
| Rewards Management | PASS: all three reward forms; quantities and independent 1–7 MYT calendar-day intervals, next-day effect and immutable existing claim boundaries. Welcome remains one ordinary successful claim, never an extra issuance. |
| Manual FX Update | PASS: malformed input rejected, confirmation cancellation/save, effective manual source and actual 08:00-MYT job status. Accepted WP08.4 failure/last-rate/next-automatic replacement contracts are reused; no external FX call. |
| Budget Management | PASS: three independent daily/monthly budgets, confirmation/cancel/audit, always Alert Only; pending writes disable resubmission and restore focus on completion. |
| Budget Notifications | PASS:18 threshold events,36 deliveries to two synthetic Directors, no duplicate reevaluation, actual inbox/read state and scheduled budget job status. No new delivery service. |
| Statements | PASS: four categories, MYT filters, bounded paging and unresolved-hold filtering; representative CSV Coins/Rewards, XLSX Energy and PDF API downloads independently parsed against exact connected snapshots. Unchanged twelve-export/injection/limit matrix reused from WP08.3. |
| Privacy Management | PASS: independent v1 status/statistics and opaque record review; unpublished draft saved, unapproved activation denied. No Director customer-consent grant or legal-approval capability introduced. Accepted major/correction/withdrawal contracts reused. |
| Emergency Stop | PASS: each service independently transitions Disabled → Internal Testing → All Eligible Customers under confirmation/audit; other service unchanged. Existing holds/executions and deployment/image gates preserved. Recovery/job/logical Storage monitoring remains in this section, without a tenth tab. |

Eleven representative management workflows passed through actual local Auth/PostgREST/PostgreSQL and the full Admin Portal. [Workflow results](tests/wp085/workflow-results.json), [export comparison](tests/wp085/export-validation.json), [owner preview and all-tab screenshots](WP085_OWNER_VISUAL_PREVIEW.md).

## Confirmed UI corrections and before/after evidence

| Confirmed defect | Correction and representative evidence |
| --- | --- |
| Active tab outside mobile strip | Center active link for every destination. [Before](tests/wp085/before-tab-8-390.png) / [After](tests/wp085/chrome-tab-8-390.png). |
| Bare FX/privacy/rollout fields did not use portal controls | Scoped direct-label/control styles reuse the existing portal sizes, typography and colors. [Before](tests/wp085/before-tab-7-390.png) / [After](tests/wp085/chrome-tab-7-390.png). |
| FX/notifications still described WP08.4 as unavailable/future | Display real read-only FX/budget job status in their existing tabs; retain full recovery/Storage status in Emergency Stop. [Before FX](tests/wp085/before-tab-3-390.png) / [After FX](tests/wp085/chrome-tab-3-390.png). |
| Non-financial tab error named Financial Dashboard | Use the active tab’s error heading and working Retry control. [Before](tests/wp085/before-wrong-error-heading.png) / [After, another settings destination](tests/wp085/chrome-error-mobile.png). |
| Control forms remained resubmittable while saving | Fence pending writes, disable existing buttons and focus completion status. Actual rapid form resubmission produces one save. [Before](tests/wp085/before-saving-controls-enabled.png) / [After](tests/wp085/chrome-saving-disabled-mobile.png). |
| Settings success lost keyboard focus | Focus the existing saved-status message after rerender. [Before](tests/wp085/before-settings-save-focus.png) / [After](tests/wp085/chrome-settings-success-focus.png). |
| Settings loading text named the financial dashboard | Name the active tab and set busy state. [Before](tests/wp085/before-loading-label.png) / [After](tests/wp085/chrome-loading-mobile.png). |
| Table scroll areas were not keyboard-focusable; WebKit Right did not move the focused region | Labeled regions, visible focus and scoped Left/Right handling. [Before](tests/wp085/before-webkit-arrow-scroll.png) / [After](tests/wp085/webkit-table-keyboard-focus.png). |
| Settings estimate followed composer mode instead of selected default | Update only the existing estimate paragraph on capability changes. Synthetic fixture asserts Instant 12 and Think 34 independently. [Before, Instant incorrectly showing 34](tests/wp085/before-customer-estimate-selection.png) / [After, selected Think correctly showing 34](tests/wp085/chrome-pet_assistant-synthetic-estimate-settings.png). |

Before/after screenshots are actual captures; some demonstrate the shared correction on different tab/mode destinations, as labeled. No image was reconstructed. Browser tests covered navigation, cards, financial values, fields, dropdowns, buttons, confirmations/cancellation, filters/paging, loading/empty/success/error, long financial values, internal scrolling, focus and keyboard interaction. Chrome and cached WebKit each passed nine tabs at 390/768/1440 px:54 layouts, with no document overflow or page exceptions. Targeted follow-up tests verified the corrected loading/focus/keyboard states; unaffected full suites were not repeated. Safari’s native Option+Tab link navigation preserves the user’s OS preference. This is viewport/keyboard acceptance, not physical-device or screen-reader certification.

**Native dialog capture gap:** actual native confirmations and cancellation were verified and transcribed, but screenshot capture failed through the native tool. The temporary headed browser exited; no unsaved 4.62 FX change committed. This required screenshot evidence remains unavailable and must be inspected in the live preview or captured during owner visual review. [Capture limitation](tests/wp085/native-confirmation-capture.json), [actual transcripts](tests/wp085/confirmation-transcripts.md).

## Authorization and financial protection

Customer, Manager, Executive, Marketplace Store and Driver, plus anonymous, are denied the page/direct route/refresh and 26 cases each across 19 privileged RPC names: reads, model/reward/FX/budget/privacy/rollout writes, all four statement query/export categories and maintenance calls. All return 42501 with no payload. Director financial authority does not grant private history/image access. A forged browser-only Director role cannot obtain settings. Four actual Director 200 responses (dashboard, settings, controls and statement) were deliberately delayed until after switching to Customer; none render or persist privileged financial payloads. [Security results](tests/wp085/security-results.json).

No wallet/ledger adjustment, forced release, duplicate generation, customer-consent grant or legal approval UI was added. Unvalidated model mock results leave production/image flags false. Existing production handler/receipt/settlement/privacy and JWT limitations are reused as accepted gates; this local pass does not strengthen their production claim.

## Synthetic financial and customer reconciliation

Before customer smoke tests: available Energy 2347.8275, held 33.2625, recorded unverified MYR 0.001839, settled charges 18.91 and Coins 37. All statement export snapshots were captured at that point.

The new Auth customer explicitly grants each service consent and receives one 100-Energy welcome/ordinary reward per service. One actual 1-Coin check-in then funds one 100-Energy Pet Assistant inline exchange. Customer final balances: Pet Assistant 200, Nutritionist 100, Coins 0. Final aggregate available Energy 2647.8275, held 33.2625, Coins 37; six financial entries and four Energy reward claims. Recorded MYR and 18.91 settled charges remain unchanged. Five provider executions remain five: no new provider dispatch. The original unknown 12-Energy execution is byte-for-byte unchanged; the new dispatched 21.2625 hold remains unresolved. [Final reconciliation](tests/wp085/final-reconciliation.json).

Logical Storage remains 500 reserved bytes:230 unresolved/quarantined and 270 active,100 released once,0 discrepancy. Retained text survives expiry. Monitoring uses the actual database projection plus deterministic injected Storage observations: missing 1/unknown 1/mismatch 1/unresolved 2, advisory only. No physical Storage service was provisioned, and no physical headroom is certified.

Positive estimate UI tests in both services/browsers use visibly labeled response-only synthetic fixtures: Pet Assistant Instant 12/Think 34; Nutritionist Instant 56/Think 78. Selector, Settings selection changes, exact disclaimer, Escape/focus and existing cards/composer are checked. The actual connected estimate registry/cache both contain zero rows; refreshing without the fixture shows honest unavailable states. Synthetic estimates never become real historical estimates. Accepted P50/30-day/weekly/minimum 100 and exact group/exclusion contracts remain unchanged.

## Owner preview and preservation

[Working preview](http://127.0.0.1:18887/owner), [sign-in/credentials/navigation/screenshots](WP085_OWNER_VISUAL_PREVIEW.md). Final HTTP checks returned 200 for preview, root and sign-in. Synthetic credentials remain mode 600 outside evidence. The single preview’s four new containers and loopback adapter remain running; all temporary browsers/workers exited. All eight scheduled jobs are disabled.

All 188 starting migration files/hashes remain unchanged; total 188, additions 0. All 176 prior containers preserve identity, state, start time and mounts (ordinary health logs excluded). All 483 tracked original main-workspace files and all earlier baselined evidence remain unchanged. No writes to retained databases, quarantines or reservations. [Preservation](tests/wp085/preservation.json).

Modified product files: `js/pages/admin-ai.js`, `js/pages/admin-ai-settings.js`, `js/pages/admin-ai-controls.js`, `js/pages/admin-ai-statements.js`, `js/ai-automation-status.js`, `js/furgo-ai-interface.js`, `styles.css`. New documentation: this report, the requirements checklist and owner preview guide. Exact new QA sources, results, exports, screenshots and hashes are listed in [changed-files.json](tests/wp085/changed-files.json) and [manifest.json](tests/wp085/manifest.json). No changes to unrelated portals, booking, authentication or wallet implementations.

## Consolidated outstanding limitations and gates

- Owner visual acceptance and missing native-confirmation screenshots remain outstanding. Separate Manage AI mockup/original WP07 A/B/C source references are unavailable; accepted designs were retained.
- WP08.4 physical Storage/scheduler integration, deployed failure/retry behavior and real-provider provenance/verified usage pipeline remain open. Scheduling is prepared but disabled, not hosted-registered. Estimates stay unavailable without qualifying real history.
- T-01 Nutritionist no-pet context invocation remains open and unchanged. Fixed token-budget editing and actual replacement-model validation remain outside the accepted current contracts.
- WP08.3 source-data limits remain: provider invoice verification, independent image/reasoning token splits, historical Coin reward-version provenance, independent recorded USD and complete legacy wallet-history provenance are not invented. Recorded costs remain unverified; exports preserve locked historical prices/FX.
- Every gate 09-01 through 09-15 remains open in the unchanged [WP06 gate register](WP06_FINAL_GATE_REGISTER.md): writer closure/retries, secrets, accounting scale, account deletion/legacy retention, migration compatibility, full image/provider configuration and physical accounting; real multimodal counting/billing/safety/dispatch; hosted CPU/memory/reuse, Auth/JWT lifecycle and redistribution obligations. Owner deployment/legal approval, scheduler secrets/registration and production rollout decisions remain separate.

Both production AI activation and image eligibility remain disabled. No WP08 Final Review or WP09 work has begun. Await owner visual acceptance.
