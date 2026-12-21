# WP06B.3 — Image Energy reservation and actual-usage settlement

**PASS for isolated local mock-provider accounting. Production image eligibility remains disabled.** No live OpenAI/counting request, hosted operation, paid resource, main-workspace modification, merge, commit or push occurred. WP06B.4, UI, scheduled jobs and real WASM processing acceptance were not started.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`; branch `codex/furgo-ai-integration`; committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854` unchanged. **180 migrations: all 179 accepted migration files retain their hashes; one new focused migration was added.**

## Exact implementation files

- `functions/_shared/furgo-ai-engine.ts` — existing application file modified.
- `functions/_shared/furgo-ai-execution-store.ts` — existing application file modified.
- `functions/_shared/furgo-ai-provider.ts` — existing application file modified.
- `migrations/20261218080000_furgo_ai_image_execution.sql` — new.
- `tests/furgo-ai-image-energy.test.mjs` — new.
- `tests/furgo_wp06b3_continuation_connected.mjs` — new.
- `tests/furgo_wp06b3_edge.ts` — new.
- `tests/furgo_wp06b3_edge_connected.mjs` — new.
- `tests/furgo_wp06b3_edge_setup.py` — new.
- `tests/furgo_wp06b3_financial_connected.mjs` — new.
- `tests/furgo_wp06b3_pet_regression.py` — new.
- `tests/furgo_wp06b3_runtime.d.ts` — new.
- `tests/furgo_wp06b3_security_connected.mjs` — new.
- `tests/furgo_wp06b3_tsconfig.json` — new.

All other prior implementation/tests/evidence retain their starting hashes. Financial and test evidence files are listed in WP06B3_VERIFICATION.json. Existing accepted SQL suites were reused without modifying their source.

## Accounting contract

The existing wallet, execution, execution-entry and settlement mechanism remains the sole financial engine. The original reservation body is retained as one private canonical helper; the public text RPC delegates to it and refuses image-bound requests or children of image-bound parents. Public RPCs are replaced in place to preserve their identities. The image reservation path delegates to that same helper. The actual-usage settlement body is unchanged; original-body hash comparisons are preserved in the migration evidence.

A private immutable count record binds request, owner/service/pet/conversation generation, ordered image IDs and writer integrity, exact model/effort/configuration, prepared-input digest, pricing/FX snapshot IDs and combined token count. It expires after 60 seconds. Server preparation verifies the trusted processed image bytes and dimensions through the accepted WP06B.2 representation. No client estimate is accepted.

Order: exact image authorization → immutable input/context snapshot → mock count of that full input → context revalidation and immutable count record → atomic existing-wallet reservation → request/image/configuration/count revalidation and single durable dispatch claim → mock generation of the same frozen input → existing response capture and settlement. The database rejects image capture before the claim. Disclosure/capture retain image ownership, service, pet, generation, consent, rollout, expiry/deletion and integrity fences; authorized terminal status reads remain available. An already transmitted request cannot be retroactively withdrawn.

Input remains at most 4000 tokens including instructions, user text, pet context, history and all selected images, with at most three unique images. Generation retains store:false and output caps 400 Instant / 800 Think, including reasoning; minimum affordable outputs remain 128 / 256. The reservation uses uncached combined input, existing affordable-output adaptation, 105% buffer and eight-decimal Energy. Pet Assistant uses 1.25; Nutritionist uses 1.50. Wallets remain independent. Original admission/rate/budget gates and one-active-execution protection are inherited from the unchanged reservation body.

The shared engine now accepts a prepared image input only with its server-owned image store and a prepared-input provider method. Ordinary text execution remains on its original path. Actual aggregate input includes images once; cached input is a subset. Aggregate output includes reasoning once. Separate image/reasoning breakdowns are informational. Invalid/missing image usage becomes unverifiable usage, with no customer charge under the existing settlement policy. Valid failed usage records provider cost with zero customer charge. Reliable completed/limited/cancelled partial usage follows existing charging rules. Charges cannot exceed the reservation; released Energy balances reserved minus charged. Full reliable provider cost is retained separately, including overages. Unknown workers retain the approved recovery path; no redispatch or duplicate settlement is introduced.

Insufficient Energy produces the existing durable pause with zero reservation and no generation. Explicit Continue creates a new child request, fresh exact-request images, current snapshots and a fresh count. Parent images/counts cannot be reused. A child of an image request is also denied through the text-only reservation RPC.

## Actual financial acceptance

These are actual local database debit/reservation/settlement/ledger records for synthetic QA wallets and mock provider usage. Provider-cost fields are calculated from immutable QA pricing/FX snapshots; no provider bill was incurred. Mock counters return **1800 total input tokens** for each 1/2/3-image matrix case, isolating combined accounting. This fixed fixture value does not establish real image token formulas. Actual mock usage is input 1300, cached 300 (uncached 1000), aggregate output 120; image_tokens=700 and reasoning_tokens=30 are informational and add no charge.

QA snapshots use FX 4.5; per-million input/cached/output rates are Instant 0.10/0.01/0.50 and Think 1.00/0.05/5.00. These are existing immutable server snapshots, with no frontend price changes.

| Service | Mode | Images | Opening Energy | Reserved | Actual charge | Released | Closing Energy |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pet_assistant | instant | 1 | 1000.00000000 | 22.44375000 | 9.16875000 | 13.27500000 | 990.83125000 |
| pet_assistant | instant | 2 | 990.83125000 | 22.44375000 | 9.16875000 | 13.27500000 | 981.66250000 |
| pet_assistant | instant | 3 | 981.66250000 | 22.44375000 | 9.16875000 | 13.27500000 | 972.49375000 |
| pet_assistant | think | 1 | 972.49375000 | 342.56250000 | 90.84375000 | 251.71875000 | 881.65000000 |
| pet_assistant | think | 2 | 881.65000000 | 342.56250000 | 90.84375000 | 251.71875000 | 790.80625000 |
| pet_assistant | think | 3 | 790.80625000 | 342.56250000 | 90.84375000 | 251.71875000 | 699.96250000 |
| nutritionist | instant | 1 | 1000.00000000 | 26.93250000 | 11.00250000 | 15.93000000 | 988.99750000 |
| nutritionist | instant | 2 | 988.99750000 | 26.93250000 | 11.00250000 | 15.93000000 | 977.99500000 |
| nutritionist | instant | 3 | 977.99500000 | 26.93250000 | 11.00250000 | 15.93000000 | 966.99250000 |
| nutritionist | think | 1 | 966.99250000 | 411.07500000 | 109.01250000 | 302.06250000 | 857.98000000 |
| nutritionist | think | 2 | 857.98000000 | 411.07500000 | 109.01250000 | 302.06250000 | 748.96750000 |
| nutritionist | think | 3 | 748.96750000 | 411.07500000 | 109.01250000 | 302.06250000 | 639.95500000 |

Every row has exactly one reconciled execution entry and an unchanged other-service wallet. Request IDs, input identities, input/output budgets, usage and actual_myr are retained in WP06B3_FINANCIAL_ACCEPTANCE.json.

Additional recorded cases:

| Case | Opening | Reserved | Charged | Released | Closing |
| --- | ---: | ---: | ---: | ---: | ---: |
| affordable_output | 11.81250000 | 11.81250000 | 7.87500000 | 3.93750000 | 3.93750000 |
| affordable_output | 162.42187500 | 162.42187500 | 78.75000000 | 83.67187500 | 83.67187500 |
| explicit_fresh_continuation | 1000.00000000 | 17.71875000 | 9.16875000 | 8.55000000 | 990.83125000 |
| failed_reliable_cost | 1000.00000000 | 17.71875000 | 0.00000000 | 17.71875000 | 1000.00000000 |
| malformed_usage | 1000.00000000 | 17.71875000 | 0.00000000 | 17.71875000 | 1000.00000000 |
| missing_usage | 1000.00000000 | 17.71875000 | 0.00000000 | 17.71875000 | 1000.00000000 |
| cancelled_partial | 1000.00000000 | 17.71875000 | 6.75000000 | 10.96875000 | 993.25000000 |
| valid_partial | 1000.00000000 | 17.71875000 | 6.24375000 | 11.47500000 | 993.75625000 |
| over_reservation | 1000.00000000 | 17.71875000 | 17.71875000 | 0.00000000 | 982.28125000 |
| durable_insufficient_energy_pause | 0.00000000 | 0.00000000 | 0.00000000 | 0.00000000 | 0.00000000 |
| explicit_continue_fresh_images_and_count | 1000.00000000 | 17.71875000 | 7.31250000 | 10.40625000 | 992.68750000 |
| interrupted_worker_existing_recovery | 1000.00000000 | 17.71875000 | 0.00000000 | 17.71875000 | 1000.00000000 |

The durable pause has zero ledger entries and zero generation calls. Its additional Energy requirement is exactly 9.68625, whose existing status serialization may include extra trailing zeros. Continuation rejects reuse of parent attachments. The interrupted-worker case has one exactly-once full release after a simulated six-minute age in disposable QA; this simulation applies to the existing Energy recovery contract, never to Storage closure or original quarantines.

The overage case records actual_myr=0.00675000000000000000000000000000 while reserved and charged Energy both remain 17.71875000. The existing charge cap and separately recorded provider cost preserve Furgo cost absorption. Failed reliable usage has actual cost recorded with zero charge; missing/malformed usage has no reliable provider cost and zero charge. No upload-only or counting-only charge occurs.

## Executed acceptance

- **109/109 application tests passed; zero failures/skips**, including all 100 retained tests and nine new image-energy tests. Counting/generation identity, malformed/missing/out-of-range counts, aggregate image/reasoning double-counting prevention, ordering, duplicates, no generation on failed claim, text-only behavior and original writer/cleanup protections passed.
- **21 settled financial rows**, covering the 12 service/mode/image combinations, affordable output at 200 Instant and 350 Think, explicit fresh continuation, valid partial/cancelled usage, failed/missing/malformed usage and over-reservation. Additional actual pause/recovery rows are captured separately.
- **Nine connected security groups passed**, including the 4000 boundary and overflow rejection, expired/missing tickets, production/ACL/legacy-path denial, stale generation/configuration, immutable counts, capture-before-claim rejection, actual concurrent transactions on one wallet, duplicate claim/settlement, and deletion/consent/rollout/Stop between reservation and claim. Each rejected dispatch has no mock generation. Existing recovery releases the corresponding reservation exactly once.
- **Four connected Edge Runtime mock cases passed**, covering both services and both modes through the shared engine, private Storage, QA-schema count/reservation/claim adapter and actual database settlement. Same immutable count/generation identity, store:false and eight-decimal charges were inspected. QA worker and transport are separate from production customer routes.
- **Historical financial SQL and current text execution/settlement SQL passed.** The accepted real-writer pet-lifecycle regression passed all original 19 positive and 14 denial assertions, plus genuine receipts, actual cleanup and duplicate acknowledgments: exactly seven additional writers/dispatches/receipts/confirmed cleanups, zero objects and reserved bytes afterward. Its shared-history wrapper uses fresh fixture identities and checks baseline+7 counters without deleting history. Previously verified 0142→0143→0145 dependencies were applied only to disposable QA.
- **Strict TypeScript passed** for the affected engine/store/handler dependencies and QA Edge worker, and the retained WP06A9 image project. All new JS/Python runner syntax checks passed.
- **Final clean installation passed all 180 migrations.** All 14 function bodies match the final migration; the fresh environment has zero counts/executions/objects/reservations and both production model eligibilities false. Original reservation/settlement bodies are preserved.

Passing financial, Edge, application and security evidence from the checkpoint was retained on resume. Unaffected tests were not restarted. The outstanding clean installation was retried after a PostgreSQL startup/shutdown failure and completed successfully.

## Confirmed corrections and implementation limits

Closed integration gaps: counted images now reach the existing reservation engine; processing-state authorization is checked at a durable final claim; image usage cannot be captured before that claim; image-bound continuations cannot enter text-only reservation; terminal status authorization handles completed/failed reads without granting another dispatch. Public RPC identities are retained by in-place replacement.

QA-only corrections included structured JSON RPC serialization, serialized SQL access alongside worker polling, the direct-Storage URL adapter for the Edge fixture, exact decimal-value comparison, and fresh pet fixture identities/global-history deltas. Genuine captured mock usage was completed through existing settlement/recovery. No terminal Storage receipts were fabricated, no protective trigger/RLS/grant was weakened, and no unresolved Storage evidence was force-released.

## Production gates and safe restoration

**Production eligibility remains false for gpt-6-luna and gpt-6.1-terra.** The production count-record/reserve/claim RPCs reject unverified image accounting. There is no customer/environment switch enabling mock accounting, and the production Responses adapter has no image dispatch method. Mock accounting cannot authorize real provider dispatch through the shipped production paths. QA helpers/providers exist only in test files and disposable QA schemas; internal test transports are stopped after acceptance.

Remaining gates: exact-model official counting/detail support and count/generation equivalence (including model-alias behavior); privacy/consent for pre-generation image disclosure; counting latency/rate/expiry policy; actual vision/cache/reasoning/billing reconciliation and any pricing premiums; reviewed real counter/provider and least-privilege integrity reader; and all retained WP06A/WP09 gates for processing/package, authorization, hosted transport/writer closure, main migration compatibility and retention/account deletion. No paid verification occurred.

All four original quarantines remain byte-identical to accepted lifecycle snapshots and physical manifests: A 1,048,620; B2 110; C 44; A9 22 reserved bytes. Full private-schema fingerprints also match WP06B.2R. Completed disposable QA environments have zero newly unresolved uploads, objects, reserved bytes and active Energy executions; paused zero-reservation records and immutable audit history are retained. Containers are stopped without deleting their data. No original quarantine is settled, deleted or reset.

Stop after WP06B.3.
