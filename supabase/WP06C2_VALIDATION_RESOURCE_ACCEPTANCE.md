# WP06C.2 — validation and resource acceptance

Date: 2026-12-18. Branch `codex/furgo-ai-integration`, committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854`. Resumed the existing implementation; accepted evidence was reused. **CONDITIONAL PASS for local resource protection and WP06C.3 packaging development only. Hosted compatibility is not established; production image eligibility stays disabled. WP06C.3 was not begun.**

## Separate verdicts

| Area | Verdict |
| --- | --- |
| A | PASS local malformed-input protection |
| B | CONDITIONAL PASS bounded local resource protection; CPU margin/reuse limitations retained |
| C | CONDITIONAL PASS for WP06C.3 packaging development only |
| D | NOT ESTABLISHED; production activation blocked |

## Resource contract and sources

The current [official hosted limits](https://supabase.com/docs/guides/functions/limits) specify 256 MB per worker, 2 seconds actual CPU per worker excluding asynchronous I/O, 150 seconds Free-plan wall duration and 150 seconds request idle timeout. Bundle limits are 20 MB with CLI bundling or 5 MB server bundling. The page does not establish a numerical invocation-body cap; none is inferred from bundle limits. The [self-hosted guide](https://supabase.com/docs/guides/self-hosting/self-hosted-functions) distinguishes shared container budgets from individual workers. Its self-hosted defaults are not hosted quotas. [Status codes](https://supabase.com/docs/guides/functions/status-codes) describe resource cancellation; local error reasons/logs distinguish actual limits from a stale retired worker. Sources were checked 2026-12-18; exact record: `WP06C2_RESOURCE_SOURCES.json`.

Local runtime: cached `public.ecr.aws/supabase/edge-runtime:v1.80.0`, image `sha256:67d7012508f07b252223480ab6b32586a320b29fa92cf8f814b0a85e247f504e`. Actual user workers: 256 MiB, 2000ms soft/hard CPU, 150000ms wall; shared diagnostic container 768 MiB and two CPUs, 100ms allocation sampling. This diagnostic container size is not a hosted allowance. Verified dependency `@imagemagick/magick-wasm@0.0.47`; all nine cached extracted files match C1 package hashes. SRI `sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==`; WASM SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`. No upgrade or download.

## Confirmed defects and focused corrections

1. The old body reader accepted misleading, negative, fractional and mismatched Content-Length and retained chunks before a full concatenation. The shared reader now accepts valid digit lengths (including leading zeros), requires an exact declared/actual match, bounds missing-length streams to 10 MiB, cancels overflow, and uses one destination buffer. Validation runs before cold WASM initialization.
2. JPEG validation accepted a first real EOI followed by another JPEG or a hidden suffix ending in fake EOI. It now walks entropy stuffing/restarts and progressive scans and requires the real terminator to end the upload. Actual progressive JPEG acceptance confirms this does not reject the tested valid format.
3. Native cache area is an exclusive threshold: setting exactly 12,000,000 rejected valid images at the approved 12 MP boundary with `CacheResourcesExhausted`. A larger memory budget alone did not correct it. The minimal threshold `MAX_PIXELS + 1` succeeds, with input validation still capped at 12,000,000 pixels; memory remains 96 MiB, map/disk zero. Before/after diagnostic artifacts are retained.
4. A worker-local upload slot bounds body-through-transfer overlap. Two simultaneous requests to one worker produce one accepted request and one sanitized rejection before decode; independent workers remain separately limited.

No Energy/provider accounting or database changes. All 180 migrations are byte-identical to C1. The white-background transparency correction, capacity admission, durable provenance, authenticated receipt and uncertainty contracts remain intact. Approved limits remain 10 MiB / three images / 8192 input edge / 12 MP / 1280 output edge / quality 85.

## Actual malformed-input matrix

Each row was executed with actual WASM in Node and in a pinned Edge user worker; 33/33 classifications agree. Accepted metadata fixtures are re-encoded and stripped. Early rejection is recorded by decoderCalls=0; decoder-required corruptions fail generically.

| Fixture | Node | Edge HTTP | Node stage / decoder calls |
| --- | --- | --- | --- |
| empty (0 B) | invalid_image | 400 | header / 0 |
| truncated_png (25 B) | invalid_image | 400 | header / 0 |
| truncated_jpeg (831 B) | invalid_image | 400 | header / 0 |
| invalid_png_structure (35 B) | invalid_image | 400 | header / 0 |
| invalid_jpeg_structure (8 B) | invalid_image | 400 | header / 0 |
| fake_png_signature (72 B) | invalid_image | 400 | header / 0 |
| heic (52 B) | invalid_image | 400 | header / 0 |
| gif (46 B) | invalid_image | 400 | header / 0 |
| webp (52 B) | invalid_image | 400 | header / 0 |
| apng (176 B) | invalid_image | 400 | header / 0 |
| zero_width (156 B) | invalid_image | 400 | header / 0 |
| zero_height (156 B) | invalid_image | 400 | header / 0 |
| dimension_over (156 B) | image_too_large | 400 | header / 0 |
| pixels_over (156 B) | image_too_large | 400 | header / 0 |
| oversize_header_claim (156 B) | image_too_large | 400 | header / 0 |
| mobile_4032x3024_header (156 B) | image_too_large | 400 | header / 0 |
| compressed_oversized_15MP (51306 B) | image_too_large | 400 | header / 0 |
| bad_png_crc (156 B) | processing_failed | 400 | decode / 1 |
| png_no_idat (45 B) | invalid_image | 400 | header / 0 |
| png_duplicate_ihdr (181 B) | processing_failed | 400 | decode / 1 |
| png_trailing (189 B) | invalid_image | 400 | header / 0 |
| jpeg_trailing_eoi (861 B) | invalid_image | 400 | header / 0 |
| jpeg_concatenated (1686 B) | invalid_image | 400 | header / 0 |
| png_bad_compression (156 B) | processing_failed | 400 | decode / 1 |
| png_bad_zlib (64 B) | processing_failed | 400 | decode / 1 |
| png_extra_critical (175 B) | processing_failed | 400 | decode / 1 |
| corrupt_exif_segment (861 B) | invalid_image | 400 | header / 0 |
| corrupt_exif_offset (861 B) | accept | 200 | decode / 1 |
| jpeg_embedded_comment (880 B) | accept | 200 | decode / 1 |
| mime_spoof_valid_png (156 B) | accept | 200 | decode / 1 |
| below_10MiB (10485759 B) | accept | 200 | decode / 1 |
| at_10MiB (10485760 B) | accept | 200 | decode / 1 |
| above_10MiB (10485761 B) | image_too_large | 400 | body / 0 |

Additional actual streaming checks: absent Content-Length at 10,485,760 bytes succeeds; +1 byte fails before initialization/decode. Direct helper assertions cover invalid declarations, actual mismatch, leading zeros and slot release on failure. Small and 12MP progressive JPEGs succeed after the strengthened JPEG scanner. Initial progressive-fixture generation used a read-only API property; the generator was corrected to `image.settings.interlace`, with the initial harness failure retained.

## Actual resource matrix

Durations below are wall times in milliseconds, not worker CPU accounting. Node CPU is measured separately via process.cpuUsage (user+system). Original failed boundary rows remain in JSON; only affected cases were retested after correction.

| Fixture | Original dimensions / bytes | Processed dimensions / bytes | Node decode ms | Node processing ms | Node CPU ms | Edge result / processing or handler ms |
| --- | --- | --- | --- | --- | --- | --- |
| mobile_3200x2400 | 3200×2400 / 138272 | 1280×960 / 19480 | 108.537 | 620.027 | 731.831 | 200 / 724.220 |
| landscape_12MP | 4000×3000 / 215314 | 1280×960 / 20745 | 123.851 | 851.919 | 1015.406 | 200 / 925.697 |
| portrait_12MP | 3000×4000 / 13692418 | reject: image_too_large | — | 15.826 | 13.100 | 400 / — |
| png_12MP | 4000×3000 / 43015 | 1280×960 / 20253 | 216.300 | 507.934 | 760.266 | 200 / 990.569 |
| entropy_png | 1800×1800 / 9724833 | 1280×1280 / 987899 | 21.833 | 178.270 | 287.878 | 200 / 507.948 |
| alpha_12MP | 3000×4000 / 64180 | 960×1280 / 21202 | 267.333 | 776.789 | 794.142 | 200 / 1409.330 |
| panorama_8192 | 8192×1 / 107 | 1280×1 / 406 | 0.271 | 1.583 | 2.623 | 200 / 18.644 |
| portrait_supported_12MP | 3000×4000 / 8358105 | 960×1280 / 450273 | 212.655 | 488.385 | 539.950 | 200 / 1222.936 |
| alpha16_12MP | 3000×4000 / 155531 | 960×1280 / 8244 | 294.903 | 1301.098 | 1541.245 | 546 instrumented; 200 minimal / 1595.700 |
| progressive_12MP | 3000×4000 / 4956736 | 960×1280 / 443251 | 281.701 | 566.313 | 621.885 | 200 / 1518.591 |

Nine valid resource fixtures succeed in actual processing. The 13,692,418-byte portrait is intentionally rejected by the existing original-size cap; an 8,358,105-byte portrait exercises the same 12MP dimensions successfully. Apple ImageIO/CoreGraphics independently decoded all ten output JPEGs (nine resource fixtures plus the small progressive compatibility fixture) and confirmed dimensions, depth and absence of EXIF/GPS/IPTC/TIFF. Independent JPEG marker inspection found no APP1–APP15 or comment payloads. Byte sizes match trusted processing metadata. Orientation landmark acceptance is retained from C1; no orientation code changed.

## CPU, memory, reuse and concurrency reconciliation

- Cold WASM initialization is measured separately in each row JSON (roughly 82–170ms in the sampled worker runs). The corrected observer sees 66,387,968 bytes of linear memory after a cold 12MP PNG; a subsequent small warm request retains that exact size. Native objects are disposed, but a reusable WASM heap retains its high-water allocation. Node corrected repeat tests retain 94,371,840 bytes without progressive growth across the three measured iterations.
- A 12MP 16-bit RGBA PNG produced CPU soft/hard-limit cancellation with detailed instrumentation under 2 seconds. With the same 256 MiB but diagnostic 10-second CPU allowance, it succeeded: 1634.021ms processing, 1938.967ms handler wall, 94,633,984-byte linear memory. That diagnostic is not target-limit acceptance. A minimal direct production-module run without WASM observer/image Proxy succeeded under the original 256 MiB/2-second CPU limit: 1595.700ms handler / 1708.130ms client wall, JPEG 8244 bytes, matching SHA-256 `345cf02cf797a4e0937db82798c83e5f6087297e6da5c105abb0479bab2cef5f`. Therefore this is measured CPU sensitivity/headroom uncertainty, not proof that this valid format cannot fit.
- Minimal-run post-request V8 used heap 11,616,328 bytes and external memory 113,571,576 bytes. These are post-request statistics from the [pinned worker API](https://github.com/supabase/edge-runtime/blob/v1.80.0/ext/workers/user_workers.js), not an exact peak or total RSS. WASM linear memory overlaps external allocation; do not add it again. Instrumented `peakMallocedMemory` is a V8 counter, not total per-worker peak. Initial zero observer values reflect unavailable instrumentation and were corrected by installing observation before dynamic dependency import.
- Shared runtime cumulative process peak RSS was 762,108 KiB (~744.25 MiB) across the main service, active/retired isolates and shared state; it is not an individual worker memory measurement. The clean minimal comparison process peak was 415,600 KiB (~405.86 MiB), also not individual-worker usage. Auxiliary Node alpha16 fixture generation shares its process high-water RSS/linear memory; it cannot be attributed solely to production processing.
- Five initial and three corrected Node repeated uploads succeeded. A reused Edge worker returned four successful mobile uploads, then CPU hard-limit cancellation on the fifth. A following triple-preparation request against that retired cached worker failed with InvalidWorkerResponse; a fresh-worker triple test succeeds. This identifies a lifecycle/CPU reuse gate, not an image-loss workaround.
- Fresh-worker three-image preparation retained all three 987,899-byte images, 3,951,669 encoded characters, and six authorization checks; 303.867ms wall, V8 used heap 12,594,344 bytes / external 15,882,747 bytes afterward. No decoder is required for preparation.
- One-worker concurrency: one success / one sanitized pre-decode rejection. Two independent workers both succeed with bounded overlap (~2.1s wall each). A local 64 MiB large-image experiment is terminated by the memory fence, and a 1500ms wall fence cancels a deliberately delayed 2500ms request. The earlier tiny-image success at 64 MiB is not a 64 MiB operating claim. No unbounded workload was executed.

The supported local evidence envelope is the exact tested bounded fixtures and concurrency, not every legal compressed input. CPU headroom, reused-worker retirement/retry behavior, deployment concurrency and peak allocation accounting remain production gates. Practical options requiring a future scoped decision are optimization and renewed same-budget acceptance, an explicitly provisioned separately bounded processor, or an explicitly approved input-policy change. No paid service, new dependency, bit-depth exclusion or lower limit was introduced. Extending wall duration alone does not increase the documented CPU budget.

## Full upload path and regression acceptance

The disposable `accept-c2` database installed 180 unchanged migrations. Three real synthetic images traversed bounded body reading, actual WASM, hashing, real private Storage upload, durable writer provenance and genuine response receipt verification. Stored objects are processed JPEGs; total processed capacity is 1,457,652 bytes. Three-image private retrieval, integrity verification and exact-request preparation succeed (146.481ms wall / 118.847ms measured Node CPU). Upload-phase maximum RSS was 221,392 KiB; preparation post-RSS 263,286,784 bytes, measured separately from Edge workers.

Compressed oversize, concatenated JPEG, over-limit body and bad CRC were rejected before any writer or Storage dispatch in the real integration check. Wallet state is unchanged; Energy executions, counting records and provider calls are zero. Successful writes were cleaned only by the approved claim → actual Storage DELETE → acknowledgment path: three writers, three receipts and three confirmed cleanups retained, zero objects/reserved bytes/unresolved uploads. Resource-fence tests precede durable writer obligations; they do not prove a post-dispatch death closes a writer. Existing lost-response/uncertain-receipt regressions remain passing and unresolved states must remain reserved.

Focused application results: **51 passed, 0 failed, 0 skipped** across processing/body, image input, Storage, writer orchestration and ordinary text-only engine behavior. Three strict TypeScript projects pass (`furgo_wp06a9`, `furgo_wp06c1`, `furgo_wp06b4`). Final new harness syntax checks pass. Unaffected financial matrices and prior Storage experiments were not repeated. Runtime logs contain neither synthetic private sentinels nor provider-key prefixes; tests use synthetic images and local-only endpoints. Generic resource errors contain no original image, private path or credentials.

## Preservation and restoration

Docker was initially unavailable after interruption. Normal Docker Desktop launch restored the daemon; no reset, prune, global restart or QA replacement was used. Temporary original checkpoint files had disappeared externally, so the recovered baseline is explicitly transcribed in `WP06C2_CHECKPOINT.json`, not represented as surviving raw artifacts. All nine cached dependency files were revalidated.

All 568 pre-resume Supabase files were hashed: 564 are unchanged; the four declared resumed C2 source/register corrections are listed in verification. Earlier accepted reports are preserved. All 180 migration hashes are unchanged; no additive migration was required. Four quarantine logical snapshots and backend manifests remain byte-identical: A 1,048,620; B2 110; C 44; A9 22 reserved bytes. Read-only inspection restored database running states without starting Storage services. No unresolved record was force-settled or released.

The five disposable C2 containers are stopped with audit data retained and no OOM-kill flag. The Docker daemon was left running to avoid disrupting other use. 46 generated synthetic original files were removed after recording their size/hash; derived JPEGs and all audit evidence remain. No original image was uploaded to Storage. See `WP06C2_VERIFICATION.json` and `WP06C2_QA_RESTORATION.json`.

## Exact WP06C.2 changed files

This is the C2 change set, not a claim that all previously uncommitted WP06 files belong to C2. Three production files are listed first in the verification record; the remainder are focused tests, harnesses, register and acceptance evidence.

- `supabase/WP06C2_ALPHA16_DIAGNOSTIC.json`
- `supabase/WP06C2_ALPHA16_PLAIN_COMPARISON.json`
- `supabase/WP06C2_APPLICATION_TESTS.txt`
- `supabase/WP06C2_CHECKPOINT.json`
- `supabase/WP06C2_CONNECTED_RESULTS.json`
- `supabase/WP06C2_DEPENDENCY_VERIFICATION.json`
- `supabase/WP06C2_DOCKER_DIAGNOSTICS.json`
- `supabase/WP06C2_EDGE_BODY_EXTRA.json`
- `supabase/WP06C2_EDGE_FINISH.json`
- `supabase/WP06C2_EDGE_RESULTS.json`
- `supabase/WP06C2_EXTRA_EDGE_RESOURCES.json`
- `supabase/WP06C2_EXTRA_NATIVE_INSPECTION.json`
- `supabase/WP06C2_EXTRA_NODE_RESOURCES.json`
- `supabase/WP06C2_FIXTURE_MANIFEST.json`
- `supabase/WP06C2_NATIVE_AREA_BOUNDARY.json`
- `supabase/WP06C2_NATIVE_CACHE_DIAGNOSTIC.json`
- `supabase/WP06C2_NATIVE_INSPECTION.json`
- `supabase/WP06C2_NODE_RESULTS.json`
- `supabase/WP06C2_PROGRESSIVE.json`
- `supabase/WP06C2_QA_RESTORATION.json`
- `supabase/WP06C2_QA_SETUP.txt`
- `supabase/WP06C2_QUARANTINE_PRESERVATION.json`
- `supabase/WP06C2_RESOURCE_SOURCES.json`
- `supabase/WP06C2_RUNTIME_LOGS.txt`
- `supabase/WP06C2_TYPESCRIPT.json`
- `supabase/WP06C2_VALIDATION_RESOURCE_ACCEPTANCE.md`
- `supabase/WP06C2_VERIFICATION.json`
- `supabase/WP06_FINAL_GATE_REGISTER.md`
- `supabase/functions/_shared/furgo-ai-image-body.ts`
- `supabase/functions/_shared/furgo-ai-image-processing.ts`
- `supabase/functions/furgo-ai-image/index.ts`
- `supabase/tests/furgo-ai-image-body.test.mjs`
- `supabase/tests/furgo-ai-image-processing.test.mjs`
- `supabase/tests/furgo_wp06c2_actual.mjs`
- `supabase/tests/furgo_wp06c2_connected.mjs`
- `supabase/tests/furgo_wp06c2_edge.py`
- `supabase/tests/furgo_wp06c2_edge_finish.py`
- `supabase/tests/furgo_wp06c2_extra_resources.mjs`
- `supabase/tests/furgo_wp06c2_fixtures.py`
- `supabase/tests/furgo_wp06c2_main.mjs`
- `supabase/tests/furgo_wp06c2_observe.mjs`
- `supabase/tests/furgo_wp06c2_plain_worker.mjs`
- `supabase/tests/furgo_wp06c2_preservation.py`
- `supabase/tests/furgo_wp06c2_progressive.mjs`
- `supabase/tests/furgo_wp06c2_runtime.py`
- `supabase/tests/furgo_wp06c2_worker.mjs`

## Remaining production gates

WP06C.3 static-asset packaging, genuine production startup/handler configuration and deployment artifact limits remain unaccepted. Embedded/local WASM staging is diagnostic only. Hosted Free-plan CPU headroom, worker reuse/retirement, peak-memory accounting, request-body ingress behavior and bounded concurrency need separately authorized real acceptance. Connected authorization/consent/staff matrices, writer closure/retry limitations, HMAC/verifier deployment, accounting scale, full account deletion, main migration compatibility and actual OpenAI accounting/vision/safety gates remain in the consolidated register. Production image eligibility is false for both configured modes; no actual provider or counting request was made. Stop at WP06C.2.
