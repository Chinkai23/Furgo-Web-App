# WP06A.4R pet deletion dependencies and WP09 gates

Original main was read only. `public.delete_pet_with_care(uuid,uuid,uuid,jsonb)` is defined in `0145_delete_pet_with_care.sql`; repository search found no later replacement of that RPC. The latest effective main definition is 0145. The isolated connected QA database already had the 0139 shared-document versioning foundation. The following exact original-main files were read and applied directly to that disposable local database, without adding migrations to the AI branch:

| Order | File | SHA-256 | Local action |
| --- | --- | --- | --- |
| 0 | `0139_version_shared_app_data.sql` | `7ee3210372cbdc843a703d13385cf58f4202b485d4530e1a7305d97ca53042a3` | Already present; shared key function, version column and stamp trigger verified. |
| 1 | `0142_version_favorites.sql` | `0a2de7279edcd7426384d5c6cee52c11d66bc14ddc7124cf44d8fcef394a20ff` | Applied; zero existing favorite rows updated. |
| 2 | `0143_prepare_customer_documents.sql` | `fcf31d04dd15baf1267dce014b460f383be66313fb9f1025366f9af15ef316fe` | Applied; zero existing customer-document rows updated. |
| 3 | `0145_delete_pet_with_care.sql` | `34940b873695d6a38d4db438250def793eedede39e8d277abaf7c8b0142744c3` | Applied; creates pet version and the authenticated RPC. |

0142 requires 0139; 0143 requires 0142; 0145 requires 0143. The RPC verifies the authenticated actor, ownership, pet version and three versioned Pet Care document versions; it updates those documents and deletes the profile transactionally. Health Records cascade through their pet foreign key; Storage objects are deliberately not removed by this RPC. The WP06 pet trigger retires AI context and queues image cleanup. Financial and execution snapshots were unchanged in the connected synthetic test, but this is not proof that deletion works when an immutable legacy ledger row references the pet: the existing financial-retention gate remains.

The main workspace also contains later changes to shared-document key and stamp functions (including 0144, 0146, 0148 and 0151). They were not necessary to execute this narrowly scoped local RPC test and were not applied. WP09 must reconcile the complete main migration order and latest document-writer definitions, existing writer compatibility, Health Records behavior, legacy deletion protections and WP06 dependencies before integration or deployment. In particular, 0143 is preparation-only and blocks legacy writers; applying it locally is not approval to deploy it.

## Results and remaining blockers

- Connected Pet Assistant case passed for an owned target pet, a second owned pet and an independent customer; exact evidence is in `WP06A4R_PET_EVIDENCE.txt`. The independent Nutritionist image belonged to another customer, not to the remaining pet in the same shared Nutritionist conversation.
- Shared Nutritionist conversation isolation failed in a separate rolled-back database-only characterization: after deleting pet A, both A's and B's ready attachments became deleted. No real Storage write was performed in that characterization. `furgo_ai.retire_pet_context` advances the shared conversation generation, and `furgo_ai.queue_invalidated_images` tombstones every attachment in it. The SQL regression `tests/furgo_wp06a4r_nutrition_pet_isolation.sql` captures the expected remaining-image invariant. Overall pet lifecycle acceptance is not complete until this defect is resolved and rerun with real Storage.
- Do not weaken conversation-generation checks merely to preserve the second pet's image. Generation fencing also prevents stale message writes, continuations and provider execution after context retirement. A correction needs a design that preserves those properties and separately tests Clear Chat, deletion/transfer, bound requests and in-flight work.
- There is no identified supported application account-deletion entry point. WP09 must decide and implement the actual contract and resolve immutable financial ledger, audit and privacy retention behavior. A separate future foundation test must verify that upload-attempt and cleanup rows survive account-level database cascades and that real Storage deletion and capacity reconciliation succeed; it must not be presented as complete account-deletion acceptance.
- The earlier Clear Chat and Delete Attachment Storage evidence and adapter correction remain unchanged. No expiry, abandoned-upload, uncertain-writer recovery, orphan reconciliation or WP06B work is included.

## WP06A.4S follow-up

The shared Nutritionist pet-isolation defect described above was corrected and retested locally in WP06A.4S. See `WP06A4S_PET_ISOLATION.md` and `WP06A4S_PET_ISOLATION_EVIDENCE.txt` for the migrations, scoped results, and remaining WP09 gates. The original WP06A.4R findings above remain as historical evidence.
