# WP06A.4S Nutritionist pet isolation

Pet retirement advances the shared Nutritionist conversation generation to fence old requests. The old image trigger treated this identically to Clear Chat and tombstoned every attachment. The correction captures the request's selected pet at registration, without a cascading pet foreign key, and uses a private transaction-scoped, server-written retirement context to distinguish targeted retirement from other generation changes. Target-pet images are queued; other settled ready images can be viewed or explicitly deleted by their owner across that retirement. Unassociated ready images are not attributed to the retired pet. Their original request and image generations are never rewritten; binding, provider, continuation, pending-finalize and message authorization remain generation-fenced. Clear Chat still invalidates every attachment.

A related existing message-retirement update could revive messages from older generations. The second migration limits carry-forward to the immediately preceding generation of the affected conversation. Pending uploads for other pets stay pending and generation-fenced; their reserved capacity is not silently released. Recovery of unresolved or abandoned attempts remains out of scope.

## Migration verification

The following exact uncommitted migrations were applied in order to the previously accepted empty fresh-install local database, whose pre-correction state had no users, no images, closed capacity and disabled rollouts, and separately to the connected disposable QA database:

- `20261216112348_furgo_ai_pet_image_isolation.sql` SHA-256 `fab288fff048965cfdea0da61804b9140fe9c52021e455d7586e788f59274796`.
- `20261216112751_furgo_ai_retirement_message_fencing.sql` SHA-256 `95e0d6fc0b261515ac3f7a5ced7685d903c6b6527ffe5b91f2daa0e1d00d8913`.

The pet-deletion prerequisites 0139, 0142, 0143 and 0145 were already in the connected QA database in the verified order documented in `WP06A4R_PET_DEPENDENCIES.md`. The empty fresh database initially had 0139; after testing both correction migrations on the clean baseline, 0142, 0143 and 0145 were applied there in that order so the authenticated RPC regression could run. This local verification used the exact migration files and no undocumented schema patches; it is not a hosted deployment.

## Results

- Focused transaction-rollback SQL regression: PASS on both databases, including targeted and unassociated images, cross-customer/service controls, stale provider and continuation denial with valid-before controls, message non-resurrection, in-flight upload fencing, unchanged financial snapshots, capacity, and Clear Chat.
- Connected Nutritionist pet deletion: PASS, using the authenticated RPC and real Storage writes, trusted deletion and signed HTTP retrieval of the surviving pet and independent customer's objects.
- Connected Pet Assistant deletion rerun: PASS.
- Connected Clear Chat and Delete Attachment late-upload races: PASS individually. Their deterministic barrier holds the client upload immediately before HTTP dispatch; it does not simulate a socket stalled inside Storage.
- Image authority, cleanup, signing and Storage adapter unit tests: 12 PASS.

Complete database snapshots and actual Storage responses are in `WP06A4S_PET_ISOLATION_EVIDENCE.txt`. The prior WP06A.4 and WP06A.4R evidence remains intact.

## WP09 gates

The customer-document writer compatibility and migration integration requirements, unavailable application account-deletion entry point, and immutable legacy-ledger retention gate in `WP06A4R_PET_DEPENDENCIES.md` remain open. Account-level database cascade cleanup must be tested independently with real Storage and must not be represented as complete account deletion acceptance. No expiry, abandoned-upload recovery, uncertain-writer recovery, orphan reconciliation or WP06B work was undertaken.
