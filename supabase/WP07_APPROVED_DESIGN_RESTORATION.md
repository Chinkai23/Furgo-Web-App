# WP07 — Approved design restoration

**Local focused acceptance: PASS. Owner visual acceptance and final commit approval remain pending.**

The three owner-supplied references A/B/C supersede the earlier reconstructed card and white Settings design. This correction is limited to the four requested shared UI groups. Both services were visually inspected in actual Chrome and WebKit captures. No backend, migration, asset, financial, execution, privacy or image-processing source changed.

## Delivered corrections

- **Energy Card:** horizontal ring/title structure, one full-width cream action bar, immediate support text and prominent Coins. Server reward eligibility/amount selects the free-reward state; redemption changes directly to the inline minus/Add/plus state. Initial quantity is 1 Coin, 100 Energy/Coin. Quantity/support text update together; authoritative Coins, consent, loading and unresolved-operation status constrain controls. Center submission reuses prepare/submit/status/ack RPCs. It opens the existing terminal/recovery result only, never a separate amount-entry popup. Reward/value transitions retain reduced-motion support. Exact whole-number formatting and measured ring fitting are preserved.
- **Settings:** charcoal modal, gear/title/close, compact Default Model row with expanding controls, nested dark consent panel, authoritative version and actual current independent service, existing disclosure/legal links, green granted status, red outlined withdrawal, and red Clear Chat History row with existing confirmation. Scrolling, Escape and focus restoration remain functional.
- **Composer model menu:** natural-width text-only trigger immediately before Send, no arrow/background/border/shadow in the normal state, keyboard focus indicator, compact popover above the trigger and clamped to viewport. Only authorized Instant/Think entries, selected marker, disabled availability, and durable Set As Default. Exact owner-approved descriptions use smaller muted-grey text: “Fast responses for everyday questions” and “More reasoning for complex questions”. No numerical Energy estimates.
- **Footer:** the duplicate below-composer AI-mistakes sentence is removed; the original heading disclaimer remains. Emergency disclaimer and side-by-side orange clinic/urgent links form two centered compact groups. Existing action handlers are unchanged.

During implementation, focused checks identified and corrected inherited flex wrapping that displaced card support text, model-trigger refresh after Clear Chat, popover focus/dismissal races including WebKit pointer focus, an initial light-button paint in dark Settings, and a preview-encoding-dependent selected marker. Final captures show the corrected states. Early failed attempts were not reported as passes; only affected checks were rerun, and successful financial submissions were not repeated.

## Actual focused results

| Check | Result |
| --- | --- |
| Chrome: both services, 390/768/1440 widths | PASS: 52 recorded workflow/geometry checks |
| WebKit: both services, 390/768/1440 widths | PASS: 52 recorded workflow/geometry checks |
| Ring fitting | PASS: 42 balances/viewports per engine (0 through 30-digit integer balances), exact thousands separators, both number/label corners clear of the inner ring |
| Final screenshot/capture checks | PASS: 12 per engine, including 390×540 reduced keyboard viewport; no physical keyboard/device qualification claimed |
| Reward/consent | Actual unchecked welcome consent, one real reward per service/customer, refreshed claim hidden, withdrawal/regrant, balance preservation |
| Inline exchanges | Actual 2-Coin exchanges on both services and engines, rapid duplicate clicks, server ledger reconciliation |
| Durable interrupted exchange | PASS: successful server response deliberately lost, refreshed settled result recovered, same operation replayed, no duplicate credit/deduction and no automatic fresh exchange |
| Model defaults | Actual Settings save; actual popover Set As Default and refresh persistence; service independence retained |
| Settings/history | Actual gear opening, row expansion, Clear Chat confirmation on disposable empty chat, withdrawal/regrant, scrolling and Escape/focus checks |
| Unavailable model / zero Coins / failed status | Separate response-only UI fixtures; no server configuration or financial changes |
| JavaScript syntax | `node --check` passed for both changed modules |
| Generation, uploads, unrelated WP06 suites | Not rerun; accepted evidence retained. No provider calls or new executions in this correction |

WebKit navigation-abort noise during rapid fixture replacement was resolved by waiting for fixture network completion before navigation. Final core/capture results have no page errors. Narrow-viewport checks simulate available keyboard space; physical mobile OS keyboard behavior remains owner/device qualification.

Machine results: [Chrome](tests/wp07-approved-evidence/chrome-results.json), [WebKit](tests/wp07-approved-evidence/webkit-results.json), [Chrome final captures](tests/wp07-approved-evidence/chrome-final-captures.json), [WebKit final captures](tests/wp07-approved-evidence/webkit-final-captures.json), [recovery/defaults](tests/wp07-approved-evidence/recovery-results.json). Availability/error fixture results are beside these files.

## Financial and Storage reconciliation

Only two new disposable synthetic customers were used for financial interactions. Each started with **150 Energy per service and 34 Coins**. Both received exactly one **100 Energy** reward per service and exchanged **2 Coins for 200 Energy** independently per service. Chrome additionally exchanged **1 Coin for 100 Pet Assistant Energy** in the deliberately lost-response test.

| Customer | Final Pet Assistant Energy | Final Nutritionist Energy | Final Coins |
| --- | ---: | ---: | ---: |
| Chrome synthetic | 550.00000000 | 450.00000000 | 29 |
| WebKit synthetic | 450.00000000 | 450.00000000 | 30 |

All 9 ledger rows reconcile: 4 rewards and 5 exchanges, total 9 Coins exchanged for 900 Energy. Same-operation replay generated no extra row. No new executions/reservations, negative balances, forced refunds, settlement or redispatch. Storage is unchanged: 1 retained object, 1 writer/terminal receipt, 304 reserved/active bytes, 0 unresolved uploads/executions in the active preview, 0 accounting discrepancy. No object was uploaded/deleted during these corrections. [Actual reconciliation](tests/wp07-approved-evidence/reconciliation.json).

Original retained 33.06318750 and 26.70806250 Energy reservations remain unchanged. The previously documented 23.75493750 former-preview test hold also remains in its stopped fixture. Nothing was started or written in those environments.

## Screenshots

All links below are final actual browser captures. State A uses the untouched owner A account; State B uses the disposable acceptance customer. They demonstrate layout states across different synthetic balances, not a before/after ledger comparison of one customer.

| State | Pet Assistant | AI Nutritionist |
| --- | --- | --- |
| Mobile page | [390px](tests/wp07-approved-evidence/chrome-pet_assistant-390.png) | [390px](tests/wp07-approved-evidence/chrome-nutritionist-390.png) |
| Desktop page | [1440px](tests/wp07-approved-evidence/chrome-pet_assistant-1440.png) | [1440px](tests/wp07-approved-evidence/chrome-nutritionist-1440.png) |
| State A: free reward | [Mobile](tests/wp07-approved-evidence/chrome-pet_assistant-reward-mobile.png) · [Desktop](tests/wp07-approved-evidence/chrome-pet_assistant-reward-desktop.png) | [Mobile](tests/wp07-approved-evidence/chrome-nutritionist-reward-mobile.png) · [Desktop](tests/wp07-approved-evidence/chrome-nutritionist-reward-desktop.png) |
| State B: dynamic 200 Energy | [Mobile](tests/wp07-approved-evidence/chrome-pet_assistant-inline-200-mobile.png) · [Desktop](tests/wp07-approved-evidence/chrome-pet_assistant-inline-200-desktop.png) | [Mobile](tests/wp07-approved-evidence/chrome-nutritionist-inline-200-mobile.png) · [Desktop](tests/wp07-approved-evidence/chrome-nutritionist-inline-200-desktop.png) |
| Dark Settings | [Mobile](tests/wp07-approved-evidence/chrome-pet_assistant-settings-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-pet_assistant-settings-1440.png) | [Mobile](tests/wp07-approved-evidence/chrome-nutritionist-settings-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-nutritionist-settings-1440.png) |
| Open model popover | [Mobile](tests/wp07-approved-evidence/chrome-pet_assistant-models-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-pet_assistant-models-1440.png) | [Mobile](tests/wp07-approved-evidence/chrome-nutritionist-models-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-nutritionist-models-1440.png) |
| Centered footer | [Mobile](tests/wp07-approved-evidence/chrome-pet_assistant-footer-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-pet_assistant-footer-1440.png) | [Mobile](tests/wp07-approved-evidence/chrome-nutritionist-footer-390.png) · [Desktop](tests/wp07-approved-evidence/chrome-nutritionist-footer-1440.png) |

Matching WebKit and tablet captures plus large-balance evidence use the same filenames with the `webkit-` prefix in `tests/wp07-approved-evidence/`. Retained previous-phase screenshots remain unchanged and are historical, not the current visual sign-off basis.

## Exact scope and preservation

Only these product files changed in this correction:

1. `js/furgo-ai-interface.js` — shared card actions, charcoal Settings structure, custom model popover and descriptions.
2. `js/furgo-ai-chat.js` — synchronize the shared model trigger and restore centered footer markup; existing handlers retained.
3. `styles.css` — scoped shared card, dark Settings, menu/trigger and footer styling.

QA additions: `supabase/tests/wp07-review/approved-actors.sql`, `approved-restoration.cjs`, `approved-recovery.cjs`, `approved-captures.cjs`, `approved-states.cjs`; README reproduction notes; current browser PNG/JSON evidence. Report/preview/verdict/commit inventories are updated. [Every changed path and hash for this correction](WP07_APPROVED_RESTORATION_CHANGED_FILES.json); [entire proposed WP07 commit inventory](WP07_FINAL_COMMIT_INVENTORY.json).

All 183 migration hashes match the retained baseline. All 154 current container identities, states, starts and mounts match the start of this correction, including all 140 originally protected environments. Previous accepted phase evidence, backend sources, quarantine records and the original main workspace are unchanged. Nothing is staged. [Preservation verification](tests/wp07-approved-evidence/preservation.json).

Both production image eligibility controls remain disabled. WP08 historical estimates/data, recovery scheduling and Storage monitoring/alerts remain deferred; all WP09 gates remain intact. No hosted/live-provider/paid operations, migration changes, staging, commits, merges, pushes or WP08 work.

The isolated mock preview remains running at [local sign-in](http://127.0.0.1:18775/owner). [Safe preview instructions and UI-state access](WP07_OWNER_VISUAL_PREVIEW.md). **Await renewed owner visual acceptance and final commit approval.**
