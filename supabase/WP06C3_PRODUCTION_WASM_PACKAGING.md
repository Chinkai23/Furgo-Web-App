# WP06C.3 — production WASM packaging acceptance

2026-12-18. **PASS for local static-file packaging. Production image activation remains unapproved.** WP06C.2 remains a conditional pass; its CPU headroom, repeated-worker termination and hosted resource findings are unresolved. WP06C.4 was not begun.

## Workspace and preservation

Verified branch `codex/furgo-ai-integration` and committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854` before implementation. `WP06C3_BASELINE.json` preserves git status and hashes for 620 pre-existing Supabase files, including all uncommitted WP06 work. Only config, image handler and the active consolidated register changed among those files; 617 remain byte-identical. All 180 migrations retain their exact C2 hashes; no migration was added. Existing C1/C2 evidence and processing/body/resource corrections are unchanged. No original main-workspace file was written.

All four original quarantine logical snapshots and backend manifests were checked read-only and remain byte-identical: A 1,048,620 bytes; B2 110; C 44; A9 22 reserved bytes. Database running states were restored; original Storage services were not started. New C3 tests create no writer, Storage or financial obligations.

## Production packaging method and corrections

The existing config declared `./functions/furgo-ai-image/magick.wasm`, but that file was absent, and the handler relied on an npm import plus an unchecked read. The verified package is now vendored as ordinary production files:

- WASM: `supabase/functions/furgo-ai-image/magick.wasm`.
- Loader: `supabase/functions/furgo-ai-image/wasm.ts`, with a function-relative URL.
- Unmodified package JS/types/license/notice/package metadata: `supabase/functions/_shared/vendor/magick-wasm-0.0.47/`.
- Config retains the documented `[functions.furgo-ai-image] static_files` declaration and explains the Docker build requirement.
- `node supabase/scripts/verify-image-wasm.mjs` verifies all six payload files against the recorded manifest, independent of cwd, npm installation, test cache or temporary directories. Clean preflight succeeds; missing and corrupt copies fail before packaging.

The handler now calls the shared loader after bounded body/header validation. The loader verifies SHA-256 before initializing real ImageMagick and caches the initialization promise, including failure, for the worker lifetime. Asset-read, integrity and initialization failures become `processing_failed`; the endpoint emits only its existing generic error. No runtime flag, mock processor, remote asset fetch, embedded-WASM diagnostic or machine-specific path appears in production code. Vendored JS and WASM are byte-identical to the already verified package; no dependency was downloaded or upgraded.

Dependency: `@imagemagick/magick-wasm@0.0.47`. Recorded npm SRI: `sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==`. C3 checks every vendored payload against C2/C1 hashes; this is reuse of verified extracted bytes, not a claim that the deleted temporary npm tarball was downloaded or reverified.

WASM SHA-256: `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`; size **15,647,232 bytes**. Six checked payload files total **16,433,292 bytes**. The integrity manifest is separately retained alongside the package.

The [official WASM guide](https://supabase.com/docs/guides/functions/wasm) requires CLI 2.7+ and Docker static-file builds, and excludes `--use-api`. The [configuration reference](https://supabase.com/docs/guides/local-development/cli/config#functions.function_name.static_files) supports function-directory static-file paths/globs. Installed CLI **3.5.0** was used without upgrade. Exact dated sources are recorded in `WP06C3_PACKAGING_SOURCES.json`.

## Actual CLI acceptance versus standalone bundle acceptance

Actual `supabase functions serve` ran in a clean disposable project with the cached pinned Edge Runtime v1.80.0, an internal Docker network without external egress, and verified production files. The CLI itself supplied configured static patterns to real user workers. Ten accepted C1 fixtures were processed by a QA-only entrypoint calling the unchanged production processing module and new production loader. The QA entrypoint is not added to production config. JWT bypass was local QA configuration only; production JWT configuration was preserved.

Only the local DB inspection prerequisite was provided by a dedicated, unstarted disposable Postgres container; no complete CLI database/gateway stack was claimed. The absent Kong reload warning is retained. Requests used an internal probe directly to the CLI runtime. This establishes actual CLI local static inclusion and function-worker execution; it does not establish hosted gateway, full authenticated upload/Storage integration or the entire production-handler authorization matrix. Those acceptance areas remain open.

The installed CLI offers no local-only `functions deploy` bundle command. No deploy command, fake remote deployment API, hosted request or upload was executed. Separately, C3 ran the exact offline Docker `edge-runtime bundle --entrypoint … --static …` mechanism used in the [versioned CLI deployment implementation](https://github.com/supabase/cli/blob/v3.5.0/apps/cli/src/shared/functions/deploy.ts). Thus actual CLI local serving and standalone ESZIP build results are explicitly separate evidence.

Two clean staging roots, empty module caches, no npm/test-cache mounts and no external networking produced byte-identical production and QA ESZIP files. Static bytes occur exactly once. Both builds use stable container paths, independent of the host checkout location.

| Artifact | Raw ESZIP bytes | Deterministic gzip bytes | SHA-256 of raw ESZIP |
| --- | --- | --- | --- |
| furgo-ai-image | 16,136,010 | 5,512,267 | `6ae0eb166946a7412208dcf8302284cb70d1b699719f92880c6d8f7b9d9dc7ab` |
| packaging-acceptance | 16,098,237 | 5,502,151 | `95e2c0af15a676c8dec772fe720cca13407d1db755d30dcffccc2d2576e15960` |

The [documented limits](https://supabase.com/docs/guides/functions/limits) allow 20 MB for Docker/CLI locally bundled functions versus 5 MB for server-side bundling. The measured production artifact is below 20 MB under either decimal or binary units. Its gzip size exceeds 5 MB; the server/API route is unsuitable and does not support these static assets. This is an artifact-size result, not a hosted upload acceptance or resource-quota increase.

The resulting ESZIP files were then executed as bounded user workers with only the artifacts and a QA supervisor mounted: no production source tree, npm cache or loose WASM asset was mounted. Actual initialized processing succeeded twice; missing and corrupt bundled assets each returned generic 400 twice. The production-handler artifact returned 401 with structurally valid upload headers and no authentication. No Auth, Storage, provider or counting dispatch followed. The [pinned user-worker API](https://github.com/supabase/edge-runtime/blob/v1.80.0/ext/workers/user_workers.js) supplies `maybeEszip`; the supervisor is diagnostic, not production packaging.

An initial ESZIP-as-main-service diagnostic returned generic 400 and was not counted as acceptance. The correct user-worker virtual-filesystem context succeeds. Its stopped containers and failure record are retained in `WP06C3_INITIAL_ARTIFACT_CONTEXT.json`; this harness correction did not relax production checks. Missing static globs also permit a successful raw bundler exit with no asset, so the explicit preflight and runtime digest check are both necessary and tested.

## Actual processing and initialization results

The original synthetic C1 files had been removed after acceptance, so only those same ten fixtures were recreated from the retained C1 generator. The prior suite was not rebuilt. macOS ImageIO/CoreGraphics independently decoded outputs; JPEG marker inspection, dimensions, SHA/length, quadrant landmarks, EXIF/GPS/XMP/comment removal and transparent-white compositing all passed. Processing remains JPEG/nonanimated PNG, 10 MiB originals, 12 MP, 8192 input edge, 1280 output edge and at most three images.

| Fixture | Input dimensions / bytes | Output dimensions / bytes | Cold initialization ms | Handler wall ms |
| --- | --- | --- | --- | --- |
| landscape | 2048×1024 / 34,365 | 1280×640 / 6,960 | 75.412 | 328.998 |
| portrait | 1024×2048 / 35,197 | 640×1280 / 7,464 | 45.391 | 291.716 |
| square | 1600×1600 / 16,514 | 1280×1280 / 11,245 | 45.166 | 419.832 |
| small | 320×200 / 3,046 | 320×200 / 1,390 | 41.014 | 60.056 |
| large | 3000×2000 / 28,673 | 1280×853 / 10,056 | 44.086 | 544.456 |
| orientation6 | 1800×1200 / 42,604 | 853×1280 / 10,301 | 39.558 | 342.204 |
| orientation8 | 1800×1200 / 42,604 | 853×1280 / 10,325 | 40.574 | 344.865 |
| gps_exif_xmp | 800×600 / 11,728 | 800×600 / 4,964 | 37.664 | 73.398 |
| transparent | 600×400 / 3,228 | 600×400 / 3,009 | 38.382 | 77.853 |
| png_metadata | 900×600 / 4,947 | 900×600 / 6,478 | 41.852 | 81.639 |

Cold CLI acceptance used one-shot worker policy: every fixture independently initialized successfully. A second actual CLI run reused one worker: initialization **88.638333ms**, then **0.007375ms** and **0.004583ms**; call numbers advanced 1/2/3 and all responses confirmed the identical initialization promise. Missing and corrupted assets returned only `image_unavailable` on both repeated requests. Three focused loader assertions independently prove one file read and stable success/failure promises.

## Executed checks and unchanged contracts

- 10/10 real JPEG/PNG CLI cases, independently inspected; both EXIF orientation directions and transparency/metadata cases passed.
- 3/3 warm CLI calls; 4/4 CLI missing/invalid-asset denials.
- Two clean builds each of production and QA bundles, byte-identical by target; negative missing/invalid artifact builds retained.
- 2/2 source-free bundled processing calls; 4/4 bundled asset failures; one production-artifact unauthenticated denial.
- 3/3 offline preflight outcomes (valid success, missing/corrupt rejection).
- **22/22 focused application tests**, zero failures/skips: existing processing/body protection plus three new loader cases.
- Three strict TypeScript projects pass: WP06A9 production foundation, WP06C1 production processing and WP06C3 packaging entrypoint. New harness syntax passes. An initial new-code BufferSource typing error was corrected with zero-copy typed views; no image restriction or assertion changed.
- 180/180 migration hashes preserved; all four quarantine snapshots/manifests unchanged. Both SQL exact-model eligibility checks and application eligibility values are false.

No Energy, provider accounting, reservation, receipt, writer, capacity or settlement implementation changed. C2’s accepted 51-test evidence and financial/Storage matrices were reused rather than repeated. No runtime cancellation is treated as writer closure or permission to release uncertain capacity.

## Exact changed files

The pre-existing modified/untracked WP06 inventory is preserved in the baseline. This list is only the C3 addition/change set:

- `supabase/WP06C3_APPLICATION_TESTS.txt`
- `supabase/WP06C3_BASELINE.json`
- `supabase/WP06C3_BUILD_PREFLIGHT.json`
- `supabase/WP06C3_BUNDLE_RESULTS.json`
- `supabase/WP06C3_CLI_COLD_LOG.txt`
- `supabase/WP06C3_CLI_INITIALIZATION.json`
- `supabase/WP06C3_CLI_PROCESSING.json`
- `supabase/WP06C3_CLI_WARM_LOG.txt`
- `supabase/WP06C3_ELIGIBILITY.json`
- `supabase/WP06C3_INDEPENDENT_VERIFICATION.json`
- `supabase/WP06C3_INITIAL_ARTIFACT_CONTEXT.json`
- `supabase/WP06C3_INPUT_INSPECTION.json`
- `supabase/WP06C3_OUTPUT_INSPECTION.json`
- `supabase/WP06C3_PACKAGING_SOURCES.json`
- `supabase/WP06C3_PRODUCTION_WASM_PACKAGING.md`
- `supabase/WP06C3_QA_BEFORE_STOP.json`
- `supabase/WP06C3_QA_RESTORATION.json`
- `supabase/WP06C3_QUARANTINE_PRESERVATION.json`
- `supabase/WP06C3_SOURCE_FREE_EXECUTION.json`
- `supabase/WP06C3_TYPESCRIPT.json`
- `supabase/WP06C3_VERIFICATION.json`
- `supabase/WP06_FINAL_GATE_REGISTER.md`
- `supabase/config.toml`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/LICENSE`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/NOTICE`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/index.d.ts`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/index.js`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/integrity.json`
- `supabase/functions/_shared/vendor/magick-wasm-0.0.47/package.json`
- `supabase/functions/furgo-ai-image/index.ts`
- `supabase/functions/furgo-ai-image/magick.wasm`
- `supabase/functions/furgo-ai-image/wasm.ts`
- `supabase/scripts/verify-image-wasm.mjs`
- `supabase/tests/furgo-ai-image-wasm.test.mjs`
- `supabase/tests/furgo_wp06c3_acceptance.ts`
- `supabase/tests/furgo_wp06c3_artifact.py`
- `supabase/tests/furgo_wp06c3_bundle_main.mjs`
- `supabase/tests/furgo_wp06c3_packaging.py`
- `supabase/tests/furgo_wp06c3_tsconfig.json`
- `supabase/tests/furgo_wp06c3_verify.py`

## QA restoration and production gates

All C3-created runtimes/probes are stopped; the owning CLI removed its own runtime on exit. Retained containers have no OOM-kill flag. The disposable DB prerequisite remains unstarted. Existing quarantine and C2 database running states are restored. Audit records, derived JPEGs and ESZIP artifacts remain; 10 generated original synthetic fixture files were removed after recording their hashes. No original image was uploaded or persisted in private Storage. Docker was left running; no global reset/prune/restart occurred.

WP06C.2 CPU headroom, repeated-worker CPU termination and hosted resource compatibility remain unresolved. This packaging pass does not certify all valid image inputs under hosted CPU/memory limits, concurrency at deployment scale, invocation ingress/body limits or worker-retirement retries. No approved limit was lowered and no infrastructure cost increased.

Remaining gates include separately authorized hosted deployment/startup and gateway behavior, deployment bundle acceptance, full connected production-handler authorization/consent tests, hosted Storage writer closure/retry limitations, verifier/HMAC deployment, accounting scale, account deletion/legacy retention, main migration compatibility, and actual OpenAI counting, accounting and vision safety. Both production image eligibility controls remain disabled. No hosted, paid or OpenAI operation, staging, main-workspace edit, commit, merge or push occurred. Stop after WP06C.3.
