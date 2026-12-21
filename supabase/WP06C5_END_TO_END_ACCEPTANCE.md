# WP06C.5 — End-to-End Image Integration Acceptance

**PASS for the scoped local backend workflow with deterministic mock counting and generation. Production activation remains unapproved.** WP06C.2 and WP06C.4 conditional resource, worker lifecycle, JWT and hosted gates remain unresolved. This is not real OpenAI counting, vision, image prompt-injection or billing acceptance.

Work was confined to `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`, branch `codex/furgo-ai-integration`, HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854`. The original main workspace was not modified. The baseline was 180 migrations; one confirmed history integration defect required a focused additive migration, bringing the final count to **181**. Every previous migration and prior implementation/evidence file retains its baseline hash, except the deliberately updated consolidated gate register whose original bytes are saved in `WP06C5_GATE_REGISTER_BEFORE.md`.

## Connected execution and acceptance matrix

Sixteen representative cases passed using actual local Auth password sessions, PostgREST, PostgreSQL, the production image function and WASM loader, private Storage, and immutable writer/terminal receipt records. Both Pet Assistant and AI Nutritionist run in Instant and Think modes. A QA-only Edge controller composes the existing unmodified input, authority, execution store, engine, safety and settlement modules with deterministic providers. Production execution modules staged inside its worker tree are byte-identical (`WP06C5_EXEC_MODULES.json`). This is a QA composition of real execution modules, not acceptance of an activated production provider transport or customer UI.

The matrix includes one JPEG and three-image JPEG/PNG requests, text-only, insufficient funds and explicit fresh-child continuation, cached input, duplicate/concurrent execution, failure, unknown usage, provider interruption, deletion/withdrawal after reservation before claim, excess reported usage, valid partial output and pet/service-wallet isolation. See `WP06C5_CONNECTED_RESULTS.json` for request, conversation, attachment IDs, HTTP statuses, input hashes, usage, settlement and independent wallet observations. The 449-case C4 matrix was reused, not rerun.

| Case | Service / mode | Images | Opening | Reserved | Charged | Released | Closing | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| pa_instant | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 9.16875000 | 13.27500000 | 990.83125000 | completed |
| pa_think | pet_assistant / think | 3 | 990.83125000 | 342.56250000 | 90.84375000 | 251.71875000 | 899.98750000 | completed |
| nutrition_instant | nutritionist / instant | 3 | 1000.00000000 | 26.93250000 | 11.00250000 | 15.93000000 | 988.99750000 | completed |
| nutrition_think | nutritionist / think | 1 | 988.99750000 | 411.07500000 | 109.01250000 | 302.06250000 | 879.98500000 | completed |
| text_only | pet_assistant / instant | 0 | 899.98750000 | 15.95868750 | 2.26687500 | 13.69181250 | 897.72062500 | completed |
| insufficient | pet_assistant / instant | 1 | 0.00000000 | 0.00000000 | 0.00000000 | 0.00000000 | 0.00000000 | paused |
| continuation | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 9.16875000 | 13.27500000 | 990.83125000 | completed |
| concurrent_duplicate | pet_assistant / instant | 1 | 897.72062500 | 22.44375000 | 9.16875000 | 13.27500000 | 888.55187500 | completed |
| failed | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 0.00000000 | 22.44375000 | 1000.00000000 | failed |
| unknown_usage | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 0.00000000 | 22.44375000 | 1000.00000000 | completed |
| interrupted | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 0.00000000 | 22.44375000 | 1000.00000000 | recovery_pending |
| delete_before_claim | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 0.00000000 | 22.44375000 | 1000.00000000 | authorization_expired |
| withdraw_before_claim | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 0.00000000 | 22.44375000 | 1000.00000000 | authorization_expired |
| overage | pet_assistant / instant | 1 | 1000.00000000 | 22.44375000 | 22.44375000 | 0.00000000 | 977.55625000 | limit |
| partial | pet_assistant / instant | 1 | 977.55625000 | 22.44375000 | 9.16875000 | 13.27500000 | 968.38750000 | limit |
| pet_isolation | nutritionist / instant | 1 | 879.98500000 | 26.93250000 | 11.00250000 | 15.93000000 | 868.98250000 | completed |

All numbers are Energy, at eight decimals. Opening/closing rows are per case and per wallet, not a single chronological account balance. `interrupted`, `delete_before_claim` and `withdraw_before_claim` show final balances after the approved existing stale-execution recovery. Each first recovery returned true and a second returned false. The QA clock aged only those new execution records by six minutes; it did not settle Storage writers or release uncertain Storage capacity. The paused request created no ledger charge. Continuation used an explicit new child request and fresh image/identity after a separately recorded synthetic 1,000 Energy funding event; it did not resume through a text-only fallback.

The concurrent case used two simultaneous HTTP submissions; one generated and settled, the other was rejected; a later replay returned 400 with no additional charge. All generated image cases prove a final dispatch claim existed before the mock provider ran. Deletion and consent withdrawal before claim yielded zero generation calls. Provider interruption retained the reservation until recovery. Unknown/unreliable usage and failed outcomes charged zero under the existing policy; the valid partial response retained actual-usage charging. The overage case deliberately reported usage above the request reservation and the customer charge was capped at the reserved 22.44375000 Energy.

## Financial reconciliation

Synthetic initial wallets totaled **6,000.00000000 Energy**, plus explicit continuation funding of **1,000.00000000**. Actual SQL reconciliation after all cases:

| Measure | Energy |
| --- | ---: |
| Total opening plus explicit funding | 7000.00000000 |
| Total reservations across executions | 1047.89868750 |
| Total customer charges | 283.24687500 |
| Total unused/recovered releases | 764.65181250 |
| Final wallet sum | 6716.75312500 |

Reserved = charged + released; opening plus funding − charges = closing. Sixteen execution records, fifteen ledger entries (paused parent excluded), fifteen image count records, twelve audited image mock dispatches and one text mock generation reconcile. No negative wallet, unfinished execution or unclaimed image mock dispatch remains. Each settled request has exactly one ledger entry; independent service wallets remain unchanged by the other service's execution. Uploading and signed preview retrieval left Energy unchanged for every successful upload. Cleanup/expiry left the complete wallet snapshot hash unchanged (`WP06C5_RECONCILIATION.json`).

Mock image input counting returns **1,800 aggregate input tokens** solely as a deterministic fixture, not an exact-model formula or verified upper bound. The ordinary aggregate provider fixture returns input 1,300, cached 300 and output 120; diagnostic image 700 and reasoning 30 are not added again. Persisted usage is exactly `{input:1300,cached:300,output:120}`. Count and generation share the same frozen authorized input and equal payload hashes, and retain all selected images. The request input limit remains 4,000; normal output caps remain Instant 400 / Think 800, and the existing affordable minimums, 105% reservation, immutable pricing/FX snapshots, service multipliers (1.25 / 1.50), FX 4.5, Energy conversion and decimal policy are unchanged. Financial fixture prices and recorded provider MYR values are simulated accounting, not actual provider billing.

## Actual image processing and Storage

The accepted `@imagemagick/magick-wasm@0.0.47` production loader and static asset were reused without upgrades, embedded diagnostics, mock processing or package downloads. The function-relative asset is `supabase/functions/furgo-ai-image/magick.wasm`; its SHA-256 remains `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`. Existing package integrity and CLI packaging evidence remains byte-identical.

The complete workflow produced nineteen successful bounded uploads. Each selected image was a separate sequential upload, with a completed HTTP response and real writer receipt before moving on. Because C2/C4 worker CPU/memory lifecycle gates remain open, the disposable local parent image runtime was recycled between completed uploads. This does not establish repeated-worker or hosted service compatibility, and no uncertain write was retried. Normal worker limits remain 256 MiB and 2 CPU seconds, with the 512 MiB shared QA container limit unchanged. Original limits, including 10 MiB input, 8,192-pixel edge, 12 MP, three images, output 1,280 pixels and JPEG quality 85, were not reduced.

The following actual retrieved Storage outputs were independently decoded with the accepted macOS ImageIO/CoreGraphics inspector and a separate JPEG marker parser. Production header validation and immutable writer byte/hash records were compared against the same output bytes.

| Input | Original dimensions / bytes | Processed dimensions / bytes | Independent result |
| --- | --- | --- | --- |
| orientation6.jpg | 1800×1200 / 42,604 | 853×1280 / 10,301 | Native JPEG, correct pixels/dimensions, metadata removed |
| transparent.png | 600×400 / 3,228 | 600×400 / 3,009 | Native JPEG, correct pixels/dimensions, metadata removed |
| png_metadata.png | 900×600 / 4,947 | 900×600 / 6,478 | Native JPEG, correct pixels/dimensions, metadata removed |

Orientation 6 was verified by the expected quadrant rotation `[2,0,3,1]`, with JPEG tolerance ≤4 per channel, before resize to 853×1280. Smaller PNGs were not enlarged. Transparent input was correctly composited onto white. Native decoding and JPEG markers show no EXIF, GPS, XMP, private comments, APP1–APP15 or COM metadata; synthetic private markers are absent. Original fixtures positively contain GPS/EXIF, alpha or PNG private metadata. Metadata PNG becomes larger after JPEG conversion (4,947→6,478 bytes); compression is not promised for every source. Full evidence is in `WP06C5_INDEPENDENT_PROCESSING.json`, `WP06C5_INPUT_INSPECTION.json` and `WP06C5_OUTPUT_INSPECTION.json`. These are integrated output spot checks; accepted C1–C3 processing suites were reused rather than rebuilt.

Final SQL and independent backend reconciliation:

| Item | Final count / bytes |
| --- | ---: |
| Issued writers | 19 |
| Genuine terminal receipts | 19 |
| Confirmed actual cleanup acknowledgments | 19 |
| Storage objects / backend files | 0 / 0 |
| Active, pending or uncertain C5 reserved bytes | 0 |
| C5 unresolved upload attempts | 0 |
| Total historical released Storage bytes | 127967 |
| Accounting discrepancy | 0 |

Expiry was exercised using a QA-aged attachment: owner view changed from 200 to 400, history omitted the expired ID, and capacity stayed reserved until the existing cleanup claim → actual Storage DELETE → matching generation/token acknowledgment completed. Remaining images were deleted through authenticated owner endpoints. No terminal receipts were fabricated and no protective triggers/RLS were bypassed. Original images were never written to private Storage. Four temporary C5 synthetic original copies were removed after verification; derived processed evidence and accepted original fixture sources remain available.

## Confirmed defect and correction

**Fresh conversation reload could not discover attached images.** Before correction, conversation list and history returned 200 and the user message, but history contained no image IDs. A fresh client without cached upload receipts could not obtain the IDs needed for authorized retrieval. `WP06C5_HISTORY_DISCOVERY_BEFORE.json` records expected one attachment and actual null association.

New migration `supabase/migrations/20261219090000_furgo_ai_history_image_references.sql` preserves the current `public.furgo_ai_history(uuid,bigint)` signature, current-access/ownership and generation guards, pagination, sequence encoding and text-only response shape. It adds optional ordered opaque `image_ids` only to user messages with a same-owner/request/service/conversation immutable image binding that is still ready, unexpired and eligible for historical/current-generation viewing. It returns no private path or signed URL and adds no privileges.

After correction, a fresh real Auth session discovers the conversation and ordered IDs from history, obtains an owner-authorized signed URL and retrieves the image with the expected SHA-256. Foreign history returns 403; text-only shape is unchanged; three-image order is preserved; expired and deleted references disappear. See `WP06C5_HISTORY_DISCOVERY_AFTER.json` and cleanup evidence. Clean installation of all 181 migrations passed; authenticated history execution remains allowed, anonymous execution denied and SECURITY DEFINER retained (`WP06C5_CLEAN_INSTALL.json`). All prior 180 migration hashes are unchanged. This is the only production application/database change in C5.

QA fixture corrections were separate: numeric values were retrieved as SQL text for exact decimal assertions; an inherited Instant-only request helper was corrected to pass the requested mode, retaining the rejected immutable request; long-running local service credentials were renewed in C5 only and valid customer sessions reauthenticated; worker imports were staged as byte-identical production modules inside the pinned bundler's module tree. The initial isolation fixture incorrectly expected an unexposed-schema 406: the exposed-but-unprivileged QA schema correctly returns authenticated 403 / anonymous 401 with SQLSTATE 42501. Exact status/code and ACL denials are now asserted. No assertion was skipped or weakened. An exhausted Docker default network pool was resolved by creating one checked non-overlapping internal test subnet, without pruning or reconfiguring existing QA networks.

## Privacy, failure protection and production isolation

Production record-count, reserve-image and final image-claim RPCs remain fail-closed and returned actual HTTP 403 / SQLSTATE 42501 before QA mapping. The C5-only schema wrappers are restricted to service_role; actual authenticated/anonymous HTTP calls are denied with SQLSTATE 42501 and both roles lack schema usage/function execution. The local mock controller requires an additional private QA key and a valid Auth user; a valid customer without that key receives 401. Director foreign history is denied. Neither configured model is production image-eligible; both application capability records remain unverified/false. No mock result is submitted to a real provider dispatch transport.

Actual payload checks enforce the same frozen authorized image identity for count and generation, `store:false`, all selected image entries, no service/anon/QA credentials and no synthetic private metadata bytes. Pet isolation excludes the other pet's context and prior Nutritionist markers. This checks representative synthetic inputs and existing minimized prompt construction; it is not a real-provider privacy or vision acceptance. Signed URLs remain owner-authorized bearer URLs with the previously accepted TTL policy; C4's revoked JWT/PostgREST preflight boundary remains open. The production least-privilege reader/integrity authority still requires deployment acceptance; a service-only QA integrity adapter does not close that gate.

A separate actual production-upload interruption used a valid 4,000×3,000 PNG (52,748 bytes), with an explicitly fault-injected **64 MiB** user-worker limit instead of normal 256 MiB. Runtime logs confirm worker memory termination and HTTP 546 `processing_unavailable`. Protected database state and financial snapshot hashes remain identical, no writer or new obligation was issued and Energy stayed 888.55187500 (reserved/charged/released zero). Measured end-to-end instrumented duration was 9,656 ms, including reconciliation; this is not a decode CPU benchmark, and the exact termination instruction is not observable. No C5 peak RSS/CPU headroom claim is made. `WP06C5_PROCESSING_INTERRUPTION.json` and sanitized `WP06C5_RUNTIME_LOGS.json` retain the evidence.

## Executed checks and preservation

| Check | Verdict |
| --- | --- |
| Connected representative workflow | 16/16 passed |
| Actual uploads / writer receipts | 19/19 each |
| Independent native output cases | 3/3 passed |
| Resource interruption / state preservation | Passed, HTTP 546 and no new obligations |
| History discovery before/after, ordering, owner/foreign, text shape | Confirmed defect then passed correction |
| Actual expiry/delete/capacity and Energy reconciliation | Passed |
| Mock-controller and client-schema isolation plus ACLs | Passed |
| Relevant engine, image-input and image-Energy application tests | 37 passed, 0 failed, 0 skipped |
| Strict TypeScript, C5 execution composition and imported modules | Passed (`WP06C5_TYPESCRIPT.txt`, no diagnostics) |
| C5 JS/Python syntax checks | 17 files passed |
| Clean migration installation | 181 passed; previous 180 hashes preserved |
| Previous implementation/evidence inventory | 697/698 byte-identical; intentional gate update has byte-identical before-copy |
| Original quarantine/backend preservation | All four unchanged |
| C4 unresolved reservation/backend preservation | 372 bytes unchanged |

Quarantines remain: Original A **1,048,620** bytes, B2 **110**, C **44**, WP06A.9 **22**. Their database snapshots and backend manifests are byte-identical (`WP06C5_QUARANTINE_PRESERVATION.json`). The separate C4 pending 372-byte in-flight registration and empty backend match accepted C4 evidence exactly (`WP06C5_C4_PRESERVATION.json`). Their database running states were restored and Storage services were not started. No unresolved record was force-settled or released.

All fourteen C5 containers, including clean-install and expired-key evidence containers, are stopped. Audit volumes, database records, networks, processed evidence and mode-0600 private fixture state remain retained. The C5 backend manifest is empty. No original QA environment was reset or pruned. See `WP06C5_QA_RESTORATION.json`. There were zero hosted operations, OpenAI counting/generation HTTP calls, paid calls, staging operations, main-workspace writes, commits, merges or pushes.

## Remaining production gates and scope boundary

C2/C4 CPU headroom, repeated-worker CPU termination, pooled/shared process memory and OOM, concurrency at deployment scale, worker lifecycle, hosted JWT/gateway/session revocation and resource compatibility remain open. Sequential bounded C5 uploads and fault injection do not close them. C3 local packaging remains accepted; no hosted deployment/resource claim is added.

All WP09 gates remain: actual configured-model multimodal counting compatibility and identical generation accounting; real image input billing/actual usage and pricing; actual vision and image prompt-injection/safety acceptance; hosted Storage writer closure and retry limitations; verifier-key/HMAC secret deployment and integrity-reader least privilege; accounting performance at scale; full account deletion and legacy financial retention; main migration/customer-document compatibility. WP07 UI and WP08 monitoring/automation remain outstanding. The production image capability and accounting eligibility controls remain disabled. No limit, model, infrastructure cost or processing architecture was silently changed.

**Stop point: WP06C.5 only.** No WP06 Final Review or WP07 implementation was begun. Exact C5 changes relative to the initial uncommitted baseline are listed below and in `WP06C5_CHANGED_FILES.json`; prior WP06 changes are preserved separately in the baseline inventory.

```text
supabase/WP06C5_APPLICATION_TESTS.txt
supabase/WP06C5_BACKEND_MANIFEST.json
supabase/WP06C5_BASELINE.json
supabase/WP06C5_C4_PRESERVATION.json
supabase/WP06C5_CHANGED_FILES.json
supabase/WP06C5_CLEAN_INSTALL.json
supabase/WP06C5_CLEAN_INSTALL_LOG.txt
supabase/WP06C5_CLEAN_NETWORK_PROBE_ERROR.txt
supabase/WP06C5_CLEAN_SETUP_CORRECTIONS.json
supabase/WP06C5_CONNECTED_RESULTS.json
supabase/WP06C5_END_TO_END_ACCEPTANCE.md
supabase/WP06C5_EXEC_INITIAL_LOG.txt
supabase/WP06C5_EXEC_MODULES.json
supabase/WP06C5_GATE_REGISTER_BEFORE.md
supabase/WP06C5_HISTORY_DISCOVERY_AFTER.json
supabase/WP06C5_HISTORY_DISCOVERY_BEFORE.json
supabase/WP06C5_HTTP_MATRIX.json
supabase/WP06C5_INDEPENDENT_PROCESSING.json
supabase/WP06C5_INPUT_INSPECTION.json
supabase/WP06C5_OUTPUT_INSPECTION.json
supabase/WP06C5_PROCESSING_INTERRUPTION.json
supabase/WP06C5_PRODUCTION_ISOLATION.json
supabase/WP06C5_QA_BEFORE_STOP.json
supabase/WP06C5_QA_RESTORATION.json
supabase/WP06C5_QA_SETUP.txt
supabase/WP06C5_QUARANTINE_PRESERVATION.json
supabase/WP06C5_RECONCILIATION.json
supabase/WP06C5_RUNTIME_LOGS.json
supabase/WP06C5_TYPESCRIPT.txt
supabase/WP06C5_VERIFICATION.json
supabase/WP06_FINAL_GATE_REGISTER.md
supabase/migrations/20261219090000_furgo_ai_history_image_references.sql
supabase/tests/furgo_wp06c5_clean_install.py
supabase/tests/furgo_wp06c5_cleanup.mjs
supabase/tests/furgo_wp06c5_connected.mjs
supabase/tests/furgo_wp06c5_exec_main.mjs
supabase/tests/furgo_wp06c5_exec_setup.py
supabase/tests/furgo_wp06c5_execute.ts
supabase/tests/furgo_wp06c5_finish.py
supabase/tests/furgo_wp06c5_gateway.cjs
supabase/tests/furgo_wp06c5_history_probe.mjs
supabase/tests/furgo_wp06c5_http.mjs
supabase/tests/furgo_wp06c5_interrupt_main.mjs
supabase/tests/furgo_wp06c5_interrupt_setup.py
supabase/tests/furgo_wp06c5_main.mjs
supabase/tests/furgo_wp06c5_preserve_c4.py
supabase/tests/furgo_wp06c5_processing_fault.mjs
supabase/tests/furgo_wp06c5_runtime.py
supabase/tests/furgo_wp06c5_schema.sql
supabase/tests/furgo_wp06c5_security.mjs
supabase/tests/furgo_wp06c5_seed.mjs
supabase/tests/furgo_wp06c5_tsconfig.json
```
