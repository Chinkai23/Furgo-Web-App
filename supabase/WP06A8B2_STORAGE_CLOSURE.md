# WP06A.8B.2 — Storage-side closure feasibility and concurrent acceptance

**Decision: closure is available only for specific incomplete-session states.** This is supported TUS **session-level** termination, not a general fence/drain for an object key, every accepted finalizer, or all backend writers. No sufficiently reliable general hosted closure guarantee was established. Do not replace the current upload architecture or enable uncertain-writer settlement on the strength of a TUS offset, missing object or failed DELETE.

No production application module, migration or Storage permission changed. The dedicated local Storage bootstrap reused only the previously verified disposable-schema compatibility correction. All B1 recorded file hashes and all 177 migration hashes still match. Original QA remains byte-identical: **three uncertain attempts, two objects, 1,048,620 reserved bytes**. The accepted B1 connected database remains closed/disabled with its three writers/dispatches/receipts and zero objects/reservations.

## Scope, pinned implementation and official contract

A dedicated `furgo-wp068b2-storage` instance used the previously empty, separately isolated `furgo-wp068b1-db-repro` database. Healthy infrastructure was reused; no database reset or repeated worktree migration installation occurred. Starting the new Storage instance used the accepted digest-checked local bootstrap compatibility procedure; no new schema workaround or production migration was introduced. This database is now a B2 quarantine and must not be reset to rerun B1 tests. The original `furgo-wp01-db-b1430001` and accepted `furgo-wp068b1-db` were not written to by these experiments.

Storage image `public.ecr.aws/supabase/storage-api:v1.103.0`, digest `sha256:d41d83a851da27a16ad6e6910a96a4d448171e5db84070eb1edb721d3ae4921a`; local backend **file**, TUS locker **postgres**, installed `@tus/server` **2.4.7**. All nine embedded source hashes match the accepted WP06A.8A official-tag verification. Additional inspected cancellation and S3 adapter hashes are saved in `WP06A8B2_VERIFICATION.json`.

[Supabase's termination guidance](https://supabase.com/kb/troubleshooting/how-to-terminate-in-progress-tus-resumable-uploads-d1cd8c) describes DELETE of a specific session, acknowledgment 204, then HEAD/PATCH 404 or 410. It does not describe an operation that drains every writer to an object key. The [TUS termination specification](https://tus.io/protocols/resumable-upload#termination) also addresses the upload resource URL rather than an independent writer's resource.

The pinned implementation matters:

- DELETE obtains the upload-session lock, reads current upload state and refuses termination when offset equals size (`disableTerminationForFinishedUploads: true`). It otherwise removes that session's stored data/configuration.
- PATCH holds its session lock while streaming to the datastore, then releases it **before** `onUploadFinish`. The finish hook invokes the ordinary uploader's metadata completion path, which obtains an unversioned object-key advisory lock. Session locking and final object publication are distinct boundaries.
- PostgreSQL TUS lock contention requests cancellation through the notifier; the handler's cancellation signal ends its stream proxy. This is not an externally callable general object-writer drain. The alternative S3 locker has lock retries/TTL, which must not be confused with payload HTTP retries or a termination proof.
- An upload's full byte offset can be observable before its Storage object metadata exists. HEAD may add object identity only after that identity can be found; an offset observation alone is not a terminal receipt.

[Supabase's upload FAQ](https://supabase.com/docs/guides/storage/uploads/faq) explicitly permits completion without the client receiving the final response and describes upload/delete ordering as determining the final object outcome. It supplies no queryable record of all in-progress uploads. Its metadata-trigger suggestion can fence publication; it does not document termination of already-running backend byte writes or prove reclaimed physical capacity. No such trigger was added here.

## Real TUS experiments

Every request was issued against actual local Storage. Before issuance, the harness appended and fsynced a unique operation ID, exact session/path, payload length/hash and method. Session creation responses bind the returned session/version to the test owner's requested object. These journals are test provenance, not a deployed TUS extension to B1. Direct protocol fixtures intentionally exercise behavior the current production architecture does not expose.

Deterministic barriers observed **actual backend bytes or an actual Storage transaction waiting at its completion lock**. These were not pre-dispatch holds. No mocked Storage completion was used.

| Scenario | Actual result | Interpretation |
| --- | --- | --- |
| Incomplete session | Created length 22; PATCHed 11 bytes; DELETE 204. Repeated DELETE 404; HEAD 404; later PATCH at offset 11 and empty finalization PATCH at offset 22 both 404. Object info remained confirmed NoSuchKey. | Explicit termination closed this session in the tested incomplete state. Repeated 404 is not a substitute for having observed the original 204. |
| Concurrent incomplete PATCH and DELETE | Raw PATCH declared 11 bytes but held the body after the backend actually stored 5. DELETE was then dispatched concurrently. Both PATCH and DELETE returned 204; later HEAD/PATCH returned 404, and no object was published. | Real concurrent partial streaming and termination were established. The pinned notifier/cancellation path is consistent with this result. It does not prove the semantics of a hosted S3 datastore. |
| Same session already finalizing | Final 22-byte PATCH entered Storage metadata completion and blocked at the object lock. While object info was still NoSuchKey, HEAD returned offset=length=22. DELETE returned **400: Cannot terminate an already completed upload**. After releasing the lock, PATCH returned 204 and object info 200. A later DELETE of the session returned 409 from the existing-object authorization path. | TUS byte completion is not yet object publication. The supported termination path did not cancel the accepted finalizer. Neither rejection was a successful termination. |
| Terminate one session while a different accepted writer targets the same key | Session A remained incomplete. Session B had accepted its complete body and was blocked in finalization for the same key. A's DELETE returned **204**, and A's HEAD/PATCH returned 404. Releasing B's completion lock produced PATCH 204 and object info 200. | **An object appeared after a confirmed session termination**, because that termination covered A, not B. This is not evidence that A resumed or resurrected. The direct protocol test deliberately created two sessions; B1 did not issue a duplicate writer. |
| Lost final PATCH response | A registered/consumed experimental writer's full body entered finalization and waited at the object lock. The client socket was destroyed before completion. Session DELETE returned 400. After releasing the lock, the real object appeared (info 200), although the client never received the final PATCH response. | Losing the client response does not close the finalizer. The attempt remains uncertain with its 22-byte reservation and object preserved. Object presence was not used to settle it. |

The decisive two-session ordering was:

```mermaid
sequenceDiagram
 participant A as Session A
 participant B as Session B
 participant S as Storage
 participant H as Local barrier
 B->>S: Final PATCH accepted; bytes complete
 S->>H: Metadata completion waits at object lock
 A->>S: DELETE incomplete session A
 S-->>A: 204, then HEAD/PATCH 404
 H->>S: Release completion lock
 S-->>B: Final PATCH 204
 Note over S: Object/version B appears after A's termination
```

Two known completed protocol fixture objects were removed through actual Storage DELETE only after their controlled writers' responses had completed and their complete operation set was known. They had no application capacity reservation to release. No unknown object's ownership was inferred from a filename. The lost-response object was preserved. No claim that these protocol tests implement trusted production TUS settlement is made.

### Limits of the concurrency evidence

The finalization and active-body barriers were deterministic on this pinned local file backend. The tests did **not** establish a hosted S3 finalizer drain, exhaustive proof for all possible interleavings, or same-session resurrection after an acknowledged 204. No such same-session resurrection was observed. Local PostgreSQL advisory-lock access and backend file inspection are experiment instruments unavailable as a hosted recovery API. No Storage process was killed, schema weakened, object metadata manually edited, or system clock changed.

## Transport retry and redispatch verification

The production image writer uses direct `fetch`, not Supabase Storage SDK upload or a TUS client. Its authority adapter and Edge RPC wrapper also have no retry loop. The raw untracked image write method remains absent. The writer requests `redirect:'error'`, consumes one durable permit before the POST, and never deliberately reuses it.

The **unchanged production writer source** was copied, hash-checked, and executed in actual `public.ecr.aws/supabase/edge-runtime:v1.80.0`, digest `sha256:67d7012508f07b252223480ab6b32586a320b29fa92cf8f814b0a85e247f504e`, reporting Deno-compatible **2.1.4**, V8 **11.6.189.12**. A test-only loopback endpoint called actual PostgREST prepare/dispatch/receipt RPCs. This was native Edge `fetch`, not a mock replacement fetch function. Temporary Edge/PostgREST containers were stopped after testing.

A real HTTP fault proxy fsynced each received operation, checked its exact bytes/digest against its durable writer/permit, and issued a single raw upstream HTTP request when forwarding. It returned actual HTTP faults or dropped actual upstream responses; it did not fabricate a successful Storage outcome.

| Native Edge case | Requests reaching fault proxy | Actual Storage POSTs | Application receipt/outcome |
| --- | ---: | ---: | --- |
| Success | 1 | 1 | Complete actual Storage 200; one valid receipt; settled. Actual claim/delete/absence/ack cleaned this positive control. |
| Drop response after Storage completed | 1 | 1 | Proxy recorded actual Storage 200, then destroyed the client connection. Observer recorded no receipt; uncertain. Object retained. |
| HTTP 307 redirect to Storage | 1 | 0 | Redirect rejected; no receipt; uncertain reservation retained. |
| HTTP 503 transport failure | 1 | 0 | No retry or receipt; uncertain reservation retained. |
| Connection reset after request body received | 1 | 0 | Native fetch failed; no retry or receipt; uncertain reservation retained. |

For all four fault modes, repeating the job with the same attempt was denied before another proxy/Storage request. Wire counts were unchanged. Independently collected Storage access logs, deduplicated by request ID and stripped of headers, corroborated exactly one POST for success/drop and zero POSTs for redirect/failure/reset; the direct redirect target was not contacted. Thus **no multiple Storage HTTP requests from one consumed permit were observed in this pinned local Edge runtime under the five tested conditions**. This is a scoped verified result, not a universal hosted transport guarantee. Loopback HTTP/1.1 does not cover hosted TLS/HTTP2 gateways, regional failover, connection-pool edge cases or future runtime versions.

Relevant retry layers remain distinct:

- [Supabase's TUS examples](https://supabase.com/docs/guides/storage/uploads/resumable-uploads) explicitly configure `retryDelays` and creation-with-payload. That is not the current Furgo call stack. Copying those examples would introduce additional payload requests and a session-creation/dispatch window; any future design must journal each accepted request/retry and bind every session to an attempt.
- The pinned hosted S3 adapter uses AWS SDK `S3Client.send`, `PutObject` and buffered multipart `Upload`. Its client constructor does not impose `maxAttempts:1`. [AWS documents automatic retry behavior and configurable attempt limits](https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html). No hosted AWS settings, retry counts or in-flight multipart cancellation guarantees were inspected or assumed. Local file-backend results cannot prove there is only one physical backend write per Storage HTTP request.
- Internal TUS lock retries are not themselves new payload requests. Conversely, an application-level single POST does not enumerate all provider-internal backend activity. A general terminal receipt must cover the relevant downstream operation graph, not merely the caller's lifetime.

## Architecture decision and practical next steps

Keep the B1 fail-closed architecture. TUS termination can close a **known incomplete session**, but it is not a safe general replacement for Storage-side writer closure. Do not add an uncertain-to-settled shortcut, change `x-upsert`, infer settlement from HEAD offsets, treat a repeated 404 as a persisted DELETE acknowledgment, or release reservations after a lost response.

Operationally:

1. Retain each unclosed attempt, tombstone, writer/permit, cleanup record and full reservation. Monitor blocked reservations and use age/retry counts only for prioritization. Stop new admission when safe reserved capacity is exhausted; never report uncertain or unaccounted bytes as available.
2. Prevent same-attempt redispatch. Keep current positive-response receipt recording and existing claim/actual-delete/ack ordering. An independently observed proxy response cannot be substituted for the application observer's receipt without a separately reviewed authenticated evidence protocol.
3. Escalate unresolved operations to a provider-supported, verifiable terminal/close/drain mechanism. Require exact operation/session/version identity, immutable acknowledgment, replay safety and coverage of every already accepted writer and backend retry. Metadata observations and scanner traversal are not this mechanism.
4. If automatic bounded recovery is a production requirement, a stronger upload/storage architecture is necessary unless the provider supplies that contract. Broker-owned exclusive TUS sessions and narrowly scoped credentials may improve incomplete-upload control, but must forbid new session creation/retries after closure and still handle finalizers that refuse termination. A queue or HTTP proxy that cannot control downstream commit is insufficient.
5. Evaluate a storage service with durable operation handles and atomic commit/abort/fencing, or provider-supported enhancements, before proposing implementation. Multipart abort, metadata triggers and token expiry must each be tested against in-flight completion rather than assumed to drain it. No alternative architecture was implemented here.

Remaining acceptance requires an explicitly authorized hosted test and contractual confirmation for the actual backend/gateway/runtime; concurrent final chunks versus closure; lost DELETE/finalization responses; duplicate SDK requests; session re-creation; backend retries; and no write after capacity release. Continue separate global accounting reconciliation and existing WP09 financial-retention/account-deletion/customer-document gates. No hosted operation was performed in this task.

## Final preservation, quarantine and artifacts

- Original QA before/after snapshots are byte-identical: three uncertain attempts, two actual objects and **1,048,620 reserved bytes**. No attempt was settled, deleted, reset, migrated or reclassified.
- B1 connected acceptance environment remains unchanged: three durable writers/dispatches/receipts; zero objects/reservations; disabled rollouts; four financial guards enabled. B1 accepted evidence and code hashes are unchanged.
- B2 quarantine (the formerly empty repro database) contains **six** experimental issued writers: one positive standard control settled/cleaned, and **five uncertain attempts reserving 110 bytes**, with two actual objects. One uncertainty is the lost TUS finalization response; four are native Edge transport fault cases. All uncertain attachments are tombstoned, their cleanup remains unconfirmed, and all ten settlement/cleanup-claim attempts were denied with `55000`. Capacity limit is 0; rollouts are disabled; financial guards remain enabled. These records must not be erased to restore a test's zero-capacity precondition.
- Object metadata counts and the conservative reservation sum do not certify physical backend occupancy, partial-file accounting or globally available capacity. No uncertain reservation was released. Temporary Edge/REST servers are stopped; dedicated Storage/database evidence remains available.

New files only:

- `tests/furgo_wp06a8b2_qa.py`: reuse the separate compatible database and start dedicated pinned Storage; no reset/bootstrap of existing databases.
- `tests/furgo_wp06a8b2_tus_runner.mjs`, `furgo_wp06a8b2_tus.cjs`: real protocol requests, durable operation journal and deterministic concurrency barriers.
- `tests/furgo_wp06a8b2_transport.mjs`, `furgo_wp06a8b2_transport_proxy.cjs`, `tests/wp06a8b2-edge/index.ts`: native Edge/HTTP fault experiments. The runner copies only this test entrypoint and the unchanged writer into a read-only temporary bundle. This endpoint is never deployed.
- This report, `WP06A8B2_EVIDENCE.txt`, `WP06A8B2_VERIFICATION.json`, `WP06A8B2_TUS_JOURNAL.jsonl`, `WP06A8B2_TRANSPORT_JOURNAL.jsonl` and sanitized `WP06A8B2_STORAGE_ACCESS.json`.

Reuse is deliberately fail-closed: the TUS runner requires an empty compatible disposable environment, and the transport runner requires the just-created 22-byte TUS quarantine checkpoint. Neither is an idempotent reset/recovery tool. Current retained fixtures make those fresh-run preconditions fail; use a newly isolated namespace for a future repeat and preserve this quarantine. All new JavaScript helpers passed syntax checks; the actual test Edge entrypoint compiled and executed in the pinned runtime. No previously accepted lifecycle/SQL suite was repeated.

Stopped after **WP06A.8B.2**. No production application code or migration changed; no hosted operations, paid calls, staging deployment, original-main modification, merge, commit or push occurred.
