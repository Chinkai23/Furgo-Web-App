# WP07 — Nutritionist pet-selection layout fix

**Focused acceptance PASS; await owner visual acceptance.** Completed Chrome and WebKit results were recovered after interruption; neither suite was repeated.

The choices were appended directly to the horizontal message article alongside the avatar and reply. They now sit inside the vertical reply-content column, below Copy and the pet-action row. Only the latest relevant AI reply offers Choose a pet / Discuss another pet; customer and historical replies no longer acquire duplicate pet controls. Shared AI content receives its normal available width, and action buttons wrap without unnecessary shrinking. The transcript scrolls separately above the composer.

Both engines verified three owned pets (Luna, Synthetic and Willow), selection/reload, subsequent Synthetic then Luna request context, unchanged historical messages, and shared Pet Assistant structured actions. Reply width remained **224.953px mobile / 620.953px desktop** before and after opening choices. One current action, no horizontal overflow, no page errors, and the final action row remains reachable above the composer.

| Evidence | Mobile | Desktop |
| --- | --- | --- |
| Chrome clarification + choices | [390px](tests/wp07-pet-layout-evidence/chrome-nutritionist-pet-choices-390.png) | [1440px](tests/wp07-pet-layout-evidence/chrome-nutritionist-pet-choices-1440.png) |
| WebKit clarification + choices | [390px](tests/wp07-pet-layout-evidence/webkit-nutritionist-pet-choices-390.png) | [1440px](tests/wp07-pet-layout-evidence/webkit-nutritionist-pet-choices-1440.png) |

[Chrome results](tests/wp07-pet-layout-evidence/chrome-results.json), [WebKit results](tests/wp07-pet-layout-evidence/webkit-results.json), [refreshed owner login](tests/wp07-pet-layout-evidence/preview-results.json), [preservation/reconciliation](tests/wp07-pet-layout-evidence/preservation.json).

Both test customers retain 1,000 Energy per service and 7 Coins. Zero executions, provider calls, financial changes or ledger rows; six persisted Nutritionist messages per customer are free local replies. No image writes/deletes. Existing Storage remains one object/writer/receipt and 304 reserved bytes. Both production image eligibility checks remain false.

Product files: `js/furgo-ai-chat.js`, `styles.css`. QA: `preview.py`, `pet-layout-actors.sql`, `pet-layout.cjs`, `pet-layout-preview.cjs`, reproduction README and evidence; report/preview/verdict inventories are refreshed. [Exact changed paths/hashes](WP07_PET_LAYOUT_CHANGED_FILES.json) and [full proposed inventory](WP07_FINAL_COMMIT_INVENTORY.json).

The declined preview modification never executed because its approval reviewer hit a usage limit. The normal approval retry succeeded. Only the inspected Node preview listener was restarted; no containers were restarted/reseeded. A private marker enables the extra owner-login option in the seeded fixture. Actual owner-form login and choices passed without messages, confirmations or financial submissions.

Open [local sign-in](http://127.0.0.1:18775/owner), choose `pet-layout-chrome@example.test`, and copy the synthetic password with `pbcopy < /tmp/furgo-wp07reviewvisual/password`. Open [Nutritionist](http://127.0.0.1:18775/fixture?service=nutritionist&images=1) and click Discuss another pet beneath the latest AI reply. Earlier clarification/history remain visible. [Pet Assistant](http://127.0.0.1:18775/fixture?service=pet_assistant&images=1) also remains available. The preview stays running.

All 183 migration hashes, 154 container identities/states/start times/mounts, retained reservations, accepted evidence and the original main workspace are preserved. No backend changes, permanent Nutritionist selector, design changes to Energy Cards/Settings/model popover/colors, hosted operations, live OpenAI calls, staging, commits or pushes. Existing T-01 remains outside this layout scope. Stop and await owner visual acceptance.
