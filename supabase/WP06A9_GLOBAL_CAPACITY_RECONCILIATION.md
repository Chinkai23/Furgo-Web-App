# WP06A.9 — Global AI image capacity reconciliation foundation

Local isolated acceptance only. No hosted resources, paid provider calls, staging, main workspace changes, merges, commits or pushes. WP06B has not started.

## Accounting contract

`public.furgo_ai_image_accounting()` is a server-only, STABLE SECURITY DEFINER SQL RPC with an empty search path. PUBLIC, anon and authenticated cannot execute it; service_role can. It returns aggregates only. One SQL statement reads capacity, attachments, attempts, cleanup, writers, dispatches and receipts using one PostgreSQL MVCC snapshot. It neither locks nor changes these records and does not contact Storage. Concurrent transactions are observed wholly before or wholly after commit, not as separate reads of counter and obligations.

Outstanding obligations are joined by exact durable object identity, not parsed path ownership. An unconfirmed cleanup row holds the reservation after attachment/account cascades. A confirmed cleanup row records released history and contributes zero outstanding bytes. Otherwise the attachment holds its reservation. Missing or inconsistent attempt/attachment/cleanup identities, inconsistent reservation sizes, tombstones lacking cleanup, invalid cleanup bytes, live attachments with cleanup and released records with an unresolved writer make accounting unverified. A dangling unresolved attempt without a byte-bearing holder also makes accounting unverified rather than inventing zero usage. Settled durable historical attempts without a remaining holder have no outstanding byte obligation; Storage observations still cannot certify any object at that identity as active.

Mutually exclusive outstanding categories, in priority order:

1. **Uncertain writer**: explicitly uncertain attempt, consumed dispatch without a durable receipt, or unconfirmed cleanup whose attempt is not settled. Includes cleanup overlap exactly once here.
2. **Cleanup pending**: unconfirmed cleanup with settled attempt and no open writer.
3. **Active attachment**: ready attachment with settled attempt and no cleanup.
4. **Pending upload**: remaining pending attachments, including a settled upload not finalized. This metric describes the pending attachment reservation, not a claim that every member still has a running writer.
5. **Unclassified**: remaining obligations; integrity faults with unclassified bytes do not certify admission.

`outstandingReservationBytes = activeAttachmentBytes + pendingUploadBytes + uncertainWriterBytes + cleanupPendingBytes + unclassifiedReservationBytes`.

`accountingDiscrepancyBytes = authoritativeReservedBytes - outstandingReservationBytes`. Negative means the counter undercounts; positive means it overcounts. Released bytes/count are separate historical totals, never added to outstanding bytes. Configured limit may safely be zero while quarantine reservations remain.

Verified accounting requires the singleton, zero discrepancy and zero integrity errors. `databaseAdmissionHeadroomBytes` is `max(limit - authoritative reserved, 0)` only when verified; otherwise null. It is a reservation-budget calculation, never verified physical Storage availability. `imageAdmissionSafe` is the accounting integrity gate; an actual registration must additionally fit its requested bytes within the configured limit.

## Atomic admission protection

The existing `furgo_ai_image_register` retains its customer/request/service/consent/pet/generation authorization, duplicate checks and lock order. After taking the existing capacity singleton FOR UPDATE lock, a fresh query checks accounting. Drift or incomplete database provenance raises 54000 before attachment/attempt creation or writer dispatch. The existing capacity-limit test then runs and the reservation and counter increment remain in the same transaction. There is no repair, override, automatic limit increase, force settlement or release path. Text execution and image view/signing contracts are unchanged.

This is an exact global recomputation on admission, including durable history. Its scan/lock cost must be load-tested at deployment scale before opening rollout. It deliberately favors safety over availability and should not be replaced by a cached clean result. External privileged corruption remains outside ordinary application authorization; the guard detects representable accounting inconsistencies but is not an independent forensic inventory of deleted database history.

## Advisory Storage contract

The existing bounded, resumable private-bucket scanner now records opaque HMAC identities with presence, observed metadata bytes and unknown-provenance status. It still downloads no image content. Its database phase observes object metadata/absence as well as missing obligations. Aggregation deduplicates object identities; changed presence, size or provenance makes the result incomplete and excludes conflicting bytes from the reported sum. Unknown sizes and unsafe JavaScript aggregate totals also make results incomplete; unsafe byte sums are null.

Observed object bytes and unknown-provenance bytes are advisory, distinct-object observations, not a transactionally consistent usage inventory. Unknown-provenance bytes are a subset of observed bytes. Missing-object and size-mismatch counts remain separate classifications. Incomplete traversal, listing failure, ambiguous records and conflicting observations remain visible. Cursor completion never proves a snapshot. Missing objects never settle writers or release reservations. No observation authorizes remediation.

`furgo-ai-image-accounting.ts` supplies a restricted server transport and explicit allowlisted monitoring projection, combining one database observation with scanner aggregates. It marks independent observations as `observationsShareSnapshot: false`, always returns `verifiedPhysicalAvailableBytes: null` and `remediationAuthorized: false`, and never includes paths, private continuations, signatures, verifier/HMAC secrets or image content. Failed/malformed/unsafe-number RPC responses yield unavailable database accounting, not a clean zero baseline. Database headroom remains explicitly separate from physical accounting even when Storage is incomplete. No customer/staff endpoint, Director UI, notification or scheduler was added.

A settled-but-pending physical object is conservatively classified incomplete by the existing scanner. The connected fixture intentionally exercises that state: exact database accounting can be verified while the combined result remains incomplete.

## Reproducible execution

From the integration worktree, using cached local images only:

```sh
python3 supabase/tests/furgo_wp06a9_qa.py init
python3 supabase/tests/furgo_wp06a9_qa.py rest
python3 supabase/tests/furgo_wp06a9_qa.py text-edge
node supabase/tests/furgo_wp06a9_connected.mjs
```

Default targets are `furgo-wp069-accept-*`; `FURGO_WP06A9_ENV=repro` selects independent `furgo-wp069-repro-*`. A fresh `accept-<label>` or `repro-<label>` suffix (1–16 lowercase letters/digits) permits later disposable reruns while preserving existing evidence; no original-quarantine target is permitted. The bootstrap refuses name collisions on a fresh installation and reuses healthy named services without resetting databases. The acceptance script requires a pristine fixture baseline; do not rerun it on a populated evidence database. Allocate a new explicitly isolated runner target instead. Bootstrap reuses the verified local Storage compatibility correction and pinned v1.103.0; no Storage system-table or schema production migration was introduced.

All 178 sorted worktree migrations installed on two clean compatible baselines, including the new accounting migration. No undocumented SQL patch was needed for application migrations. The established local Auth/Storage test bootstrap remains the prerequisite; existing main-only pet-deletion dependencies 0139, 0142, 0143, 0145 and WP09 integration gates were not changed or reapplied here.

## Acceptance and evidence

Final results are recorded in `WP06A9_VERIFICATION.json`. Actual HTTP/Storage/database outputs and the eight initial passing groups are in `WP06A9_CONNECTED_EVIDENCE.txt`; the two remaining passing groups and completed teardown are in `WP06A9_REMAINING_EVIDENCE.txt`. `furgo_wp06a9_finish.mjs` resumes only that recorded isolated checkpoint. The primary run reached an additional harness barrier failure after its eight passing groups: synchronous polling prevented dispatch of the competing HTTP request. Its held database registration was explicitly rolled back (no Storage writer had been dispatched), and the completed harness/idle client were stopped. The reusable primary test now polls asynchronously and rolls back held test transactions on every exit. The resume test exercised that corrected barrier over actual HTTP, with no repeat of completed acceptance groups. Focused application regressions are in `WP06A9_APPLICATION_EVIDENCE.txt`; clean installation output is in `WP06A9_MIGRATION_EVIDENCE.txt`.

The connected suite covers the empty baseline; exclusive lifecycle and released history; actual unknown/missing Storage objects; read-only snapshots; privacy projection; listing/RPC failure; isolated reservation-size and counter-only drift; admission denial without counter repair; unchanged authorized signed retrieval; concurrent registration+actual-deletion acknowledgment; a reservation blocked behind an uncommitted reservation then denied at exhaustion; and ordinary mock-provider text execution at exhausted image capacity. Financial/wallet/ledger/reservation/execution snapshots are unchanged by image accounting and scanning. The two explicit text executions are intentional normal Energy activity, not effects of accounting; teardown preserves their immutable records.

Harness diagnostics are preserved separately:

- `WP06A9_TEST_HARNESS_INITIAL.txt`: ACL test initially reached registration pre-hook denial before creating customers. Corrected to exercise registered customer/staff ACLs; actual 42501 denial then passed.
- `WP06A9_TEST_TRANSPORT_FAILURE.txt`: the first new QA transport incorrectly sent application/json for a JPEG. Actual Storage HTTP 400 / error 415 was not accepted as terminal proof. Its issued, unreceipted writer and 22-byte reservation remain retained in `furgo-wp069-db`, zero objects, closed capacity and disabled rollouts. No retry dispatched another writer, no receipt was reconstructed and no force settlement occurred.
- `WP06A9_TEST_SCANNER_EXPECTATION.txt`: the first corrected run conservatively returned incomplete for its settled-but-pending object. The harness expectation was corrected without weakening the scanner. Its controlled live receipt verifier was resumed, and all settled fixtures were actually deleted and acknowledged; zero reserved bytes/objects remain in `furgo-wp069-accept-db`.

The unknown-provenance object is an explicitly recorded test-owner raw Storage fixture outside image provenance, necessary to exercise unknown accounting. The scanner never deletes it. Only test-owner teardown removes that exact fixture after observed write completion. All normal attachment writes use the production durable writer/permit/receipt flow. Controlled unresolved fixtures hold the live verifier after an actual positive Storage response; teardown resumes that same observer to record its receipt. Listing/presence is never used to reconstruct a terminal receipt.

## Preservation and production limits

The three pre-existing quarantines receive no migrations or writes. Before/after canonical database snapshots and backend file SHA-256 manifests verify preservation: A 3 uncertain / 2 objects / 1,048,620 reserved; B2 5 uncertain / 2 objects / 110 reserved; C 2 uncertain / 2 objects / 44 reserved. B2 also retains its incomplete-session backend metadata. No retained writer is force-settled or silently reclassified.

Disposable test objects are removed through trusted cleanup after verified settlement; reservation release is acknowledged exactly once and duplicate acknowledgment cannot subtract twice. Synthetic immutable provenance, cleanup, financial and configuration history remains. Local rollouts and capacity limits are restored closed. New unresolved transport-failure evidence remains reserved.

Production gates remain: hosted transport/provider-supported writer closure, verifier-key provisioning and rotation/deployment, scale/concurrency performance of global accounting under the singleton lock, server-worker deployment and monitoring integration, and independent physical Storage accounting when a supported consistency guarantee exists. This foundation does not provide automatic uncertain-writer recovery, physical-capacity certification, scheduled reconciliation, account deletion integration or WP06B. WP09 customer-document writer, full account-deletion and immutable financial-retention gates remain mandatory.

## Exact WP06A.9 changes

- `supabase/migrations/20261217160000_furgo_ai_image_accounting.sql` — aggregate reader, restricted ACLs and admission-only discrepancy guard; preserves all original authorization logic.
- `supabase/functions/_shared/furgo-ai-image-accounting.ts` — server-only aggregate transport, validation and sanitized monitoring composition.
- `supabase/functions/_shared/furgo-ai-image-reconciliation.ts` — advisory byte observations, deduplication and conflict/unsafe-number accounting; existing classification and continuation contracts preserved.
- `supabase/tests/furgo-ai-image-accounting.test.mjs` — focused transport, privacy, duplicate/conflict/overflow tests.
- `supabase/tests/furgo_wp06a9_qa.py` — named isolated QA bootstrap using existing infrastructure.
- `supabase/tests/furgo_wp06a9_connected.mjs` — reusable fresh-environment connected lifecycle, drift, HTTP, concurrency and admission acceptance.
- `supabase/tests/furgo_wp06a9_finish.mjs` — guarded resume of the recorded test barrier checkpoint and complete trusted cleanup; no quarantine target permitted.
- `supabase/tests/furgo_wp06a9_tsconfig.json` — strict compilation including the new module.
- `supabase/WP06A9_GLOBAL_CAPACITY_RECONCILIATION.md`, `WP06A9_VERIFICATION.json` — contract, results, preservation hashes, migration/source manifests and deployment limits.
- Evidence: `supabase/WP06A9_CONNECTED_EVIDENCE.txt`, `WP06A9_REMAINING_EVIDENCE.txt`, `WP06A9_APPLICATION_EVIDENCE.txt`, `WP06A9_MIGRATION_EVIDENCE.txt`, `WP06A9_FINAL_CHECKS.txt`, `WP06A9_TEST_HARNESS_INITIAL.txt`, `WP06A9_TEST_TRANSPORT_FAILURE.txt`, `WP06A9_TEST_SCANNER_EXPECTATION.txt`.

All other uncommitted work and evidence is preserved. No previous migration is edited. The established main-only dependency order 0139 → 0142 → 0143 → 0145 and WP09 gates remain unchanged.

## Final actual results

| Acceptance | Verdict | Evidence |
| --- | --- | --- |
| Empty accounting baseline | PASS | Verified zero obligations/counter and zero database headroom at limit zero. |
| Exclusive active/pending/uncertain/cleanup categories; released history | PASS | 22 + 44 + 22 + 22 = 110 outstanding; 22 released separately. Uncertain cleanup overlap counted once. |
| Actual Storage unknown/missing/size mismatch; monitoring privacy | PASS | Unknown object 22 bytes; distinct observed bytes 110; settled missing object identified; real 22-byte object compared with deliberately corrupted 23-byte obligation. No object deletion or reservation release by scanning. |
| Incomplete/listing/RPC/conflicting/unsafe observations | PASS | Incomplete or unavailable, physical availability null; duplicate bytes not added twice; unsafe sums unavailable. |
| Deliberate isolated accounting drift | PASS | -1 obligation drift denied registration with 54000, no writer; signed retrieval remained 200. +1 counter-only drift observed unverified inside rolled-back fixture transaction. No counter repair. |
| Concurrent reservation and cleanup acknowledgment | PASS | Reader saw full old totals during held transaction and full new totals after commit; counter remained 132 while 22 bytes moved from cleanup to pending. |
| Atomic concurrent admission and exhaustion | PASS | Real HTTP registration waited on the held transaction, then was denied with 54000 after committed reservation exhausted the 154-byte limit. No extra attempt/writer allocated. |
| Text-only operation and financial protection | PASS | Both actual handlers completed with two injected mock calls at exhausted image capacity. Image/reconciliation phases left all financial/execution snapshots unchanged. Mock text entries independently satisfy reserved = charged + released. |
| Actual HTTP authorization | PASS | Service role 200; anon 401/42501; registered customer and staff 403/42501. |
| Focused application checks / strict TypeScript | PASS | 32/32 tests, strict compilation exit 0, both reusable script syntax checks exit 0. |
| Migration reproducibility | PASS | 178 migrations on each of two clean compatible baselines; all prior 177 migration hashes unchanged. |
| Original A/B2/C quarantines | PASS | Canonical lifecycle snapshots byte-identical and all backend file SHA-256 manifests identical; exact 1,048,620 / 110 / 44 reserved bytes retained. |

Final `furgo-wp069-repro-db`: 9 settled attempts, 9 dispatches, 9 durable receipts, 9 confirmed cleanup records, 198 historical released bytes, **0 reserved bytes and 0 objects**. Duplicate acknowledgments did not release twice. `furgo-wp069-accept-db` retains 7 settled/confirmed histories, 154 released bytes, 0 reserved and 0 objects. The separate transport-error evidence environment retains 1 unreceipted writer and 22 reserved bytes with no object; it remains unresolved. All three new environments have limit 0, disabled rollouts, inactive FX pointer and legacy cutover false. The six task-created temporary PostgREST/mock Edge transports were stopped; databases, Auth, Storage and immutable evidence were retained.

Mock text accounting (ordinary synthetic Energy activity): Pet Assistant reserved 20.31159375, charged 5.90625, released 14.40534375; Nutritionist reserved 24.40935, charged 7.0875, released 17.32185. No paid provider request occurred.
