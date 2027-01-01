# Final Git review and verification

Final owner acceptance authorizes committing P1A, P1B, P2 and P3 on `codex/furgo-performance` only. Baseline: `4445dc86226eac28e5960fe91a365ed46d3693be`. All work is in `/private/tmp/Furgo-Web-App-performance`. No V1 access/modification, hosted SQL, merge, push or deployment is part of this acceptance.

## Reviewed scope

- Versioned exact public-image caching, image priorities/dimensions, approved responsive image resolution and on-demand Leaflet loading.
- Lifecycle-aware Realtime/read recovery with bounded retries, account/session cleanup, retained forms/Exercise DOM, genuine-error handling and original-route preservation.
- The protected orange HTML startup splash, logo/tagline, safe startup/recovery controls and idle worker registration without forced live-page reloads.
- Original image inventory/audit, measured lossless results, final release inventory, compatibility map and reproducible local regression tools.
- Necessary adaptations to existing local test harnesses and the public-image manifest CI check. No migration, Edge Function, application dependency manifest, credential or unrelated feature change is included.

Temporary previews, screenshots, candidate copies, obsolete encoder/report builders, intermediate logs and duplicate intermediate reports are excluded. Test console logs remain outside the repository. The release retains the audit CSV/JSON, usage/candidate tables, measured Round 1 CSV, controlled startup measurements and final evidence records. No additional image backup copies were created.

## Final checks

| Check | Result |
|---|---|
| `node tools/performance/version-images.cjs --check` | Pass: 158 assets; revision `705e600d1745f886b410`. Content/alias fingerprints current. |
| `node --test supabase/tests/performance-images-local.cjs supabase/tests/performance-recovery-local.cjs supabase/tests/public-image-resolution.test.mjs` | 19 passed; cache privacy/invalidation, grace/deadline, bounded retries, lifecycle/channel cleanup, resolution and all removed builtin cloud-row formats. |
| `node --test --test-skip-pattern='chat history' supabase/tests/0139_sync_session_local.cjs` | 60 passed; account isolation, version/transaction guards and supported sync behavior. |
| `node supabase/tests/pet_exercise_local.cjs` | Pass: lifecycle, GPS, units, identity, recovery, lost acknowledgement, retries and history. |
| `node supabase/tests/pet_exercise_worker_local.cjs` | Pass: offline shell/cache boundaries across 136 assets. |
| `node supabase/tests/wp05_service_worker_local.cjs` | Pass: push and navigation. |
| `deno run --cached-only --allow-read --allow-env supabase/tests/promotion-packages/handler.ts` | Pass using the existing local Deno/module cache: mocked Auth/Storage/PostgREST, real ZIP/WASM checks, access/cache/interruption/retry cases. No network permission or hosted SQL. |
| `node tools/performance/verify-release-assets.cjs` | All 86 approved replacement files fetched and decoded with expected WebP MIME type, bytes and dimensions. |
| `node tools/performance/verify-image-release.cjs` | Pass: 81 component/viewport/density cases, 981 image geometry comparisons within 1 CSS pixel of baseline; no new-runtime removed-PNG requests; correct saved avatar selection without raw-storage changes; all 37 worker aliases decoded; cold/warm/cached-offline startup and offline legacy alias, no page errors. |
| `node tools/performance/verify-image-runtime-cleanup.cjs` | Pass: public image loaded, private switch clears responsive attributes, zero detached image observer targets. |
| Asset integrity | All 158 final hashes/bytes match inventory; 37 removed files absent and targets present; all six protected brand/Google files byte-identical to baseline; zero exact runtime duplicate hashes or preview images. All 86 promoted hashes match the approved plan; all 13 retained lossless PNGs match baseline decoded scanline bytes, alpha, dimensions, bit depth and relevant color metadata. |
| Syntax | All 35 changed/new JavaScript files, including regression tools/tests and generated manifests, plus inline HTML startup scripts pass `node --check`. |
| Git scope/diff | Approved runtime/image/docs/tests/tool/workflow paths only; whitespace/diff checks pass; no credentials, temporary previews or unrelated artifacts included. |

Browser tools accept `FURGO_PLAYWRIGHT` and `FURGO_CHROMIUM` to use an existing local Playwright/Chrome installation. Release/asset tools accept `FURGO_PREVIEW`; default origin is `http://127.0.0.1:43175`. The browser comparison reads baseline `4445dc8` directly from Git in memory and can override it with `FURGO_BASELINE_REF`; it does not depend on the current branch HEAD or create backup files. Its decode check waits for responsive source selection to settle after making fixture images eager, avoiding a cancelled-request decode race. No application change was needed for this harness correction.

[Browser evidence](release/browser-verification.json) · [Asset decode evidence](release/asset-decode-verification.json) · [Observer cleanup](release/runtime-cleanup-verification.json) · [Final inventory](release/final-image-inventory.csv) · [Release plan/compatibility aliases](../../tools/performance/image-release-plan.json).

## Pre-existing Chat History failures

`node --test --test-name-pattern='chat history' supabase/tests/0139_sync_session_local.cjs` was run separately on unchanged main at `4445dc8` and on the performance worktree. Both produce **0 passed / 2 failed**, with the same two failures:

1. `chat history loads as cache-only and preserves other pets on explicit save`: `Pet Care data could not be verified.`
2. `chat history conflict and account switch fail closed`: expected `/changed elsewhere/`; actual `Pet Care data changed or is unavailable. Reload before saving.`

These test bodies remain unchanged. They are outside the approved performance task and were not fixed or suppressed. The supported 60-test sync run excludes them explicitly; the full legacy file therefore remains expected to report 60 passed and 2 failed.

## Final image measurements and compatibility limits

Runtime image storage decreases from 58,068,061 to **15,812,048 bytes** across 158 final assets: **42,256,013 bytes saved (72.77%)**. There are 86 promoted approved variants and 37 removed PNG paths. Twelve distinct legacy PNGs remain for active/historical dependencies lacking an approved equivalent replacement. Six protected branding/Google assets remain unchanged.

The default Homepage public-image payload is 3,878,993 → **427,207 bytes at 390px/3× (89.0% reduction)** and 4,296,573 → **426,737 bytes at 1440px/2× (90.1%)**. These measured selected-image bytes exclude application code, splash images, private photos and dynamic promotions.

In-app saved builtin paths resolve without an installed worker. Raw removed-PNG hotlinks require the updated controlling worker; no server redirects were added. Older clients should finish edits/Exercise and safely close/reopen to activate the update. Foreign URLs and query/fragment variants are intentionally outside compatibility resolution. No live database enumeration/migration was performed. Physical iOS PWA launch and real cellular/sleep transitions cannot be reproduced fully by local headless fixtures; the owner has approved final acceptance.

The complete removed-file list and remaining dependencies are in the [final image release report](release/FINAL_IMAGE_RELEASE.md). No later publication is authorized by this local commit.
