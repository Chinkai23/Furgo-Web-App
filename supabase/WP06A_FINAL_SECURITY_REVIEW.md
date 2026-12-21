# WP06A final security and integration review

**Verdict: PASS FOR WP06B DEVELOPMENT, limited to isolated local development with production images disabled.** Production functionality is not approved. The consolidated open gates are in [WP06A_FINAL_GATE_REGISTER.md](WP06A_FINAL_GATE_REGISTER.md). No WP06B implementation has started and no commit has been created.

The starting branch was `codex/furgo-ai-integration`, committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854`, with 178 existing migrations. All previous migration/application/test/evidence files are preserved. Two confirmed review defects are corrected in one additional migration, giving **179** migrations. No main workspace, hosted, staging, paid provider, merge or push operation occurred.

## Effective architecture and legacy bypass review

The catalog audit reads effective installed definitions, not only the original migration text. It inventories 69 public AI RPCs/private image-related helpers, 42 private RLS tables and 36 relevant non-internal triggers, plus FK and Storage policy definitions. `furgo_ai` schema usage and direct table privileges are denied to anon, authenticated and service_role. Service-role RPCs are SECURITY DEFINER with empty search paths. Public image preflight is the authenticated-owner entry; image registration/authorization/binding/provider, writer/receipt/settlement/cleanup, scanner reader and accounting RPCs are service-only. The durable verifier key has no public or service-role direct reader. The complete dynamic staff/HTTP matrix remains C-02/C-03, rather than being claimed from catalog inspection alone.

Only one effective `furgo_ai_image_upload_outcome(uuid,text,text)` exists. The newer version checks version-1 provenance and every issued writer's dispatch/receipt before settlement; the old assertion-based body is replaced rather than left as an overload. Previously settled version-0 history remains eligible for existing cleanup, while unresolved legacy attempts cannot gain retroactive proof. Prepare/dispatch require live pending identity, exact request/service/owner/pet/generation and consent/rollout, refuse settled/uncertain attempts and duplicate dispatch, and cannot issue a second writer. Writer/dispatch/receipt/key rows are immutable and survive account cascades. Receipt identity/signature/dispatch binding is not satisfied by a service-role assertion alone.

The trusted image route verifies identity through Auth, fixes the actor in the adapter and accepts image/request IDs rather than client object paths. The production writer is the sole application Storage POST, snapshots bytes before hashing, consumes its permit before fetch, disables redirects and has no application retry loop. HMAC attests the trusted original response observer, not an independently provider-signed drain guarantee. A compromised service key/verifier/database owner is outside that trust boundary. Neither object observations nor cancellation/timeout/lease/client death closes an attempt.

The AI bucket is private, JPEG-only with a 10 MiB limit. Existing permissive Storage policies are scoped to other buckets; the restrictive registration gate does not independently grant AI-object access. Owner sign authorization uses state, expiry and canonical ownership. Its historical retirement exception is limited to server-preserved ready attachments and view/delete; original image/request provenance is not rewritten. Binding and provider authorization remain exact-request and generation fenced. Existing signed URLs are 300-second bearer capabilities and are not instantly revoked by a subsequent authorization change. Owner historical read is independent of ongoing processing consent/rollout; policy and actual image-handler behavior remain explicit C-04/C-05 gates.

Clear Chat triggers tombstone all live attachments; targeted retirement uses private transaction-scoped context and explicit captured pet provenance, not caller retirement reasons or path naming. Surviving/unassociated eligible historical ready images are preserved, while stale pending/finalize/provider/continuation/message paths stay fenced. Account cascades retain upload/cleanup/provenance records and do not bypass financial guards. This remains an account-level database cleanup foundation, not full account deletion acceptance. Thirty-day expiry and one-hour pending selection only queue work; settlement, actual Storage delete and a fresh claim acknowledgment are still required for release.

Cleanup locks queue → attempt → capacity and confirms once by token/outcome generation. Global accounting reads a single MVCC observation without locks/mutations, partitions outstanding reservations without double-counting, separates released history and detects drift/integrity faults. Registration holds request → consent → conversation → capacity, checks the accounting gate in a fresh query after serialization, then increments obligation and counter together. Scanner reads are fixed-bucket, bounded and advisory; neither missing nor unknown objects authorize release/remediation or physical-capacity certification.

The actual provider is still text-only. No older provider endpoint currently fetches an image outside the new contracts; the image/provider/UI integration is unfinished WP06B work and must explicitly use the binding and provider authorization boundary. This review does not certify a future integration by inference.

## Confirmed defects and correction

1. **NULL sweep limit:** `IF p_limit NOT BETWEEN ...` evaluated NULL, allowing `LIMIT NULL` and defeating the advertised bound. A rolled-back fixture with two expired real settled objects returned both instead of rejecting explicit NULL. The new migration rejects NULL with 22023; 0, -1 and 501 are also rejected, while valid limit 1 selects one. No production retention duration changes.
2. **Clear Chat/image lock inversion:** authorization took attachment → request → conversation, whereas Clear Chat took conversation → attachments. A deterministic real PostgreSQL probe held the conversation, observed the authorization blocked on its lock and then executed the actual authenticated Clear Chat function: PostgreSQL returned **40P01 deadlock detected**. The same attachment-first pattern existed in writer-live validation. The correction discovers identity without authorizing, locks request → consent → conversation → attachment, then re-reads and validates the attachment, identity, state/time and existing authorization fences after waiting. Binding/provider/register already follow the request/conversation direction. No lock is dropped to bypass a fence, and no generic upload retry is introduced. After correction, actual blocked-view/Clear Chat and blocked-writer-prepare/Clear Chat probes both succeed with no deadlock; all probe transactions roll back.

`20261217180000_furgo_ai_image_lock_order_and_sweep_bound.sql` replaces only the affected authorization, writer-live and bounded-sweep definitions. Historical view handling, all closure/cleanup/financial contracts, existing grants and previous migrations remain intact. The explicit private helper revoke remains in place. This removes the confirmed cycles; it is not a mathematical guarantee that every future or privileged lock schedule is deadlock-free. Deployment-scale concurrency remains 09-04.

## Focused acceptance and evidence

- `WP06A_FINAL_PROBE_EVIDENCE.txt`: actual pre-correction NULL selection and 40P01; initial prepared-statement harness error preserved, corrected probe resumed on the same settled fixtures without additional writes.
- `WP06A_FINAL_CONNECTED_EVIDENCE.txt`: after-correction sweep bounds, view and writer/Clear Chat locking, real durable writer/receipt, owner/service/exact request/binding, consent and rollout processing denial, historical retirement trigger/view rollback regression, three-image admission, denied asserted settlement/finalization, Clear Chat and Delete Attachment while an original positive response awaits durable receipt, definitive verifier completion and actual exactly-once Storage cleanup, no-charge image denial, signed retrieval and mock text execution, read-only accounting.
- The retirement rollback probe exercises the affected AI trigger/authorizer; it is not a rerun or replacement of the previously accepted supported authenticated `delete_pet_with_care` contract. Prior actual pet/care and account foundation acceptance remains scoped to its reports.
- `WP06A_FINAL_EFFECTIVE_CATALOG.json`: key-free effective SQL/ACL/RLS/trigger/FK/policy inventory after correction; no old upload-settlement overload.
- `WP06A_FINAL_APPLICATION_EVIDENCE.txt`: 36/36 image application/processing-contract unit cases. Mock decoder tests do not certify actual WASM processing.
- `WP06A_FINAL_MIGRATION_EVIDENCE.txt`: 179 sorted migrations installed from a clean compatible baseline without undocumented application SQL patches. The review DB also installed the original 178 then applied the corrective migration; original baseline and old quarantine databases were not patched.
- `WP06A_FINAL_HARNESS_CHECKPOINT.txt`: initial resume assertion expected closed limit zero although the saved active probe checkpoint had limit 10000. Fixed test expectation before executing regression; no application defect or new uncertain writer resulted.

All four quarantine lifecycle snapshots/backend files and all previously recorded WP06 source/test/evidence hashes are checked before/after. Required preserved reservations are A 1,048,620; B2 110; C 44; A9 harness error 22 bytes. The A9 error remains an unreceipted in-flight writer, not silently reclassified as settled. No force settlement, deletion or counter adjustment occurs in any quarantine.

## Remaining risk and enablement boundary

Use the consolidated register for accepted local foundations versus WP06B, WP06C, WP08 and mandatory WP09 work. In particular: general hosted writer drain is unavailable; hosted retries are not certified; verifier/scanner secrets are not provisioned for production; accounting recomputation under the singleton lock needs scale testing; full application account deletion/legacy financial retention and main/customer-document writer compatibility remain unresolved; complete staff/private HTTP authorization and real processing/package acceptance are outstanding. Preserve all quarantine reservations even when this exhausts image admission. Ordinary text remains governed by its existing consent/rollout/Energy rules.

No production rollout, image capacity opening, deployment, scheduler or automatic recovery is authorized by this local development verdict.

## Final actual outcome and changed files

All **10** focused connected groups passed. **36/36** application/processing-contract unit tests passed, strict TypeScript and all three new script syntax checks passed. A fresh installation ran **179** migrations. The review database applied the correction after the clean 178-file starting baseline; every prior migration and prior WP06 source/test/evidence file retained its original hash. This review does not repeat the accepted TUS/lost-response investigations, all SQL authorization/capacity suites, full pet contract, expiry acceptance or account deletion experiments.

After trusted actual deletion and duplicate-ack checks, the review environment has 9 settled attempts, 9 writers/receipts, 9 confirmed cleanup histories and 198 released historical bytes: **0 objects, 0 reserved bytes, 0 newly unresolved writers**. One normal mock-provider text execution produced balanced Energy records; no image registration rejection charged Energy. Synthetic immutable financial/configuration/provenance records remain. Capacity limit is 0, rollouts disabled, FX pointer inactive and legacy cutover false. The review-only REST/mock Edge transports are stopped; databases/Auth/Storage evidence is retained.

Before/after canonical lifecycle snapshots and physical backend file manifests match for all four quarantines: A 1,048,620 bytes (3 uncertain/2 objects), B2 110 (5 uncertain/2 objects), C 44 (2 uncertain/2 objects), and A9 22 (1 unresolved issued writer/0 objects). No snapshot was migrated or modified, no record reclassified and no reservation force-settled.

Exact new files (no previous file changed):

- `supabase/migrations/20261217180000_furgo_ai_image_lock_order_and_sweep_bound.sql`
- `supabase/tests/furgo_wp06a_final_probe.mjs`
- `supabase/tests/furgo_wp06a_final_lock_probe.cjs`
- `supabase/tests/furgo_wp06a_final_connected.mjs`
- `supabase/WP06A_FINAL_SECURITY_REVIEW.md`
- `supabase/WP06A_FINAL_GATE_REGISTER.md`
- `supabase/WP06A_FINAL_VERIFICATION.json`
- `supabase/WP06A_FINAL_EFFECTIVE_CATALOG.json`
- `supabase/WP06A_FINAL_PROBE_EVIDENCE.txt`
- `supabase/WP06A_FINAL_HARNESS_CHECKPOINT.txt`
- `supabase/WP06A_FINAL_CONNECTED_EVIDENCE.txt`
- `supabase/WP06A_FINAL_APPLICATION_EVIDENCE.txt`
- `supabase/WP06A_FINAL_MIGRATION_EVIDENCE.txt`
- `supabase/WP06A_FINAL_CHECKS.txt`

Reproduce on a fresh explicitly isolated target (keep previously populated evidence targets):

```sh
export FURGO_WP06A9_ENV=accept-final2
python3 supabase/tests/furgo_wp06a9_qa.py init
python3 supabase/tests/furgo_wp06a9_qa.py rest
python3 supabase/tests/furgo_wp06a9_qa.py text-edge
node supabase/tests/furgo_wp06a_final_probe.mjs
node supabase/tests/furgo_wp06a_final_connected.mjs
```

The probe runner defaults to creating the two settled fixtures on the corrected baseline. `--verify-before` is solely for an explicitly isolated pre-correction 178-file baseline; the already captured before evidence is sufficient and need not be rerun. The connected runner checks that exact saved fixture checkpoint. Stop the target's temporary REST/Edge transports when finished. Immutable history and any genuinely unresolved outcome must remain retained.
