# WP06A.8C — connected fail-closed writer recovery acceptance

**Fail-closed acceptance completed. This is not general automatic writer recovery.** The current production writer, receipt verifier, settlement RPC and trusted cleanup helper were exercised against actual local Storage and PostgREST. No production application code or migration changed; no TUS investigation or transport replacement was performed.

| Requested verdict | Result |
| --- | --- |
| Verified-outcome recovery | **PASS** |
| Ambiguous-outcome protection | **PASS** |
| Concurrent recovery | **PASS** |
| Image-capacity admission protection | **PASS** |

Monitoring privacy and unresolved identity/counts passed. **Reserved-byte reporting is a documented WP08 gap** in the existing sanitized projection; it was not silently treated as zero or implemented in this task.

## Preserved environments and scope

Worktree `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`, branch `codex/furgo-ai-integration`, committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854`.

- Original WP06A.8A quarantine: before/after metadata snapshots are byte-identical, with **three uncertain attempts, two actual objects, 1,048,620 reserved bytes**.
- WP06A.8B.2 quarantine: before/after attempt, cleanup, capacity and object snapshots are byte-identical, with **five uncertain attempts, two actual objects, 110 reserved bytes**. Its already settled positive-control record is also preserved.
- Read-only filesystem stat checks independently confirmed the two expected versioned payload files remain in each older Storage container, at 22 bytes each. File presence was not used as termination evidence or to settle anything.
- New acceptance used `furgo-wp068c-db`, `furgo-wp068c-auth`, `furgo-wp068c-rest`, `furgo-wp068c-storage` and a temporary mock-provider Edge container on a separate internal network. The existing bootstrap installed the current 177 migration baseline and reused the accepted digest-checked local Storage schema compatibility procedure. No healthy quarantine infrastructure was rebuilt or reset.

Storage remained pinned to v1.103.0. Crash workers were real disposable Node processes inside the new Storage container, running byte-identical copies of the production TypeScript writer/authority/cleanup modules. Recovery therefore validates the real contracts and real process death at controlled boundaries, not hosted Edge process termination semantics. The text-only check used the existing Edge Runtime v1.80.0 mock-provider infrastructure. Synthetic 22-byte JPEG transport fixtures were used; this does not reaccept the unchanged native ImageMagick processor or paid vision/provider execution.

## Connected scenarios and evidence

Every image was registered through the actual authority contract and reserved 22 bytes before writing. Each actual Storage POST had one server-issued writer and one consumed dispatch permit. The response observer recorded only actual complete successful Storage responses. Recovery workers never constructed a receipt from metadata, listings, elapsed time or a dead client.

| Scenario | Actual operation and database state | Result |
| --- | --- | --- |
| Successful write | Real Storage POST 200, authenticated immutable terminal receipt, settlement, ready finalization. A separate recovery process used the trusted cleanup helper. | Actual DELETE 200, confirmed NoSuchKey, acknowledgment released exactly 22 bytes; repeat acknowledgment released nothing. |
| Crash after durable receipt, before settlement | Writer was held **after receipt RPC acknowledgment** and SIGKILLed. Durable receipt existed; attempt remained `in_flight`; capacity stayed reserved. | A new process settled using the existing receipt checks, then claimed/deleted/acknowledged normally. No receipt reconstruction or new Storage write. |
| Crash after settlement, before cleanup | Writer received receipt acknowledgment, settled/finalized, then was SIGKILLed before any cleanup claim. Attempt was `settled`; cleanup record was absent; capacity remained reserved. | New worker's settlement was idempotent. Ordinary tombstone/claim/actual deletion/ack completed once. |
| Lost response after accepted write | Real HTTP fault proxy forwarded the original POST. It recorded actual Storage 200 and then destroyed the response connection. The application observer obtained no complete response or receipt. | Attempt became `uncertain`. Recovery settlement and cleanup claim were denied `55000`; object and reservation remain. No proxy observation was substituted for an authenticated application receipt. |
| Client interrupted while Storage finalizing | The exact object-completion advisory lock was held. The real Storage transaction was observed waiting after accepting the body, with no object metadata yet. The actual writer process was SIGKILLed; the lock was released; the object subsequently appeared. | No receipt existed. Attempt was marked uncertain and tombstoned. Recovery and cleanup remained denied; presence and client termination did not close it. This was a post-dispatch server-side barrier. |
| Duplicate recovery workers | Two real processes concurrently settled the receipt-bearing attempt. Both obtained real cleanup claims before either deletion was released. Both performed actual Storage DELETEs (one returned an object, one an empty result), with confirmed absence. | Both settlement calls returned settled without reissuing a writer. Current claim acknowledged successfully; stale acknowledgment returned HTTP 403 / `42501`. Exactly one worker completed cleanup and exactly 22 bytes were released. Replaying the winning acknowledgment released nothing. |

Actual process exits include SIGKILL for both crash boundaries, the concurrent fixture's original writer, and the interrupted client's writer. The concurrent recovery workers were separate PIDs, not merely two promises with a fabricated result.

Independent sanitized Storage access logs corroborate **seven unique actual POSTs**, one per issued writer, and **six successful DELETE requests for five verified objects**. The extra DELETE is the intentional concurrent idempotency case. Five verified terminal receipts and seven durable dispatches remain. No TUS request was issued. Upload response IDs/versions, receipt state, durable writer/dispatch rows, cleanup claims and capacity before/after each boundary are retained in the evidence and fsynced worker journal.

The four verified test objects plus the independent authorized control each released 22 bytes after actual cleanup: **110 bytes released total**, once per reservation. The two ambiguous objects retain **44 bytes**. No successful SQL acknowledgment replaced actual Storage deletion.

## Controlled exhausted-capacity acceptance

After verified cleanup, the environment contained two uncertain 22-byte reservations and one authorized ready 22-byte control image: **66 reserved bytes**. The test explicitly reduced the temporary capacity limit to **66**. It did not increase capacity to make admission pass.

The ordinary `uploadPrivateImage` orchestration ran preflight and processing, then actual registration was denied with `54000: Image capacity unavailable`. Assertions confirmed:

- No attachment/attempt/writer was created for the rejected image, and no new dispatch permit or Storage POST occurred.
- The reserved counter and both existing unresolved reservations stayed unchanged. The limit stayed 66 throughout the admission and text checks.
- Whole wallet/financial ledger/execution/reservation snapshots matched before and after rejection. The rejected preparation request has no execution or execution-entry charge.
- The independent customer's existing image remained present and owner-authorized signed retrieval returned HTTP 200, before and after the text tests.
- No background increase, force settlement or automatic uncertain cleanup occurred.

Text-only preparation and execution then ran through the actual Pet Assistant and Nutritionist handlers using the **existing injected mock provider** and test JWT gateway. Database consent, rollout, request ownership, active pricing/FX and ordinary Energy checks remained active. No legacy cutover was activated. Both streams completed; the provider counter increased from 0 to exactly 2; both execution entries settled and balanced `reserved = charged + released`.

| Explicit mock text request | Synthetic Energy charged | Reserved | Released |
| --- | ---: | ---: | ---: |
| Pet Assistant | 5.90625 | 20.31159375 | 14.40534375 |
| Nutritionist | 7.0875 | 24.40935 | 17.32185 |

These debits belong only to the explicitly requested mock text executions. The rejected image upload caused no charge. No real provider/API payment or external call occurred. Financial/execution history and the resulting balances were retained rather than reset or refunded to disguise the test. Four immutable/legacy financial guard triggers remain enabled; the existing WP09 financial-retention gate was not bypassed.

## Existing monitoring verification and WP08 gap

The existing bounded reconciliation module was used only as a read-only projection over this synthetic environment, not to implement or certify global capacity accounting. Its sanitized page summaries contained stable HMAC anomaly IDs and categories, including **two unresolved writers**. Aggregate results were advisory, with `consistentSnapshot:false`, `verifiedAvailableCapacity:null` and `revalidationRequired:true`.

Privacy checks on every serialized summary verified absence of raw object paths, private continuation state, verifier secrets and the monitoring HMAC secret. No image content was downloaded by monitoring. Signed retrieval responses elsewhere in the test were redacted in logs.

The current sanitized findings are only `{id, category}` and counts. They **do not contain reserved bytes**, so they cannot currently report the two unresolved attempts' 44-byte reservation total. That number comes from internal test database assertions, not from an existing monitoring field.

WP08 requirements to carry forward, without implementing them here:

- Sanitized per-anomaly retained reservation bytes and a deduplicated unresolved-reservation byte aggregate, with explicit partial/incomplete observation flags.
- Evidence/settlement state that distinguishes a receipt-bearing recoverable attempt from an ambiguous writer, plus unresolved age and cleanup status for prioritization.
- Admission-denial metrics and blocked-capacity indicators without interpreting missing/unknown accounting as verified available capacity.
- Authorized server-side lookup for opaque anomaly identity; no private paths, raw receipts, signed URLs, verifier keys or customer content in the monitoring projection.

No monitoring schema, scheduled job, notification delivery or Director UI was added.

## Final 8C quarantine and implementation status

The new environment ends with **two uncertain attempts, two actual objects and 44 reserved bytes**, capacity limit 0, both rollouts disabled and FX pointer restored. Both uncertain attachments are tombstoned, have no terminal receipt and retain unconfirmed cleanup. All seven writer/dispatch records, five receipts, confirmed cleanup history and two settled mock execution entries remain durable. Temporary Edge/PostgREST services were stopped. Storage/database evidence remains available. Do not reset this environment to satisfy a future fresh-run precondition.

No confirmed production defect was found, and no production implementation correction was needed. Stale cleanup acknowledgment denial is the expected concurrency fence. The monitoring byte-field limitation is recorded for WP08 as requested.

New reusable files:

- `tests/furgo_wp06a8c_qa.py`: separate named QA bootstrap/HTTP/mock-provider runtime, with no reset operation.
- `tests/furgo_wp06a8c_connected.mjs`: connected recovery, accounting, admission, text and monitoring assertions.
- `tests/furgo_wp06a8c_worker.mjs`, `furgo_wp06a8c_supervisor.cjs`: real process crashes, concurrent workers and trusted production cleanup execution.
- `tests/furgo_wp06a8c_proxy.cjs`: controlled loss of an actual completed Storage response, with durable operation provenance.
- This report, `WP06A8C_EVIDENCE.txt`, `WP06A8C_VERIFICATION.json`, `WP06A8C_WORKER_JOURNAL.jsonl`, `WP06A8C_TRANSPORT_JOURNAL.jsonl`, `WP06A8C_STORAGE_ACCESS.json` and `WP06A8C_MONITORING.json`.

Fresh-environment execution:

```sh
python3 supabase/tests/furgo_wp06a8c_qa.py init
python3 supabase/tests/furgo_wp06a8c_qa.py rest
python3 supabase/tests/furgo_wp06a8c_qa.py text-edge
node supabase/tests/furgo_wp06a8c_connected.mjs
```

The runner asserts empty fixtures and zero initial reservations. Current retained evidence intentionally fails that precondition; use a separately named fresh environment for future repetition. Helpers passed syntax checks, and the actual mock-provider Edge fixture compiled and executed. Previously accepted TUS, SQL, lifecycle and application suites were not rerun.

## Mandatory production gates and stop point

This acceptance demonstrates recovery from **already durable valid positive evidence** and fail-closed behavior when that evidence is missing. It does not provide general automatic recovery for a lost Storage response, infer remote termination from a worker crash, or prove hosted backend quiescence.

Provider-supported Storage-side closure covering all accepted writers/retries, hosted transport guarantees and verifier-key provisioning/isolation/rotation remain mandatory production gates. Preserve separate WP09 financial-retention, supported account-deletion and customer-document integration requirements. No global capacity reconciliation was begun; no available-capacity certification was made from scanner observations.

Stopped after **WP06A.8C**. No hosted operations, paid calls, staging deployment, original-main changes, merges, commits, pushes or WP06B work occurred.
