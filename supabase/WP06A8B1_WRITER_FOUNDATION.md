# WP06A.8B.1 — durable writer provenance and terminal receipt foundation

**Foundation acceptance: PASS. Lost Storage response recovery: not implemented or accepted.** The work remains uncommitted on `codex/furgo-ai-integration`, committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854`. The original WP06A.8A environment was neither migrated nor reset: its scoped before/after snapshot is identical, including three uncertain attempts, two actual objects and **1,048,620 reserved bytes**.

## Implemented contract

New attempts have provenance version 1. Existing attempts become version 0 without changing their upload state, capacity or cleanup records. Previously settled legacy attempts retain their accepted lifecycle; unresolved legacy attempts cannot acquire a retroactive writer or settle through an assertion.

- `image_writers` issues an immutable server-generated writer UUID/nonce, unique per attachment/attempt and object path. It captures customer, service, exact request, conversation/generation, explicit pet provenance, byte count and processed payload SHA-256 independently of account/pet/attachment cascades.
- `image_writer_dispatches` consumes the permit once under the attempt lock. Preparation and consumption both validate live ownership, consent, service, pending lifetime, exact request and generation. Duplicate issuance/consumption is denied; no lease reissues a permit. This foundation allows **one writer per attempt**, rather than supporting multiple possible writers against one reservation.
- The server-only writer snapshots the bytes, obtains and consumes the durable permit, then performs one direct Storage POST with `x-upsert:false` and redirects disabled. It has no retry loop. The raw `write` method was removed from the read/sign/delete Storage adapter; the production upload route has one Storage POST implementation, behind the writer contract.
- The trusted observer signs a receipt only after consuming the original successful HTTP 200/201 response in full and verifying its exact bucket/path and UUID object ID/version. The signature also binds verifier, writer, attempt, nonce, consumed token, digest, byte count and unique receipt ID. It does not sign generic errors, missing objects or cancellation observations. There is no exported generic signing function or receipt endpoint accepting customer assertions.
- `image_terminal_receipts` is immutable and idempotent for the identical proof. The service-role RPC requires a valid HMAC from a separately provisioned verifier key, the matching writer/attempt/nonce/token and a consumed permit. A service-role assertion without the verifier secret is insufficient. Different validly signed evidence cannot replace a recorded receipt. Keys and all provenance tables have RLS and no direct access for anon, authenticated or service_role; RPC execution is restricted to service_role. Provisioning remains owner-controlled deployment work, not a public key reader or force-settle RPC.
- Settlement locks the durable attempt and requires matching closure evidence for every issued writer, including the required dispatch record. A version-1 uncertain attempt can close only when its original complete successful response was actually observed and authenticated. A genuinely lost Storage response still produces no receipt and remains unresolved. A receipt does not itself finalize an attachment or release capacity.
- Fresh settlement-bound cleanup claims, real exact-path Storage deletion, and token/generation acknowledgment remain mandatory. Capacity is released once at acknowledgment. Deleted attachments cannot become ready through receipt recording or settlement.

HMAC authenticates the trusted application observer; it is **not a provider-signed Storage termination receipt**. Database owners and a compromised verifier are outside this attestation trust boundary. No assertion about timeout, lease expiry, caller death, scanner findings or object observations is accepted as a terminal proof.

## Confirmed defects corrected

A clean compatible installation exposed an AI trigger ordering defect: account deletion could remove `auth.users` before cascading pet deletion invoked `retire_pet_context`, which then updated a surviving Nutritionist conversation and failed `conversations_user_id_fkey`. The failed operation and PostgreSQL context are retained in the evidence.

The second migration preserves the pet tombstone but skips context updates **only for a pet DELETE when the Auth parent is already absent**. The existing account cascade removes the conversations/attachments, and attachment DELETE triggers preserve cleanup. Ordinary pet deletion/transfer, generation fencing, targeted historical image preservation and financial triggers remain unchanged. No trigger was disabled. The affected retained WP06A.4S SQL regression passed through a temporary, rolled-back receipt-aware fixture adapter; its original file and accepted evidence were not rewritten.

A final payload-binding regression confirmed that Node `Buffer.slice()` aliases its source even though ordinary `Uint8Array.slice()` copies. The writer now uses `Uint8Array.from` before hashing and authorization. The Buffer-specific test failed before the fix and passed afterward; all seven affected writer tests and strict TypeScript passed again. Previously accepted connected requests did not mutate their source buffers, so their actual HTTP/receipt evidence was preserved rather than rerun.

## Actual acceptance

| Area | Verdict | Evidence |
| --- | --- | --- |
| Valid writer and atomic permit | PASS | SQL plus real PostgREST prepare/dispatch succeeded. Two concurrent HTTP consumption requests produced one HTTP 200 winner and one HTTP 500 / SQLSTATE `55000` denial; only one durable dispatch exists for that writer. |
| HTTP authorization/privacy | PASS | All three new RPCs returned anon 401, authenticated customer 403 and authenticated Director fixture 403. Authorized service requests returned 200. Unauthorized bodies did not echo the supplied private-path sentinel or verifier secret. SQL also denied direct key/table writes/reads. |
| Actual Storage/receipt pipeline | PASS | Exactly three actual Storage POSTs across Nutritionist and Pet Assistant, each preceded by its durable consumed permit. Three complete HTTP 200 responses yielded three persisted authenticated receipts. The ordinary `uploadPrivateImage` processing/register/permit/receipt/settlement/finalization orchestration passed for the independent customer. Its processing facade used deterministic synthetic bytes; this does not retest the unchanged native WASM processor. |
| Receipt replay and forgery | PASS | Identical receipt replay returned true without replacement. HTTP rejected a forged signature and correctly signed wrong writer, attempt, nonce, token, verifier and unsupported status. A correctly signed conflicting receipt ID returned `55000`. SQL independently covered stale/mismatched proofs and immutable receipt deletion denial. |
| Unresolved writer/cleanup | PASS | Settlement without a receipt returned `55000`. After the actual account cascade, the still-unclosed issued writer was marked uncertain; settlement and cleanup claim returned `55000`, with capacity unchanged. Only its subsequently observed real successful Storage response supplied the valid receipt permitting closure. No lost Storage response was synthesized as success. |
| Cascade guard/provenance | PASS | Actual `DELETE auth.users` removed the synthetic owner and both services' attachment rows. Writers, consumed permits, receipts and cleanup records survived; a late successful receipt remained recordable. Finalization after removal was denied. |
| Actual cleanup/accounting | PASS | Three trusted-helper deletions returned HTTP 200. Each metadata check returned confirmed HTTP 400 with `404 NoSuchKey`. Reserved bytes reconciled `66 → 44 → 22 → 0`; six acknowledgments, including repeats, released each 22-byte reservation once. |
| Isolation and finance | PASS | Independent customer's object remained present and owner-authorized signed GET returned 200. Its Energy wallet stayed unchanged. Financial ledger, execution/entry, legacy Energy account/ledger/reservation and reset reservation snapshots matched. All four financial guard triggers remain enabled. Target account's synthetic mutable wallet followed its existing cascade; this is not immutable ledger deletion. |
| Legacy unresolved protection | PASS | A separate rolled-back provenance-0 fixture denied service-role settlement and cleanup claim and kept attempt/capacity unchanged. The actual original WP06A.8A snapshot also matches exactly. |
| Application checks | PASS | Initial focused batch: **16/16** (writer, authority, signing/cleanup orchestration and Storage adapter). Additional lost-response orchestration: **2/2**, including failure to persist the uncertain outcome. After the confirmed byte-copy correction, affected writer tests: **7/7**, including the new Buffer regression. **19 unique application cases passed** overall. No finalize or retry occurred for lost responses. |
| SQL and strict TypeScript | PASS | Focused transactional SQL passed on both compatible databases; affected WP06A.4S pet-isolation/provider/continuation/message/generation regression passed. Strict TypeScript passed for the Edge entry point and affected image modules using cached real ImageMagick declarations and Deno runtime globals, without external package stubs. |

### Checkpoint continuation

The original HTTP harness expected duplicate dispatch to map `55000` to HTTP 400. Local PostgREST v16.6 correctly returned HTTP 500. The denial and one-winner behavior were already real and retained; only the expected status was corrected. The initial transport startup also used an uncached image spelling; it was corrected to the already-cached `public.ecr.aws/supabase/postgrest:v16.6`, without pulling an image.

At the usage-limit checkpoint, the controller had consumed the grant but had not invoked Storage. Its exact captured winning grant was delivered to the paused coordinator without issuing another permit. The resumed request succeeded and its receipt/settlement persisted. The original fixture had aged beyond the existing one-hour preparation limit during the pause, so finalization correctly returned `Upload expired`. The next continuation used the **already persisted authentic receipt**, did not redispatch, did not change timestamps, and completed outstanding rejection/cascade/cleanup assertions. This is test checkpoint handling, not a production recovery API. Both earlier errors and all continuation output are preserved verbatim.

## Migration reproducibility

1. `furgo-wp068b1-db` was independently bootstrapped from the existing **175-file** pre-change worktree baseline, using existing local QA infrastructure. The two new migrations were then applied in sequence. The initial FK failure was corrected through the second migration, not an undocumented SQL patch.
2. `furgo-wp068b1-db-repro` was independently installed from **all 177 current worktree migrations**, including both new migrations in filename order. The focused SQL suite passed again on this fresh installation without main-workspace dependency patches.
3. Only the existing verified 0142, 0143 and 0145 pet dependencies were read from main and applied, in that order after existing 0139, to the first disposable database for the affected supported-pet-RPC regression. Their previously accepted exact checksums were checked. They were not copied to this branch or needed by the second clean installation's provenance/cascade acceptance. WP09 document-writer and main integration gates remain open.

| Migration | SHA-256 |
| --- | --- |
| `20261217080000_furgo_ai_image_writer_provenance.sql` | `789746fd742a469d56f66bfc6ef60b6efd333e4ee879498113173b77c8afe709` |
| `20261217080100_furgo_ai_account_cascade_retirement_guard.sql` | `9b1876cacdbffadf05b3ac95a9016e31b43c01a2adf79216fbdaf4eb9d01efb9` |

The new migrations change Furgo-owned schema/functions only; no production Storage system tables, migrations or permissions were modified. The separate local Storage instance reused the already verified bootstrap compatibility procedure. Complete baseline filenames/checksums, changed-file hashes, commands/results and preservation comparison are retained in `WP06A8B1_VERIFICATION.json` and `WP06A8B1_EVIDENCE.txt`.

## Reusable commands and files

Run only against the explicitly named **new disposable** environments:

```sh
python3 supabase/tests/furgo_wp06a8b1_qa.py init
python3 supabase/tests/furgo_wp06a8b1_qa.py rest
node supabase/tests/furgo_wp06a8b1_connected.mjs
python3 supabase/tests/furgo_wp06a8b1_qa.py repro
node supabase/tests/wp043b/node_modules/typescript/bin/tsc -p supabase/tests/furgo_wp06a8b1_tsconfig.json
```

`init`/`repro` reuse named resources if already present and never reset them. Fresh creation reads the current migration sequence. Do not execute the connected runner against retained unresolved fixtures; its baseline asserts closed capacity and no synthetic users. Its explicit `--resume <original-checkpoint-log>` mode is for the described single-controller test checkpoint only; it is not a generic uncertain-writer recovery facility. Historical raw-write/direct-settlement fixtures are not evidence of this stronger contract; the retained pet SQL is executed through the explicit temporary receipt fixture, and new connected acceptance uses the permit-aware writer. No production bypass was retained for old helpers.

Changed implementation files:

- `functions/_shared/furgo-ai-image-writer.ts` (new).
- `functions/_shared/furgo-ai-image-authority.ts`, `furgo-ai-image-storage.ts`, `furgo-ai-supabase-storage.ts` and `functions/furgo-ai-image/index.ts` (updated).
- The two migrations listed above.
- `WP06_IMAGE_CLEANUP_GATE.md` (append-only contract follow-up).

New reusable test infrastructure:

- `tests/furgo-ai-image-writer.test.mjs`, `furgo-ai-image-writer-orchestration.test.mjs`.
- `tests/furgo_wp06a8b1_writer.sql`, `furgo_wp06a8b1_legacy_protection.sql`.
- `tests/furgo_wp06a8b1_connected.mjs`, `furgo_wp06a8b1_qa.py`.
- `tests/furgo_wp06a8b1_authorization_regression.py`, `furgo_wp06a8b1_contract_fixture.sql` (explicit rolled-back SQL-only proof fixture; never deploy).
- `tests/furgo_wp06a8b1_tsconfig.json`, `furgo_wp06a8b1_runtime.d.ts`.
- This report, `WP06A8B1_EVIDENCE.txt` and `WP06A8B1_VERIFICATION.json`.

## Final state and remaining production limitations

The first disposable environment has zero objects, attachments, synthetic users, unconfirmed cleanup and reserved bytes; capacity limit is 0 and both rollouts are disabled. Its **three immutable writers, three dispatches, three receipts and confirmed cleanup records remain** as durable history. The second clean database has zero image fixtures and closed/disabled settings. Four financial guards remain enabled in each. The original WP06A.8A environment remains exactly unchanged, including its unresolved reservations and objects.

Before production activation:

- Provision a separate 32-byte verifier secret under its UUID in the private Furgo verifier table and the image Edge environment (`FURGO_AI_IMAGE_RECEIPT_KEY_ID`, `FURGO_AI_IMAGE_RECEIPT_SECRET`). No key is seeded by migration. Review key rotation/revocation, secret handling and verifier/Storage credential segregation. The co-located trusted observer can attest; a compromised verifier can lie. HMAC is not Storage-origin proof.
- Verify hosted transport/gateway behavior does not add hidden POST retries. The application makes one fetch and never redirects/retries; this is not a Storage-enforced prohibition on another holder of the service key writing directly. No hosted guarantee was assumed or tested.
- Test worker death and response loss before/after Storage completion, receipt persistence and settlement; duplicate job delivery, exact byte/version binding, consent/rollout/generation changes and cleanup interruptions under the deployed transport. These must preserve reservations when evidence is missing. Positive complete-response receipt persistence does not repair a genuinely lost Storage response.
- Prepared-but-undispatched closure and generic failure/abort receipts are not implemented. Legacy provenance-0 unresolved attempts are deliberately not recoverable through this foundation. No lease, timeout, object scan, TUS auto-recovery or administrative force-settle exists. The Storage-side terminal fence/receipt architecture from WP06A.8A remains necessary for general lost-response recovery.
- Keep separate global accounting reconciliation and all WP09 supported account deletion, immutable legacy financial-retention, customer-document writer and main migration integration gates. Account database-cascade foundation success is not full application account deletion acceptance.

No hosted operation, paid call, staging, original-main modification, merge, commit or push occurred. Stopped at **WP06A.8B.1**; WP06A.8B.2 was not started.
