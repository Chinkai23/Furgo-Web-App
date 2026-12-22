# WP07 R-01 correction

**R-01 closed; final local review verdict PASS.** Owner visual acceptance and final commit approval remain pending. Nothing is staged or committed; WP08 has not begun.

The only product change is a sentence replacement in `js/furgo-ai-chat.js`, within the existing shared image-upload help paragraph:

> Images are checked and counted before generating a response. If a request exceeds the allowed limits, it may be rejected before an AI response is generated.

Both customer AI pages use it. Existing typography, spacing, cards, assets, free preparation/preview wording and unavailable-image presentation are retained. No image processing, token accounting, financial or backend behavior changed. The inverse replacement reproduces the prior source SHA-256 exactly.

[Focused verification](tests/wp07-r01-evidence/guidance-results.json): four available-image views passed (both services at 390 and 1440 pixels), with exact wording, existing paragraph placement, no horizontal overflow and no composer overlap. Both unavailable states retain disabled uploads. Zero page errors, uploads, provider calls or financial submissions. Syntax and diff checks pass; accepted suites were not repeated.

The isolated preview's Auth service initially raced its restarting database. The review-only startup helper now waits for database readiness before starting dependent QA services. This changes no product backend code or contracts. Sign-in and the focused browser checks passed after that correction.

[Preservation](tests/wp07-r01-evidence/preservation.json) confirms all 183 migration hashes, 140 protected environment states/mounts, accepted WP07.2/3 evidence, both unresolved reservations and the original main workspace/index remain unchanged. Preview ledger/execution/image-writer counts remain zero and both SQL image gates remain false. Production source controls are unchanged.

[Live local preview URLs, sign-in and UI-state instructions](WP07_OWNER_VISUAL_PREVIEW.md). The seven dedicated preview services and loopback server remain running for owner visual acceptance; none of the 140 protected environments was started. [Updated final verdict](WP07_FINAL_CONSOLIDATED_REVIEW.md) · [Exact proposed commit inventory](WP07_FINAL_COMMIT_INVENTORY.json).
