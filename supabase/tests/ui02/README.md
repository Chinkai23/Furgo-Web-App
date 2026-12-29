# UI-02 — Owner visual acceptance

Local implementation, focused acceptance and **owner visual acceptance PASS** for both AI services. Not deployed. Release preparation remains paused pending the next owner instruction.

The shared frontend now immediately shows one optimistic user message, clears the composer and restores its original placeholder. The transcript shows Thinking... while the same composer button becomes Stop. Normal waiting has no white Check/Stop panel. Existing read-only status/discovery runs automatically; manual Check Response appears only after bounded unresolved/error recovery. No automatic resubmission occurs. Confirmed pre-admission rejection restores the original draft only if the customer has not edited the cleared input. New draft text survives completion and recovery. Stop queues until an authoritative request ID exists, then calls the existing scoped Stop RPC once. Terminal state restores Send. Explicit paused continuation preserves its parent ID, one original user message and a newer draft.

## Validation

- 50/50 focused browser-fixture interaction assertions across both services, including Instant/Think, free local responses, IME/length validation, duplicate submit/Stop, definite rejection, newer drafts, uncertain connections, manual recovery, cross-device completion and paused continuation.
- 16 full-resolution before/after screenshots: normal input and waiting, both services, mobile390×844 and desktop1440×1000.
- Additional320×740 and tablet768×1024 checks: no horizontal overflow; Stop stays inside the composer at34×36px.
- Four baseline layout comparisons: normal composer/button bounds identical; waiting Stop retains the exact normal Send position and dimensions.
- All201 migration filenames/SHA-256 values unchanged. Accepted four real-provider cases and final cleanup data unchanged. No hosted operation, backend/Edge change, migration, paid API call, public activation or Git operation.

These are frontend/mocked acceptance checks. They demonstrate one client submission and existing immutable identities; the previously accepted server-side financial/idempotency evidence is reused. No new real-provider or financial acceptance was run.

## Visual review

Open [review.html](review.html), or the running offline gallery at <http://127.0.0.1:19002/review.html>. Each thumbnail links to the full-resolution JPEG. Mobile and desktop comparison sheets are in `screenshots/comparison-mobile.jpg` and `screenshots/comparison-desktop.jpg`.

Only synthetic Milo data and built-in Furgo assets appear. Actual page templates/styles and frontend adapters run against an in-memory mock. CSP `connect-src 'none'` prevents all hosted/provider connections. The ordinary integration preview and protected QA environments are not used for mock tests.

## Reproduce focused checks

Run `python3 supabase/tests/ui02/server.py` from the integration worktree; open <http://127.0.0.1:19002/run>. Results render in the page. The original before-source snapshot is private/tmp evidence for this session; the saved before JPEGs are permanent evidence. The server fails closed for missing before-source files instead of silently substituting current source.

## Runtime changes

- `js/furgo-ai-chat.js`: optimistic/pending transcript state; immediate clear; guarded draft restoration; same-button Stop; bounded read-only recovery; terminal/history reconciliation; parent/child deduplication.
- `js/furgo-ai-client.js`: classify only explicit pre-admission rejection responses (or owner lookup failure before invocation). Transport errors and generic request-unavailable responses remain uncertain. Request payload/ID and Stop/status RPC contracts unchanged.
- `styles.css`: reuse Send dimensions for Stop and add the transcript Thinking... treatment. Existing colors, navigation, page layout and responsive rules retained.

All other changed files are this isolated fixture/evidence and the existing roadmap/gate register. See `inventory.json` for exact paths and hashes. No service-worker/cache-version or release configuration changes are made before owner approval.

Owner explicitly approved both AI service visuals; recorded 2026-12-29T11:02:37.457093+00:00. No further UI changes required. Implementation, 50-check results and screenshots retained unchanged.
