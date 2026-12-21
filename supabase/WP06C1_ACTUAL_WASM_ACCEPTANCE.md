# WP06C.1 — actual WASM image processing acceptance

**PASS for the tested actual local image-processing contract. Production image eligibility remains disabled.** Ten valid synthetic fixtures passed in actual ImageMagick WASM in Node and the pinned local Edge Runtime, with independent native output inspection and actual local Storage/provenance/preparation acceptance. One confirmed transparent-PNG conversion defect was corrected. WP06C.2 worst-case/malformed acceptance and WP06C.3 production asset packaging remain open; neither was begun.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`; branch `codex/furgo-ai-integration`; committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854` unchanged. **180 migrations**, all accepted hashes unchanged; no migration or financial/accounting contract changed.

## Reused dependency and previous foundation

Read WP06B_FINAL_SECURITY_REVIEW.md and WP06_FINAL_GATE_REGISTER.md; inspected the original processing implementation/tests and production image initializer. Reused the surviving earlier feasibility artifacts: the existing extracted dependency, archived tarball and cached npm registry response recorded 2026-12-16. A separate standalone WP06.0 investigation report was not located in this checkout; no package download, version upgrade or feasibility research was repeated.

- Exact dependency: **@imagemagick/magick-wasm@0.0.47**.
- Recorded registry tarball integrity, independently recalculated from the cached tarball: `sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==`.
- Tarball SHA-1: `706cc3bf4e97042cd152bfc9128f31d5b42b6ed3`.
- All **nine extracted package files** match the verified tarball byte-for-byte. The cached registry metadata itself also matches its content-addressed SHA-512 identity; see WP06C1_DEPENDENCY_INTEGRITY.json.
- Actual binary used in both runtimes: `dist/x86/magick.wasm`, SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`. The existing x64 asset was verified but not selected or substituted.
- Production initializer retains the pinned npm import and local-file initialization contract. Only existing MagickColors/AlphaAction exports were added to its processor API object to support the confirmed correction. No new processing dependency/library was introduced.

## Actual fixture results

Every output below is an independently decoded **image/jpeg**, with trusted reported dimensions/byte length matching the actual encoded image. Node and Edge output files are **byte-identical for all ten fixtures**. Pixel samples, input/output hashes, decoded properties, marker assertions, CPU and process-memory records are retained in the JSON artifacts.

| Fixture | Input | Original pixels | Original bytes | Processed pixels | JPEG bytes | Size reduction | Node / Edge processing ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| landscape | JPEG | 2048×1024 | 34,365 | 1280×640 | 6,960 | 79.7% | 213.25 / 728.16 |
| portrait | JPEG | 1024×2048 | 35,197 | 640×1280 | 7,464 | 78.8% | 189.27 / 145.50 |
| square | PNG | 1600×1600 | 16,514 | 1280×1280 | 11,245 | 31.9% | 449.22 / 674.36 |
| small | JPEG | 320×200 | 3,046 | 320×200 | 1,390 | 54.4% | 6.98 / 12.23 |
| large | PNG | 3000×2000 | 28,673 | 1280×853 | 10,056 | 64.9% | 301.67 / 450.79 |
| orientation6 | JPEG | 1800×1200 | 42,604 | 853×1280 | 10,301 | 75.8% | 122.22 / 174.80 |
| orientation8 | JPEG | 1800×1200 | 42,604 | 853×1280 | 10,325 | 75.8% | 117.61 / 158.02 |
| gps_exif_xmp | JPEG | 800×600 | 11,728 | 800×600 | 4,964 | 57.7% | 11.85 / 16.92 |
| transparent | PNG | 600×400 | 3,228 | 600×400 | 3,009 | 6.8% | 22.18 / 19.54 |
| png_metadata | PNG | 900×600 | 4,947 | 900×600 | 6,478 | -30.9% | 9.39 / 16.75 |

The PNG metadata fixture grows when encoded as JPEG; compression is measured, not assumed to reduce every highly compressible PNG. Quality remains 85. No byte/dimension/format restriction was relaxed. Maximum original bytes remains 10 MiB, dimensions 8192, pixels 12 million, output edge 1280 and maximum selection three; map/disk remain disabled and Magick pixel-cache memory stays 96 MiB.

## Independent orientation, transparency and metadata proof

Inspection uses **macOS ImageIO/CoreGraphics**, compiled from the retained Objective-C source with system frameworks, independent of Magick; a separate Python JPEG-marker parser checks encoded structure. The native decoder successfully reads all ten inputs and twenty processed outputs. The processor's own success/metadata is not the inspection oracle. Swift diagnostics encountered a local SDK/toolchain mismatch; the successful independent inspector uses Objective-C and requires no installed package.

- Landscape/portrait/square and the 3000×2000 source resize to the expected maximum edge, preserving aspect to nearest integer rounding. Smaller 320×200, 800×600, 600×400 and 900×600 fixtures are not enlarged.
- The 1800×1200 JPEGs have independently decoded EXIF orientations **6 and 8**. Both become **853×1280**, proving orientation precedes scaling. Four asymmetric quadrant landmarks verify the actual clockwise/counterclockwise pixel transforms, not just swapped dimensions. Input orientation tags disappear after physical rotation.
- Native input inspection confirms real EXIF/TIFF/GPS dictionaries and synthetic date/description/latitude. JPEG fixture bytes also contain synthetic XMP and COM markers. PNG metadata includes tEXt and XMP iTXt. Outputs have no EXIF/GPS/TIFF/PNG/XMP/IPTC dictionaries, no orientation/alpha tag, no APP1–APP15 or COM segments and no private sentinel strings. APP0 JFIF structural metadata remains. The native decoder's inferred sRGB ProfileName is not an embedded ICC profile; no APP2 is present.
- Fully transparent and half-transparent PNG quadrants are compared against the native decoder's white-background composite. Output RGB differs by at most four levels per channel, allowing JPEG quantization. Opaque quadrants retain expected colors.

## Confirmed defect and precise correction

The accepted starting processor called strip/write(JPEG) without explicit alpha compositing. The actual encoder discarded alpha and exposed hidden RGB: the fully transparent red quadrant became **[230,31,30]**, and the half-transparent green became **[30,200,41]**. An isolated reconstructed starting processor was hash-verified against the pre-task source and reproduced this with actual WASM; current work was never reset or discarded.

The existing processor now sets MagickColors.White and uses AlphaAction.Remove **after orientation, before resize/strip/JPEG encoding** when alpha is present. Corrected native samples are **[255,255,255]** and **[142,227,146]**; native reference samples are [255,255,255] and [142,227,147]. Hidden RGB is no longer exposed. The initializer supplies these existing package exports, and the focused unit asserts compositing precedes resize and encoding. Existing assertions are retained.

A separate first orientation-fixture attempt accidentally retained the native fixture encoder's existing EXIF block alongside the synthetic block. The fixture generator now replaces that block rather than introducing ambiguous duplicate EXIF. This was a fixture defect, not an application orientation defect. The first connected harness attempted authenticated preflight with a service-role client and was correctly denied; it now uses the authenticated actor contract for preflight and service-only contracts for writer operations, without changing grants. Its failed request audit record is retained.

## Actual Edge Runtime and preliminary resources

Pinned local image: `public.ecr.aws/supabase/edge-runtime:v1.80.0`, image identity `sha256:67d7012508f07b252223480ab6b32586a320b29fa92cf8f814b0a85e247f504e`. A separate internal Docker network and loopback probe carry only synthetic inputs. The copied processor hash equals the final production module hash, and the binary hash matches the verified dependency. No counting or generation endpoint is configured/called.

Actual WASM initialization succeeds with **Deno.readFile('/main/magick.wasm')** from a read-only local diagnostic mount. No embedded/base64 WASM replacement or fake Magick implementation is used. This is an **Edge main-service diagnostic**, not the deployed production image handler, CLI bundling proof or a customer worker quota test. Production asset path resolution, eszip/static inclusion and deployed user-worker startup remain WP06C.3.

Measured initialization: Node **142.48 ms**, Edge **1749.83 ms**. Table durations are individual local processing observations; Edge's final recorded loop runs after initialization, and Node includes ordinary first-use JIT effects. They are not latency percentiles or deployment SLAs.

Node per-case CPU uses process.cpuUsage (user/system microseconds); cumulative process peak RSS reached **152832 KiB**. Edge lacks Deno.memoryUsage in this pinned runtime, so Linux /proc/self/stat and /proc/self/status provide aggregate process CPU ticks, current RSS and cumulative VmHWM. Verified clock is **100 ticks/second**; Edge process high-water RSS reached **316712 KiB**. These are whole-process measurements, including runtime/WASM/JIT and other runtime threads; per-image peak memory is not isolated. CPU ticks have 10 ms resolution and aggregate thread work can exceed elapsed wall time. Magick's 96 MiB pixel-cache setting is not a total-process memory ceiling.

The largest fixture is only 6 million highly compressible synthetic pixels. These observations **do not establish hosted CPU/memory compatibility**, sustained throughput, concurrency safety or worst-case decoder protection. Those remain WP06C.2 and deployment gates.

## Actual Storage and immutable input compatibility

A new dedicated `accept-c1` QA environment installed the unchanged 180 migrations. All ten originals passed through **uploadPrivateImage + the actual WASM API + durableImageWriter**, with actual local Storage POSTs. The harness asserts the write body equals the independently inspected processed JPEG and differs from the original; **no original unprocessed image is stored in Storage**. Synthetic source fixture files are temporary and removed after evidence capture; generation code and their hashes/metadata remain reproducible.

For each fixture across both services/configured modes, actual SQL confirms: ready attachment; capacity reservation equals processed byte count; Storage object size equals it; immutable writer SHA-256 equals processed bytes; exactly one dispatch and one genuine original-response HMAC receipt. Private GET bytes pass request-bound integrity verification, and prepared input's Base64 JPEG bytes equal those stored. Every selected image is retained. This uses the existing server preparation and QA-owner integrity reader, not a new production metadata endpoint or full HTTP authorization acceptance.

Total processed reservation was **72,192 bytes**, never original byte sizes. Wallet records remain unchanged, with **zero Energy executions, zero count records and zero provider calls**. No pricing, FX, multiplier, reservation, settlement or provider-accounting code changed.

Cleanup used settlement-bound claims, actual Storage DELETE/fresh absence checks and acknowledgments. Final QA has **10 writers, 10 dispatches, 10 genuine receipts and 10 confirmed cleanups; zero objects, reserved bytes, unresolved uploads, Energy executions or counts**. No receipt fabrication, force settlement or force release occurred. New QA containers are stopped with durable audit history retained.

## Executed checks

- **20 actual WASM processing cases passed**: ten in Node and ten in pinned Edge, independently inspected; all ten cross-runtime outputs byte-identical.
- **10 actual processed Storage/provenance/preparation cases passed**, including authenticated preflight, ready/finalize, integrity, capacity and real cleanup.
- **40 affected application tests passed**, zero failures/skips: processing/storage/input/writer/orchestration (36), authority (4). Includes the new alpha-order regression. Unaffected financial/Edge billing matrices were preserved rather than rerun.
- **Three strict TypeScript projects passed**: retained WP06A9 image/production handler, new WP06C1 diagnostic, retained WP06B4 engine/handler/store dependency project.
- New JS/Python harness syntax checks passed. Native Objective-C inspector compiled and decoded the real files successfully.
- All nine extracted package file hashes and **all 180 migration hashes** preserved. No migration was needed.
- Four original quarantine lifecycle snapshots and actual backend manifests are byte-identical: A **1,048,620**, B2 **110**, C **44**, A9 **22** reserved bytes. Original quarantine containers/data were not changed.

Reproduction: run tests/furgo_wp06c1_integrity.py; generate fixtures with furgo_wp06c1_fixtures.py; run `node --experimental-strip-types supabase/tests/furgo_wp06c1_actual.mjs`; compile furgo_wp06c1_inspect.m using `clang -fno-modules -fobjc-arc ... -framework Foundation -framework CoreGraphics -framework ImageIO`; inspect input/node/edge files into the named /tmp JSON files; run furgo_wp06c1_edge_qa.py init/run then furgo_wp06c1_verify.py. Connected setup is `FURGO_WP06A9_ENV=accept-c1 python3 supabase/tests/furgo_wp06a9_qa.py init`, then the connected runner in a fresh dedicated QA checkpoint. The retained stopped resources must not be reset to rerun; use a separately authorized disposable target. Exact fixtures/results/hashes and test logs are in the artifacts below.

## Exact changed files

Changed existing files (this work package only):

- `supabase/WP06_FINAL_GATE_REGISTER.md`
- `supabase/functions/_shared/furgo-ai-image-processing.ts`
- `supabase/functions/furgo-ai-image/index.ts`
- `supabase/tests/furgo-ai-image-processing.test.mjs`

New files:

- `supabase/WP06C1_ACTUAL_WASM_ACCEPTANCE.md`
- `supabase/WP06C1_APPLICATION_TESTS.txt`
- `supabase/WP06C1_CONNECTED_ACCEPTANCE.json`
- `supabase/WP06C1_DEPENDENCY_INTEGRITY.json`
- `supabase/WP06C1_EDGE_PROCESSING.json`
- `supabase/WP06C1_INDEPENDENT_INSPECTION.json`
- `supabase/WP06C1_NODE_PROCESSING.json`
- `supabase/WP06C1_QA_RESTORATION.json`
- `supabase/WP06C1_QA_SETUP.txt`
- `supabase/WP06C1_QUARANTINE_PRESERVATION.json`
- `supabase/WP06C1_TYPESCRIPT.json`
- `supabase/WP06C1_VERIFICATION.json`
- `supabase/tests/furgo_wp06c1_actual.mjs`
- `supabase/tests/furgo_wp06c1_connected.mjs`
- `supabase/tests/furgo_wp06c1_edge.ts`
- `supabase/tests/furgo_wp06c1_edge_qa.py`
- `supabase/tests/furgo_wp06c1_fixtures.py`
- `supabase/tests/furgo_wp06c1_inspect.m`
- `supabase/tests/furgo_wp06c1_integrity.py`
- `supabase/tests/furgo_wp06c1_preservation.py`
- `supabase/tests/furgo_wp06c1_tsconfig.json`
- `supabase/tests/furgo_wp06c1_verify.py`

All other captured pre-task implementation, tests and evidence remain byte-identical. The active gate register records C-01 as partially accepted through C1; all prior reports are preserved.

## Remaining boundaries

**WP06C.2:** actual malformed/truncated/polyglot and unsupported/animated input handling; decompression bombs and boundary dimensions/bytes/pixels; decoder/output metadata edge cases; worst-case CPU/RSS/WASM allocation, timeouts and concurrency/cancellation under intended worker limits. Existing mock negative tests are not this acceptance. No new adversarial-resource package was implemented here.

**WP06C.3:** actual pinned static asset installation/bundling and integrity in the real CLI/deployment build, production URL resolution/cold start, deployed user-worker permissions and quotas, fail-closed initialization and unavailable asset behavior; real image handler/HTTP integration as assigned by the consolidated register. A local diagnostic mount does not prove production packaging.

Full private/staff HTTP authorization, signed URL/consent decisions, real least-privilege integrity access, actual OpenAI counting/vision/billing, hosted writer closure/retries, verifier/HMAC deployment, accounting scale, account deletion/legacy financial retention and main/customer-document migration compatibility remain mandatory gates.

**Production image eligibility remains disabled for both models.** No live OpenAI calls, hosted/staging operations, paid resources, main-workspace changes, merges, commits or pushes occurred. Stop after WP06C.1; WP06C.2 was not begun.
