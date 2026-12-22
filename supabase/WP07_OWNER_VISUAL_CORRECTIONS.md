# WP07 — owner visual acceptance corrections

**Implementation and focused browser QA complete for BOTH interfaces. Renewed owner visual acceptance and final commit approval remain pending.** The earlier visual acceptance did not pass; this report supersedes those visuals without claiming owner approval.

The owner explicitly approved the compact pre-WP07 visual reference at commit `73762b95d179171987c38561c3742a4e9a469302`, retaining current WP07 functionality. Only that visual layout was restored; no old financial implementation was restored.

## Delivered corrections

- **Energy Ring:** the shared controller measures the full formatted number, including separators, and fits number/label fonts into a safe inner rectangle. It recomputes after balance changes, font loading and resize. There is no truncation, abbreviation or change to the server value/accounting. Tests cover 0 through 30 integer digits, the wallet's maximum whole-number precision, including commas.
- **Compact Energy Card:** pre-WP07 two-column ring/actions geometry, original gradients, raised white action treatment, typography and corner treatment restored. Current reward/recovery, Coin, consent and authoritative loading states remain. Measured card heights are about **132px mobile, 161px tablet and 205px desktop**, versus the prior 210px minimum. Eligible rewards fit beside/wrap with the action controls. Pet Assistant stays orange; Nutritionist stays green.
- **Settings:** both header gear icons now open the existing shared Settings dialog. The previous pet-profile navigation icon is a real Settings button, and Nutritionist has the same trigger. The duplicate chat-section Settings button is removed. Popup defaults, explicit consent withdrawal/regrant, focus restoration and close behavior are preserved and exercised.
- **Add Images:** the standalone Add Images button and long main-layout paragraph are removed. The composer plus opens a shared popup with JPEG/PNG, three-image/10-MiB limits, max 1280px, free preparation/preview explanation and the full exact R-01 guidance. Its prominent Upload Image button opens the real file picker. Existing selection, explicit preparation, previews, removal, HEIC/error handling and server eligibility checks remain.
- **Composer:** plus → expandable input → Instant/Think with one small chevron → Send. The select has no background, border or shadow. Native selection/default behavior remains. Empty input stays compact; input expansion is capped at five lines. Existing Stop controls remain functional in the request state area.
- **Conversation layout:** response avatars align to the response rather than to the trailing Copy row. Greetings and empty response content do not receive Copy, and blank message rows/empty recovery containers are suppressed. Real completed responses retain one attached Copy control. Approved characters/assets are unchanged.

Full approved popup text remains:

> Images are checked and counted before generating a response. If a request exceeds the allowed limits, it may be rejected before an AI response is generated.

## Actual focused checks

[Chrome results](tests/wp07-visual-evidence/chrome-results.json), [WebKit interaction results](tests/wp07-visual-evidence/webkit-interaction-results.json), [final WebKit captures](tests/wp07-visual-evidence/webkit-results.json).

Both services passed mobile/tablet/desktop checks at 390/768/1440 pixels: card height, no horizontal overflow, actual gear open/close and focus return, native model choice/order, image popup contents/scroll width, real file picker and local preview/removal, multiline input and shortened keyboard viewport. **54 measured ring-clearance fixtures per browser** cover both services, all three widths and nine balances, including 1,000, 1,234,567,890 and a 30-digit integer. Full displayed values match the formatted exact integer. Passed ring measurements were reused when only later non-ring styling changed; final page captures were refreshed. Physical-device keyboard/notch certification remains unclaimed.

Actual local mock-connected image selection → WASM/private Storage preparation → Send → completed response → signed historical image retrieval passed for Pet Assistant and Nutritionist in disposable visual-test accounts. Preparation did not change Energy. Default save/restore and unsupported-format controls were exercised. [Nutritionist connected assertions](tests/wp07-visual-evidence/connected-results.json) · [Pet Assistant authoritative outcome](tests/wp07-visual-evidence/pet-connected-actual.json).

Actual owned Pet Assistant selection/back route/gear, Nutritionist conversational selection without a permanent switcher, and header-driven consent withdrawal/explicit regrant also passed. [Selection/consent assertions](tests/wp07-visual-evidence/selection-consent-results.json).

The Pet Assistant Stop click reached the real unchanged backend and recorded its known fail-closed unknown outcome in the disposable visual account. The initial test intended to mock that lifecycle but did not replace the SDK's functions getter, so its mock-call assertion failed; actual server evidence confirms Stop was recorded. That **23.75493750 Energy** reservation is preserved, not refunded, settled or redispatched. The former test fixture at port 18774 is stopped and retained. Nutritionist's subsequent Stop button interaction used a correctly scoped deterministic browser lifecycle/RPC acknowledgement; no additional backend reservation was created. Existing real Stop/backend financial acceptance is reused; no Stop architecture was changed.

A fresh owner-preview instance at **18775** isolates inspection from the retained Stop test. It has **zero unknown executions**, and its real image writer has a matching terminal receipt. No live OpenAI/provider HTTP calls occurred. No financial/business logic or backend contract changed. [Fresh preview activity](tests/wp07-visual-evidence/new-preview-activity.json).

One concurrent WebKit recapture ended with its browser context closing; the already-passed interaction/ring evidence was retained, and final captures were rerun sequentially and passed. This is not claimed as new production resource qualification; all WP09 resource/JWT/provider/writer-closure gates remain unchanged.

## Exact implementation files

- `js/furgo-ai-interface.js` — measured ring fitting, shared header gear trigger, right-side native model selector wrapper, shared popup UI entry points.
- `js/furgo-ai-chat.js` — plus-triggered upload popup, compact tools, greeting/blank Copy handling and message rendering.
- `js/pages/pet-assistant.js` — header gear markup and correct back link after owned pet selection.
- `js/pages/ai-nutritionist.js` — matching header gear markup.
- `styles.css` — scoped approved card restoration, safe ring text, composer/select/popup and response alignment styles.

QA sources/fixtures, screenshots and metadata are individually enumerated with hashes in [the exact proposed commit inventory](WP07_FINAL_COMMIT_INVENTORY.json). No backend or migration source changed in this correction.

## Preservation and owner delivery

All **183 migration hashes**, the **140 protected environments' states/mounts**, accepted phase evidence, original main workspace, original **33.06318750** and **26.70806250** reservations, and all prior environment mounts/data remain preserved. The former preview's additional disposable Stop record is also retained without force release. Both production image controls remain false. [Preservation proof](tests/wp07-visual-evidence/preservation.json).

[Live preview URLs, credentials handling, screenshots and UI-state instructions](WP07_OWNER_VISUAL_PREVIEW.md). The fresh isolated mock preview remains running. No staging, commits, merges, pushes, hosted operations, paid resources or WP08 work occurred.

Stop and await renewed owner visual acceptance and final commit approval.
