# WP06B.2R — historical SQL regression resolution

**Both historical suites now pass against the current secure lifecycle. Ready for local WP06B.3 development. Production image eligibility remains disabled.** No application or database defect was confirmed; no migration, grant, RLS policy, protective trigger, provider dispatch, Energy reservation or settlement behavior changed.

Worktree: /Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App; branch codex/furgo-ai-integration; committed HEAD bbf60ab663b63885a9e60e0fe397ff7015e71854. All 179 migration hashes are preserved. Baseline reproductions used a fresh isolated installation of those same 179 files, which are byte-identical to the accepted pre-WP06B.2 SQL baseline: WP06B.2 changed no migration. No worktree reset/checkout/discard occurred.

## Financial suite verdict — resolved outdated RPC and consent fixture

Exact file: tests/furgo_ai_financial_local.sql. Original failure at its line 140:

```sql
select set_config('test.request',
 (public.furgo_ai_begin_request('41000000-0000-4000-8000-000000000001',
 'pet_assistant','46000000-0000-4000-8000-000000000001',
 'instant',repeat('a',64))->>'id'),true);
```

Expected: create a request carrying immutable pricing/FX snapshots, then verify cached cost 5.7 Energy, buffered cost 5.985, old versus new pricing/FX snapshots and eight-decimal rounding. Actual on isolated baseline: **42501**, “permission denied for function furgo_ai_begin_request”, aclcheck_error. The effective consent/conversation migration 20261215053653_furgo_ai_consent_conversations.sql explicitly revokes service_role EXECUTE on the legacy six-argument function. Its supported replacement is furgo_ai_begin_context_request(user,service,pet,client_request,mode,fingerprint,parent), subsequently hardened by the safety/nutrition migration. Restoring that legacy grant would bypass accepted context authorization.

Correction: all three legacy calls now use the supported context-bound RPC and the owned fixture pet. Replace the historical synthetic_consent table and replaced consent_allowed function with actual Director publication and authenticated consent grant/withdrawal/regrant RPCs. Consent withdrawal still denies exchange/claim without changing balances; a new assertion also denies request creation while withdrawn. A new assertion requires the obsolete service-role grant to remain revoked. No authorization helper is replaced.

All original financial checks remain: **36 expectation assertions and 28 expected-error assertions**, now **37 and 29**. The corrected suite passed on the original 179-file baseline and again in fresh pet QA with the verified deletion dependencies; it rolls back. No production contract changed.

## Pet-isolation suite verdict — resolved missing QA dependencies and obsolete upload fixture

Exact file: tests/furgo_wp06a4r_nutrition_pet_isolation.sql. The WP06B.2 reported failure was its original line 93:

```sql
select set_config('x.petversion',
 (select pet_data_version::text from public.pet_profiles
  where id='99000000-0000-4000-8000-000000000011'),true);
```

Expected: obtain the profile's optimistic version and invoke the supported authenticated delete_pet_with_care RPC, preserving other pets' historical images and all generation fences. Actual on the isolated 179-file baseline: **42703**, “column pet_data_version does not exist”, errorMissingColumn. The accepted branch migration graph lacks the separate main-workspace 0145 pet-deletion dependency. This was already documented in WP06A4R_PET_DEPENDENCIES.md; it is not a WP06B.2 database regression.

There is also an earlier raw-suite incompatibility: its first asserted furgo_ai_image_upload_outcome(...,'settled') fails **55000**, “Verified terminal evidence required”. The previous WP06B.2 run reached the column failure only through a synthetic receipt helper. That helper is **not used in this revision**. The unmodified raw suite was reproduced as-is and correctly denied before finalization. The reported missing-column statement was reproduced separately, without inventing terminal receipts or bypassing provenance.

Effective contract: 20261217080000_furgo_ai_image_writer_provenance.sql requires version-1 issued writer, actual dispatch and matching durable original-response receipt before settlement; finalize requires that settlement. 0145 defines pet_data_version and delete_pet_with_care, including actor, ownership, expected profile version and three document-version checks. The existing retirement migrations then preserve eligible historical viewing while fencing stale provider, message and continuation use.

QA-only dependencies were read from the main workspace without modifying it and verified against the previously accepted WP06A hashes:

| Order | File | SHA-256 |
| --- | --- | --- |
| Prerequisite, already present | 0139_version_shared_app_data.sql | 7ee3210372cbdc843a703d13385cf58f4202b485d4530e1a7305d97ca53042a3 |
| 1 | 0142_version_favorites.sql | 0a2de7279edcd7426384d5c6cee52c11d66bc14ddc7124cf44d8fcef394a20ff |
| 2 | 0143_prepare_customer_documents.sql | fcf31d04dd15baf1267dce014b460f383be66313fb9f1025366f9af15ef316fe |
| 3 | 0145_delete_pet_with_care.sql | 34940b873695d6a38d4db438250def793eedede39e8d277abaf7c8b0142744c3 |

Only the last three were applied, in order, to disposable QA. These are not new integration migrations or approval to deploy the main migration graph; WP09-06 remains open.

Correction: the SQL suite now declares explicit stages executed by tests/furgo_wp06b2r_pet_connected.mjs. It requires a fresh dedicated environment, actual local Storage and the existing durableImageWriter/imageAuthority/cleanupImage contracts. SQL registers seven 22-byte fixtures. The writer sends actual Storage POSTs and signs only complete successful responses with actual returned object/version identifiers. Five images become ready. Two more original writes pause at the receipt boundary while the SQL performs pet retirement and pending/stale fencing checks; only their genuine observed receipts are resumed. No SQL helper signs or manufactures a terminal response.

Every original pet-isolation assertion remains: **19 positive and 7 denial assertions**, now **19 and 14**. Added checks cover duplicate/excessive/cross-customer/cross-service/cross-pet binding plus stale profile version and actor mismatch. Expected capacity changes from 70 to **154 bytes** solely because seven actual fixtures use 22 bytes instead of ten. Retirement and Clear Chat must still release zero capacity. Finalization, provider use, message writes, continuation, cleanup-before-settlement, private retirement context and other-pet historical-view protections are retained.

Fixtures now commit only in disposable QA so the separate real Storage writer can see them. Session-scoped fixture identity/settings replace transaction-local settings. Final cleanup follows settlement-bound claims, actual Storage DELETE and fresh acknowledgment, then repeats acknowledgments to prove exactly-once release. **Seven writers, seven dispatches, seven genuine receipts, seven confirmed cleanups, zero objects and zero reserved bytes** remain in the test environment. Immutable synthetic history is retained. Rollouts/capacity are closed afterward.

## Exact changed source files

- tests/furgo_ai_financial_local.sql — current request/consent fixture and added legacy-grant/withdrawal assertions.
- tests/furgo_wp06a4r_nutrition_pet_isolation.sql — staged real-writer fixture and stronger binding/deletion assertions.
- tests/furgo_wp06b2r_pet_connected.mjs — new actual Storage/provenance/cleanup SQL orchestrator; no OpenAI transport.
- tests/furgo_wp06b2r_qa.py — new fixed-disposable-target dependency and regression runner.

Application implementation, all migrations, earlier tests other than these two explicitly corrected suites, and all prior evidence retain their starting hashes. Original SQL sources are retained in WP06B2R_FINANCIAL_BEFORE_SOURCE.txt and WP06B2R_PET_BEFORE_SOURCE.txt.

## Actual validation and evidence

| Check | Result | Evidence |
| --- | --- | --- |
| Original financial suite on isolated 179-migration baseline | Expected reproduced 42501 failure | WP06B2R_FINANCIAL_BEFORE.txt |
| Original raw pet suite on same baseline | Expected reproduced 55000 lifecycle failure | WP06B2R_PET_RAW_BEFORE.txt |
| Reported pet-column statement on same baseline | Expected reproduced 42703 failure | WP06B2R_PET_COLUMN_BEFORE.txt |
| Corrected financial SQL | PASS, full suite | WP06B2R_FINANCIAL_AFTER.txt |
| Current execution/settlement SQL | PASS, rolled back | WP06B2R_EXECUTION.txt |
| Corrected pet SQL, real writer/Storage, binding/auth and cleanup | PASS, all assertions and final reconciliation | WP06B2R_PET_AFTER.json |
| Application suite, including writer/provenance/cleanup/settlement/text and pre-reservation image denial | 100 passed; 0 failed/skipped | WP06B2R_APPLICATION_TESTS.txt |
| Strict TypeScript | PASS for input/engine/handler and dependencies; PASS existing WP06A9 project | WP06B2R_VERIFICATION.json |
| New JS/Python runner syntax | PASS | WP06B2R_VERIFICATION.json |

The WP06B.2 12-case mock payload harness was not rerun: no application input/preparation/counting/engine/handler file changed. This revision instead executes actual writer-backed SQL binding and image authorization tests, with the same application input regressions included in all 100 units. It does not reuse the old fabricated-receipt fixture to claim fresh acceptance.

Fresh QA installations: furgo-wp069-accept-b2r-* for isolated baseline characterization; furgo-wp069-accept-b2rpet-* for final corrected pet lifecycle. An initial autocommit actor-setting error occurred in the first disposable pet harness attempt before any image writes; session identity was corrected and final acceptance used a separate fresh environment. No production defect or uncertain writer resulted from that harness error. No accepted environment was reset.

Reproduction: initialize accept-b2rpet via the accepted furgo_wp06a9_qa.py harness, then run furgo_wp06b2r_qa.py dependencies, financial, execution, pet in that order. The pet runner intentionally refuses an existing fixture user rather than resetting retained evidence. No external image/counting/provider request occurs.

## Preservation and readiness

All four retained quarantines are checked read-only against the accepted WP06A final lifecycle snapshots and physical backend manifests: A **1,048,620**, B2 **110**, C **44**, A9 **22** reserved bytes. The B2 target is its repro database and separate B2 Storage container, not the zero-reservation B1 control. No settle/release/delete/counter change is issued to a quarantine. Exact comparison results and hashes are in WP06B2R_QUARANTINE_PRESERVATION.json. Additional canonical database/backend fingerprint checkpoints are retained in the verification manifest.

WP06B.3 local development readiness: **PASS**. Historical regression blockers are resolved using the current secure contracts and explicit QA dependencies. Real provider image dispatch remains rejected before Energy reservation; exact-model image accounting eligibility stays false. No image Energy implementation or settlement policy change was started. Real counting/vision/billing and full main migration compatibility remain WP09 gates. No live OpenAI call, hosted/staging operation, paid resource, main-workspace modification, merge, commit or push. Stop after WP06B.2R.
