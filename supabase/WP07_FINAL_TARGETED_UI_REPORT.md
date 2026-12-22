# WP07 — Final targeted UI/UX corrections

**Targeted UI acceptance: PASS in Chrome and WebKit for both AI services. Owner visual acceptance remains pending.** A separately confirmed, pre-existing Nutritionist request-without-pet backend limitation is reported below; it was not modified under this UI-only instruction. Accepted prior evidence stands within its original scope; this report does not silently close that finding or authorize an overall commit.

## Implemented scope

1. **Dark model popover:** #212121 surface, #363636 selected option, #F5F5F5 primary/#B4B4B4 secondary text, subtle #424242 borders and #FE7801 check/default accent. Existing layout, Instant/Think descriptions, unavailable states, selection, default persistence, disclaimer and above-trigger positioning are unchanged. Energy Card and AI Settings implementations are untouched.
2. **Enter:** textarea `enterkeyhint=send`; Enter calls `form.requestSubmit(send)` and the same existing validated submit listener as the Send icon. Shift+Enter remains native newline. `compositionstart/end`, `isComposing` and legacy key code 229 block candidate-selection Enter; the shared submit listener also blocks Send during active composition. Existing disabled-send conditions, busy protection, ready attachments, length, consent, rollout and server accounting remain authoritative. No new execution path; Stop/Continue code is unchanged.
3. **Option B bubbles:** selectors now target the actual shared bubble element rather than the obsolete customer `p` markup. White AI bubbles use dark charcoal text; right-aligned customer bubbles use existing Furgo orange #BF5100 and Nutritionist green #16834A with white text. These existing brand shades give approximately **4.78:1 and 4.80:1** contrast with normal-sized white text; light #FE7801 would provide only 2.66:1. Existing tails, spacing, formatting, images, Copy and streaming markup stay intact. No chat-background change.
4. **Single-line disclaimer:** the exact complete sentence is centered with `white-space:nowrap`; measured text fitting responds to container width and font readiness. No clipping, ellipsis or truncation. Fitting is scheduled outside ResizeObserver delivery to avoid a WebKit observer-loop warning found during QA. Links remain on the separate centered row. Actual 320px tests fit at about 8.37px in Chrome, 390px at about 10.65px, and wider layouts at 11px; exact engine measurements are recorded. This narrow-width tradeoff follows the owner's explicit single-line requirement. The heading disclaimer is unchanged.
5. **Local help:** Urgent Help now opens the existing Furgo native popup with warning icon, exact title/two messages and Find a Pet Clinic/Close actions. It never reads or submits composer text, calls an AI function, reserves/deducts Energy, or depends on consent/budget. Explicit Close/Escape uses existing focus restoration. Automatic emergency detection and local reply contracts are unchanged. Both clinic buttons use the existing authorized Action Registry resolver and route.

## Clinic diagnosis and actual route verification

The product footer's clinic listener already called `resolveAction('local_finder_pet_clinic')`; the unchanged registry returns **`#local-finder-list?category=clinic`**. The isolated `/fixture` only rendered customer modules and had no hash router, so changing the hash appeared inert. This was a **preview routing limitation**, not a broken production Local Finder route.

The QA preview helper now bridges only that exact clinic hash into `/portal#local-finder-list?category=clinic`, where the existing `js/app.js` router renders `localFinderListPage` and its existing setup. Both footer and popup actions actually reached **Pet Clinic Near Me** in Chrome and WebKit. No Local Finder or portal product source changed; existing location/category/filtering and protected-route logic remain in place. Screenshots show the normal location-permission state because no real location was requested. The isolated proxy does not provide live Realtime connectivity; its disconnected banner is not a new portal defect. No nearby live listings or geolocation qualification is claimed.

Urgent Help had a separate actual UI defect: it was disabled for an empty composer and used `emergency_check` with composer text. The approved static local popup replaces only that manual footer flow. It works on an authenticated disposable account with **0 Energy and no AI consent**, while generation remains disabled. Each clinic navigation still resolves through the registry; those four resolver calls per engine are free local navigation calls, not provider requests.

## Focused actual browser results

| Check | Chrome | WebKit |
| --- | --- | --- |
| Both services at 320/390/768/1440px | PASS | PASS |
| Dark menu, selected colors, anchored above trigger | PASS | PASS |
| Enter / Shift+Enter / mobile Send hint | PASS | PASS |
| Active IME, candidate Enter/229 and Send during composition | PASS, no submission | PASS, no submission |
| Empty/over-limit/unprepared-image messages | PASS, blocked | PASS, blocked |
| Rapid duplicate Enter | One actual mock execution per service | One actual mock execution per service |
| Existing Send icon | Actual free greeting response; no execution charge | Actual free greeting response; no execution charge |
| White AI / contrast-qualified service-color customer bubbles | PASS | PASS |
| Exact complete disclaimer on one visual line | PASS; no overflow | PASS; no overflow |
| Urgent popup exact wording, Close and focus | PASS | PASS |
| 0 Energy / no consent local help | PASS | PASS |
| Footer and popup clinic buttons reach actual portal category | PASS | PASS |
| Local help Energy / provider / execution changes | 0 / 0 / 0 | 0 / 0 / 0 |
| Final page errors | None | None |

There are **12 final workflow/viewport records per engine**, plus the separate reconciliation and limitation diagnosis. Successful Enter/IME/duplicate checks from the initial passes were retained and reused when rerunning affected visual checks; no accepted generation was repeated to recreate evidence. The two initial no-pet Nutritionist attempts and the WebKit resize warning are documented, not counted as passed attempts. Nutritionist acceptance then used its existing conversational pet selection. All final captures and results correspond to the corrected frontend.

Mobile checks use browser viewports, the standard Send hint and keyboard events. No physical iOS/Android software-keyboard/device qualification is claimed. Existing backend restrictions and accepted Stop/Continue, financial, private Storage and unrelated WP06 suites were reused rather than rerun.

Results: [Chrome](tests/wp07-targeted-evidence/chrome-results.json), [WebKit](tests/wp07-targeted-evidence/webkit-results.json), [reconciliation](tests/wp07-targeted-evidence/reconciliation.json), [preservation](tests/wp07-targeted-evidence/preservation.json). JavaScript syntax, preview-helper syntax and `git diff --check` pass.

## T-01 — pre-existing Nutritionist limitation, outside correction scope

A non-local general Nutritionist request with **no conversational pet selected** can return `context_unavailable` before execution. `furgo-ai-handler.ts` derives `petId` as `undefined` and passes `p_pet:petId` to `furgo_ai_pet_context`. Serialization omits that required RPC argument. Read-only diagnosis on the isolated fixture confirms **404/PGRST202 when omitted**, versus **200 / clarification_required:true when explicitly null**. The SQL contract permits null; the existing handler invocation omits it.

This behavior affects both the existing Send icon and Enter's same submission path. It was not introduced by these UI changes. The approved pet clarification/selection workflow works, and the selected-pet mock requests completed. The two diagnostic requests remain `created` with **no execution, reservation or charge**. No retry, refund, record deletion or backend fix was forced.

[Exact read-only evidence](tests/wp07-targeted-evidence/nutritionist-existing-limitation.json). **Requires separate owner disposition before an unconditional overall WP07 readiness claim.** No backend or migration change was authorized or made here; this is not automatically assigned to WP08.

## Financial and Storage reconciliation

Two new isolated test customers started with 1,000 Energy per service and 7 Coins. Each performed exactly one mock generation per service, with the existing server's trusted usage and settlement. Free greeting checks did not create an execution charge.

| Customer | Final Pet Assistant Energy | Final Nutritionist Energy | Coins |
| --- | ---: | ---: | ---: |
| Chrome synthetic | 994.09375000 | 992.91250000 | 7 |
| WebKit synthetic | 994.09375000 | 992.91250000 | 7 |
| Zero-help synthetic | 0.00000000 | 0.00000000 | 7 |

Four execution entries reconcile exactly: charged plus released equals reserved; wallet balance equals seed balance minus charged. Total mock usage charge is **25.98750000 Energy**. All four executions are settled; no new unresolved financial hold, duplicate execution, reward/exchange ledger row or Coin change. Both help actions leave the zero account's complete wallet/ledger/execution snapshot unchanged.

No image preparation/upload or deletion was submitted. Storage remains 1 existing object, 1 writer/terminal receipt and 304 active/reserved bytes; accounting discrepancy and unresolved uploads are zero. The local image selection/removal check is client-side only. Original retained reservations **33.06318750**, **26.70806250**, and the previously documented former-preview **23.75493750** are untouched.

## Current screenshots

These are actual connected mock-browser captures, not redesigned mockups. Full-page bubble captures also show the single-line disclaimer and separate link row.

| State | Pet Assistant | AI Nutritionist |
| --- | --- | --- |
| Mobile bubbles + disclaimer | [390px](tests/wp07-targeted-evidence/chrome-pet_assistant-bubbles-390.png) | [390px](tests/wp07-targeted-evidence/chrome-nutritionist-bubbles-390.png) |
| Desktop bubbles + disclaimer | [1440px](tests/wp07-targeted-evidence/chrome-pet_assistant-bubbles-1440.png) | [1440px](tests/wp07-targeted-evidence/chrome-nutritionist-bubbles-1440.png) |
| Mobile dark model popover | [390px](tests/wp07-targeted-evidence/chrome-pet_assistant-dark-models-390.png) | [390px](tests/wp07-targeted-evidence/chrome-nutritionist-dark-models-390.png) |
| Desktop dark model popover | [1440px](tests/wp07-targeted-evidence/chrome-pet_assistant-dark-models-1440.png) | [1440px](tests/wp07-targeted-evidence/chrome-nutritionist-dark-models-1440.png) |
| Mobile Urgent Help | [390px](tests/wp07-targeted-evidence/chrome-pet_assistant-urgent-390.png) | [390px](tests/wp07-targeted-evidence/chrome-nutritionist-urgent-390.png) |
| Desktop Urgent Help | [1440px](tests/wp07-targeted-evidence/chrome-pet_assistant-urgent-1440.png) | [1440px](tests/wp07-targeted-evidence/chrome-nutritionist-urgent-1440.png) |
| Actual clinic navigation | [Pet Clinic route](tests/wp07-targeted-evidence/chrome-pet_assistant-actual-clinic-route.png) | [Pet Clinic route](tests/wp07-targeted-evidence/chrome-nutritionist-actual-clinic-route.png) |

Matching `webkit-` and 768px screenshots are beside these files. All earlier accepted screenshots/evidence remain unchanged as historical evidence.

## Exact changed files and preservation

Product changes only:

- `js/furgo-ai-chat.js` — Enter/IME routing, local Urgent Help popup, fitted disclaimer.
- `styles.css` — scoped dark popover, actual customer/AI bubble colors, single-line disclaimer and warning icon color.

QA: `supabase/tests/wp07-review/preview.py` (preview-only clinic routing bridge), `targeted-actors.sql`, `targeted-ui.cjs`, `targeted-reconcile.py`, reproduction README, and new targeted PNG/JSON evidence. Preview/report/verdict/inventory files are refreshed. [Exact current correction paths/hashes](WP07_TARGETED_CHANGED_FILES.json) · [entire proposed WP07 commit inventory](WP07_FINAL_COMMIT_INVENTORY.json).

All 183 migration hashes, accepted evidence, backend sources, model/financial/consent/image contracts, all 154 container identities/states/start times/mounts (including all originally protected environments), quarantine evidence and the original main workspace are preserved. The previously running Node preview was inspected and only that loopback server was restarted to apply its QA route bridge; **no containers were restarted**. Energy Card and AI Settings source/design are unchanged.

Both production image controls remain disabled; WP08 estimates/disclaimer/recovery/Storage dependencies and all WP09 gates remain intact. No hosted operations, real provider calls, paid resources, staging, commits, merges, pushes or WP08 work. [Preview remains running](http://127.0.0.1:18775/owner); [safe instructions](WP07_OWNER_VISUAL_PREVIEW.md). Stop here and await owner visual acceptance; overall final approval must also dispose of T-01.
