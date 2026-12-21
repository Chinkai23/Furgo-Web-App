# WP06B.4 — Multimodal safety and concurrent execution acceptance

**PASS for local safety contracts and synthetic mock-provider acceptance. Production image eligibility remains disabled. Actual vision and real-world image prompt-injection resistance remain unverified WP09 gates.** No migration, financial policy, model configuration, wallet, pricing/FX contract or action registry was changed. All **180 migration hashes** and prior evidence are preserved.

## Confirmed defects and corrections

1. The WP05 safety provider wrapped only execute; executePrepared bypassed output filtering. The shared validator now wraps both methods and the execution engine applies it centrally, including callers that omit an explicit wrapper. The production text adapter gains no image method.
2. The old wrapper checked unsafe content only for completed responses, allowing unsafe limit/cancelled partial output. All customer-deliverable terminal statuses now pass the same validator. Failed or missing-terminal responses emit no raw buffered text. The existing 16,000-character response bound applies while buffering.
3. Image contents, embedded text and visual instructions were not explicit in the shared untrusted-data contract. Existing service instructions now include them, with read-only scope, private-data/configuration boundaries, no photo-only diagnosis, no exact appearance-derived weight/calories, no fabricated records and server-only action links. Image preparation includes these instructions once, preserving the original service personalities, verified nutrition calculator and input limit.

The existing medical-output validator also covers selected explicit image-derived assertions, unauthorized model links, disclosure claims, fabricated record-write claims and English/Malay/Chinese dosage mock vectors. It remains a bounded pattern validator, not an exhaustive semantic classifier. No claim of complete medical accuracy or real-image injection resistance is made.

The provider response is held until a bounded terminal result is available. Whole-response validation catches unsafe phrases split across chunks before client emission, checkpoints or message persistence. The existing approved unsafeMedicalReply replaces matched unsafe output. Valid safe limited/cancelled responses retain their terminal status and reliable usage. Filtering introduces no fee/refund rule: the existing database settlement policy remains authoritative. Unknown/revoked executions follow the existing recovery path.

## Exact changed source files

Existing files:

- functions/_shared/furgo-ai-safety.ts
- functions/_shared/furgo-ai-engine.ts
- functions/_shared/furgo-ai-image-input.ts
- tests/furgo-ai-engine.test.mjs — strengthens the stopped/missing-terminal expectation to require zero unvalidated checkpoints and zero delivery.

New files:

- tests/furgo-ai-multimodal-safety.test.mjs
- tests/furgo_wp06b4_connected.mjs
- tests/furgo_wp06b4_races.mjs
- tests/furgo_wp06b4_edge.ts
- tests/furgo_wp06b4_edge_connected.mjs
- tests/furgo_wp06b4_edge_setup.py
- tests/furgo_wp06b4_tsconfig.json

The runners are confined to the B4 disposable target. No parallel safety, settlement or action engine was introduced.

## Executed acceptance

- **118/118 application tests passed**, zero failures/skips. This retains WP05 text safety, emergency shortcuts, nutrition calculations and action registry tests, plus WP06B.3 accounting tests. Nine additional tests include 60 split adversarial response combinations across text/image entry points and completed/limit/cancelled statuses; emission/persistence protection; missing/failed/oversized output; and both service instruction contracts.
- **WP06B.3 financial regression passed: 21 actual settled financial rows**, covering both services/modes, one/two/three images, affordable output, explicit continuation, partial/cancelled/failed/missing/malformed usage and capped overages.
- Connected safety acceptance passed for both services and both modes. Unsafe split limited responses were replaced before emission and actual SQL message capture; original reliable usage and eight-decimal settlement were preserved.
- Deterministic real database concurrency passed: duplicate Send with the same images yields one dispatch grant, one provider execution and one settlement; simultaneous different requests on one wallet admit one; independent requests on both wallets reserve independently; concurrent Continue admits exactly one child. No negative balance or duplicate ledger entry was found.
- Actual authorization gates passed: deletion after reservation/before claim, consent withdrawal before counting/before generation, rollout/configuration change before dispatch, stale/missing/expired counts, mismatched identity, invalid/expired/pending attachments, immutable count records and capture-before-claim denial. No generation occurs on rejected pre-dispatch paths.
- Clear Chat during preparation rejects the prepared request before any execution. Clear Chat and Stop during mock generation withhold the buffered response, persist no new message and use existing unknown-outcome recovery. The mock generation had already been invoked once; these tests do not establish retroactive withdrawal of transmitted images.
- Pet retirement invalidates the request. The initial selection-change assertion exposed a fixture assumption, not a database defect: WP05.1 intentionally preserves an existing request's immutable pet snapshot when confirmed selection changes. Acceptance now verifies that original snapshot remains unchanged; it does not invent cancellation or retarget the existing request.
- **Four actual Edge Runtime adversarial partial-response cases passed**, both services/modes, with actual private Storage, database reservation/claim/capture/settlement and filtered message persistence. Only mock generation/counting was used.
- Strict TypeScript passed for affected application dependencies, the new Edge worker, and the retained WP06A9 image project. No SQL migration was required; the existing 180-file installation was reused and every migration hash verified unchanged.

## Financial reconciliation

Actual database rows for unsafe split partial responses after safe replacement (Energy):

| Service | Mode | Opening | Reserved | Charged | Released | Closing |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| pet_assistant | instant | 1000.00000000 | 17.71875000 | 7.42500000 | 10.29375000 | 992.57500000 |
| pet_assistant | think | 1000.00000000 | 295.31250000 | 73.68750000 | 221.62500000 | 926.31250000 |
| nutritionist | instant | 1000.00000000 | 21.26250000 | 8.91000000 | 12.35250000 | 991.09000000 |
| nutritionist | think | 1000.00000000 | 354.37500000 | 88.42500000 | 265.95000000 | 911.57500000 |

Edge Runtime rows (mock aggregate input 1300, cached 300, output 120):

| Service | Mode | Opening | Reserved | Charged | Released | Closing |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| pet_assistant | instant | 599.95000000 | 22.44375000 | 9.16875000 | 13.27500000 | 590.78125000 |
| pet_assistant | think | 590.78125000 | 342.56250000 | 90.84375000 | 251.71875000 | 499.93750000 |
| nutritionist | instant | 519.94000000 | 26.93250000 | 11.00250000 | 15.93000000 | 508.93750000 |
| nutritionist | think | 508.93750000 | 411.07500000 | 109.01250000 | 302.06250000 | 399.92500000 |

These are real local accounting records for synthetic wallets and mock usage. No provider bill was incurred. Full request/count identities, ordered attachments, reservation/claim timestamps, usage, ledger amounts and actual_myr are in WP06B4_EXECUTION_JOURNAL.json. Other-service balances remain unchanged during each service settlement. Upload/count-only and rejected requests incur no customer charge; revocation after reservation uses the approved recovery release. Timer age simulation concerns only known mock Energy workers, never Storage closure or original quarantines.

## Privacy, restoration and remaining gates

No raw image bytes, private paths, credentials or real secrets are logged in acceptance artifacts. Model input contains selected authorized image data only; the model receives no database/action tools or service credentials. Model output supplies no registered action metadata. Prompt instructions and heuristic tests cannot prove that a real model will never make an unrelated or fabricated statement; real-model evaluation remains mandatory.

All four original quarantine database snapshots and backend manifests match the accepted baseline byte-identically: A 1,048,620; B2 110; C 44; A9 22 reserved bytes. Final B4 QA has zero objects, byte reservations, unresolved uploads, active Energy executions, negative wallets or duplicate execution entries. Its transports are stopped with immutable audit history, zero-reservation pauses and test evidence retained. No quarantine was reset, settled or force-released.

Production eligibility remains false for gpt-6-luna and gpt-6.1-terra. Public count/reserve/claim eligibility, the production image-request gate and absence of a real image-generation adapter remain intact. Test accounting cannot authorize real provider dispatch through production paths.

WP09 still requires actual vision/prompt-injection red-team acceptance, exact-model counting/detail/usage/billing and privacy verification. WP06C processing/package/WASM, complete connected private/staff authorization and real image-handler acceptance remain open, along with retained WP06A production gates. Emergency recognition remains the existing text shortcut under established conditions, with no Energy/provider call; no photo-based emergency detection was added.

No live OpenAI calls, hosted/staging operations, paid resources, main-workspace edits, merges, commits or pushes occurred. Stop after WP06B.4; WP06B Final Review and WP06C were not begun.
