# WP06 image cleanup recovery gate

A cleanup worker must obtain a fresh settlement-bound claim, delete the exact returned object path through the Storage API, and acknowledge only after confirmed deletion. Failed or ambiguous deletes are retried with a new claim; earlier tokens are invalidated. Workers must use bounded batches and retries with backoff, monitor unresolved attempts, stale cleanup records and reserved capacity, and alert operators when age or retry thresholds are exceeded.

An upload outcome can be marked settled only when its trusted writer has received a definitive completion/failure response and cannot perform another write for that attempt. A crash or ambiguous response must be marked uncertain. A timeout, expired lease or one missing-object observation is not proof that the writer has stopped. There is deliberately no automatic RPC for clearing uncertain state: the operator needs an independently verified writer termination and reconciliation mechanism, which remains to be designed and tested before production activation. Until then retain the tombstone and reserved capacity; monitor and escalate rather than silently releasing it.

WP06A.3 must test real Storage uploads that complete after an initial deletion, worker termination and ambiguous responses, post-settlement claim/delete/ack ordering, stale claims, interrupted deletion and orphan enumeration/reconciliation. SQL fencing and mock worker tests do not prove that the Storage API operation completed or that no other writer can write the path. Verify object permissions prevent client uploads and prevent trusted worker retries after settlement. Expiring a signed URL is not definitive proof of writer termination.

Group C / lifecycle acceptance follow-up: `supabase/tests/furgo_ai_private_images_local.sql` is an outdated legacy fixture. It must record the upload attempt as settled before finalization, then be updated for the current cleanup claim and acknowledgement signatures. The fresh Group A attempt stopped with `Upload outcome unresolved`; do not weaken upload fencing to make this fixture pass.

## Mandatory WP06C connected acceptance gates

- Demonstrate actual staff HTTP signed URL denial for Director, Manager, Executive, Marketplace Store, and Driver.
- Verify ordinary authorized staff booking and order permissions remain functional.
- Complete the direct private table and privileged RPC access matrix.
- Verify connected consent-withdrawal and rollout-disable denial.
- Test unauthorized unsigned Storage retrieval and record the precise rejection evidence.

## WP06A.8B.1 durable provenance foundation

New attempts use provenance version 1, a server-issued immutable writer, and an atomically consumed dispatch permit before the only application Storage POST. There is no same-attempt redispatch or raw write method on the read/cleanup adapter. The trusted response observer signs only a complete successful original Storage response with matching exact path, payload digest, writer/attempt/permit and object ID/version. A service-role assertion without the separate verifier signature is insufficient. Receipts are immutable and idempotent; settlement requires closure evidence for every issued writer (this foundation permits exactly one writer per attempt).

A version-1 attempt marked uncertain may settle only when that original writer's authentic positive completion receipt was actually obtained and persisted. This is not recovery from a lost Storage response. Pre-existing attempts have provenance version 0 and remain blocked if unresolved; they cannot be given a retroactive writer/receipt. Previously settled legacy records retain their accepted lifecycle. There is no timeout, lease, client-death, scanner, object-observation or administrative override. No generic HTTP failure constitutes terminal evidence.

Cleanup still requires a fresh settlement-bound claim, actual Storage deletion and acknowledgment before capacity release. Missing verifier configuration fails closed. Provisioning the independent verifier key in Furgo's private table and the Edge environment, key lifecycle review, hosted no-hidden-retry/transport acceptance and Storage-side termination guarantees remain deployment gates. See `WP06A8B1_WRITER_FOUNDATION.md` for the complete scoped acceptance and limitations.
