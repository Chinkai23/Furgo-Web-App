# WP06C.4 — Image Authorization & Privacy Acceptance

2026-12-19. **CONDITIONAL PASS: the complete local image authorization/privacy matrix passed. Production activation remains unapproved.** All **449/449 final HTTP cases** and **14/14 focused regressions** pass. The existing stateless-JWT boundary and resource/hosted limitations remain explicit. No production application or database defect was confirmed, and no production code or migration changed. WP06C.5 was not begun.

## Workspace and actual connected stack

Branch `codex/furgo-ai-integration`, committed HEAD `bbf60ab663b63885a9e60e0fe397ff7015e71854` verified before and after work. Baseline git status and 657 file hashes are in `WP06C4_BASELINE.json`. All pre-existing implementation and accepted evidence remain byte-identical except the active gate register; its exact previous bytes are preserved in `WP06C4_GATE_REGISTER_BEFORE.md`. All 180 migration hashes remain unchanged; no migration was added.

Dedicated `accept-c4` infrastructure reused the accepted QA setup and cached Postgres 17.12.0.006, GoTrue v2.199.0, PostgREST v16.6, Storage v1.103.0 and Edge Runtime v1.80.0. Actual production `furgo-ai-image/index.ts`, the C3 loader and verified magick-wasm 0.0.47 were mounted read-only. A routing-only loopback gateway connects real Auth/REST/Storage; it does not authenticate users, emulate RPC results, process images or generate receipts. Eight real Auth accounts signed in with passwords and passed Auth `/user` positives. Business roles and authorized booking/order relationships were genuine database fixtures. No hosted gateway, production token issuer or real customer data was used.

Fresh installation applied all 180 accepted migrations, plus the previously verified local Storage compatibility dependency. The new QA capacity singleton correctly defaulted to zero; an explicit local 64 MiB test budget was provisioned before accepted uploads. This did not alter production capacity, image specifications, Energy or pricing. Every component was started with cached images; no dependency download occurred.

## Complete HTTP authorization matrix

The detailed expected/actual matrix is `WP06C4_AUTHORIZATION_MATRIX.md` (449 rows). `WP06C4_HTTP_MATRIX.json` retains all 453 chronological observations, status/error code, response length/hash and before/after protected-state hashes. All final denials leave protected state unchanged. Four earlier fixture/runtime observations are preserved rather than erased or counted as final passes. Exact public signatures and SQL privileges are in `WP06C4_RPC_CATALOG.json` and `WP06C4_TABLE_ACL.json`.

| Category | Final cases | Verdict |
| --- | --- | --- |
| Real Auth account positives | 8 | PASS |
| End-to-end, lifecycle and ownership controls | 148 | PASS |
| Ordinary portal positive controls | 12 | PASS |
| Client privileged RPC overload denials | 136 | PASS |
| Private table/schema HTTP denials | 104 | PASS |
| Direct Storage privacy | 41 | PASS |

| Identity / state | Positive control | Upload / signing / deletion | Binding / provider authorization |
| --- | --- | --- | --- |
| Anonymous, invalid or expired JWT | Valid request shapes and existing image IDs; expired JWT retains a real signed-in identity/session payload | Image handler 401; no protected mutation | Invalid/expired client RPC 401; anonymous privileged RPC denied |
| Revoked real session | Own upload/view succeeded before global logout; fresh sign-in later restored own access | Old session image operations 401; Auth `/user` returns 403/session-not-found | Client private RPCs remain denied; public own-request preflight retains the stateless-JWT limitation below |
| Customer A and independent customer B | Both own uploads, signed retrieval, binding and provider authorization succeed | Foreign operations denied in both directions | Trusted contexts cannot cross customer, service, conversation or request |
| Director, Manager, Executive, Marketplace Store, Driver | Auth 200 and actual permitted booking/order records before and after denials | Each role’s access to another customer’s image/request denied | Client grants denied; trusted staff-identity binding/provider context denied 403 |
| Consent withdrawn / rollout disabled | Same previously bound, provider-authorized primary image | Upload denied; approved historical owner view and delete still succeed | Binding/provider authorization denied with no state change |
| Expired, deleted, stale generation | Three additional inputs were successfully bound and provider-authorized immediately before their individual transition | New viewing denied; expired owned image can be deleted; stale generation remains fenced | Same previously authorized input now denies binding/provider authorization (403) |

Staff sessions are ordinary authenticated JWTs with actual business-role tables, not fabricated role-only JWTs. Director/Manager/Executive/Driver booking reads and Store supplier-order reads returned real related records. Those relationships exposed neither AI object paths nor signed URLs. Tests cover both client grants and server RPCs supplied with the authenticated staff identity; elevated business roles never substitute for image ownership. No broader business eligibility or production rollout approval for staff AI use was introduced.

All 17 image/reconciliation privileged public signatures were exercised for eight client identities (136 denials), using exact catalog argument names. Hidden-function responses are correlated with the effective ACL and actual service-role upload/receipt/binding/cleanup positives, so they are not treated as proof from nonexistent RPC fixtures. Private schema/table reads and writes were denied (104 HTTP cases), including writer/receipt/verifier-key tables, with SQL ACL verification. Existing public preflight succeeds for its owner and rejects foreign requests.

## Storage privacy and signed capabilities

- Eleven actual PNG uploads traversed Auth, bounded input, pinned WASM processing, registration, durable writer dispatch, actual private Storage, genuine terminal receipt and finalization. Two independent customers passed own-image retrieval and exact-request provider permission controls. A native ImageIO/CoreGraphics inspection verifies the processed fixture is a 64×48 JPEG with private metadata absent. Processed bytes differ from the original; no original image was stored.
- Direct authenticated/unsigned object GET, public-object URLs, direct writes/deletes, bucket listing and object listing were tested for all relevant roles. A 200 empty listing/deletion response is accepted only when the response contains no private entries and the protected snapshot is unchanged. The bucket/object existed under successful owner and service positive controls.
- The original signed URL worked initially. Its signed claims satisfy `exp−iat=300`; after actual wall-clock expiry it returned HTTP 400 / `InvalidJWT` with the exact `"exp" claim timestamp check failed` message while the original attachment remained ready. `WP06C4_SIGNED_URL_TTL.json` records safe timing and a URL hash.
- A separate fresh issued bearer remained usable after consent withdrawal; new historical owner viewing/deletion remained authorized. Actual deletion also invalidated a still-unexpired signed URL with `NoSuchKey`. URLs remain transferable bearer capabilities until deletion or TTL, not instant per-user-revocable grants.
- Monitoring aggregates and denied image/Storage/RPC responses were checked against known private paths, synthetic private-image markers and server secrets. Public errors and monitoring contain no paths, live signed URL values, image data or credentials. Raw credentials and URL values remain only in private mode-0600 local QA state, not the acceptance matrix or report. This does not certify hosted logging/redaction or every operational log sink.

## Revocation boundary and limitations

Actual Auth `/user` rejects the logged-out session (403); the production image handler normalizes this to 401 before image operations. A new authenticated session for the same account can view its own image, demonstrating that the negative result is session revocation rather than an invalid account. Binding/provider RPCs cannot be invoked by that client JWT.

The still-unexpired revoked JWT nevertheless returns `true` from its public own-request preflight through PostgREST, without granting a private image path, signed URL, binding or dispatch. This matches the documented [sign-out token lifetime](https://supabase.com/docs/guides/auth/signout) and [session validation boundary](https://supabase.com/docs/guides/auth/sessions); [server-side guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide) distinguishes Auth user revalidation from signature/expiry-only validation. General immediate revocation across all public database APIs is not established or newly implemented. No JWT lifetime or financial authorization policy was changed. This limitation remains explicit in the gate register.

## Database, financial and lifecycle reconciliation

Each denied/read-only case observes a single read-only protected-state snapshot before and after: all Furgo AI tables, public legacy Energy account/reservation tables and Storage objects. It covers unrelated image rows, request bindings, capacity, wallets, reservations, ledgers, counts and execution records. Hashes match for every final denial. Portal positive controls still return authorized records after the denial matrix.

| Final measurement | Actual |
| --- | --- |
| Genuine Storage writers / receipts / confirmed cleanups | 11 / 11 / 11 |
| Actual processed Storage objects remaining | 0 |
| Released known-settled Storage reservations | 4,092 bytes |
| Separate pending registration retained | 372 bytes; one in-flight attempt, zero issued writers/objects |
| Authoritative / recomputed outstanding capacity | 372 / 372 bytes |
| Capacity discrepancy / integrity errors | 0 / 0 |
| Provider executions / execution entries / input count records | 0 / 0 / 0 |
| Financial ledger entries created | 0 |
| Financial baseline / final hash | identical |
| Provider calls / counting calls / hosted operations | 0 / 0 / 0 |
| Production eligibility: instant / think | false / false |

All successful cleanup used authenticated owner deletion or the approved worker claim → actual Storage DELETE → generation/token acknowledgment path for genuinely settled writes. No terminal receipt was fabricated, no protective trigger/RLS grant was disabled, and no uncertain obligation was force-settled or released. The new pending registration remains `in_flight`, not silently reclassified. Its retained snapshot remains unchanged after all strengthened probes; the backend manifest is empty, which is advisory observation rather than writer-closure proof.

C4 deliberately creates no Energy execution/reservation or provider usage. Nonzero financial matrices from WP06B remain accepted evidence; they were not rerun or replaced with manufactured financial receipts. The 14 focused authority, Storage and text-only engine regressions pass, zero failures/skips. Production TypeScript is unchanged; C3’s three strict projects and all earlier processing/financial evidence remain byte-identical rather than redundantly rerun. New QA harness syntax was checked.

## Confirmed findings and corrections

No new production authorization/database defect was confirmed. The following QA corrections and resource findings are retained with before/after evidence:

1. Consent publication returns HTTP 204 because its established RPC return type is void. The initial 200 expectation was corrected exactly; no application contract changed.
2. A zero-budget fresh QA environment correctly returned generic 400 and created no writer. An explicit disposable budget enabled valid positive fixtures; the failed observation remains.
3. Revoked Auth validation returns 403/session-not-found, while the image handler returns 401. The direct-Auth fixture now asserts the exact 403 contract.
4. An initial QA restart accidentally inherited a container command path and failed to create the runtime, producing a 502 with unchanged state. Startup now inherits only required application environment keys and checks readiness.
5. Detailed signed-URL expiry asserts the provider’s exact exp-claim error, rather than guessing that the message contains the word “expired”.
6. Lifecycle probes were strengthened with successful binding/provider authorization immediately before expiry/deletion/Clear Chat, so later denials isolate the transition rather than an unbound fixture.

The pooled QA worker hit its actual 2-second CPU fence after accumulated work. The interrupted authorized upload registered 372 bytes before any writer issuance; it is preserved separately and was not retried under its original attachment ID. Fresh-worker QA batches retain the same 256 MiB worker and 2-second CPU limits. An accumulated fresh-worker run subsequently exhausted the shared 512 MiB QA container (OOM-killed); this is not a per-worker memory measurement. The already settled second-customer upload was preserved and only its failed read resumed. Bounded batches completed the authorization cases without increasing infrastructure limits or asserting that the production resource problems were fixed.

`WP06C4_RESOURCE_INTERRUPTION.json`, `WP06C4_SHARED_RUNTIME_MEMORY.json`, `WP06C4_UNRESOLVED_SNAPSHOT.json` and `WP06C4_UNRESOLVED_PRESERVATION.json` retain these facts. `WP06C4_HARNESS_LOGS.json` retains fixture/runtime failures. The raw ledger has 453 observations: 449 final unique passing cases plus four superseded failed observations; transport and pre-HTTP fixture failures are preserved separately. No failing security assertion was removed or ignored.

## Preservation, restoration and remaining gates

All four original quarantine logical snapshots and backend manifests remain byte-identical: Original A 1,048,620; B2 110; C 44; A9 22 reserved bytes. Their original database running states were restored and Storage services were not started. The additional 372-byte C4 pending registration is separate evidence and remains reserved.

Every C4-created runtime, gateway, Auth, REST, Storage and database container is stopped with data/audit records retained. The historical CPU and OOM containers remain separately named evidence. No original environment was reset or pruned; Docker was left running. Generated unprocessed synthetic fixture files were removed after hashing; derived JPEGs remain. Private local QA account state is retained mode 0600 for authorized future reuse; no real credentials or genuine customer images were used.

The consolidated register preserves all twelve WP09 rows byte-for-byte and retains the C2 resource restriction. Hosted Auth/gateway/Storage retries, actual worker lifecycle and deployment-scale CPU/memory behavior, verifier/HMAC deployment, storage-side writer closure, accounting scale, full account deletion/legacy retention, main migration compatibility, and actual OpenAI multimodal counting/billing/vision safety remain production gates. Local routing and synthetic staff relationships do not certify all hosted portal workflows or business eligibility decisions. Both production image eligibility controls remain disabled. No hosted operation, paid/OpenAI call, staging, main-workspace modification, merge, commit or push occurred. Stop after WP06C.4.

## Exact changed files

Only the active gate register changed among pre-existing files. Its original bytes are saved separately; the rest of this list is new C4 QA/evidence/documentation.

- `supabase/WP06C4_ACTORS.json`
- `supabase/WP06C4_APPLICATION_TESTS.txt`
- `supabase/WP06C4_AUTHORIZATION_MATRIX.md`
- `supabase/WP06C4_AUTH_SOURCES.json`
- `supabase/WP06C4_BACKEND_MANIFEST.json`
- `supabase/WP06C4_BASELINE.json`
- `supabase/WP06C4_FIXTURE.json`
- `supabase/WP06C4_GATE_REGISTER_BEFORE.md`
- `supabase/WP06C4_HARNESS_LOGS.json`
- `supabase/WP06C4_HTTP_MATRIX.json`
- `supabase/WP06C4_IMAGE_AUTHORIZATION_PRIVACY_ACCEPTANCE.md`
- `supabase/WP06C4_INITIAL_RUNTIME_LOG.txt`
- `supabase/WP06C4_MATRIX_SUMMARY.json`
- `supabase/WP06C4_PROCESSED_INSPECTION.json`
- `supabase/WP06C4_QA_COMPONENTS.json`
- `supabase/WP06C4_QA_RESTORATION.json`
- `supabase/WP06C4_QA_SETUP.txt`
- `supabase/WP06C4_QUARANTINE_PRESERVATION.json`
- `supabase/WP06C4_RECONCILIATION.json`
- `supabase/WP06C4_RECONCILIATION_FIRST_PASS.json`
- `supabase/WP06C4_RESOURCE_INTERRUPTION.json`
- `supabase/WP06C4_RPC_CATALOG.json`
- `supabase/WP06C4_SHARED_RUNTIME_MEMORY.json`
- `supabase/WP06C4_SIGNED_URL_TTL.json`
- `supabase/WP06C4_TABLE_ACL.json`
- `supabase/WP06C4_UNRESOLVED_PRESERVATION.json`
- `supabase/WP06C4_UNRESOLVED_SNAPSHOT.json`
- `supabase/WP06C4_VERIFICATION.json`
- `supabase/WP06_FINAL_GATE_REGISTER.md`
- `supabase/tests/furgo_wp06c4_bound_lifecycle.mjs`
- `supabase/tests/furgo_wp06c4_cleanup.mjs`
- `supabase/tests/furgo_wp06c4_final_http.mjs`
- `supabase/tests/furgo_wp06c4_gateway.cjs`
- `supabase/tests/furgo_wp06c4_http.mjs`
- `supabase/tests/furgo_wp06c4_lifecycle.mjs`
- `supabase/tests/furgo_wp06c4_main.mjs`
- `supabase/tests/furgo_wp06c4_main_pooled.mjs`
- `supabase/tests/furgo_wp06c4_matrix.mjs`
- `supabase/tests/furgo_wp06c4_other_customer.mjs`
- `supabase/tests/furgo_wp06c4_reconcile.mjs`
- `supabase/tests/furgo_wp06c4_runtime.py`
- `supabase/tests/furgo_wp06c4_seed.mjs`
