# Consolidated WP06A integration and production gate register

This is the current consolidated register after the final WP06A security review. Earlier work-package reports remain immutable evidence. **Permission for isolated WP06B development is not permission to deploy or enable production images.** Keep image capacity closed and rollouts disabled until the applicable connected, integration and production gates are accepted. No new feature, hosted acceptance, scheduling or UI is implemented by this register.

## Accepted WP06A local foundations

| ID | Foundation and acceptance boundary | Evidence |
| --- | --- | --- |
| A-01 | Dedicated private JPEG bucket; owner-authorized 300-second signed retrieval; no customer Storage upload/delete policy or general staff AI-image read policy. Local controlled Storage writes/signing/deletion accepted. | WP06A4_STORAGE_RACE_EVIDENCE.txt; WP06A4S_PET_ISOLATION_EVIDENCE.txt; final effective catalog. |
| A-02 | Customer/pet/service/conversation/request/generation fences, exact-request binding, at most three images, upload/provider consent and rollout checks. Staff role elevation does not confer access to another owner's image in these contracts. Full staff HTTP matrix remains C-02. | Accepted SQL Groups A/B/C and seven capacity scenarios; final focused connected checks. |
| A-03 | Clear Chat and attachment deletion tombstone; pet retirement selectively invalidates explicit pet provenance while preserving eligible historical ready images. Stale provider/finalize/continuation/message paths remain fenced. | WP06A4S_PET_ISOLATION.md and evidence; final retirement-authorizer rollback regression. |
| A-04 | Eligible synthetic account database cascades preserve durable attempts/cleanup and allow real post-removal deletion. This is not a supported application account deletion contract. | WP06A7_ACCOUNT_CASCADE.md; B1 account-cascade foreign-key regression. |
| A-05 | 30-day expiry and existing one-hour pending sweep mark only eligible rows; settled cleanup uses actual Storage deletion. Unresolved obligations remain reserved. NULL sweep bound correction accepted in final review. | WP06A5A_EXPIRY_EVIDENCE.txt; WP06A5B_PENDING_EVIDENCE.txt; final bound regression. |
| A-06 | Exactly one immutable issued writer/dispatch per version-1 attempt; original successful response observer HMAC; durable immutable/idempotent receipts; no legacy asserted settlement bypass. | WP06A8B1_WRITER_FOUNDATION.md; WP06A8C_RECOVERY_ACCEPTANCE.md; final writer/settlement regression. |
| A-07 | Settlement-bound claims, actual exact-path Storage delete and generation/token acknowledgment release once. Failure, interrupted acknowledgment and duplicate cleanup remain safe. | WP06A6_CLEANUP_EVIDENCE.txt; WP06A8C evidence; final connected cleanup. |
| A-08 | Ambiguous/lost response/client-death outcomes remain unresolved. Receipt recovery covers authentic evidence already observed/persisted, not arbitrary reconstruction. | WP06A8A/B2 experiments and all four retained quarantines. |
| A-09 | Fixed-bucket bounded cursor scan, exact durable provenance classification, opaque IDs, advisory deduplicated bytes, no automatic remediation or settlement. Cursor completion is not a snapshot. | WP06A6R1/2A/2B reports; WP06A9 report. |
| A-10 | One-MVCC-snapshot logical accounting; exclusive categories and separate released history; serialized discrepancy admission denial without counter repair; text and retrieval independent. | WP06A9 verification; final no-charge/text/accounting regression. |
| A-11 | Confirmed conversation/attachment lock inversion corrected for image authorization and writer-live validation. Existing records are re-read after acquiring request/conversation/attachment locks before deciding authorization. | Final real PostgreSQL 40P01 before probe and successful after probes. |

## WP06B — remaining local integration work (not started)

| ID | Requirement | Acceptance needed |
| --- | --- | --- |
| B-01 | Customer composer/upload/preview/delete and send flow uses server-returned image IDs and exact preparation request. | Three-image limit, original/processed size handling, no browser service keys/private paths, safe retries creating no untracked writer, no message containing an attachment outside its exact request. |
| B-02 | Integrate images into actual provider execution through the restricted binding and provider-authorize contracts. | Reauthorize immediately before actual provider use; owner/service/pet/generation/current consent/rollout/exact request fenced; no reuse of historical ready images in a new request; no arbitrary client URL or historical signed URL bypass. Current provider is text-only. |
| B-03 | Correct UX/accounting under rejected or quarantined image admission. | No Energy charge for registration rejection; ordinary consent/rollout/Energy-governed text still works; existing owner retrieval preserved; expose a generic unavailable state, never offer force-release or automatic capacity increase. |
| B-04 | Integrate lifecycle outcomes and avoid stale message resurrection or hidden redispatch. | Clear/delete/retirement during upload/send, stale continuation, pending uploads and cancellation; retain durable proof/cleanup instead of optimistic ready flags. No automatic writer recovery implied. |

## WP06C — remaining connected and processing acceptance

| ID | Requirement | Acceptance needed |
| --- | --- | --- |
| C-01 | Actual image processing and runtime packaging. | Pinned ImageMagick/WASM asset supplied through the real CLI/deployment build; actual JPEG/PNG decode, orientation, EXIF/GPS/comment/profile stripping, re-encoding, dimensions/resources, malformed/bomb/animated/unsupported formats and CPU/memory behavior. Current contract units use a test decoder and do not certify real processing. |
| C-02 | Complete staff HTTP signed-image denial and ordinary staff operational access. | Director, Manager, Executive, Marketplace Store and Driver; establish approved dual-role/internal-test policy; test image endpoint with each real staff token and another customer's image, unsigned Storage retrieval, legitimate booking/order operations unchanged. Spot checks of aggregate reader ACLs are not this acceptance. |
| C-03 | Complete private RPC/table HTTP and direct-role authorization matrix. | Every applicable legacy/new overload, anon/customer/each staff/service role, table/schema/RLS grants and key-table denial, exact unauthorized response privacy. Final catalog inventory and selected HTTP RPC tests do not close the entire matrix. |
| C-04 | Real image Edge/gateway connected processing-consent and rollout enforcement. | Actual upload/finalize/provider denial after withdrawal/disable, account/customer eligibility, size limits, expired/stale request, sign/delete auth flow, unavailable verifier config. RPC denial tests and mock processor tests do not certify the deployed image handler. |
| C-05 | Signed retrieval revocation semantics. | Existing signed URLs are 300-second bearer capabilities, not instant per-user revocable tokens. New grants are fenced; issued URLs may remain usable until object deletion/TTL. Approve and verify this behavior near clear/retirement/expiry boundaries. Owner historical read currently does not require ongoing AI-processing consent/rollout; explicitly approve that policy and test it through the image handler. |
| C-06 | Full connected provider-image and UI integration. | Once B-01/B-02 exist, actual provider request payload/use, lifecycle races, usage/Energy pricing and continuation isolation, with approved non-paid test infrastructure before any separately authorized paid acceptance. |

## WP08 — monitoring and automation (not implemented)

| ID | Requirement | Acceptance needed |
| --- | --- | --- |
| 08-01 | Sanitized logical capacity/cleanup/writer monitoring. | Limit, authoritative/recomputed/category/released/discrepancy bytes, unresolved bytes/age, integrity faults and backlog; distinguish verified database headroom from advisory/incomplete Storage observations. No path, signed URL, continuation, HMAC/verifier secret or image content in staff projection. |
| 08-02 | Read-only orphan and global accounting worker integration. | Bounded resumable scans with opaque deduplication, changing/failed observations incomplete; no physical-capacity certification; revalidate before any separately approved remediation. Unknown objects are never blindly deleted. |
| 08-03 | Bounded cleanup/expiry/pending sweeps, retries/backoff and alerts. | Scheduled/notification components remain to be designed and independently authorized. Skip/escalate unresolved work without starving eligible cleanup; failure/interrupt/duplicate workers; no missing-object, lease, age, timeout or scan-based settlement. |
| 08-04 | Fail-closed operating policy for exhausted quarantine capacity. | Operator escalation and monitoring thresholds; text remains available; no force-settlement, force-release, silent reclassification or automatic limit increase. Ready-but-unsent alternative retention policy still requires owner approval; no new duration is introduced here. |

## Mandatory WP09 production gates

| ID | Gate | Required decision or proof |
| --- | --- | --- |
| 09-01 | General Storage-side writer closure limitation. | v1.103.0 TUS termination covers only specific incomplete sessions; no verified general hosted drain/finalization termination guarantee. Decide and accept a sustainable fail-closed operating policy or obtain a stronger provider-supported architecture. Current fail-closed acceptance is not general automatic recovery. No timeout, cancellation, worker death, object presence/absence or scanner inference closes a writer. |
| 09-02 | Hosted gateway/backend/transport retries and redirects. | Verify hosted gateway/backend retry, accepted request, duplicate delivery, connection loss and finalization behavior; prove every actual write has durable provenance and no untracked implicit redispatch. Local native fetch/Edge experiments do not guarantee hosted behavior. |
| 09-03 | Verifier and scanner HMAC secret deployment. | Owner-controlled verifier table provisioning, matching private Edge env, least privilege, key separation, rotation/retention of immutable references, secret/log handling, missing/wrong config fail closed; scanner HMAC identity continuity and private continuation storage. No public key read or generic signer. |
| 09-04 | Accounting performance at deployment scale. | Global history recomputation while holding the capacity singleton lock: throughput, bounded execution/statement policy, contention, concurrent registration/settlement/cleanup and operational rollback. Keep exact observation and drift denial; do not substitute stale cached clean totals or repair counters automatically. |
| 09-05 | Full application account deletion and immutable legacy financial retention. | Supported authenticated application deletion entry point, real retained financial/audit/legacy Energy history and cutover compatibility, independent durable image cascade acceptance through that contract. Never bypass immutable triggers or equate attachment-only/synthetic cascade success with full deletion. |
| 09-06 | Main migration and customer-document writer compatibility. | Preserve verified dependency order 0139 → 0142 → 0143 → 0145 and Health Records/deletion protection contracts; reconcile the complete real main migration graph and versioned customer-document writer before integration. Apply only verified necessary dependencies. No main merge/modification was done here. See WP06A4R_PET_DEPENDENCIES.md for exact names/checksums. |
| 09-07 | Close C-01 through C-06 and production configuration review. | Full image HTTP/staff/private-access matrix, actual WASM processing/package, approved view/consent policy, private bucket and limits, Auth/gateway, route/deployment settings, rollout approval and image/provider financial reconciliation. Local development permission does not open rollout or capacity. |
| 09-08 | Physical Storage accounting limitation. | No completed cursor scan certifies global physical usage/availability during mutation. Unknown/incomplete/conflicting objects and metadata remain advisory; do not use database headroom as proof of provider physical headroom. A supported consistency/accounting contract is a separate gate. |

No production gate is waived by the final development verdict. No hosted action, paid call, account deletion implementation, scheduler, Director UI or WP06B implementation occurs in this review.
