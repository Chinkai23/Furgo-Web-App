# WP06A.7 — account cascade image cleanup foundation

This acceptance exercises privileged `DELETE FROM auth.users WHERE id = <synthetic customer> RETURNING id` against the existing isolated local QA database. It validates the existing database cascade and AI image cleanup foundation only. It is **not full application account deletion acceptance**: no supported customer-facing account deletion entry point exists, and legacy financial-retention compatibility remains a mandatory WP09 gate.

## Reusable execution

Run from the integration worktree, with the existing isolated Docker QA environment running:

```sh
node supabase/tests/furgo_wp06a7_account_cascade_connected.mjs
```

The test uses the existing synthetic fixture helpers, local service-role transport, real `furgo-ai-images` Storage writes, `cleanupImage`, and the trusted claim/acknowledgment RPCs. It requires an initially empty synthetic fixture scope, zero reserved capacity, and closed capacity. It restores the initial service versions, consent requirements, and closed capacity. Immutable configuration and consent history is retained. It does not disable any triggers or alter account deletion, image lifecycle, or financial implementation.

If this test is interrupted after its baseline was logged, its explicit local-only recovery mode is:

```sh
node supabase/tests/furgo_wp06a7_account_cascade_connected.mjs --resume-teardown /absolute/path/to/retained-run.log
```

Recovery considers only the test's fixed synthetic customer IDs, skips confirmed cleanup, and retains unresolved attempts rather than inventing settlement. A nonzero reserved counter prevents fixture evidence removal. Keep the original run log.

## Assertions

- Settled Nutritionist and Pet Assistant objects exist before deleting their synthetic customer. The actual account cascade removes the associated attachment rows. Their upload attempts and cleanup queue entries survive without cascading foreign keys. New view and finalize grants are denied with `42501`.
- Fresh trusted claims remain usable after account removal. Actual Storage deletion returns HTTP 200; subsequent metadata lookup returns HTTP 400 with the confirmed `404` / `NoSuchKey` body. Successful acknowledgment releases 22 bytes per fixture; repeated acknowledgment does not release again.
- A separate customer's object and attachment remain unchanged. Owner-authorized signed retrieval returns HTTP 200 after each account cascade. Its Energy wallet remains unchanged.
- A separate customer's registered writer is held immediately before actual Storage HTTP dispatch. After the actual account cascade, its attachment is gone, its attempt remains `in_flight`, and its durable cleanup row remains unconfirmed. Cleanup claim is denied with `55000`; capacity is unchanged; view and finalize grants are denied. The barrier is released, actual Storage upload returns HTTP 200, and metadata confirms the late object exists. The deleted attachment cannot be resurrected. Only this definitively observed completion permits settlement and ordinary trusted cleanup.
- Financial ledger, executions, execution entries, legacy Energy accounts/ledger/reservations, and reset reservation snapshots remain unchanged during the image scenarios. The deleted customer's synthetic mutable AI Energy wallet follows its existing account cascade; this is not counted as immutable ledger deletion. The independent customer's wallet is checked separately.
- `furgo_wp06a7_financial_retention.sql` runs an entirely rolled-back probe: a valid synthetic financial row survives actual account deletion, and a direct deletion attempt is denied with `42501: Version and audit records are immutable`. No protected row is removed. Existing immutable financial and three legacy guard triggers remain enabled. Legacy cutover is not activated or altered.

## Connected results

| Acceptance area | Verdict | Observed result |
| --- | --- | --- |
| Settled image cascades | PASS | Real account deletion; both services' attachments removed; durable settled attempts and cleanup rows survived; actual Storage deletion and repeated acknowledgment checks passed. |
| Unresolved upload cascades | PASS | Actual account deletion while writer held; claim denied `55000`; reservation held; real late write completed; finalize denied; definitive settlement followed by trusted cleanup passed. |
| Customer isolation | PASS | Independent attachment unchanged, object present, authorized signed retrieval HTTP 200 after both cascades, wallet unchanged. |
| Financial protection | PASS within foundation scope | Financial/execution snapshots unchanged; guard triggers enabled; rolled-back financial row retained by actual account cascade; protected deletion denied `42501`. Legacy compatibility remains WP09. |

Each object reserved 22 bytes. Initial three objects reserved 66 bytes; settled cleanup reduced this to 44 then 22. Registering the controlled writer raised it to 44; its account deletion and denied cleanup left it at 44. Definitive settlement and confirmed actual deletion reduced it to 22. Ordinary control-fixture teardown returned it to zero. Each repeated acknowledgment preserved the same counter value.

Actual Storage HTTP responses and before/during/after database snapshots are retained in `WP06A7_ACCOUNT_CASCADE_EVIDENCE.txt`. Signed retrieval URLs and response contents are redacted. Evidence contains local synthetic paths and internal cleanup tokens only.

## Scope and remaining gates

The initial connected run passed lifecycle assertions but exposed a test teardown condition that retried already-confirmed cleanup when the attachment had cascaded away. The database safely denied the redundant claim. The test now skips confirmed cleanup independently of attachment existence; recovery cleaned the remaining control object through the trusted lifecycle. Original run and recovery evidence are retained alongside the final run.

No AI image lifecycle defect or production migration was required. Prior scanner, cursor compatibility, pet isolation, expiry, pending upload and cleanup failure evidence remains untouched. No previously accepted suite was repeated.

WP09 must supply the real supported account deletion entry point, approve financial/audit retention behavior (including legacy ledger and cutover compatibility), and independently execute full connected account deletion acceptance with retained financial history. Success for eligible synthetic account cascades does not resolve those gates. Uncertain-writer recovery, scheduled cleanup, automatic reconciliation, customer-facing deletion, and WP06B remain outside this task.

Final completed reusable run exited 0. Final QA state: both rollouts disabled, original active versions Nutritionist 1 and Pet Assistant 15, original consent requirements restored, capacity limit/reserved both 0, AI bucket objects 0, synthetic customer users 0, and all four financial guard triggers enabled. Six unrelated existing attachment, attempt, and cleanup rows remain preserved; this test removes only its own confirmed synthetic lifecycle records. The test-only teardown correction required no production code changes.

Changed files for WP06A.7: this report, `WP06A7_ACCOUNT_CASCADE_EVIDENCE.txt`, `tests/furgo_wp06a7_account_cascade_connected.mjs`, and `tests/furgo_wp06a7_financial_retention.sql`.
