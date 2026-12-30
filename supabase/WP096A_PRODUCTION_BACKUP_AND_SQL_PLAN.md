# WP09.6A–D — backup, manual SQL, disabled Edge and API configuration

**Latest checkpoint — WP09.7 counted-text migration hosted-verified; both v4 bundles deployed and disabled checks PASS. Live acceptance waits for owner test-account/cohort, consent, FX/pricing and legitimate Energy setup. No provider calls made.**

**Latest checkpoint — WP09.7R local counted-text correction PASS. Exactly one new migration (197 total) awaits owner manual hosted SQL; no deployment or live provider testing performed.**

**Latest checkpoint — WP09.7R: BLOCKED pending separate approval for one minimum additive migration protecting token-count attempts and input binding. Counting is documented free; no provider call made.**

**Latest checkpoint — WP09.7: BLOCKED before paid dispatch. Owner setup is confirmed; exact input/framing and all-cost proof remains outstanding.**

**CURRENT:SQL25/25 COMPLETE;EDGE DEPLOYMENT FINALIZED WITH OWNER-ACCEPTED VERSION METADATA EXCEPTION;API CONFIGURATION PENDING.** Code/JWT/old secret integrity and minimal non-delivery availability are confirmed;full positive runtime behavior is not inferred. The owner confirms the Furgo company OpenAI project has not been created.Billing/keys/account availability remain unconfigured,so WP09.6D is not accepted complete and WP09.7 is not dispatch-ready.Current official catalog/base rates match deployed modelIDs;cache-write usage/accounting remains a specific blocker. Original Auth-secret recovery,Account Deletion and image qualification remain deferred. Earlier checkpoints are historical.

## Confirmed target

The live Cloudflare Pages website https://furgo.app/ returned HTTP200 with title Furgo — Better Care For Every Pet. A cache-bypassed request to https://furgo.app/js/supabase.js at2026-12-27 00:31:50 UTC returned JavaScript containing only Supabase project ref **oefhrnzwyocslrtpgnia**. It matches organization Furgo, project **Furgo Dev**, ap-northeast-2. Owner explicitly confirmed this exact backup target after the served-config verification. [Identity/fingerprint](wp096a/TARGET_CONFIRMATION.json). No other Supabase project was accessed.

The earlier web-search response was stale/unusable for verification; the fresh served asset, not that result, establishes the match. No API key value is included.

## Backup status and recovery boundary

**Owner database backup completed at2026-12-27T01:20:26Z; local artifact integrity/required coverage verified.**

Private backup directory: /Users/CKdesign/Furgo_Backup/WP096A-20261227T011242Z-iuY6Gg/database-20261227T012026Z. Files remain outside Git; no dump contents, Auth records, financial rows or secret values were printed or copied into the repository.

Verification inspected only metadata, hashes and COPY-header/row counts. All9 manifest-listed hashes match; all7 SQL exports are present: schema.sql, data.sql, roles.sql, auth-schema-reference.sql, storage-schema-reference.sql, realtime-schema-reference.sql and vault-data.sql. Required COPY counts match integrity.json and both source-before/source-after row snapshots. data.sql contains134 COPY table sections, including Auth users/identities, app_data, customer/pet/order/booking records, Coin wallet/check-in/top-up/redemption and legacy Energy account/ledger/reservations. Existing Credit snapshots are covered through app_data; no new unapproved Credit-ledger feature is inferred.

Integrity manifest SHA256: 09041c36480e6bb8793aa97384b557e3607e981bf56c8e4a476f9dfe521e133c. This proves the recorded artifacts match their manifest, not that an actual restore has succeeded or every external configuration is recoverable.

### Storage backup and recovery — PASS at artifact level

Private backup: `/Users/CKdesign/Furgo_Backup/WP096A-Storage-20261227T013545Z-0e467b`, completed **2026-12-27T01:40:50Z** using existing authorized Supabase CLI **3.5.0** authentication and the prior WP003 bucket/path download workflow. No database password panel was opened and no hosted objects were changed. Seven buckets, **46 objects, 14,468,631 bytes** downloaded. All 46 byte sizes and SHA256 checks passed; all 46 server single-part eTags also matched the downloaded bytes. Full bucket/object/policy metadata and source before/after snapshots are private; metadata remained stable, excluding access timestamps. Object paths and contents are not included in Git evidence.

Recovery artifacts: `/Users/CKdesign/Furgo_Backup/WP096A-Recovery-20261227T014105Z-6549dc`. All 46 files were copied into its separate `recovered-storage-objects/<bucket>/<original path>` tree and rehashed successfully. Recovered database metadata matches all seven bucket definitions and all 46 object records, including versions, ownership, user metadata and sizes, excluding last-access timestamps. This earlier artifact result is reused unchanged. The subsequent running Storage API verification below resolves the former service-rehydration gap; it does not qualify production AI images.

### Isolated database recovery — PASS, with explicit secret boundary

The original seven exports were restored without changing any original backup file. All **134 COPY table sections match both row counts and complete row contents** after recovery, including Auth users/identities, registration, customers/pets, orders/bookings, Coin/wallet and existing Energy/financial records. No balance mutation or unrelated AI test was performed. All **127 expected RLS-enabled relations, 274 policies and 90 non-internal triggers** are present. The eight WP095 prerequisite RPCs match their original definition fingerprints, effective ACL entries and SECURITY DEFINER settings. ACL order is normalized for comparison.

A new private local PostgreSQL container, `furgo-wp096a-recovery-6549dc-v2`, used cached official `public.ecr.aws/supabase/postgres:17.12.0.006`, no network, no published ports and `cron.launch_active_jobs=off`. During that initial database drill no Auth, Storage, Edge or provider runtime was started. The scoped continuation below subsequently ran only a local Storage API. No production restore occurred. The managed `supabase_functions.hooks` limitation was resolved with the official [Supabase webhook bootstrap](https://github.com/supabase/supabase/blob/master/docker/volumes/db/webhooks.sql), retained privately with SHA256 `46e79bea8f674e0d1fe875c44a12098e456f78e71bc84b4396898e66e5077a13`.

Recovery-environment adjustments, not product changes: start PostgreSQL with its image configuration directory (`postgres -D /etc/postgresql`) so `pg_net` is preloaded; supply the missing local managed `supabase_realtime_admin` owner role with NOLOGIN; defer five Auth triggers, eleven Storage triggers, 27 Storage policies, one Realtime trigger and one Realtime policy until application dependencies exist. The first preloading attempt and the transactional ordering failures are retained privately; they did not alter production or the originals. Local image default function grants initially added unwanted `anon` execution rights; all 347 source public functions were reset to standard creation ACLs and the original 894 function ACL statements reapplied. All eight reference ACLs then matched, including the restricted favorites writer. Recovery instructions must account for these default grants; simply replaying dumps into a preconfigured image can broaden access.

### Vault/configuration recovery — cause and procedure verified; source confirmation pending

Only two Vault entries exist in the recovered production snapshot: `wp05_push_project_url` and `wp05_push_retry_secret`. The sole application SQL consumer is `public.wp05_push_retry_dispatch()`, which invokes `notification-push` for queued retries. The snapshot has zero scheduled jobs; no dispatcher was called. Direct push notification configuration additionally uses `FURGO_PUSH_WEBHOOK_SECRET`, `FURGO_PUSH_RETRY_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`. These names are from the existing notification implementation, not an inventory of unrelated systems. Existing database/Auth application data and eight Edge deployment references already have accepted coverage and were not re-audited.

The URL is reconstructible as `https://oefhrnzwyocslrtpgnia.supabase.co`. The retry value must match the existing Edge `FURGO_PUSH_RETRY_SECRET`; its secure owner-held recovery source remains unconfirmed. Current sign-in additionally requires recoverable Auth/provider configuration and credentials. The managed target supplies its own API credentials in a disaster recovery, with separately controlled reconfiguration; copying the production Vault root key into this local environment is neither necessary nor authorized. The two planned text AI provider keys are later deployment prerequisites, not requirements for running the disabled SQL unit: **none of the 25 selected files references Vault**. Do not expand D-01 into new OpenAI provisioning or image activation work.

**Decryption cause:** the independent target uses a different encryption-key context. Supabase keeps each project's Vault root key outside logical database exports; copied ciphertext cannot be decrypted using a new target's key. This is documented in [Vault encryption-key location and portability](https://supabase.com/docs/guides/database/vault#encryption-key-location), and is consistent with the observed SQLSTATE 22000. The local Vault itself works: synthetic create/decrypt/update/decrypt passed. No production secret value, plaintext export, encryption key, or key hash was accessed. This is an environment/key portability limitation, not evidence of a damaged database backup.

**Recovery method, only for a separately approved secure disaster-recovery target:**

1. Restore the accepted database and object artifacts using the already verified procedure. Keep the target isolated and cron/automation/notification dispatch disabled. Preserve the original ciphertext archive unchanged.
2. Obtain notification secret values only from the owner's existing secure recovery source, using its normal access controls. Do not send them in chat, Git, command arguments, SQL history or logs. Do not retrieve/decrypt/export them from production for this preparation package.
3. On that recovery target only, use its protected Vault UI or a parameter-bound administrative connection to update the existing entries by their original names/IDs through `vault.update_secret`. Reconstruct the URL entry; supply the owner's retry value for the retry entry. This re-encrypts under the target's own key. Do not replace or rotate entries in the running production project.
4. Restore matching Edge notification settings from the same protected source; restore the original VAPID key pair to preserve existing push subscriptions. Restore current Auth/provider settings from their owner-controlled source. The eight existing function deployment references remain those in WP095. No new hosted deployment is authorized here.
5. Verify required entries exist and that local decrypted comparisons to the owner-supplied values return true, reporting booleans only. Keep notifications/automation disabled until separately approved. If the original retry/VAPID/provider values are unavailable, stop and seek a specific recovery decision; do not silently rotate them or declare recoverability.

**Synthetic result:** a synthetic-only Vault entry was created under the local target key, decrypted and compared, updated using `vault.update_secret`, then decrypted/compared again successfully. The entire transaction was rolled back; both original ciphertext rows remain. This validates the re-encryption procedure, **not recovery of either real secret**, possession of the owner's copies, or provider configuration recovery. Existing production ciphertext was not decrypted again.

**One consolidated owner checklist is pending:** confirm secure, accessible recovery copies/location for (1) matching push retry and webhook secrets plus VAPID pair/subject, and (2) currently required Auth/provider settings and credentials. No values should be supplied to Codex. The existing asynchronous checklist also asks whether planned OpenAI keys are securely retained or not yet provisioned; that future provisioning answer does not itself block disabled SQL. Until the current-functionality recovery sources are confirmed, D-01 cannot close. No new backup or production root-key export is requested.

### Running Storage service rehydration — PASS

Private evidence: `/Users/CKdesign/Furgo_Backup/WP096A-Recovery-20261227T014105Z-6549dc/remaining-d01`. Reused the existing restored database and all 46 already recovered files; no production download or database restore was repeated. Cached official image `public.ecr.aws/supabase/storage-api:v1.103.0` ran its **unmodified API app factory and routes** through a local listener. The normal startup wrapper was deliberately not invoked because it runs migrations and background schedulers. No authentication/RLS handler was replaced or bypassed. A read-only database connection, read-only recovery inputs and newly generated local-only JWTs were used. The listener shared only the no-network database container namespace, bound to loopback, with no published host ports. No hosted credentials were used.

Initial macOS bind-backed object reads failed with filesystem `ENOTSUP`: the backend requires Linux extended-attribute support. Reusing the same recovered files in the new container's Linux-native filesystem fixed this environment dependency. Bucket/path/version mapping followed the image's file backend layout (`stub/recovery/<bucket>/<path>/<version>`); original archive files were unchanged. Startup readiness was awaited before the successful request sequence. This is recovery setup, not a product fix or a new migration.

Results: **7/7 bucket definitions accessible; 46/46 object reads HTTP200; 46/46 byte sizes and SHA256 response hashes match the accepted backup**. Five buckets are public (42 objects): all42 public object URLs work without authorization and return matching bytes. Two buckets are private (4 objects): all4 public URL attempts, all4 anonymous authenticated-route requests and all4 unrelated synthetic authenticated-user requests are denied. A local service-role token can retrieve all46, including private objects. No production user session was used; previous ownership/RLS acceptance is reused, not repeated with new customer fixtures. This verifies the running service's recovered file access and public/private restrictions; it does not claim fresh production provider/image qualification.

All new recovery services were stopped after verification. Retained QA environments were not restarted, reset or modified. Private logs, local-only credentials and detailed object paths remain outside Git.

## Approved selected SQL unit — all25 owner-executed and verified

Reuse WP095's seven matching document/pet contracts and absent migration-history findings. Additional read-only checks in WP09.6A established:

- No furgo_ai schema/functions appeared; only three intentional existing legacy public replacements were found.
- get_furgo_coin_energy_balance(), get_furgo_coin_checkin_state() and claim_furgo_coin_checkin() have the same zero-argument/jsonb shape as the approved replacements. Their hosted whitespace-normalized bodies match the existing0065/0079 baseline sources (hashes respectively ab8ad0664d6fb996b739f52edf53099a, d52cb2531ffe07300b53a7a2af2dd28e, f5994e0cf67f0ff0713334ac52dec508). They are expected replacements, not unexpected collisions. Metadata is in [replacement evidence](wp096a/LEGACY_REPLACEMENT_METADATA.json).
- Fifteen relevant existing public relations are present. All132 accepted local columns match hosted names/types/nullability; hosted additionally has pet_profiles.care_logs/care_reminders, which must be retained. [Column comparison](wp096a/BASELINE_COLUMN_COMPARISON.json). This is focused structural evidence, not a financial-data reconciliation or a complete schema audit.
- No indispensable corrective migration or extra unapproved Main migration was established. The remaining18 Main files are excluded.

The selected unit is **25 unchanged AI files in this order**. Seven already matching imported document/pet files must not be replayed. All196 local migrations remain byte-identical. Do not initialize/repair history, run db push against the whole chain, renumber duplicate0027/0035 prefixes or omit disabled image foundation tables required by existing text wrappers.

Expected per-step result: the unchanged file completes its transaction without errors; listed source-defined tables/functions exist, with ACL/RLS matching that file, and all service rollout/image/automation/admission controls remain disabled as those controls are introduced. The manifest contains exact hashes, source-specific object names and predecessor order. Function name counts are distinct names, not overload counts; a verification result must account for every expected name. Some names are intentionally redefined by later steps.

| Order | SQL filename and exact local path | Dependency | Expected catalog changes | Post-file verification |
|---|---|---|---|---|
| 1 | [20261215043717_furgo_ai_shared_foundation.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261215043717_furgo_ai_shared_foundation.sql>) | New AI schema/configuration | 8 new tables; 9 defined function names | [query](wp096a/VERIFY_01.sql) |
| 2 | [20261215045943_furgo_ai_financial_foundation.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261215045943_furgo_ai_financial_foundation.sql>) | Prior selected steps; source-specific dependency checks | 13 new tables; 21 defined function names | [query](wp096a/VERIFY_02.sql) |
| 3 | [20261215053653_furgo_ai_consent_conversations.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261215053653_furgo_ai_consent_conversations.sql>) | Prior selected steps; source-specific dependency checks | 7 new tables; 21 defined function names | [query](wp096a/VERIFY_03.sql) |
| 4 | [20261215070000_furgo_ai_context_mappings.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261215070000_furgo_ai_context_mappings.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_04.sql) |
| 5 | [20261215070100_furgo_ai_execution.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261215070100_furgo_ai_execution.sql>) | Prior selected steps; source-specific dependency checks | 4 new tables; 17 defined function names | [query](wp096a/VERIFY_05.sql) |
| 6 | [20261216011415_wp05_ai_safety_nutrition_actions.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261216011415_wp05_ai_safety_nutrition_actions.sql>) | Prior selected steps; source-specific dependency checks | 1 new tables; 5 defined function names | [query](wp096a/VERIFY_06.sql) |
| 7 | [20261216093000_wp051_pet_switch_safety.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261216093000_wp051_pet_switch_safety.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 3 defined function names | [query](wp096a/VERIFY_07.sql) |
| 8 | [20261216100000_furgo_ai_private_images.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261216100000_furgo_ai_private_images.sql>) | Prior selected steps; source-specific dependency checks | 4 new tables; 12 defined function names | [query](wp096a/VERIFY_08.sql) |
| 9 | [20261216112348_furgo_ai_pet_image_isolation.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261216112348_furgo_ai_pet_image_isolation.sql>) | Prior selected steps; source-specific dependency checks | 1 new tables; 4 defined function names | [query](wp096a/VERIFY_09.sql) |
| 10 | [20261216112751_furgo_ai_retirement_message_fencing.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261216112751_furgo_ai_retirement_message_fencing.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_10.sql) |
| 11 | [20261217005529_furgo_ai_image_reconciliation_read.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261217005529_furgo_ai_image_reconciliation_read.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_11.sql) |
| 12 | [20261217080000_furgo_ai_image_writer_provenance.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261217080000_furgo_ai_image_writer_provenance.sql>) | Prior selected steps; source-specific dependency checks | 4 new tables; 5 defined function names | [query](wp096a/VERIFY_12.sql) |
| 13 | [20261217080100_furgo_ai_account_cascade_retirement_guard.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261217080100_furgo_ai_account_cascade_retirement_guard.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_13.sql) |
| 14 | [20261217160000_furgo_ai_image_accounting.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261217160000_furgo_ai_image_accounting.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 2 defined function names | [query](wp096a/VERIFY_14.sql) |
| 15 | [20261217180000_furgo_ai_image_lock_order_and_sweep_bound.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261217180000_furgo_ai_image_lock_order_and_sweep_bound.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 3 defined function names | [query](wp096a/VERIFY_15.sql) |
| 16 | [20261218080000_furgo_ai_image_execution.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261218080000_furgo_ai_image_execution.sql>) | Prior selected steps; source-specific dependency checks | 1 new tables; 14 defined function names | [query](wp096a/VERIFY_16.sql) |
| 17 | [20261219090000_furgo_ai_history_image_references.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261219090000_furgo_ai_history_image_references.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_17.sql) |
| 18 | [20261221090000_furgo_ai_customer_interface.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261221090000_furgo_ai_customer_interface.sql>) | Prior selected steps; source-specific dependency checks | 2 new tables; 8 defined function names | [query](wp096a/VERIFY_18.sql) |
| 19 | [20261221093000_furgo_ai_chat_interface.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261221093000_furgo_ai_chat_interface.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 3 defined function names | [query](wp096a/VERIFY_19.sql) |
| 20 | [20261222150000_wp081_management_dashboard.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261222150000_wp081_management_dashboard.sql>) | Prior selected steps; source-specific dependency checks | 1 new tables; 1 defined function names | [query](wp096a/VERIFY_20.sql) |
| 21 | [20261222160000_wp082a_model_reward_fx_management.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261222160000_wp082a_model_reward_fx_management.sql>) | Prior selected steps; source-specific dependency checks | 2 new tables; 8 defined function names | [query](wp096a/VERIFY_21.sql) |
| 22 | [20261222170000_wp082b_management_controls.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261222170000_wp082b_management_controls.sql>) | Prior selected steps; source-specific dependency checks | 9 new tables; 17 defined function names | [query](wp096a/VERIFY_22.sql) |
| 23 | [20261222180000_wp083_statements.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261222180000_wp083_statements.sql>) | Prior selected steps; source-specific dependency checks | 0 new tables; 1 defined function names | [query](wp096a/VERIFY_23.sql) |
| 24 | [20261222190000_wp084_automation.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261222190000_wp084_automation.sql>) | Prior selected steps; source-specific dependency checks | 7 new tables; 16 defined function names | [query](wp096a/VERIFY_24.sql) |
| 25 | [20261226120000_wp092_pet_eligibility_acceptance.sql](</Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261226120000_wp092_pet_eligibility_acceptance.sql>) | Prior selected steps; source-specific dependency checks | 3 new tables; 7 defined function names | [query](wp096a/VERIFY_25.sql) |

[Machine-readable execution manifest](wp096a/SQL_EXECUTION_SEQUENCE.json) contains all25 exact source paths and hashes. Each linked query is catalog-only; it does not perform a migration, call financial RPCs or enable a feature. Do not infer success from presence alone: compare ACL/RLS and definitions to the exact approved file; after the whole unit compare the final catalog with the accepted local schema. The196-file successful local install and completed focused acceptance are reused, not rerun.

### Owner manual execution sequence (after backup verification and separate SQL approval)

1. Reconfirm project ref, freeze exact SQL hashes, record current relevant schema/config/financial/hold baseline privately, and recheck absent new AI objects/AI bucket and unchanged legacy signatures immediately before execution.
2. Use Supabase SQL Editor to run **one complete unchanged source file at a time**, in orders1–25. Do not copy fragments, execute QA fixtures, call legacy cutover, enable rollout, provision mock certificates or seed test balances.
3. After each file run its linked verification and confirm source-defined function/table names and intended grants/RLS. Preserve hosted-only existing restrictions and all customer/financial records. Record results and completion state without publishing sensitive data.
4. **Stop immediately** on SQL error, timeout, connection loss/unknown transaction outcome, missing expected object, unexpected existing object/signature/permission, changed balance/hold/reservation or inconsistent disabled flag. Do not blindly rerun a non-idempotent file; inspect committed catalog state first. Any corrective migration requires separate approval.
5. After order25 confirm both service database rollouts disabled; image module capability and SQL eligibility false; automation jobs disabled/no new schedules; acceptance round disabled, zero new real permits/certificates; legacy cutover/chat import not invoked. Reconcile the private baseline to ensure no customer balance or retained hold changed unexpectedly.
6. Stop for owner review. No Edge deployment, keys/billing/live tests or activation is authorized by completing manual SQL.

Existing migrations create disabled structural image safeguards as text-wrapper dependencies. This does not qualify images or implement Account Deletion. Legacy Energy reset/cutover is a separate owner-controlled financial operation and is excluded from this execution list.

## Edge instructions and secrets

After separately approved SQL and function deployment, deploy only two new functions initially:

- supabase/functions/pet-assistant-chat/index.ts → pet-assistant-chat.
- supabase/functions/ai-nutritionist-chat/index.ts → ai-nutritionist-chat.

Shared dependencies are the existing handler/foundation/provider/engine/store/safety/nutrition/actions/history and pure image-token/validation modules. Text does not initialize WASM or need an active image endpoint. Retain all image source/assets and eligibility gates.

Commands for later approved execution: supabase functions deploy pet-assistant-chat --remote=oefhrnzwyocslrtpgnia, then the equivalent ai-nutritionist-chat command. Installed Supabase CLI 3.5.0 help now confirms the --remote=<ref> syntax; no deployment command was run. Reconfirm the target before later approved execution. Dashboard per-function Deploy is an alternative. Keep JWT verification enabled and Auth user checks; do not use deploy-all/--prune. Preserve all eight hosted functions and their current verify_jwt, versions, secrets and deployment references recorded in WP095.

Required names only: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, FURGO_PET_ASSISTANT_OPENAI_KEY, FURGO_NUTRITIONIST_OPENAI_KEY, FURGO_AI_EXECUTION_ENABLED=false. Keep private acceptance round disabled and real certificates absent pending reliable cost/billing qualification. Automation remains disabled; do not schedule jobs or allow live FX. Image verifier/scanner secrets are deferred deployment requirements and are not a reason to activate image services. Do not rotate/read/create secret values during preparation.

## Remaining blockers and owner actions

Database artifact recovery and running Storage API recovery PASS. The sole outstanding D-01 evidence is confirmation of secure owner-held recovery sources for existing notification secrets and required Auth/provider configuration. Vault re-encryption under a new target key is synthetically verified; real secret recoverability is unverified. No production key export is required. The 25 SQL files remain unchanged, with zero Vault references; no corrective migration is indicated. They are prepared but **not cleared for execution** pending that recovery-source confirmation and separate owner WP09.6B approval. Recheck mutable hosted preflight immediately before later execution, as already required; no new preflight audit occurred here.

Post-deployment text qualification remains: hosted Auth/roles/no-pet/consent/history/Stop/financial and cache behavior; legal consent/privacy-request readiness; approved legacy wallet cutover semantics and live-data compatibility; exact OpenAI account/models/pricing/token/cost bounds, provenance and usage/billing reconciliation. PreserveUSD0.50/100 shared acceptance limits, manualUSD5 prepaid/no recharge,USD75 Alert Only. No live calls or billing actions occur here.

Account Deletion and account-specific balance/retention policy, and image production qualification, remain DEFERRED, not closed. Existing pet deletion, customer isolation and normal wallet/security contracts remain mandatory.

## Time and preservation

Storage/recovery measured observation window: **2026-12-27T01:35:45Z to 2026-12-27T01:54:45.723893+00:00**, **1140 seconds** (19.0 minutes), including local setup, downloads, restore troubleshooting, reconciliation and reporting. This window begins at the timestamped new Storage backup directory; earlier inspection time was not instrumented. Owner database export duration was not supplied and is not invented. Earlier WP09.6A coordination windows are historical and not added as active execution time. No existing database backup was repeated and no unrelated acceptance suite was run.

Final preservation check at 2026-12-27T01:53:07.907671+00:00: **196/196 migrations match approved HEAD**; **25/25 SQL manifest hashes match**; Git index empty. Text integration HEAD remains `03c8c41935650ceb1af22062a1fc0f3546579376`; original Main and AI integration HEADs remain unchanged. All **191** pre-existing retained containers have identical identity, state and mounts. Production AI/image/automation/admission controls were not enabled; no hosted mutation, SQL migration, Edge deployment, paid API call, Git staging/commit/merge/push occurred. Both new recovery containers were stopped after verification and retained privately; no pre-existing QA container was stopped or modified. Account Deletion and image production qualification remain deferred.

## Scoped D-01 continuation timing and disposition

Instrumented local Storage/Vault procedure phase: **2026-12-27T02:00:20.505761+00:00 to 2026-12-27T02:04:15.834840+00:00**, **235 seconds** (3.9 minutes). Earlier focused documentation/image inspection and subsequent reporting/owner waiting were not timed; this is not presented as the complete active-work duration. No accepted backup, database restore, table reconciliation or unrelated AI acceptance suite was repeated. All196 migration hashes and all25 SQL manifest hashes were checked against the accepted private preservation manifests without running Git commands; all match. Original workspaces and retained QA were untouched.

**Final disposition:** Storage service gap resolved; Vault cause/procedure verified synthetically; **D-01 remains BLOCKED solely on current secret/configuration recovery-source confirmation**. The25-file SQL sequence is final/prepared but not cleared for owner execution approval yet. No hosted mutation, migration, Edge deployment, paid API call, Git operation or activation occurred. Account Deletion and image production qualification remain deferred. Stop pending the consolidated owner confirmation; WP09.6B still needs separate approval.

## WP09.6B manual execution request — confirmation pending

The owner requests guided manual SQL execution on Furgo Dev (`oefhrnzwyocslrtpgnia`) once D-01 is satisfied. All accepted backup, database restore, Storage API and synthetic Vault evidence is reused; no tests or hosted checks were repeated. The 196 migration hashes and 25 selected file hashes still match their accepted manifests, checked without Git commands. No SQL file has been executed under this request.

**Exact configuration impact:** none of the 25 files references or changes Vault secrets, and none changes hosted Auth/provider configuration. They reference `auth.users` and Auth identity helpers for AI ownership/security; this does not change sign-in settings. File22 (`20261222170000_wp082b_management_controls.sql`) and file24 (`20261222190000_wp084_automation.sql`) do change notification database contracts: extend the existing `public.portal_notifications_event_type_check` predicate for AI alert/automation event types and add restrictive Director policies scoped to those new event types. They define associated alert/delivery functions. They do not update existing push retry/webhook secrets, VAPID credentials, Auth providers or Edge environment configuration. These additions must not be described as “no notification changes.” AI and automation remain disabled.

**Indispensable consolidated owner confirmation, values prohibited:**

1. Confirm an accessible secure recovery source (non-sensitive location label only) for `FURGO_PUSH_RETRY_SECRET`, matching Vault `wp05_push_retry_secret`; `FURGO_PUSH_WEBHOOK_SECRET`; `VAPID_PUBLIC_KEY`; `VAPID_PRIVATE_KEY`; `VAPID_SUBJECT`. The existing Vault `wp05_push_project_url` is reconstructible as `https://oefhrnzwyocslrtpgnia.supabase.co` and requires no secret export.
2. Confirm an accessible recovery record for the currently enabled Auth providers, site URL/allowed redirects, and credentials/settings for each actually enabled OAuth, SMTP/email or SMS provider. Identify enabled providers and mark unused items N/A. Existing evidence does not establish the current provider control-plane settings or the owner's copy locations; local configuration must not be substituted as proof of hosted configuration.

The owner's present statement is tentative, so D-01 remains BLOCKED. A definite confirmation will be recorded as **owner-attested recovery-source availability**, not assistant-tested real-secret recovery. No additional production secret export, root-key copy or backup/restore test is requested. No new OpenAI secret provisioning is required for disabled SQL.

After that prerequisite is satisfied, guide the owner through the existing order1–25 table and its linked `VERIFY_01.sql` through `VERIFY_25.sql` queries in this report. Each complete unchanged source file is executed manually in the Supabase SQL Editor, followed by its existing verification query; record the owner's actual result before moving on. Do not infer execution from preparation or fill in unobserved results. Stop on SQL errors, unknown outcomes, unexpected catalog/security/financial results or enabled controls. Do not replay the seven matching dependencies, run db push, reset reservations or activate AI/images/automation/acceptance. No automated hosted SQL, Edge deployment, provider calls or Git operations are authorized here.

## Current Auth recovery-source checkpoint

Owner explicitly confirms all five notification entries available in `/Users/CKdesign/Furgo_Backup/notification-secrets.env`; the file was not opened. Notification recovery-source availability is **owner-attested**, not independently restored/tested. Vault project URL is reconstructible. Do not ask for notification confirmation again.

A fresh signed-in Dashboard tab for Furgo Dev was inspected read-only. Enabled providers: **Email, Phone, Google**. Site URL: `https://furgo.app`. Allowed redirects: `https://furgo.app/#home`, `https://furgo.app/#auth-callback`, `https://furgo.app/#auth-reset`. These non-sensitive settings are now recorded and need no owner recovery-source confirmation.

Enabled Send SMS hook targets `furgo-send-whatsapp`; enabled Send Email hook targets `furgo-send-auth-email`. The enabled custom JWT claims hook uses `public.furgo_registration_access_token`, whose database recovery evidence is already accepted. Direct SMTP and Twilio are **N/A for the current delivery path** because these hooks replace delivery. All other listed built-in providers are disabled; no custom providers exist. Their credential recovery is N/A. No provider was enabled/disabled or tested here.

Only remaining personal confirmation, non-sensitive location labels and availability only:

- **Google:** existing OAuth client ID/secret and access to its Google Cloud client configuration/recovery source.
- **Email/Resend hook:** `FURGO_EMAIL_HOOK_SECRET`, `FURGO_EMAIL_MODE`, `FURGO_WEB_ORIGIN`, `FURGO_RESEND_API_KEY` if live, and `FURGO_RESEND_WEBHOOK_SECRET` used by the existing delivery webhook.
- **Phone/WhatsApp hook:** `FURGO_SMS_HOOK_SECRET`, `FURGO_OTP_ENCRYPTION_KEY`, `FURGO_WHATSAPP_MODE`; the existing Meta access token, app secret and webhook verify token; phone number/WABA IDs, Graph version, template name/language (`FURGO_META_*` names recorded in the existing aggregate evidence). Include shared `FURGO_AUTH_CRON_SECRET` used by the existing Auth usage/retry function. Confirm the runtime configuration source; mark provider-only credentials N/A if that integration is not actually used. Dashboard hook enablement does not establish the Edge live/mock mode.

The local source dependencies match the names of already recorded hosted functions; no new function audit or secret inventory was performed. No production secret values should be submitted in chat. These confirmations will be owner-attested availability, not tested real-secret recovery.

D-01 remains BLOCKED only for those remaining enabled-provider recovery sources. The25 unchanged SQL files remain prepared, not cleared yet; they do not modify these credentials or Auth configuration. Once confirmation resolves D-01, continue the already requested manual SQL guidance using the existing sequence/verification queries. No further backup or recovery test is requested.

Secret-handling incident: masked signing values unexpectedly appeared in Dashboard accessibility output; the first filter did not cover accessibility Help/label text. No values are reproduced or saved in this report/evidence, no Reveal control was used, and no credentials/settings were changed. The inspection tab was closed; the original tab's reload warning was cancelled to preserve any pre-existing draft state.

## WP09.6B owner authorization and execution checkpoint

2026-12-27T12:07:24.101701+00:00

WP09.6B explicitly authorized by owner under accepted residual recovery risk. Prior DB/Storage recovery PASS is retained; original Auth secret copies/real-secret recovery remain DEFERRED, not passed. Owner attests Google Cloud,Resend,Meta,Supabase Auth access and notification backup availability. D-01 is CONDITIONAL:does not block only this25-file manual SQL deployment under owner exception; does not assert complete secret recoverability or release readiness. No Auth/Vault/notification credential changes in selected files; notification schema/policy additions in22/24 retained.0/25 execution results received. Production AI/images/automation/acceptance remain disabled.

The owner explicitly accepts the specific residual limitation; do not require another confirmation of the same risk or call it verified recovery. Original Auth secret copies and actual recovery remain a recorded DEFERRED item. This exception does not waive privacy obligations or authorize credential rotation/replacement, image qualification, Account Deletion, provider calls, deployment or activation.

Execution uses the existing exact order/path/hash/VERIFY table in this report and SQL_EXECUTION_SEQUENCE.json. Do not import/replay the seven already matching migrations or push the full196-file chain. Owner chooses Furgo Dev (`oefhrnzwyocslrtpgnia`) in SQL Editor. Before first execution, an unexpected existing `furgo_ai` schema requires stopping to resolve state rather than blindly replaying. Run each whole unchanged file, then its existing verification query; record actual owner results before continuing. Stop on any error, uncertainty, missing object, incorrect permissions/RLS, changed financial records/holds or enabled controls.

Current step: file1 `20261215043717_furgo_ai_shared_foundation.sql`, then `wp096a/VERIFY_01.sql`. Expected8 non-null relations and9 distinct function names, with source-consistent grants/security. Rollout must remain disabled. No hosted SQL was run by the assistant; no file is marked passed or executed yet. All25 selected source hashes still match their existing execution manifest. No backup/recovery/acceptance suite repeated, no Git command run, no migration file changed.

## WP09.6B Migration01 reconciliation

WP09.6B step01 owner reports initial schema NULL and unchanged migration SUCCESS. All9 function signatures/ACLs match source, and all9 reported definition MD5 values match offline canonical serialization of the exact source (typed DEFAULT NULL casts included). Corrected configure fingerprint1896f09b9164d836cf9cd572341a01f9 used. Eight-relation result remains PENDING;step01 overall verification incomplete.1/25 executed,0/25 fully verified. Migration02 not executed;hold until relation/RLS results reviewed. No automated hosted SQL or repeated tests.

- `furgo_ai.immutable_record`: `24c269ea2b543467a6f299b180ee88cd` — definition/signature/ACL MATCH.
- `furgo_ai.is_director`: `a19176bebfb25b040400d89e239f1cbc` — definition/signature/ACL MATCH.
- `furgo_ai.allowed`: `7d1804f3d286bc692fdc4e5058cd2f88` — definition/signature/ACL MATCH.
- `furgo_ai.configuration`: `d027245cf1a4e9d1764ec29a1054612c` — definition/signature/ACL MATCH.
- `public.furgo_ai_management`: `e6421f171f0c445ddd1c3ca45d7c146a` — definition/signature/ACL MATCH.
- `public.furgo_ai_configure`: `1896f09b9164d836cf9cd572341a01f9` — definition/signature/ACL MATCH.
- `public.furgo_ai_access`: `dfe4afc81841e18b8c333db21f7ac70f` — definition/signature/ACL MATCH.
- `public.furgo_ai_begin_request`: `cacc81b471f03421cc0701a6d9cae00f` — definition/signature/ACL MATCH.
- `public.furgo_ai_transition_request`: `b8f053b6e4027644069b92b1ac5a98b0` — definition/signature/ACL MATCH.

## WP09.6B Migration01 completed;Migration02 pending

Migration01 PASS:owner supplied all8 expected relations, each non-null and RLS enabled;9 signatures/ACLs/source-derived definition fingerprints already matched.1/25 executed and verified. Next authorized manual step is unchanged Migration02 financial foundation followed by VERIFY_02.sql (13 relations,21 distinct function names). No legacy cutover/reset RPC is to be called. Migration02 execution/results pending;no migration02 pass inferred. No automated hosted SQL, repeated backup/recovery/acceptance suite, Git operation or activation.

## WP09.6B Migration02 function reconciliation

Migration02:owner supplied21 function catalog entries.All21 source-derived definition MD5 values, argument signatures and ACLs MATCH.Only missing13-relation/RLS and disabled cutover/rollout output;explicit execution-success confirmation requested with that output. Step02 overall not yet passed;Migration03 on hold. Do not rerun Migration02 or invoke cutover. No hosted query/migration, repeated historical test or Git operation by assistant.

## WP09.6B Migration02 completed;Migration03 pending

Migration02 PASS:all21 source definition fingerprints/signatures/ACLs matched;owner returned all13 expected relations with RLS=true,legacy cutover inactive/activated_at null,and both rollouts disabled.2/25 executed and verified. Next owner manual step03 consent/conversations,then VERIFY_03.sql. Existing VERIFY03 catalog checks consolidated into one JSON result retaining all7 table and21 function checks,adding new-table RLS and disabled legacy chat/cutover/rollout fields;no migration content changed. No legacy chat activation/import or financial cutover is authorized. Migration03 pending;no automated hosted SQL,Git operation or repeated backup/recovery suite.

## WP09.6B Migration03 completed;Migration04 pending

Migration03 PASS:owner attachment supplies21 functions;all exact source-derived definition MD5s,argument signatures and ACLs match.Seven expected new relations exist with RLS enabled.Legacy chat and financial cutover inactive,activated_at null,both service rollouts disabled.3/25 executed and verified.Next unchanged Migration04 updates only public.furgo_ai_pet_context;VERIFY04 expects1 function row,no new tables.Migration04 pending.No automatic hosted SQL,Git operations,backup/recovery repetition or activation.

## WP09.6B Migration04 completed;Migration05 pending

Migration04 PASS:public.furgo_ai_pet_context signature,source-derived MD5 658575469b516dd6764c3366feee1083 and retained postgres/service_role ACL match.4/25 executed and verified.Next Migration05 execution foundation (4 new tables,17 distinct function names),then existing VERIFY05 now combined into one JSON result with new-table RLS flags;all original catalog checks retained.No approved migration modified.Migration05 pending;no automated hosted SQL,provider calls,Git operations or repeated local tests.

## WP09.6B Migration05 source/catalog reconciliation

Migration05 owner result:all17 exact source-derived MD5s,argument signatures and ACL states match;all4 new tables exist with RLS enabled.Null proacl on furgo_ai.clear_stream_checkpoints matches source creation defaults;it means default permissions,not no privileges.A narrow hosted schema-USAGE check for anon/authenticated/service_role is pending because existing output does not verify that boundary.Expected allfalse per Migration01 schema revocations.No product defect established;do not modify approved SQL.Migration06 on hold pending this check.No repeated backup/restore/acceptance suite,hosted SQL execution by assistant,Git operation or activation.

PostgreSQL default ACL interpretation: https://www.postgresql.org/docs/current/ddl-priv.html . No permission weakening or corrective SQL was performed.

## WP09.6B Migration05 completed;Migration06 pending

Migration05 PASS:17 exact source-derived function definitions/signatures/ACL states match;all4 new relations have RLS;owner confirms anon/authenticated/service_role each lack furgo_ai schema USAGE.Null default ACL on clear_stream_checkpoints therefore reconciled without code/permission change.5/25 executed and verified.Next unchanged Migration06 safety/nutrition actions then VERIFY06:1 new RLS relation(local_responses),5 distinct function names.Catalog checks consolidated into one JSON result,all original checks retained.No migration modification,automatic hosted SQL,Git operation,provider call,activation or repeated historical test.

## WP09.6B Migration06 completed;Migration07 pending

Migration06 PASS:all5 definition MD5s match exact source-derived canonical definitions;argument signatures and ACLs match;local_responses relation present with RLS=true.6/25 executed and verified.Next unchanged Migration07 pet-switch safety followed by existing VERIFY07 (3 function names,no new tables).Migration07 approved source hash matches manifest.No repeated backup/recovery or historical acceptance,Git operation,automated hosted SQL,provider call or activation.

## WP09.6B Migration07 completed;Migration08 pending

Migration07 PASS:all3 source-derived MD5s,signatures and retained/explicit ACLs match.7/25 executed and verified.Next unchanged Migration08 private image foundation remains in approved text-first dependency sequence;it creates private furgo-ai-images bucket and4 private RLS tables,12 function names,zero capacity(limit_bytes=0,reserved_bytes=0).No image activation or production qualification authorized.VERIFY08 retains original catalog checks in one JSON result with new RLS/private-bucket/capacity checks.Migration08 pending.No automated hosted SQL,Git operation,provider call or repeated historical testing.

## WP09.6B Migration08 completed;Migration09 pending

Migration08 PASS:all12 exact source-derived MD5s/signatures/ACL states match;4 new relations have RLS;furgo-ai-images bucket private with10485760-byte JPEG limit;image capacity/reservations both0.Three private helper null ACLs source-consistent;reuse unchanged hosted schema-access denial evidence,no repeat test.8/25 executed and verified.Next unchanged Migration09 pet/image isolation,then VERIFY09:1 new RLS relation(image_retirement_context),4 function names,in one JSON result.All original catalog checks retained;no approved migration edited.Images remain disabled and production qualification deferred.No automated hosted SQL,Git operation,provider call or historical test repetition.

## WP09.6B Migration09 completed;Migration10 pending

Migration09 PASS:all4 exact source-derived definition MD5s,argument signatures and retained/default ACL states match;image_retirement_context exists with RLS enabled.Prior private-schema access evidence reused without repeat.9/25 executed and verified.Next unchanged Migration10 retirement/message fencing replaces only furgo_ai.retire_pet_context;VERIFY10 expects1 function row,no new tables.Migration10 pending.No pet-deletion/runtime acceptance test,hosted SQL by assistant,Git operation,provider call or activation.

## WP09.6B Migration10 completed;Migration11 pending

Migration10 PASS:retire_pet_context source-derived MD5 f80e304ca849c47e688e144f8e897cda,no-argument signature and retained postgres-only ACL match.10/25 executed and verified.Next unchanged Migration11 creates3 reconciliation indexes and1 service-role read-interface function,no new tables.VERIFY11 retains original function catalog check and includes3 source-created index definitions/valid/ready fields in one JSON result.Catalog only,no scanner/RPC invocation.Migration11 pending;no approved migration modified or repeated historical test,hosted SQL by assistant,Git operation,provider call or activation.

## WP09.6B Migration11 completed;Migration12 pending

Migration11 PASS:reconciliation_read exact source-derived MD5 ec126ffa85c1b42183228f6eec3dc5ae,signature and postgres/service_role ACL match.All3 source-created btree object_path indexes target correct tables with C collation,valid=true,ready=true.11/25 executed and verified.Next unchanged Migration12 image writer provenance:4 new RLS tables,5 function names,no initial receipt verifier key.VERIFY12 retains original checks in one JSON result plus RLS and verifier count(0) without selecting secrets.No key provisioning,writer/receipt operation,image qualification or activation authorized.Migration12 pending.No hosted SQL by assistant,Git operations or repeated historical tests.

## WP09.6B Migration12 completed;Migration13 pending

Migration12 PASS:all5 exact source-derived function MD5s,signatures and ACLs match;all4 new tables have RLS;receipt_verifier_count=0.12/25 executed and verified.Next unchanged Migration13 existing account-cascade retirement guard replaces only retire_pet_context;VERIFY13 expects1 no-argument trigger function,retained postgres-only ACL,no new tables.This preapproved lifecycle dependency does not implement/activate full Account Deletion or its financial policies;those remain deferred.No deletion/runtime test,automated hosted SQL,Git operation,provider call,key provisioning or activation.Migration13 pending.

## WP09.6B Migration13 completed;Migration14 pending

Migration13 PASS:retire_pet_context exact source-derived MD5 1ff8b3bf52eb45408b57bb3f4aaad6a4,no-argument signature and retained postgres-only ACL match.13/25 executed and verified.Next unchanged Migration14 image accounting defines accounting RPC and replaces register RPC,no new tables;existing VERIFY14 expects2 distinct function names.Catalog verification only,no accounting/register invocation or image qualification.Migration14 pending;no hosted SQL by assistant,Git operation,provider call,activation or repeated historical test.Account Deletion remains deferred.

## WP09.6B Migration14 completed;Migration15 pending

Migration14 PASS:both exact source-derived function MD5s,signatures and postgres/service_role ACLs match.14/25 executed and verified.Next unchanged Migration15 image lock order/sweep bound updates3 functions,no new tables;existing VERIFY15 expects image_writer_live,image_authorize,image_cleanup_candidates.Catalog only,no writer/cleanup invocation or runtime tests.Migration15 pending.No automated hosted SQL,Git operation,provider call,activation or repeated historical test.

## WP09.6B Migration15 completed;Migration16 pending

Migration15 PASS:all3 exact source-derived MD5s,signatures and ACLs match.15/25 executed and verified.Next unchanged Migration16 image execution foundation introduces image_input_counts(RLS),14 function names and hardcoded immutable image_accounting_eligible=false.No image activation or qualification.VERIFY16 retains original catalog checks in one JSON result plus new-table RLS and evaluates only the pure new false eligibility predicate;no reservation/dispatch/provider execution.Migration16 pending.No approved migration edited,hosted SQL by assistant,Git operation,provider call or repeated historical test.

## WP09.6B Migration16 completed;Migration17 pending

Migration16 PASS:all14 exact source-derived MD5s,signatures and ACLs match;image_input_counts exists with RLS=true;new immutable SQL image eligibility false as required.16/25 executed and verified.Image production qualification/activation remain deferred.Next unchanged Migration17 history image references replaces only public.furgo_ai_history;existing VERIFY17 expects1 function,no new tables.Catalog verification only,no history/provider/image operation.Migration17 pending.No hosted SQL by assistant,Git operation or repeated historical test.

## WP09.6B Migration17 completed;Migration18 pending

Migration17 PASS:history exact source-derived MD5 0a6d030a05ad3019b95b78096058c4fd,signature and retained postgres/authenticated ACL match.17/25 executed and verified.Next unchanged Migration18 customer interface adds2 RLS tables and8 distinct function names;existing VERIFY18 checks consolidated into one JSON with new-table RLS,no assertions removed.Catalog only;do not prepare/submit/ack financial exchange or invoke customer RPCs.Migration18 pending.No approved migration changed,automated hosted SQL,Git operation,provider call,activation or repeated historical test.

## WP09.6B Migration18 completed;Migration19 pending

Migration18 PASS:all8 exact source-derived MD5s,signatures and ACLs match;customer_exchange_intents and customer_mode_preferences exist with RLS enabled.18/25 executed and verified.Next unchanged Migration19 chat interface updates history and adds chat_state/store_response_metadata;existing VERIFY19 expects3 function names,no new tables.Catalog only,no chat/provider/metadata-write runtime call.Migration19 pending.No automated hosted SQL,Git operation,activation or repeated historical acceptance.

## WP09.6B Migration19 completed;Migration20 pending

Migration19 PASS:all3 exact source-derived function MD5s,signatures and ACLs match.19/25 executed and verified.Next unchanged Migration20 management dashboard creates dashboard_budgets(RLS),3 scope seed settings(overall10/300,pet_assistant6/180,nutritionist4/120 MYR daily/monthly),1 function;no activation or customer financial mutation.VERIFY20 retains original catalog checks in one JSON with new RLS and non-sensitive seed rows,no management RPC call.Migration20 pending.No approved migration modification,automated hosted SQL,Git operation,provider call or repeated historical test.

## WP09.6B Migration20 completed;Migration21 pending

Migration20 PASS:dashboard function exact source-derived MD5 108ae3f8bdb4254650298799dfe8552b,no-argument signature and postgres/authenticated ACL match;dashboard_budgets has RLS;all3 exact MYR seed scopes/limits match(10/300,6/180,4/120).20/25 executed and verified.Next unchanged Migration21 model/reward/FX management defines8 functions including approved legacy check-in replacements,2 new RLS tables.VERIFY21 retains all original catalog checks in one JSON plus new-table RLS.No model registration,FX changes,reward/check-in claim,provider call or runtime acceptance.Migration21 pending.No automated hosted SQL,Git operation,activation or repeated historical test.

## WP09.6B Migration21 completed;Migration22 pending

Migration21 PASS:all8 source-derived MD5s,signatures/ACLs match,including retained legacy check-in grants;both new tables have RLS.21/25 executed and verified.Next unchanged Migration22 management controls adds9 RLS tables/17 function names,versioned budget seeds and new restrictive Director notification policy/event types;does not modify notification credentials.VERIFY22 retains original catalog checks in one JSON plus new RLS,policy/constraint,budget seeds and affected rollout disabled checks.No RPC invoked,no consent/privacy publication or rollout authorization.Migration22 pending.No approved migration modification,hosted SQL by assistant,Git operation,provider call or repeated historical test.

## WP09.6B Migration22 completed;Migration23 pending

Migration22 PASS:18 function signatures across17 names(including2 configure_reward overloads) match exact source-derived MD5s/ACLs;9 new tables have RLS;3 version1 budget settings match;both rollouts disabled.Notification policy authenticated/ALL/RESTRICTIVE and both predicates match;all11 original notification event types preserved plus3 approved AI types,checked only against the existing accepted constraint evidence.No credentials changed or privacy/rollout RPC called.22/25 executed and verified.Next unchanged Migration23 statements adds1 function,no new tables;existing VERIFY23 catalog only.Migration23 pending.Legal activation and deferred Auth secret recovery limitations remain unchanged.No automated hosted SQL,Git operation,provider call or repeated historical test.

## WP09.6B Migration23 completed;Migration24 pending

Migration23 PASS:statement exact source-derived MD5 8126ee56671ccd4d68cad96ea1b056c9,11-argument signature and postgres/authenticated ACL match.23/25 executed and verified.Next unchanged Migration24 automation DEFINITIONS ONLY:7 RLS tables,16 function names,8 seeded jobs all disabled/idle/attempts0,no AI cron schedules.New automation notification event/Director policy must preserve existing policy and event types.VERIFY24 retains all original checks in one JSON with new RLS,job seed/count and notification catalog fields.No job claim/run,scheduler deployment,FX/provider call or activation authorized.Migration24 pending.No automated hosted SQL,Git operation or repeated historical test.

## WP09.6B Migration24 completed;final Migration25 pending

Migration24 PASS:all16 exact source-derived function MD5s/signatures/ACLs match;7 tables have RLS;8 jobs exactly match source frequencies,disabled/idle/zero attempts/no last activity;AI cron schedule count0.Existing Director notification policy and14 prior event types preserved;new automation event/policy matches.24/25 executed and verified.Final unchanged Migration25 owned-pet eligibility/controlled acceptance adds3 RLS tables,7 function names,disabled singleton acceptance round,USD0.50/100 constraints,no certificates/permits.VERIFY25 retains original checks in one JSON plus new acceptance fields and previously planned final-unit disabled-control postflight.No admission/claim/dispatch,generation/provider call,financial balance query or unrelated suite.Migration25 pending.Stop after final verified results;no Edge deployment/activation/Git operation authorized.

## WP09.6B final completion and stop

2026-12-27T13:26:31.198125+00:00

WP09.6B COMPLETE:25/25 exact approved SQL files manually executed by owner on Furgo Dev(oefhrnzwyocslrtpgnia);all supplied per-step function fingerprints/signatures/ACLs and table/RLS/catalog/config results reconciled.196 migration hashes and25 execution manifest hashes unchanged.Seven matching document/pet prerequisites not replayed;no whole-chain push or history repair.Final round disabled,0 requests/USD0 authorized,0 certificates/permits;USD0.50/100 constraints verified.Both text rollouts disabled;SQL image eligibility false/capacity0/no verifier keys;legacy cutover/chat inactive;8 automation jobs disabled/idle/unattempted,0 AI cron schedules.No Edge deployment,live provider call,activation or Git operation as part this package.

Final Migration25:all7 exact source-derived definition fingerprints,signatures and ACLs match;all3 new tables have RLS. The renamed underlying authorization function remains an implementation dependency,not an instruction to bypass the owned-pet wrapper or trigger. Acceptance singleton is disabled,requests=0,authorized_usd=0. CHECK constraints retain requests0..100 and authorized_usd0..0.50. Certificates(real or mock) and permits are all0. No acceptance or no-pet runtime test was performed;prior local admission/concurrency/financial evidence is reused.

Final controls:pet_assistant/nutritionist rollouts disabled;legacy Energy cutover inactive/activated_at null and chat import inactive;SQL image eligibility false,image capacity/reserved bytes0,receipt verifiers0;all8 automation jobs disabled/idle/unattempted and AI cron schedules0. The accepted client/runtime image-disable source remains unchanged;no Edge/runtime deployment or activation probe was performed. Private bucket and new notification constraints/policies were already reconciled at their affected steps.

**Scope of PASS:** only the25 approved manual SQL steps and their supplied catalog/RLS/ACL/config/disabled-state evidence. The assistant did not run hosted SQL. Actual owner SQL server runtimes were not supplied;active Codex execution was not instrumented. The evidence timestamps describe a coordination window including owner waiting,not processor or SQL execution duration. No duration is invented. No unchanged historical acceptance suite was repeated.

**Preservation:** filesystem-only final checks against the accepted private SHA256 manifest confirm196/196 migrations and25/25 selected sources unchanged. All25 step records are retained in TARGET_CONFIRMATION.json;source fingerprints and manual results are evidence,not fabricated migration history. Original Main/AI workspaces,QA environments,private backups and retained reservations were not operated on during this package. No balances were reset or cutover RPCs called. A fresh live customer balance/hold reconciliation and hosted runtime behavior were not tested by these catalog queries and are not marked passed.

**Remaining boundaries:**D-01 retains the explicitly accepted/deferred original Auth-secret recovery limitation,not verified real-secret recoverability. 09-06 is CONDITIONAL for its broader hosted policy/runtime/document/pet/wallet qualification;its selected SQL subtask is complete. D-04 is not a blanket rollout/cutover pass. Existing mandatory deployment/secret,hosted Auth/consent/privacy,ordinary wallet compatibility,provider entitlement/model/pricing/token/all-cost authorization,Stop/uncertain outcome and provenance/billing gates remain as recorded. Account Deletion and its financial policy,and image production qualification remain deferred. No new implementation or corrective migration is established by these successful results.

**Next boundary:** stop here. A future owner-approved package can deploy/configure the two disabled text Edge Functions and perform the already planned focused hosted/provider qualification under its separate approvals. Do not deploy,enable automation,activate AI/images/admission,make live OpenAI calls or perform Git staging/commits/pushes from this completion.

Repository documentation/evidence files changed during WP09.6B (no application/migration source changes):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/wp096a/VERIFY_03.sql`
- `supabase/wp096a/VERIFY_05.sql`
- `supabase/wp096a/VERIFY_06.sql`
- `supabase/wp096a/VERIFY_08.sql`
- `supabase/wp096a/VERIFY_09.sql`
- `supabase/wp096a/VERIFY_11.sql`
- `supabase/wp096a/VERIFY_12.sql`
- `supabase/wp096a/VERIFY_16.sql`
- `supabase/wp096a/VERIFY_18.sql`
- `supabase/wp096a/VERIFY_20.sql`
- `supabase/wp096a/VERIFY_21.sql`
- `supabase/wp096a/VERIFY_22.sql`
- `supabase/wp096a/VERIFY_24.sql`
- `supabase/wp096a/VERIFY_25.sql`

## WP09.6C hosted Edge deployment — functional pass,preservation failure

WP09.6C:pet-assistant-chat v1 and ai-nutritionist-chat v1 deployed individually to Furgo Dev with verify_jwt=true.Each12-file deployed source package matches approved local source.6 HTTP checks PASS:no/invalid JWT401,valid gateway anon JWT disabled execution503 service_unavailable.Only FURGO_AI_EXECUTION_ENABLED=false added;all old secret digests unchanged.No OpenAI keys created or calls/SQL/balance mutations from probes.However all8 pre-existing function version counters increased by1;source bundle hashes,JWT and all other returned metadata unchanged.Explicit version-preservation requirement FAILED;do not mark whole package passed.No rollback or further hosted write attempted.Owner review needed before further hosted changes/OpenAI configuration.196 migration hashes preserved.

### Exact deployment and configuration

Approved worktree:`/Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App`,branch `codex/furgo-ai-text-integration`,HEAD `03c8c41935650ceb1af22062a1fc0f3546579376` verified read-only. Function/config source diff against HEAD empty. Existing CLI3.5.0 help verified explicit `--remote` targeting and individual names;no upgrade. Commands executed from that worktree:

```text
supabase secrets set FURGO_AI_EXECUTION_ENABLED=false --remote=oefhrnzwyocslrtpgnia --yes
supabase functions deploy pet-assistant-chat --remote=oefhrnzwyocslrtpgnia --use-api --yes
supabase functions deploy ai-nutritionist-chat --remote=oefhrnzwyocslrtpgnia --use-api --yes
```

The flag was absent before and is now explicitfalse,verified by secret digest.No existing secret values were retrieved;GET returned64-hex digests,all prior names/digests preserved. No OpenAI key was set.No Auth,Vault,notification secret was changed.No `--no-verify-jwt`,deploy-all or prune was used. Both new functions report ACTIVE v1,verify_jwt=true. Their exact entrypoints and11 shared dependencies per function were retrieved from the deployed bundles and SHA256-compared byte-for-byte with approved local files:12/12 per bundle match,13 unique source files overall. Runtime503 responses also establish successful import/boot. This does not imply model/provider qualification.

### Existing function preservation discrepancy

| Existing function | Before version | After version | Bundle/JWT/other returned metadata |
|---|---:|---:|---|
| furgo-whatsapp-webhook | 5 | 6 | unchanged |
| notification-push | 7 | 8 | unchanged |
| furgo-auth-usage-job | 22 | 23 | unchanged |
| furgo-send-whatsapp | 6 | 7 | unchanged |
| furgo-registration | 23 | 24 | unchanged |
| furgo-resend-webhook | 21 | 22 | unchanged |
| notification-config | 7 | 8 | unchanged |
| furgo-send-auth-email | 22 | 23 | unchanged |

All8 IDs,source bundle hashes,JWT flags,entrypoints,status and timestamps are unchanged;only `version` differs. Their versions are **not preserved**,so overall WP09.6C is not a full PASS. The changes were first observed after the new project-wide execution control and first individual deployment. A between-action metadata snapshot was not taken,so exact platform attribution is not proven. No explicit deploy command targeted an existing function.

Checking error:the first readback reported preservation=false,but the deployment guard checked only the new endpoint's JWT/status;the second approved endpoint was launched before the exact changed fields were inspected. It should have stopped on the preservation mismatch. No further hosted mutations were attempted once the version differences were inspected. Do not attempt to decrement versions,delete the control,rollback or redeploy old functions without owner direction;those would be additional hosted changes.

### Focused HTTP verification and financial/provider boundary

For each new endpoint:ordinary POST without authorization401;POST with invalid JWT401;POST with existing public project anon JWT503 and exact `service_unavailable` response.6/6 PASS. No real user account/session or provider key was used. The approved handler's execution guard returns before construction of database clients,Auth lookup,request admission,reservations,ledger writes or provider construction. Thus these specific probes cannot dispatch a provider request or alter Energy,Coin,Credit;no SQL or balance snapshot was performed. This is source-reachability plus deployed-response evidence,not a new global balance reconciliation or full authenticated user acceptance.

Reuse WP09.6B's verified disabled database rollouts,acceptance round,SQL image predicate/capacity and automation state;no SQL was run in C. Deployed imageCapability still hardcodes eligible=false and the ordinary image payload path returns unavailable. The complete image implementation/safeguards remain intact and undeployed image services remain unqualified. No image/automation activation,job scheduling or provider/FX operation occurred.

### Required configuration and remaining blockers

Names only:platform-managed `SUPABASE_URL`,`SUPABASE_ANON_KEY`,`SUPABASE_SERVICE_ROLE_KEY`;explicit `FURGO_AI_EXECUTION_ENABLED=false`;future `FURGO_PET_ASSISTANT_OPENAI_KEY` and `FURGO_NUTRITIONIST_OPENAI_KEY`. Both OpenAI names were absent before/after;do not create or enable them without owner approval. Preserve JWT verification and handler user ownership/consent checks. No credentials are included in this report.

Actual immediate blocker:the8 existing version-counter increases violate preservation and need owner review;no source/JWT/old-secret mismatch was observed. D-03 remains BLOCKED. Further mandatory text qualification remains the existing model/account/pricing/all-cost authorization,controlled hosted Auth/no-pet/consent/wallet/Stop/uncertain-outcome behavior,provenance/billing and legal/privacy gates. Deployment does not clear those. Full Account Deletion,image production qualification and original Auth-secret backup recovery remain deferred. No new defect correction or migration was implemented.

### Time,preservation and stop

First explicit clock:2026-12-27T13:30:05Z;completion:2026-12-27T13:37:10.114101+00:00;observed elapsed **425 seconds (7.1 minutes)** including deployment/network checks/report preparation;preceding initial reads excluded.196 migration hashes checked against accepted private manifest,all unchanged.No database backup,migration verification,local acceptance suite or historical audit repeated.No SQL,Git staging/commit/merge/push,paid upgrade or live OpenAI call.No Main/AI workspace or retained QA/reservation operations. Only approved integration documentation/evidence files updated;application/migration sources unchanged.

Private deployment evidence:/Users/CKdesign/Furgo_Backup/WP096C-20261227T133036Z-27b97f. Raw secret digest metadata remains outside Git;repository aggregate records contain only preservation booleans/names and approved code/catalog metadata. Existing report,roadmap,register and TARGET_CONFIRMATION.json updated;no duplicate planning report created.

**STOP:**two new disabled deployments remain in place;the eight-version preservation failure is unresolved. Await owner review of that discrepancy and separate approval for OpenAI configuration.No further hosted mutation or activation.

## WP09.6D API configuration preparation and owner handoff

WP09.6D:C version metadata delta explicitly owner-accepted;10 functions ACTIVE,code/JWT/configuration and old secret digests match accepted postC state;8 existing endpoints answered expected non-delivery OPTIONS responses(200/204/403/405).Positive Auth/email/SMS/WhatsApp behavior remains unverified,no delivery tests.Furgo company OpenAI project does not yet exist(owner confirmed);only Personal/Default visible,not used.Billing USD5/manual recharge/OFF Auto Recharge/USD75 AlertOnly is approved but NOT configured/verified;both new keys absent.Official modelIDs gpt-6-luna(none),gpt-6.1-terra(low) and base rates match source;account access unverified.Cache-write bill category is missing from current usage/cost contracts;owner decision/focused correction and reliable all-cost certificate needed before WP09.7.No paid request,billing/key/secret change,SQL,Git operation or activation.

### WP09.6C final preservation disposition

The owner explicitly accepts the eight +1 version-number changes,subject to integrity and minimal availability. Read-only current inventory matches accepted postC versions,IDs,bundle hashes,JWT flags,entrypoints and ACTIVE status for all10 functions. Every original secret name/digest still matches;execution flag digest equals false. No function was redeployed or rolled back. Separate owner acceptance does not change the historical fact that numeric versions increased.

Minimal existing-function OPTIONS results:furgo-registration204;notification-config200;furgo-auth-usage-job403;furgo-resend-webhook,furgo-send-whatsapp,furgo-whatsapp-webhook,furgo-send-auth-email and notification-push405. Expected protocol/preflight/rejection availability is confirmed. No positive login,OTP delivery,notification send or downstream provider behavior is claimed. No Email,SMS or WhatsApp test message was sent.

### Current official model/pricing comparison

Checked2026-12-27. Standard/short-context USD per million tokens:

| Mode/model | Reasoning | Input | Cache read | Output | Cache write30m | Cache write12h |
|---|---|---:|---:|---:|---:|---:|
| instant / gpt-6-luna | none |0.10|0.01|0.50|0.125|0.25|
| think / gpt-6.1-terra | low |1.00|0.05|5.00|1.25|2.50|

Exact modelIDs,reasoning settings and first three source rates match the [Luna model page](https://developers.openai.com/api/docs/models/gpt-6-luna),[Terra model page](https://developers.openai.com/api/docs/models/gpt-6.1-terra) and [official pricing](https://developers.openai.com/api/docs/pricing). No model or price was substituted. Other processing tiers/regions have different rates;actual company profile/entitlement is unverified because no company project/key exists. Public catalog listing does not prove project access.

**Concrete gap:**[prompt-caching documentation](https://developers.openai.com/api/docs/guides/prompt-caching) describes default30m writes and `input_tokens_details.cache_write_tokens`. The current provider's `usageOf` retains only aggregate input,cached input and output. Its SQL cost/acceptance reconciliation treats the noncached remainder at the ordinary input rate,so any billed cache-write portion is not charged at the documented write rate. No live undercharge was measured. The request does not pin cache/tier settings,and the current UTF8+128 input bound is not a certified exact count. Do not certify all-cost authorization or settle actual provider cost as correct from the three matching base rates alone. A focused owner-approved accounting/profile/bounds correction or qualification is required before paid dispatch;none implemented here and no migration added.

### Consolidated owner setup handoff — project name Furgo AI

This replaces the earlier suggested project name. Required project name is **Furgo AI**. These are owner-manual instructions, not evidence that account, billing or keys have been configured. Dashboard wording can vary by account entitlement; do not select a similarly named control with different effects.

1. **Company account and organization.** Open [OpenAI API Platform](https://platform.openai.com/) and sign in with the company-controlled account. If none exists, select Sign up and complete the offered account/email verification privately using the company-controlled email. Open [Organization settings](https://platform.openai.com/settings/organization); use the organization selector to choose the company-owned API organization and record its non-secret organization ID. Initial API onboarding may ask for an organization name: use `Furgo`. A Personal label is not proof of company ownership and must not be silently treated as the approved company organization. If only Personal is present and no company onboarding/create-organization control is offered, stop before funding it. An additional API organization is not guaranteed to have a self-service Create button: follow [OpenAI's organization request procedure](https://help.openai.com/en/articles/8991840-requesting-an-additional-api-organization) through [Support](https://help.openai.com/), supplying desired name `Furgo` and owner email privately. Alternatively the owner must explicitly designate an existing organization for company use. Do not invent an organization or fund Personal by assumption. Expected result: company ownership and the intended billing organization are established.
2. **Create Furgo AI.** In the approved organization, open [Projects](https://platform.openai.com/projects). Open the project selector → **Create project**; enter **Furgo AI**, then **Create**. Organization-owner access is required. If Data and Inference Residency is shown, the reviewed standard/global pricing assumes **Global**, with **Enable per-request data residency unchecked**; if company privacy requirements require a different choice, stop and report it for pricing/privacy approval. Select Furgo AI and record the resulting `proj_...` ID privately. Expected result: a distinct Furgo AI project under the approved company organization, not Default.
3. **Initial USD 5, manual recharge.** Open [API billing](https://platform.openai.com/account/billing), recheck the company organization, and choose **Add payment details** for first-time setup. Complete payment information privately. Set initial credit purchase to **USD 5** (the documented default is USD 10). Switch **Use auto-reload / Auto Recharge OFF before confirming**. Review and confirm only the USD 5 purchase yourself. If already funded, verify the existing transaction instead of buying twice; the returning-account button may be **Buy credits / Add to credit balance**. After balance refresh, verify Auto Recharge remains OFF and future purchases are manual. Expected result: USD 5 initial organization funding, no automatic purchases. Credits are organization-level, not an independent Furgo AI project wallet. Codex makes no purchase or billing change. [Official prepaid setup](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing).
4. **USD 75 Alert Only.** Under organization settings select **Furgo AI → Limits**. Set **Monthly spend limit = USD 75**; retain the default **100%** spend alert (USD 75) and the owner as recipient. Leave **Enforce a hard limit OFF**. Save the form if it offers Save, then confirm the displayed limit is not enforced. Do not change organization-wide spend settings. Under Model usage, check the already approved exact IDs `gpt-6-luna` and `gpt-6.1-terra`; report unavailable models rather than substituting. Expected result: Furgo AI USD 75/month monitoring/alerts, not provider hard-stop enforcement. Neither this budget nor prepaid depletion replaces the atomic application USD 0.50/100-request acceptance permits. [Project controls and key permissions](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform).
5. **Two separate restricted project keys.** With Furgo AI selected, open **API Keys → + Create new secret key**. Create one key named `FURGO_PET_ASSISTANT_OPENAI_KEY` and a second named `FURGO_NUTRITIONIST_OPENAI_KEY`. Confirm both belong to Furgo AI. Select **Restricted**; allow **Responses request/create (Write), POST /v1/responses** and set unrelated resources **None**. The current transport only creates streamed Responses; it does not retrieve stored responses, use Files, Assistants, Audio, Images, fine-tuning, Admin APIs or provider token counting. Thus no permission for those is required. If the console groups create with a broader Responses Write scope, use that minimum displayed scope and report the grouping; do not choose All. A company service-account key may be used if required by company policy, but its initial permissions must be restricted through the key edit control before installation. The creation dialog may omit service-account permission controls. Save each one-time secret directly in the company private secret manager; never in chat, screenshots, source files, terminal arguments/history or logs. Expected result: two different restricted key values, each with a service-specific label and the same approved project. Labels alone do not scope access; project and permissions do. Optional Models Read is needed only for separately authorized metadata listing, not current runtime; do not issue API calls in this handoff.
6. **Enter only these two secrets in Supabase.** Open [Furgo Dev — Edge Function Secrets](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/functions/secrets). Confirm **Furgo Dev** and URL project reference **oefhrnzwyocslrtpgnia**. In **Edge Functions → Secrets → Add new secrets**, enter Key `FURGO_PET_ASSISTANT_OPENAI_KEY` and privately paste its matching Value. Select **Add another** and enter Key `FURGO_NUTRITIONIST_OPENAI_KEY` with the second Value. Select **Save**. Do not bulk import a file or edit any existing secret row; retain `FURGO_AI_EXECUTION_ENABLED=false`. No function redeploy is required just to read newly added production secrets. Expected result: both names appear in the secrets inventory with hidden values, and execution remains disabled. [Supabase Dashboard instructions](https://supabase.com/docs/guides/functions/secrets).
7. **Finish with safe metadata only.** Record company organization/project IDs, Furgo AI project name, USD 5 funding status, Auto Recharge OFF, USD 75 Alert Only, and the two Supabase secret names marked added. Do not return key values, payment details or revealing screenshots. Account-specific model availability and configuration acceptance remain unverified until actual setup evidence is supplied. Secret saves may advance provider-managed function version counters; under the accepted exception compare original bundle hashes/JWT/old secret digests rather than requiring old numerical versions. Preserve both deployed AI endpoints and all eight existing endpoints. Do not redeploy/rollback, activate admission, change rollouts, schedule automation or request generation to test setup.

### Focused accounting clarification before WP09.7

**Confirmed code/documentation mismatch, not a measured provider charge.** Reuse the accepted model catalog/base-rate verification. The targeted prompt-caching documentation confirms cache writes are an alternative input-token billing category, not an additive full-rate fee. Both configured text models are affected when they actually write cache:

| Configured model / effort | Ordinary input | Cache read | Output | Default 30m write | Optional 12h write |
|---|---:|---:|---:|---:|---:|
| gpt-6-luna / none | USD 0.10 | USD 0.01 | USD 0.50 | USD 0.125 | USD 0.25 |
| gpt-6.1-terra / low | USD 1.00 | USD 0.05 | USD 5.00 | USD 1.25 | USD 2.50 |

All table rates are per million tokens under the previously reviewed Standard/global profile. Current source does not request 12h caching; it is a possible premium, not a claim that Furgo currently incurs it. It also does not pin caching mode, TTL or service tier. Public pricing does not establish account entitlement or actual request billing.

**Existing Energy rule:** let I=total input, C=cache-read tokens, O=total output, and rI/rC/rO be immutable request pricing rates. USD=((I-C)*rI+C*rC+O*rO)/1,000,000; MYR=USD*locked USD/MYR FX; Energy=round(MYR*locked energy_per_myr*locked multiplier,8). Reservation uses the configured buffer and rounds upward to 8 decimals. Settlement caps customer charge at the retained reservation, releases its remainder, and preserves the existing outcome-specific charge/uncertainty rules. Coin-to-Energy and Credit rules are not changed. Reasoning tokens are not a newly established separate surcharge: they must be represented correctly in total billed output; actual provider reconciliation remains unverified.

**Missing component:** provider Usage/usageOf keeps I/C/O but drops `input_tokens_details.cache_write_tokens`. JS calculation, SQL calculation/settlement and acceptance reconciliation consequently price any write tokens as ordinary input. If W is the mutually exclusive write-token subset, the documented cost is ((I-C-W)*rI+C*rC+W*rW+O*rO)/1,000,000; missing amount is W*(rW-rI)/1,000,000. At default 30m this is 0.25 times ordinary input cost for the written tokens (not 1.25 times added on top). No live request, actual write count, undercharge or exceeded cap has been observed. Cacheable length and selected provider behavior matter; do not assume every short request creates writes. [Official caching contract](https://developers.openai.com/api/docs/guides/prompt-caching).

**Acceptance USD 0.50 effect:** the atomic authorized_usd <= 0.50 and requests <=100 constraints, locking, single dispatch and non-recycling uncertain authorizations are intact. They constrain recorded authorized exposure, not an unqualified provider bill. Certificates can reserve a conservative maximum_usd above the existing three-rate minimum, but the three-rate formula alone does not prove that maximum covers writes. Reconcile also omits writes and could fail to detect an actual excess. Therefore the provider-spend ceiling cannot be certified from current base-rate-only evidence. The round remains disabled with no real certificate/permits under accepted evidence; no present spending exposure was introduced. The Energy buffer, customer charge cap and USD 75 Alert Only budget do not remedy missing provider cost authorization.

**Minimum correction choices; neither approved or implemented:**

- **Smallest text-only proposal, no new pricing contract:** explicitly prevent cache writes with documented `prompt_cache_options.mode=explicit` and no breakpoints, pin/qualify the reviewed processing profile, and reject unexpected nonzero/malformed write usage rather than silently pricing it as ordinary input. This deliberately forgoes caching for these text calls and needs owner approval. The official documentation states explicit mode without breakpoints creates no cache writes. A provider/profile/token-bound qualification and reliable conservative all-cost certificate are still required; synthetic checks alone do not prove actual provider compliance. On a breach, do not auto-redispatch or release uncertain holds. Proposed application diff: `supabase/functions/_shared/furgo-ai-provider.ts`; focused synthetic contract tests: `supabase/tests/furgo-ai-engine.test.mjs`. No SQL change is intrinsically required for a qualified no-write profile; all existing financial rules and image implementation remain intact. This is a proposed scope, not a completed patch or approved caching policy change.
- **If text cache writes must remain enabled:** retain/validate write usage end to end, lock its exact rate/profile with request pricing, reserve conservatively, and update calculation, settlement and acceptance reconciliation together. This requires **one separately approved additive migration**, because the relevant financial functions/contracts already live in hosted SQL. Do not modify any of the 196 existing migrations. Exact new filename cannot be specified before a correction package is approved. Merely patching JS, inflating token counts, changing old input rates or assuming the existing 1.05 buffer covers writes is insufficient and is not proposed.

**Exact confirmed affected source files (read-only in this package):**

- `supabase/functions/_shared/furgo-ai-provider.ts`: Usage, usageOf, request profile.
- `supabase/functions/_shared/furgo-ai-engine.ts`: three-category Price/energyUnits and affordability bounds.
- `supabase/functions/_shared/furgo-ai-image-tokens.ts`: aggregateUsage currently strips to the same three categories; a full write-accounting repair must preserve/validate any added usage field through this shared path, without activating images.
- `supabase/migrations/20261215045943_furgo_ai_financial_foundation.sql`: original pricing_models/pricing snapshot and furgo_ai_calculate_cost definitions.
- `supabase/migrations/20261215070100_furgo_ai_execution.sql`: original reservation/capture/settlement definitions and actual_myr accounting.
- `supabase/migrations/20261226120000_wp092_pet_eligibility_acceptance.sql`: acceptance certificate/rate snapshot and reconcile_acceptance definitions.

These three SQL files identify affected immutable source definitions, **not files to edit/replay**. A full cache-accounting package would replace the relevant hosted definitions via a new additive migration and update focused assertions in `supabase/tests/furgo-ai-engine.test.mjs`, `supabase/tests/furgo-ai-image-tokens.test.mjs`, `supabase/tests/furgo_ai_execution_local.sql` and `supabase/tests/wp092/focused.sql` as applicable. No full-repair patch inventory is falsely represented as final before the owner selects its scope. Only the specific new dependency/regression tests would run in that separately approved package.

**Migration answer:** an additional migration is not proven indispensable for text-first acceptance if the owner approves and qualifies a no-write request profile. It is necessary for a full SQL cache-write accounting repair while retaining write-enabled behavior. No new migration or financial rule is authorized by this investigation.

### Configuration/acceptance readiness and stop

**Not ready for WP09.7 dispatch.** Missing:actual company project/account access,approved billing/limits state,two restricted keys/secrets,model entitlement and the cache-write/all-cost authorization gap. No real certificate is provisioned;accepted WP09.6B limits remain shared aggregateUSD0.50/100,round disabled and no permits. Independent service wallets,versioned pricing/FX,reservations,settlement,uncertain outcomes,owned-pet,consent and authorization code/SQL were unchanged;their accepted evidence is reused,not newly runtime-tested. Required hosted financial/legal/authorization/provider/provenance checks remain under existing gates. Do not confuse preserved guardrails with tested real-provider correctness.

No acceptance dispatch,public rollout,image eligibility orautomation was enabled.No paid/generation/counting API request,SQL,Git operation,Auth/Vault/notification secret mutation or new migration.All196 migration hashes and13 approved deployed-source hashes remain unchanged. Current execution flag explicitlyfalse;both SQL/module image controls and accepted automation/admission state remain disabled under reused evidence.No code/pricing fix was silently applied.

Observed window:first explicit clock2026-12-27T13:49:40Z to2026-12-27T13:59:41.923558+00:00;**601 seconds (10.0 minutes)**,including docs/UI inspection,owner coordination and preparation;earlier initial reads excluded.No owner billing/key setup duration exists yet. Private aggregate evidence:/Users/CKdesign/Furgo_Backup/WP096D-20261227T135038Z-ac8ccb. Existing report,roadmap,register and TARGET_CONFIRMATION.json updated;no duplicate planning report.

Stop pending owner manual setup and the specific cost-contract decision.Configuration acceptance is not complete;WP09.7 still requires separate owner approval after its prerequisites are resolved.Full Account Deletion,image qualification and original Auth-secret recovery remain DEFERRED.

## WP09.6E — Stage 1 standard text-only preparation

**Focused local acceptance PASS; production dispatch remains blocked.** Owner-approved release stages are (1) standard text-only now, (2) prompt caching with complete write accounting later, (3) image/vision production qualification later. No deferred gate is passed by this package.

Both configured models retain their IDs, Instant/Think reasoning and output limits. The shared text provider now sends `service_tier=default` and `prompt_cache_options={mode:explicit,ttl:30m}`, with no breakpoint, tools or provider-managed history. Customer context/history and safety instructions remain included as before. Official Responses/caching contracts support explicit mode for these GPT-6 models; exact account behavior remains a hosted qualification item. Profile echo mismatch, missing/malformed cache-write usage, any nonzero cache read/write, new billable categories or usage exceeding the allowed bounds fail before buffered text disclosure. Existing unknown-outcome handling retains reservations/exposure without capture, settlement or retry. Full versioned write accounting is not implemented by this zero-only usage guard.

Local arithmetic gives conditional USD ceilings of **0.0006 Instant (4000 input/400 output)** and **0.008 Think (4000/800)** at the reviewed Global/Standard rates. Output limits include reasoning. Existing SQL certificates require at least 800 output allowance even for Instant, so their three-rate minimum is conservatively **USD0.0008** for Luna; do not weaken that constraint to use the tighter request ceiling. The existing UTF8+128 guard is not promoted to a real tokenizer/all-cost certificate. Global residency, actual model/settings/pricing, no-cache compliance and input framing require reliable qualification before any real dispatch authorization. No real certificate or admission is enabled.

Focused evidence: **42/42 application tests; 46/46 SQL assertions**, all providers mocked. Both services/modes reconcile zero-cache USD, locked FX/Energy, reservation/refund and exactly-once settlement. Duplicate claims, independent USD0.50/100 ceilings and missing-real-certificate/no-debit checks pass. Unexpected profile/usage tests preserve uncertainty without disclosure or settlement. Prior SQL concurrency, no-pet/ownership, consent, Director and wallet evidence is reused, not broadly repeated. The new SQL runs in a rolled-back transaction in a network-disabled disposable copy of synthetic WP094R QA, guarded by database name; retained QA is unchanged and the new container is stopped. Initial fixture prerequisites (disabled snapshot rollout and managed base-object collisions) were corrected only in the disposable environment through fresh template0 setup and existing enrolled Director/configuration/FX contracts.

**Stage 2 DEFERRED, not completed:** full cache-write parsing/tracking; versioned write pricing; financial reservation/settlement changes; provider cost/invoice reconciliation; separately approved additive migration and focused acceptance. Cached pricing/usage architecture is retained. All existing Stage 3 image requirements, full Account Deletion financial-policy deferrals and original Auth-secret recovery limitation remain as recorded. No existing SQL, UI, wallet, Coin exchange/reward, pricing multiplier, consent/privacy/safety, Director tabs or image implementation was changed.

**No additional SQL is required for this no-cache patch.** All196 migration hashes match the start manifest; all25 accepted hosted SQL steps and both disabled text deployments are reused unchanged. Hosted code is still the prepatch version: separately approve individual redeployment of `pet-assistant-chat` and `ai-nutritionist-chat`, preserving JWT and all8 existing bundles/secrets. No redeploy occurred here. Keep execution, public rollouts, both image controls, admission and automation disabled.

Owner setup handoff remains: company organization **Furgo**, project **Furgo AI**, initialUSD5, Auto Recharge OFF/manual, monthlyUSD75 AlertOnly, separate restricted Responses keys entered securely as `FURGO_PET_ASSISTANT_OPENAI_KEY` and `FURGO_NUTRITIONIST_OPENAI_KEY`. Actual setup remains unconfirmed; no secret values were handled or configuration changed. Remaining Stage1 blockers are that setup/account access, approved disabled patch deployment, reliable profile/token/all-cost qualification and certificate, controlled provider billing/Stop/uncertainty acceptance, and the existing independent hosted/legal/privacy/wallet gates.

Exact correction/test/evidence inventory and timing: [focused WP09.6E acceptance record](tests/wp096e/acceptance.json). Local commit includes only the correction, focused tests/results and WP096E-only additions to the three tracked roadmap/gate files. Pre-existing WP095/096 report/inventory changes are deliberately left unstaged; this existing report is updated in place. No hostedSQL, live provider call, paidresource, push or production activation. Stop pending separate owner approval for hosted patch deployment and controlled real-provider text acceptance.

### WP09.6E local commit and stop

Completed 2026-12-28T00:50:32.141222+00:00. Local commit **0e786b3b1d8b7989fcbd20d332120dfe48cc7745**, message `Prepare Stage 1 standard text execution without prompt caching`, **10 files**. Index clean. Existing modified roadmap/gate files and prior untracked WP095/096 report/inventory/cache artifacts remain unstaged; no unrelated prior content was included. This existing report's E update remains in that pre-existing untracked report rather than committing its entire earlier history. The committed focused acceptance JSON records all11 changed paths including this report. Full196 migration hash comparison passed again after commit;no migration staged or changed. Original Main/AI workspaces and retained QA/reservations were not mutated;new disposable WP096E container stopped. All hosted preservation/control statements reuse accepted evidence;no fresh hosted operation occurred.

Observed elapsed **650 seconds (10.8 minutes)** from first explicit clock00:39:42UTC through commit/integrity/report finalization;includes documentation/network/fixture work,not pure CPU. All42 application tests and46 focused SQL assertions passed;no broad historical suite rerun. No push,hostedSQL,Edge redeploy,liveAPI,paidresource or activation. Await separate approval for disabled hosted patch deployment and controlled real-provider acceptance after company setup and defensible profile/token/all-cost authorization.

## WP09.6F — hosted no-cache patch;owner configuration pending

WP09.6F:approved0e786b3 patch deployed individually to Furgo Dev;pet-assistant-chat v2 and ai-nutritionist-chat v2 ACTIVE/JWTtrue.Each12-file source package matches approved commit;13 unique files plus config verified.6/6 gateway401/disabled503 checks PASS;no DB/provider dispatch from probes.8 existing bundle/JWT/secret integrity unchanged,their versions unchanged duringF.Execution false;196 hashes and25 accepted SQL steps preserved. Owner reports OpenAI setup NOT STARTED;both new secret names absent.Funding/budget/project/key setup pending;no WP09.7 dispatch authority or real-cost certificate.

### Exact deployed inventory

| Function | Version | JWT | Bundle SHA256 |
|---|---:|---|---|
| pet-assistant-chat | 2 | enabled | `599e482229fee17c131a34e34280befdf4541879ab6eee1c3027238cd15bd07e` |
| ai-nutritionist-chat | 2 | enabled | `ab85b28eac9280b674717b6624e47c7cfe65a1940bf811af74559e733f5dfaed` |

Both bundles were retrieved through the connected Supabase get_edge_function tool;all12 embedded source hashes per function match source verified from the approved commit. Existing8 IDs,ACTIVE status,bundle hashes andJWT flags match before/after metadata. All prior secret digests match;only secret metadata was read,not plaintext values. No secret write in F;neither new OpenAI secret name is installed. Provider-managed numerical increases remain owner-accepted if integrity matches;none occurred for the8 existing functions duringF. Pinned CLI3.5.0 syntax was checked,not upgraded. The PATH CLI first hit a sandbox telemetry-write restriction;the existing pinned CLI then ran under approved permissions. Historical packed migration objects were checked through the accepted SHA256 manifest,not a broad audit or Git command.

Commands executed individually from the approved integration worktree:

```text
/Users/CKdesign/Furgo_Backup/.furgo-supabase-cli/supabase functions deploy pet-assistant-chat --remote=oefhrnzwyocslrtpgnia --use-api --yes
/Users/CKdesign/Furgo_Backup/.furgo-supabase-cli/supabase functions deploy ai-nutritionist-chat --remote=oefhrnzwyocslrtpgnia --use-api --yes
```

### Focused deployed checks and controls

Each endpoint:no authorization401,invalid JWT401,existing public anon gateway JWT503 with exact service_unavailable response. All6 pass. No real-user session or OpenAI key used;temporary public gateway token file removed. Matching deployed handler guard returns before DB client/Auth/provider construction for these503 probes. Therefore these specific probes make no Energy/Coin/Credit changes or provider call;this is not an audit of unrelated production traffic. Existing SQL rollouts/admission/images/automation disabled-state evidence fromB is reused,not re-queried. Deployed independent image predicate remains false;full image implementation retained. No local tests,migrations,backup or recovery work repeated.

### Owner OpenAI setup status and private handoff

Owner explicitly replied **Not started—I’ll follow the setup guide**. Company organization **Furgo** and project **Furgo AI** IDs remain unconfirmed;USD5 funding,Auto Recharge OFF andUSD75/month AlertOnly remain pending/unverified. Assistant did not create an account/project,key,purchase,change billing or install a secret. Retain the consolidated WP09.6D guide above with exact links/buttons. Required restricted Responses key names and Supabase Secret names only:

- `FURGO_PET_ASSISTANT_OPENAI_KEY`
- `FURGO_NUTRITIONIST_OPENAI_KEY`

Owner privately creates/records each key,then adds both in Furgo Dev Edge Functions→Secrets using Add another→Save;leave FURGO_AI_EXECUTION_ENABLED=false and all old rows untouched. Return only organization/project IDs and non-sensitive settings/completion status,never values or payment details. Do not fund Personal/Default by assumption;use the approved company organization or follow the documented organization support/onboarding branch. No model/pricing substitution. Metadata-only preservation can be checked after the owner reports secret entry;not claimed complete here.

### Minimum WP09.7 procedure — preparation only,not execution approval

1. **Prerequisites;NO dispatch** Owner completes and confirms Furgo organization/Furgo AI project IDs,USD5 funding,Auto Recharge OFF,USD75 Alert Only and both restricted Responses secrets. Verify project-specific model access without substitution under a separately approved scope. No values in evidence.

2. **Cost authorization;NO dispatch** Establish reliable independent evidence for exact serialized text input/framing upper bound,reasoning-inclusive output limit,Standard/global profile,current exact-model rates and explicit no-breakpoint cache support with no other billable tools/premiums. UTF8+128 alone and a first paid trial are not proof. If unavailable,STOP:no real certificate,no provider request. Any metadata/counting request needs its own explicit authorization and request-budget treatment;none planned/performed in F.

3. **Approval/control setup;future owner approval required** Owner approves WP09.7 exact accounts/cohort and cases. Use existing authorized control paths only:owned pets,current consent,pricing/FX locks,internal-only rollout for approved cohort,one-shot permits. Public rollout/images/automation stay disabled. If existing internal cohort is broader than approval and cannot be safely constrained,STOP for separate resolution;do not add a bypass. Configure valid expiring real-provenance certificates with evidence for exact profile;existing SQL minimum InstantUSD0.0008 and ThinkUSD0.008 are conditional floors,not proof. No lifetime-round reset or budget recycling. Enable execution/admission only after these prerequisites,under separate WP09.7 approval;not in F.

4. **Minimum real text matrix;future only** Run sequentially one Instant and one Think request for each of Pet Assistant and Nutritionist:four generations total,short benign text,no images/tools/caching. Require exact model/reasoning/default-tier/explicit-profile echoes,zero cache reads/writes,valid input/output/reasoning totals within qualified bounds,SSE/safety correctness,and immutable provider provenance.

5. **Stop/uncertainty;future only** Then add at most one controlled Stop case and one client-disconnect/uncertain-outcome case using only existing safe recovery controls,no destructive transport or hidden SDK retries. Inspect durable state before any next call;never automatically redispatch or release/recycle an uncertain authorization. Confirm existing Energy reservation/charge/refund/outcome rules and independent Coin/Credit/wallet invariants. Existing local no-pet/auth/consent/Director/concurrency evidence is reused;only specifically identified hosted gaps are tested.

6. **Reconcile and stop;future only** For every attempt reconcile provider usage/cost evidence,locked pricing/FX,Energy entries and shared durable permits;no secrets/customer text in public evidence. Starting with empty accepted round and certificate maxima exactlyUSD0.0008/0.008,planned four basic plus two Think control cases authorizeUSD0.0336 across six requests. Recalculate against actual remaining lifetime counters and any larger qualified bounds;do not assume/reset zero. Hard upper application limits remainUSD0.50 and100 across both services;both already enforced SQL unchanged. Stop immediately on missing/changed profile,nonzero cache,unknown cost,bound breach,authorization loss or unexpected result. Disable admission/execution after the approved cases;retain unknown holds,require further approval before more requests. This is not public release approval.

Conditional request ceilings remain InstantUSD0.0006 andThinkUSD0.008;the existing SQL certificate minimum for Instant remainsUSD0.0008. These figures are mathematical profile ceilings,not proof that current byte/framing assumptions bound actual billing. No real certificate created,round enabled or test dispatched. If reliable bounds cannot be established,the safe result is no dispatch;do not bootstrap qualification by spending against an uncertified bound.

### Remaining blockers,preservation and stop

Hosted patch deployment is complete. Company setup,account-specific model access,reliable all-cost/profile/token qualification and separately approved controlled hosted/provider/legal/financial acceptance remain Stage1 blockers. Stage2 caching/write accounting and its future additive migration,allStage3 image requirements,fullAccountDeletion/balance/retention deferral andoriginalAuth-secret recovery limitation remain deferred,not passed. All196 local migration hashes verified unchanged;25 hosted SQL steps reused,none executed/replayed. OriginalMain/AI workspaces,retainedQA,reservations andbackups not operated on. No application/migration/config source edits,Gitcommands or mutations,push,paidresource,OpenAIcall,activation orschedule. Only existing report,roadmap,gateMD/JSON andTARGET_CONFIRMATION evidence updated;no duplicate planning report.

Private evidence:`/Users/CKdesign/Furgo_Backup/WP096F-20261228T010421Z-7173a8`. Observed elapsed **462 seconds (7.7 minutes)** from2026-12-28T01:02:44+00:00 to2026-12-28T01:10:25.609660+00:00;includes documented coordination/verification work,notCPU-only.

**STOP:**deployment/disabled verification PASS;owner configuration remains pending,so the combined package is not fully configuration-accepted. Await owner private setup completion and separate WP09.7 approval after cost/authorization prerequisites. Do not enable dispatch or public rollout from this preparation.

## WP09.7 — controlled real-provider acceptance blocked before dispatch

**Status: BLOCKED. No live OpenAI request was made.** Owner setup is confirmed; the existing pre-dispatch input/framing and all-cost qualification remains outstanding. All four service/mode cases are untested.

### Owner confirmation and verified metadata

The owner confirms organization **Furgo**, project **Furgo AI**, initial credit balance **USD 5**, Auto-Reload **OFF**, monthly budget **USD 75 Alert Only**, alerts at **70% and 100%**, and two independent project keys with Responses Write only and no automatic expiration. Billing, key permissions and project settings are owner-attested; they were not independently inspected using provider credentials.

Necessary Supabase metadata verifies both approved secret names are present, exactly those two names were added, all previous secret digests are unchanged, and `FURGO_AI_EXECUTION_ENABLED=false`. No secret value was retrieved, displayed, logged or committed. Organization/project IDs were not requested because they cannot resolve the specific blocker and are not indispensable for this stopped package.

All ten function bundle hashes and JWT settings match accepted WP09.6F evidence. Both text functions now report **v3**, and the other eight counters also advanced by one after owner secret entry. These are accepted numerical metadata changes; no code/JWT integrity change, redeployment or rollback occurred in WP09.7.

### Specific pre-dispatch blocker

The deployed `inputBound` in `supabase/functions/_shared/furgo-ai-provider.ts` returns the JSON envelope's UTF-8 byte length plus 128. `responsesProvider` then constructs a different Responses payload containing instructions and a user message. Existing evidence does not establish that the allowance bounds exact model tokenization and provider framing. The conditional USD 0.0006/0.008 ceilings, and the conservative USD 0.0008 Instant certificate floor, do not prove that input assumption. Post-response usage/profile rejection cannot prevent a charge already incurred.

[OpenAI's token-counting guide](https://developers.openai.com/api/docs/guides/token-counting) documents a preflight count including request framing, with matching model, input and instructions; `max_output_tokens` belongs only on generation. The deployed text path does not call that endpoint. This identifies a potential remedy, not verified account access, key permissions, endpoint pricing or an executed count. No counting call was made. A first paid trial cannot substitute for the required pre-dispatch proof.

**Smallest practical resolution:** provide independently validated conservative tokenizer/framing proof for the exact serialized test payloads, or separately approve a focused server-side exact-count/bound path using existing server-held keys. Bind the proof to the unchanged generation payload and exact processing profile. Include every count, generation, failed and uncertain attempt in the applicable durable combined protections; do not assume the present generation-only permit automatically covers an added counting call. Fail closed on missing proof or changed input. This does not require Stage 2 cache-write or Stage 3 image work. Whether a new migration is indispensable has not been established; none is proposed as automatically authorized.

No real certificate or enabling SQL was supplied while this prerequisite was absent. No new code, deployment or schema change was implemented.

### Requested cases and financial disposition

| Service | Mode | Status | OpenAI requests | New USD / MYR cost | New Energy charge |
|---|---|---|---:|---|---:|
| Pet Assistant | Instant | BLOCKED — not tested | 0 | 0 / 0 | 0 |
| Pet Assistant | Think | BLOCKED — not tested | 0 | 0 / 0 | 0 |
| AI Nutritionist | Instant | BLOCKED — not tested | 0 | 0 / 0 | 0 |
| AI Nutritionist | Think | BLOCKED — not tested | 0 | 0 / 0 | 0 |

WP09.7 consumed no provider input/output tokens, incurred no provider cost and authorized no new spending exposure or Energy reservation. No actual provider usage, invoice or live settlement was observed. No failed or uncertain provider attempt occurred. No execution or financial discrepancy was introduced by these metadata-only checks; real-provider reconciliation remains untested.

The shared ceilings remain **USD 0.50 / 100 requests**. WP09.7 consumed none of that allowance. The last accepted zero-counter snapshot implies USD 0.50/100 available, but current lifetime database counters were not re-queried; this is not a freshly verified remaining-balance assertion.

### Final controls and preservation

Execution is currently false by digest verification. Admission, public rollouts, both image controls and automation retain their accepted disabled state; no control or SQL write occurred. All 196 migration hashes, 25 hosted SQL steps, backup/recovery, local financial/concurrency and deployed-source evidence were reused. No acceptance suite, audit, backup or recovery drill was repeated. Existing workspaces, QA environments, financial records and retained reservations were untouched.

Stage 2 caching, Stage 3 images, Account Deletion and original Auth-secret recovery remain deferred, not passed. Only these existing files changed:

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`

There was no live OpenAI call, SQL execution, development, deployment, Git command/commit/push or activation.

### Shortest remaining path and stop

Resolve the focused input/framing-bound prerequisite, establish exact account/profile/rate qualification, then have the owner execute reviewed minimal acceptance configuration. Run the four approved cases and only necessary Stop/uncertainty checks, reconcile, and disable again. Previously recorded mandatory hosted consent/privacy/legal and ordinary wallet release gates remain; they are not waived or reopened by this result. No broad historical review or new feature is proposed.

**STOP: BLOCKED before paid dispatch.** Await owner decision/approval for the specific proof/correction. Further commits, pushes and public activation require separate approval.

Measured elapsed: **274 seconds (4.6 minutes)** from 2026-12-28T02:21:19+00:00 to 2026-12-28T02:25:52.683058+00:00. This measures targeted readiness checks and reporting, not paid test runtime. Private evidence: `/Users/CKdesign/Furgo_Backup/WP097-20261228T022225Z-10f555`.


## WP09.7R — token counting qualified in principle; durable admission migration approval required

**Status: BLOCKED at the explicitly reserved additive-migration approval boundary.** No counting/generation request, code correction, migration or deployment has been made.

### Authoritative endpoint findings

[OpenAI's token guidance](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) explicitly confirms that `POST /v1/responses/input_tokens` is free and does not consume normal model inference quota. Its authorized spending component can therefore be USD 0 under that dated contract. It still consumes one of the owner's 100 total provider attempts. Normal inference-quota exemption does not establish unlimited request rate; endpoint/account limits were not measured. No retries are authorized on a 429.

The [counting guide](https://developers.openai.com/api/docs/guides/token-counting) and [endpoint reference](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count) support matching model, reasoning, instructions and input from one immutable canonical representation. All selected-pet context and history must be included in that input. `max_output_tokens` is generation-only. The count reference does not list top-level `service_tier` or `prompt_cache_options`; do not blindly copy unsupported generation fields into the count body. Keep the existing Standard/explicit-no-breakpoint generation profile, include its identity in the canonical binding, and project only supported fields to each endpoint.

Responses Write remains the installed scope. The reviewed public pages do not explicitly resolve its endpoint-specific sufficiency or account-specific count limits for Luna/Terra. No key permission was broadened. After the durable prerequisite exists, test current keys under admitted attempts; a 403/429 must stop safely. Do not infer that general endpoint documentation proves actual project model entitlement. The exact models/reasoning remain unchanged.

### Confirmed existing-control limitation

The accepted WP09.2 SQL permits are keyed by an existing Energy execution and contain one claimed flag. Their admission increments `acceptance_round.requests` once when Energy/generation reservation succeeds. There is no independent durable pre-count claim or count-result/payload binding. A second call for the same execution is a duplicate, not a second provider-attempt allowance.

Consequently, counting before admission would be unprotected; counting and generating under one existing permit would count two HTTP calls as one. Reserving with 4000 or the old estimate first would also fail the requirement to use the qualified count for affordability and Energy reservation. An in-memory counter or a hidden extra AI request would not preserve the approved atomicity, interruption, wallet or request-history contracts. Disabled image-count RPCs are not a permissible substitute.

Affected existing definitions were inspected only in `20261226120000_wp092_pet_eligibility_acceptance.sql`, `20261215070100_furgo_ai_execution.sql`, `furgo-ai-execution-store.ts` and `furgo-ai-engine.ts`. No broad audit or historical acceptance was repeated. A minimal additive SQL extension is necessary for this approved counting path; no new migration is introduced without approval.

### Concrete minimum scope awaiting owner approval

1. Add a private, RLS-protected count-attempt/proof record linked to the existing AI request, independent of an Energy execution. Bind user/service/model/reasoning and immutable canonical input/profile hash. Record one-shot claim, valid count and terminal/uncertain state; never store API keys or customer payloads in reports.
2. Add server-only transactional pre-count admission. Reuse existing authorization/consent/owned-pet/rate protections; lock the existing shared acceptance round; reject when either USD 0.50 or 100 requests is reached. Increment that same request counter and durably claim before calling the count endpoint. Counting cost is zero; do not reserve or charge Energy for it.
3. Persist a valid result only for the same input identity. Missing/invalid/failed/stale counts or counts above 4000 cannot permit generation. Failed or uncertain count attempts remain consumed; there is no slot recycling or automatic retry.
4. Require the valid unchanged count before generation admission. Feed it into the existing locked pricing/FX/multiplier/output/buffer reservation path. Reuse the existing generation permit and spending reservation, consuming the second provider-request slot and retaining one-shot generation claims. Leave actual usage settlement/refunds and all customer financial rules unchanged.
5. Preserve the lifetime counters, existing 196 migrations, all previous records/reservations and all disabled image/automation/public controls. Expected migration total would be **197 only after separate approval and implementation**. No existing migration is edited or renumbered.

Direct application work after approval is limited to the shared provider, engine and execution-store modules; the shared handler changes only if needed to pass the immutable mode/context through. Add only focused canonical-binding, count-failure, 4000-limit, duplicate/concurrency, total-attempt, Energy and service/mode tests. Complete local acceptance before deploying the two functions. Any production SQL must be supplied exactly for owner manual execution and awaited; none is supplied for execution now.

**Exact owner action required:** approve one additive migration with the five limits above. This is separate from the already approved application correction. It does not authorize new financial rules, a budget reset, Stage 2 cache-write work, images or public activation.

### Requested results and final state

Local correction and focused new acceptance: not started because the indispensable dependency requires separate approval; this is not an acceptance failure. Deployed source remains unchanged. All four live service/mode cases are blocked and untested. Counting calls **0**; generation calls **0**; new USD/MYR cost **0/0**; new tokens, Energy charge, reservations and authorized exposure **0**. No allowance was consumed by WP09.7R. The limits remain USD 0.50/100; current lifetime counters were not re-queried.

No hosted operation or control mutation occurred. Execution was verified false immediately before this package; other disabled states reuse accepted evidence and were not changed. All 196 migrations, 25 hosted SQL steps, existing functions/secrets, financial records, QA environments, reservations and deferrals remain intact. No Git operation, provider call, new migration, deployment, backup, restore or unrelated work occurred. Only the existing report, roadmap, gate MD/JSON and TARGET_CONFIRMATION record changed.

**STOP:** await the specific migration approval. After it, implement/test the complete protected count flow, await reviewed owner SQL execution, deploy only the two disabled text functions, qualify current-key/model behavior and resume the four-case acceptance under unchanged combined limits. Do not proceed to public release.

Measured elapsed: **170 seconds (2.8 minutes)**, from 2026-12-28T02:30:22+00:00 to 2026-12-28T02:33:12.158249+00:00. This is dependency qualification/reporting time, not an implementation or live-test duration.


## WP09.7R — approved counted-text correction: local PASS, owner SQL boundary

**Local acceptance passed. Stop before hosted SQL.** Exactly one additive migration implements durable zero-cost counting admission and immutable count-to-generation binding. Existing financial calculation, settlement and refund rules are unchanged. No provider or hosted operation occurred.

### Single migration and preservation

- File: `/Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/migrations/20261228023856_wp097r_counted_text_admission.sql`
- SHA-256: `7b53bc458e4f3f35d5f3e8e185dcffc069326443e3ccf192441b58e97fd5daaf`
- Previous files unchanged: **196/196**. Final local count: **197**.
- Existing 25 hosted SQL steps were reused, not replayed. This is the approved Stage 1 preflight dependency, not deferred Stage 2 cache-write accounting.

### Corrected execution protocol

The real text provider freezes count/generation request strings from one representation and hashes the input plus processing profile. Model, reasoning, instructions and complete message/context/history input match. Count requests contain only supported fields; generation adds Standard tier, explicit caching without breakpoints, streaming/store settings and the affordable output limit. A qualified count is integer 1..4000. The old byte heuristic is no longer a production text admission or Energy input count; it remains only for legacy mock/image compatibility and history packing. A separate 32000-byte transport safety cap prevents unbounded payloads.

A private RLS-protected ledger claims each count exactly once before HTTP and increments the existing shared request counter. Official counting cost is zero; no Energy execution or debit is created for counting. Failed/uncertain counts retain their consumed slot, with no retry or generation. A validated immutable proof is required before the existing generation permit reserves Energy using that count, locked pricing/FX/multiplier/output/buffer and a second request slot. Generation still has a one-shot claim. Actual usage settlement/refunds are unchanged. The old unqualified admission RPC fails closed; retained generation financial code is private and callable only through the new trusted wrapper.

Stop works during the new pre-Energy count phase. Count/identity changes, expiration, consent withdrawal or pet deletion block generation. Duplicate completed requests preserve the existing settled state; no new UI state vocabulary is introduced. UI/Director tabs and existing image implementation remain unchanged and disabled.

### Focused acceptance

- **73/73 application tests PASS**, including canonical projections, 4000-token boundary, invalid/missing/failed counts, no retry, unexpected cache/profile/usage, safety and disabled controls.
- **72 SQL PASS assertions plus expected-rejection checks**, covering both services/modes, free count with no Energy, qualified reservation, actual settlement/refunds, duplicate claims, identity/expiry, poor-wallet pause, Stop, consent/pet changes, RLS/ACLs and both aggregate limits.
- Full mocked handler/RPC run: **all four service/mode cases PASS**; four counts plus four generations, one invalid count, and one count plus uncertain generation correctly recorded as **11 provider attempts**. No actual OpenAI request.
- Concurrency: **16 workers**, starting at the fixture's 22 consumed slots; **44 count claims +34 generation admissions =78 additional slots**, ending exactly at **100**. Authorized fixture exposure stayed within USD0.50. Eight concurrent generation claims yielded **one** success. Counter equals count-ledger rows plus generation permits; retained exposure equals permit reservations; **36 uncertain permits retained**.
- Final fresh single-migration installation PASS on a disposable copy of the accepted 196-migration schema. **Eight existing control/financial tables unchanged**, including nonzero prior fixture counters and reservations. Five retained financial/Stop function bodies are unchanged. The consolidated query matches **12 function fingerprints**, role boundaries, RLS and the immutable trigger.

Existing unrelated acceptance was not repeated. Directly affected old text fixtures were adapted to the explicit count capability and recovery return contract. A joined-column ambiguity in one test assertion was corrected without product changes; its handler run was rerun using before/after counters, not resets. The local fixture lacks cron.job, so existing cron-disable evidence is reused; no fixture cron workaround or production query was added. The new test container is network-disabled and now stopped; retained QA was read only.

### Owner manual hosted SQL — exact next action

1. Open [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new). Confirm project **Furgo Dev** and URL reference **oefhrnzwyocslrtpgnia**. Keep execution/admission and all public/image/automation controls disabled.
2. Open **only** the migration path above. Optionally verify its hash in Terminal with `shasum -a 256` and that exact quoted path. Paste the complete script, including BEGIN/COMMIT, into a new SQL Editor query and run **once** as the database owner. Do not use db push, replay old migrations or run any test fixture SQL. If the editor offers “Run without RLS” versus “Run and enable RLS”, choose **Run without RLS** to execute the unchanged script: the migration explicitly enables RLS and defines its grants itself.
3. Expected migration result: success. The script adds the private count ledger and server-only RPCs, preserves the prior financial base, and extends Stop for preflight. It does not seed certificates, alter existing counter values or enable anything. If execution fails, stop and supply the error; do not rerun blindly or modify the approved SQL.
4. Open `/Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App/supabase/tests/wp097r/VERIFY_WP097R.sql`. Paste and run that **one read-only query** in the same target. It performs no admission, balance mutation or provider request.
5. Expected: `all_contracts_match=true`, all 12 `contracts.matches=true`, `role_boundaries_match=true`, `ledger_rls=true`, `ledger_trigger=1`, `ledger_rows=0`, and `all_activation_controls_disabled=true`. Existing round remains disabled; lifetime request/spend counters, certificates and permits are unchanged. The last accepted hosted baseline was 0 requests/USD0, 0 certificates/permits. If different values appear, preserve them and stop for reconciliation—never reset them. Local fixture values 9/USD0.045 with one certificate/nine permits were deliberately preserved and are not production expectations.
6. Return only migration success/error and the query's non-sensitive result. Do not send secret values. **Stop after verification**; do not deploy, enable controls or invoke OpenAI in this phase.

### Inventory, controls and remaining blockers

Exact changed files (27):

- `supabase/functions/_shared/furgo-ai-provider.ts`
- `supabase/functions/_shared/furgo-ai-engine.ts`
- `supabase/functions/_shared/furgo-ai-execution-store.ts`
- `supabase/functions/_shared/furgo-ai-safety.ts`
- `supabase/functions/_shared/furgo-ai-handler.ts`
- `supabase/tests/furgo-ai-engine.test.mjs`
- `supabase/tests/furgo-ai-text-stage1.test.mjs`
- `supabase/migrations/20261228023856_wp097r_counted_text_admission.sql`
- `supabase/tests/wp097r/VERIFY_WP097R.sql`
- `supabase/tests/wp097r/application-results.json`
- `supabase/tests/wp097r/application-unit-results.tap`
- `supabase/tests/wp097r/application.mjs`
- `supabase/tests/wp097r/concurrency-results.json`
- `supabase/tests/wp097r/counted-text.test.mjs`
- `supabase/tests/wp097r/duplicate-state-results.json`
- `supabase/tests/wp097r/fixture.sql`
- `supabase/tests/wp097r/focused-results.txt`
- `supabase/tests/wp097r/focused.sql`
- `supabase/tests/wp097r/fresh-install-preservation.json`
- `supabase/tests/wp097r/function-contracts.json`
- `supabase/tests/wp097r/verification-local.json`
- `supabase/tests/wp097r/acceptance.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`

The code and new migration remain uncommitted by instruction. Source SHA256 values and focused results are in `tests/wp097r/acceptance.json`. No changes to Main/original AI workspaces, existing migration files, secrets, customer data, retained reservations or QA environments. Execution false and the other hosted disabled controls reuse the immediately preceding verified metadata/evidence; no hosted operation was performed to alter them. Both image controls remain disabled in unchanged local implementation and accepted SQL evidence.

Remaining Stage 1 path is narrow: owner executes/verifies this single SQL file; next package deploys only the two corrected text functions and verifies bundles/JWT/existing-function preservation; then qualify current key permissions, model access, Standard/global/no-cache behavior, actual tokens/costs and controlled real settlement under USD0.50/100 total requests. Do not broaden permissions automatically on a counting 403. Previously recorded mandatory hosted consent/privacy/legal and ordinary wallet release requirements remain, without a new historical audit. All approved Stage 2, Stage 3, Account Deletion and original Auth-secret recovery deferrals remain deferred, not passed.

Counting and generation calls to OpenAI in this package: **0/0**. Actual new provider cost **USD0/MYR0**, new customer Energy charge **0**, production authorization exposure **0**. The production allowance was not consumed or re-queried. No hosted SQL, deployment, commit, push or activation occurred.

**STOP at manual SQL execution boundary.** The next package begins only after the owner supplies successful SQL and verification results.

Measured elapsed: **1266 seconds (21.1 minutes)** from 2026-12-28T02:36:35+00:00 to 2026-12-28T02:57:40.680449+00:00. This includes local implementation, fixture setup, focused tests and handoff preparation, not just CPU time.


## WP09.7 hosted counted-text deployment PASS; live acceptance awaits owner setup

The owner verified the counted-text migration: all 12 function contracts, role boundaries, RLS and trigger checks passed. The new ledger, permits and certificates were empty; the round was disabled at zero requests/USD; the USD 0.50/100 constraints and disabled activation controls were intact. Record this as **hosted verified by owner**. Neither this migration nor the previous 25 steps was replayed.

### Deployment and preservation

| Function | Version | JWT | Bundle SHA-256 |
|---|---:|---|---|
| pet-assistant-chat | 4 | enabled | `bd82a23d37b99c0dab192c8dfdea67fb95636d8de5c39fb70793e7760cbe0501` |
| ai-nutritionist-chat | 4 | enabled | `d4231907ccfa2604c189e998f8d9a260e60d8f243ebefe6a4031ea5732d7b38d` |

Only these two functions were deployed, individually, from the accepted WP09.7R source using pinned CLI 3.5.0 and the explicit Furgo Dev target. Each retrieved package matches all 12 approved source hashes. All eight unrelated bundle hashes, JWT settings and existing secret digests are unchanged. No existing function version changed during these deployments. Execution was explicitly false before and after deployment. No secret value was read, printed or logged.

All six focused rejection checks passed: each endpoint returned 401 without authorization, 401 with an invalid JWT and 503/service_unavailable with the existing public anon gateway JWT. The matching deployed guard exits before database/provider construction, so these probes caused no provider call, reservation or charge. The temporary public token file was removed. Accepted 73 application tests, 72 SQL assertions and four mocked cases were reused without rerunning them.

### Actual remaining acceptance prerequisites

A narrowly scoped read-only configuration query found:

- Both services have active configuration 1, disabled rollout and no active pricing version. The approved models/modes remain enabled within that disabled configuration.
- Neither service has a published AI consent version or matching legal approval.
- No FX version or USD/MYR rate is active.
- The existing internal rollout would cover three registered portal accounts.
- Legacy Energy cutover is inactive. Its reset function affects old balances and pending reservations; it is not an acceptance shortcut and was not called.

The synthetic test account/pet and Global processing confirmation have not been supplied. No real customer identity or private customer record was queried. These setup requirements must be resolved before admission or execution is enabled.

### Consolidated owner handoff

1. Identify the normally enrolled, owner-authorized synthetic account and its owned Pet Profile by UUID, and sign in privately. Never send passwords, session tokens or API keys. If none exists, use normal enrollment; do not copy local QA enrollment SQL into production.
2. Once the UUID is supplied, the assistant can run the prepared `supabase/tests/wp097r/HOSTED_ACCEPTANCE_ACCOUNT_CHECK.sql` read-only against only that account. Owner execution is optional: replace its single `NULL::uuid` with the approved synthetic UUID and run in Furgo Dev. It returns access flags, owned pet IDs, AI consent and two Energy wallets, plus round state; NULL selects no account. No extra owner Terminal operation is required.
3. Confirm the OpenAI Furgo AI project uses Global processing without a regional premium. Standard tier is already pinned by the deployed code.
4. Review the proposed test-only disclosure below and approve its exact version/text before any publication or customer grant. Suggested version: `wp097-synthetic-v1`. This draft is **not approval, publication or public-release acceptance**:

> Controlled Furgo AI acceptance testing only. I am authorized to use this synthetic account and Pet Profile. I consent to sending my test prompts, selected synthetic pet context and conversation history to OpenAI for input-token counting and text responses. I will not enter real customer, personal or confidential health data. Responses are general pet information, not veterinary diagnosis or treatment. Counting has no Energy charge; generation reserves and settles Energy using the configured pricing. I may withdraw AI consent and stop the test. This consent does not authorize public AI release.

5. Supply the owner-approved USD/MYR rate, source and observation date. No real FX is initialized; the historical mock value 4.5 will not be silently used. Activate the existing matching pricing version through the normal Director controls without changing model rates, multipliers or reservation buffers.
6. Decide the bounded internal test cohort explicitly. Current internal rollout includes three portal accounts; it is not a one-user allowlist. Do not silently remove others or grant broader portal privileges to a customer. If that cohort is unsuitable, resolve narrower isolation before enabling anything.
7. Check the selected synthetic wallets first. If unfunded, approve a legitimate audited test funding route. Do not insert unexplained Energy, fabricate Coin/reward entries, invoke a destructive cutover or release old holds to fund tests. Existing funds may avoid any new funding change; no balance is assumed without the selected-account result.

After those actual inputs are supplied, prepare **one exact guarded owner-executed setup transaction** using the existing Director publication/configuration/pricing/FX operations and explicit customer consent. No guessed UUID, FX rate, legal approval or financial source belongs in an executable activation script. Keep real certificates, admission and execution off until prerequisites and the test window are reviewed. A new migration or code change, if genuinely necessary, requires separate approval; none is automatically proposed here.

### Live results and final state

All four real combinations—Pet Assistant Instant/Think and AI Nutritionist Instant/Think—remain **not run**. Counting calls 0; generation calls 0; input/output tokens 0; new provider cost USD 0/MYR 0; Energy reserved, charged and refunded 0. No new exposure was authorized. The untouched allowance remains USD 0.50 and 100 attempts based on the owner-verified zero baseline; no counter reset occurred. Actual provider permissions, model behavior, usage, billing and settlement remain untested.

Execution false is verified by current digest; both rollouts are disabled by read-only metadata. Admission, images and automation retain the accepted disabled state and were not altered. All 197 migration hashes and existing financial records, reservations, workspaces and QA environments are preserved. No OpenAI call, paid resource, Git operation, public activation, unrelated deployment, backup or local acceptance rerun occurred. The only SQL executed by the assistant was the narrow read-only configuration query; no SQL mutation was executed.

Changed files:

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097r/HOSTED_ACCEPTANCE_ACCOUNT_CHECK.sql`

The existing report, roadmap and gate register are updated; no duplicate planning report was created. Private evidence: `/Users/CKdesign/Furgo_Backup/WP097-Live-20261228T032055Z-0fc2cc`.

**Shortest remaining path:** approved synthetic identity/cohort, consent, FX/pricing and legitimate funding → reviewed manual acceptance controls → four bounded real cases with official counting → minimum necessary Stop/uncertainty and financial reconciliation → disable again. Existing public-release privacy/legal, ordinary wallet/cutover and client-transition gates remain separate. All approved cache-write, image, Account Deletion and Auth-secret recovery deferrals remain deferred, not passed.

**STOP for owner setup:** both counted-text bundles are safely deployed, but no live acceptance PASS is claimed.

Measured elapsed: **555 seconds (9.2 minutes)** from 2026-12-28T03:20:02+00:00 to 2026-12-28T03:29:16.821984+00:00. Includes deployment, targeted checks, owner coordination and handoff; no paid test runtime.


## WP09.7 initial configuration — single-account scope approval boundary (2026-12-28T03:46:13.269328+00:00)

This section supersedes the earlier setup-pending handoff. The owner accepts both v4 deployments and confirms Furgo / Furgo AI / `proj_ptHRhvxho6nDv6C2vEQmZ7YB`, Global residency, Standard tier, USD5 prepaid, Auto-Reload OFF and USD75/month Alert Only. Both restricted keys are installed per owner confirmation. Prior bundle/JWT/secret preservation evidence is reused; no deployment, billing or secret changes occurred here.

### Targeted account findings

Only `e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8` was inspected. Auth exists, email verified, role customer; no portal membership. Existing `registration.access_allowed` is true through the valid grandfathered legacy route, not completed new registration: registration record/completion/password-setup flags false and phone verification false. No enrollment/security bypass or account repair is indicated. Owned pets are `7c496927-3618-499d-8bc3-36523a23766d` and `af392fbe-b30a-443a-a344-2522a779afce`; use the first consistently for the proposed four cases. New AI Energy wallets are absent/unfunded; Coin balance1 and legacy Pet Assistant Energy100 are preserved. Both AI consent versions are unset and consent invalid. No other customer's balances were queried.

### Indispensable scope correction requiring separate approval

The current allowed() contract admits registered customers only via public `all`, or internal rollout plus portal membership. The designated customer has no portal role. Internal rollout admits the existing three portal accounts and is not a single-user allowlist. The round/certificate settings have no enforced customer scope. Public rollout, privilege grants, removing the three-account cohort, or temporary unversioned function replacement would violate this round's instructions.

Approve ONE narrow additive migration (197→198) before implementation: private designated-account acceptance scope, enforcement at count and generation admission, and a scoped eligibility branch while public rollouts stay disabled. Reuse normal consent status/grant/events with an account-specific test document/version lookup; leave global consent_required and public policy unchanged. The selected customer must explicitly grant the approved disclosure; never grant it with SQL on their behalf. Disable the temporary scope after testing, retaining all counters, audit/consent events, financial history and uncertain holds. Existing three-account membership and ordinary authorization remain unchanged. Exact implementation and focused tests require that approval; no migration198 or code correction has been created. This is a configuration-contract limitation, not a failure of the accepted counted-text financial tests.

### One consolidated owner decision checklist

1. Approve the narrow scope/consent migration above; no public rollout or portal privileges.
2. Confirm EXACT disclosure version `wp097-synthetic-v1` below. Approach approval is already received; exact wording approval is still pending. No document was published and no consent was granted.

> Controlled Furgo AI acceptance testing only. I am authorized to use this synthetic account and Pet Profile. I consent to sending my test prompts, selected synthetic pet context and conversation history to OpenAI for input-token counting and text responses. I will not enter real customer, personal or confidential health data. Responses are general pet information, not veterinary diagnosis or treatment. Counting has no Energy charge; generation reserves and settles Energy using the configured pricing. I may withdraw AI consent and stop the test. This consent does not authorize public AI release.

3. Approve test-only Energy allocation: Pet Assistant **469.47184463**, Nutritionist **563.36621355**. These are the smallest pre-funded amounts covering one Instant and one Think at the existing maximum input/output limits, approved FX, multipliers and 1.05 buffer; actual qualified counts may need less. Per-request reserved ceilings are Pet32.75384963/436.71799500 and Nutrition39.30461955/524.06159400. Counting remains free. Normal reward/coin conversion invokes require_financial_access and is unavailable while legacy cutover is inactive. Do not activate/reset legacy balances to fund testing. Proposed route is a single idempotent, locked synthetic-only non-monetary wallet allocation with before/after, unique operation ID, reason and actual SQL operator recorded in existing immutable settings_audit. Do not invent daily reward/coin exchange financial ledger entries. No general credit feature, existing balance change or allocation has been implemented. Owner approval is required before preparing/executing that funding transaction.

### Approved non-activating initial FX/pricing handoff

The approved endpoint returned exactly USD/MYR **4.159219**, provider observation **2026-12-28T00:02:31Z**, next update epoch1798503021. Public response SHA256 `11099ae541e98d5a2c4a2eda7a1eee6ca970b940ef18cdad9352269a300a1cc7`. No alternate rate was substituted. Existing pricing version1 matches the approved Stage1 rates: Luna input0.10/cached0.01/output0.50 and Terra1/0.05/5 USD per million; Energy/MYR10000, Energy/Coin100, buffer1.05, Pet multiplier1.25, Nutrition1.50. Both pricing pointers and FX are currently uninitialized.

Owner may execute ONLY `supabase/tests/wp097r/HOSTED_INITIAL_FX_PRICING.sql` in Furgo Dev (`oefhrnzwyocslrtpgnia`) SQL Editor after privately replacing `v_director uuid := NULL` with their actual registered Director UUID. No password, session or key is needed in chat. Run the entire BEGIN…COMMIT block once. It uses existing FX ingestion to retain the provider observation timestamp and records provider evidence in immutable audit; activates existing pricing1 through Director RPCs without changing rates or modes. Expected result: FX rate4.159219/source automatic/observed exact timestamp, both config versions2/pricing1/rolloutdisabled, acceptance false/requests0/USD0, legacy cutover false, new wallets still empty. Existing FX/config changes, invalid Director, expired provider quote or pricing mismatch abort the transaction. On any unexpected result/error stop; if transaction is aborted, ROLLBACK before further work. Never replay or silently substitute a rate. This script is owner-manual configuration, NOT a migration or QA fixture. It does not publish consent, fund accounts, change cohort, certify models or enable any control. SQL SHA256 `e5659f2c014fbc47eda04f03d7f0ddbbcfe6bcf625f9f9d350212b51ba1f6a8d`. No hosted mutation was executed by the assistant.

### Live results, preservation and next boundary

All four real service/mode cases remain NOT RUN. Counting0,generation0,input/output tokens0,provider USD0/MYR0,Energy reserved/charged/refunded0. Shared round read-only result is disabled/requests0/authorizedUSD0; remaining allowance USD0.50/100 attempts. Four planned count+generation pairs require8 attempts if successful; conditional generation ceilings totalUSD0.0172 and existing certificate minimums imply authorizedUSD0.0176. These are planning bounds, not provider qualification or actual spend. Actual count access, exact profile, zero cache usage, model response, real cost and settlement remain unverified.

Execution, admission, public rollouts, both image controls and automation were not enabled; accepted disabled-control evidence is reused. No cleanup/reset was needed because no temporary config was applied. Original three-account cohort, all197 migrations, financial records/reservations, retained QA, private backups and original workspaces are untouched. No Git operation, OpenAI request, repeated acceptance suite, backup/restore or new migration occurred. Stage2 cache-write accounting, Stage3 image qualification, Account Deletion and original Auth-secret recovery remain deferred, not passed.

Shortest next path: consolidated scope/disclosure/funding approval → narrow local correction and focused acceptance → owner migration/configuration/funding execution and explicit customer consent → reviewed model certificates and brief single-account acceptance window → four sequential real cases, reconcile, disable scope/admission/execution while retaining history. Public release still requires existing public legal/privacy and ordinary-wallet/client gates; synthetic consent does not close them.

Exact changed-file inventory for this continuation: `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r/HOSTED_INITIAL_FX_PRICING.sql`. Private targeted evidence: `/Users/CKdesign/Furgo_Backup/WP097-InitialSetup-20261228T034613Z`. Measured elapsed **613 seconds (10.2 minutes)** from 2026-12-28T03:36:00+00:00 to 2026-12-28T03:46:13.269328+00:00; includes targeted inspection, calculations and handoff, no paid runtime. Stop for the consolidated owner decision; do not silently expand implementation scope.


## WP09.7 consolidated setup — approved migration198/local PASS; owner SQL next

Recorded 2026-12-28T05:44:36.234683+00:00. This supersedes the prior three pending approval items: the owner approved exactly one migration, the exact `wp097-synthetic-v1` disclosure and both fixed synthetic Energy allocations in attachment7039a862-f584-4996-ba76-ecd94d34b083. No additional approval package is being requested for this implementation. All hosted actions remain owner-operated. Initial FX/pricing SQL has NOT been executed.

### Exact implementation and preservation

New migration: `supabase/migrations/20261228053000_wp097_single_account_acceptance.sql`. SHA256 **`b67b58d2f33f2f593e48c3110d410496c0f2022147a4fecbc65687e6c061e414`**. All197 prior migration hashes unchanged;total198. Installation is inert: scope/journal empty,no balances,records,consent,cohort,pricing,FX,rollout,admission orcounter changes. Final installation verified12 existing control/financial/consent/cohort table hashes and7 preserved underlying algorithm bodies unchanged.

Private fixed scope admits only customer `e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8` with owned pet `7c496927-3618-499d-8bc3-36523a23766d`. Count admission,generation reservation and final claim enforce it under the lifetime round lock. The original three portal accounts and their roles remain untouched;original allowed() behavior resumes when scope closes. No public rollout is needed. Existing registration,owned-pet,consent,canonical-count,budget,reservation,FX,settlement and refund algorithms remain in use.

Test consent uses the existing `furgo_ai_consent_status`/`furgo_ai_set_consent` RPC contract and immutable consent events. Only the selected account sees the approved test document while scope is enabled. No pre-grant occurs. Global consent_required pointers never change,and a trigger prevents the reserved synthetic version becoming public policy. Exact approved disclosure remains the text quoted in the preceding section;status is now OWNER APPROVED,not yet hosted-configured or customer-granted.

Fixed one-off funding uses a private owner-only function,unique allocation/recovery events in new immutable `furgo_ai.acceptance_test_energy_events` and existing settings_audit. Pet469.47184463+Nutrition563.36621355=1032.83805818 Energy. This is explicitly synthetic non-monetary allocation,not a fabricated Coin/reward entry. No general-purpose Director adjustment API. Existing1 Coin/100 legacy Energy and old holds remain untouched. Unexpected pre-existing new-wallet balances or executions abort setup. Repeated/concurrent setup cannot double-credit.

Cleanup closes scope and disables admission without resetting attempts/exposure/history. For fully reconciled terminal executions it records and recovers only unused synthetic Energy. If an execution is unknown/unresolved or balance does not reconcile,the wallet remains isolated and unchanged,with pending_financial_reconciliation=true;no false refund/recovery or hold release. Repeat the supported cleanup after actual resolution. Never reopen a closed scope or delete its journal.

No Edge/application changes were necessary:all14 accepted v4 source/config hashes match;both v4 deployments and the eight unrelated bundles/JWT/secrets reuse accepted evidence. **No Edge redeployment required.** No secret/billing change,OpenAI request orhosted mutation occurred.

### Focused local acceptance

**75 SQL checks PASS**,including expected denials:account isolation,normal grandfathered enrollment/ban protection,owned pet deletion,no-pet rejection,no anonymous/private funding access,explicit/duplicate/withdrawn consent,public-policy isolation,fixed/idempotent allocation,all4 scoped mock SQL service/mode admissions and existing settlement/refunds,cleanup and uncertain-hold isolation. Eight simultaneous setup workers produce exactly2 allocations totaling1032.83805818 with no consent orcounter increment;eight cleanup workers produce exactly2 recoveries and no double debit. New19 function fingerprints,ACL/RLS and final fresh installation PASS. One local cleanup name collision found and corrected before final acceptance;fixture alignment respected the existing Auth auto-customer-role trigger and inactive-cutover state. No security assertion was removed or production contract weakened.

Reused73 accepted application tests,72 prior SQL assertions,mocked provider/concurrency/deployment evidence. No historical suite,backup/restore drill or migration-chain reinstallation. Only a read-only clone of existing synthetic QA was used in new network-none container `furgo-wp097-scope-db`;retained QA unchanged. New local test results are under `supabase/tests/wp097scope/`.

### Consolidated owner-manual handoff — exact order

Use [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new),projectref `oefhrnzwyocslrtpgnia`. Do not use db push,replay old migrations or execute any local fixture/focused/concurrency test SQL on hosted Supabase. Keep `FURGO_AI_EXECUTION_ENABLED=false`;all SQL below leaves admission/publicrollouts/images/automation disabled.

1. Execute ONLY the complete new migration `supabase/migrations/20261228053000_wp097_single_account_acceptance.sql`,unchanged. Expected SUCCESS,no automatic data/config activation. Do not replay the197 old migrations,the accepted25-step chain orthe accepted counted migration.
2. Run `supabase/tests/wp097scope/VERIFY_WP097_SCOPE.sql` with phase=`installed`. Expected all_contracts_match=true (19),role_boundaries_match=true,new_tables_rls=true,phase_expectations_match=true;scope NULL,funding_events=[],round false/requests0/USD0,count_attempts0,permits0,certificates0,cohortcount3,public_consent_unpublished=true,public_policy_is_not_test=true,Coin1/legacyEnergy100 preserved,database_activation_controls_disabled=true. Record the cohort fingerprint for comparison;it must not change in subsequent phases. Execution secret is not SQL-readable;retain the accepted false setting.
3. Open existing `supabase/tests/wp097r/HOSTED_INITIAL_FX_PRICING.sql`. Privately replace ONLY `v_director uuid := NULL` with your actual registered Furgo Director UUID;never use the synthetic customer's UUID or send credentials. Run the entire BEGIN…COMMIT block once. It records exact4.159219/provider2026-12-28T00:02:31Z with full precision and audit source evidence,then activates existing pricing1. Expected both active configurations2/pricing1/rolloutdisabled;round stillfalse/0/USD0,legacycutoverfalse,walletsstillempty. Guard rejects changed currentconfig,existingFX,pricing mismatch,invalidDirector,future/expired source quote. If the quote reaches its advertised next update,stop for fresh owner-reviewed source evidence;never silently substitute. No existing runtime FX rule is relaxed.
4. Open `supabase/tests/wp097scope/HOSTED_SCOPED_SETUP.sql`;privately substitute the same actual Director UUID. Execute its entire transaction once. Expected private scopeenabled/closedfalse foronlythe designated account/pet,test document available onlythere,two synthetic funding events/targetwalletbalances,zero consent grants and unchanged round. Idempotent replay cannot add funds;stop on unexpected state instead of editing SQL to bypass guards.
5. Rerun THE SAME read-only `VERIFY_WP097_SCOPE.sql`,changing only phase to `setup`. Expected phase_expectations_match=true,all19fingerprints/ACL/RLStrue,exacttwo funding amounts,consentfalseboth,cohortcount3/fingerprintunchanged,publicconsentstillunpublished,roundfalse/0/USD0 and all DBactivationcontrolsdisabled. No certificate/admission activation occurs.
6. Privately sign in as the designated customer in the approved integration UI/preview,not as Director. Open Pet Assistant (`#pet-assistant?pet=7c496927-3618-499d-8bc3-36523a23766d`) → **AI Settings → AI Privacy & Consent**. Confirm version`wp097-synthetic-v1`and exact approved disclosure,check **I agree to the AI data usage described above for this service**,then **Give Consent**. Repeat AI Nutritionist (`#ai-nutritionist`) → same consent action. Do NOT use Agree & Claim or Coin conversion;these remain unavailable under inactive cutover. Customer must perform the explicit action;no assistant/ownerSQLgrant. No public client deployment is authorized by this handoff. If the current public client lacks these settings,use the approved integration preview during the resumed private sign-in step;do not deploy public UI merely to consent.
7. Rerun the same read-only query with phase=`consented`. Expected phase_expectations_match=true,test_consent true forboth;all other preservation/zero-counter/disabled conditions remain unchanged. Return its non-secret results. The assistant then continues the already-authorized controlled provider qualification and four tests without a new broad audit or approval package. No keys/passwords/session tokens in chat.

On SQL error:stop immediately;ROLLBACK if the editor leaves an aborted transaction;do not proceed to the next file or weaken guards. All three manual operation files use transactions. A warning about table creation is addressed by the migration's explicit RLS statements;do not ask the Dashboard to append policy changes.

After actual testing,setexecutionsecretfalse and owner-run prepared `supabase/tests/wp097scope/HOSTED_SCOPED_CLEANUP.sql` with private Director UUID. It disables scope/admission and preserves counters/holds/history while safely recovering unused synthetic funds. Do NOT run cleanup before consent/testing unless intentionally stopping;closed scope cannot reopen.

### Actual live disposition and minimum release path

Pet Assistant Instant/Think and Nutritionist Instant/Think: **NOT RUN—owner-manual SQL and private explicit consent pending**. Counting0,generation0,input/output0,costUSD0/MYR0,Energyreserved/charged/refunded0. RemainingUSD0.50/100 based on last accepted hosted zero baseline;no allowance used/reset. Local mock usage is not real provider evidence. Model/count-endpoint/profile/no-cache/cost-bound certification and real financial reconciliation still require the already-authorized protected qualification. No real certificate is assumed or installed by this setup.

Final hosted controls retain accepted disabled execution,admission,publicrollout,bothimagecontrols and automation. The new local scope,funding and consent documents are not yet hosted. All original workspaces,197oldmigrations,26acceptedhostedSQLsteps,privatebackups,retainedQA,financials,reservations and cohorts preserved. No Git operation,paidresource,liveOpenAI orproductionactivation.

Shortest next path: owner consolidated manual sequence and explicit account consent → protected provider qualification/exact all-cost certificates and minimal acceptance-control window → four sequential real cases and reconciliation → disable execution/admission/close scope/recover unused synthetic Energy. Minimum public launch work remains approved public legal consent/Terms/privacy and operational privacy-request handling;normal customer rewards/conversion through a preservation-safe legacy transition(no reset/no unreviewed flagflip);production client/cache deployment and final rollout configuration/approval. Cache-write accounting,images,AccountDeletion andoriginalAuth-secretrecovery remain deferred,notpassed.

Exact changed files (22):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/migrations/20261228053000_wp097_single_account_acceptance.sql`
- `supabase/tests/wp097scope/HOSTED_SCOPED_CLEANUP.sql`
- `supabase/tests/wp097scope/HOSTED_SCOPED_SETUP.sql`
- `supabase/tests/wp097scope/VERIFY_WP097_SCOPE.sql`
- `supabase/tests/wp097scope/concurrency-results.json`
- `supabase/tests/wp097scope/concurrency.py`
- `supabase/tests/wp097scope/fixture.sql`
- `supabase/tests/wp097scope/focused-results.txt`
- `supabase/tests/wp097scope/focused.sql`
- `supabase/tests/wp097scope/function-contracts.json`
- `supabase/tests/wp097scope/installation-preservation.json`
- `supabase/tests/wp097scope/security-funding-results.txt`
- `supabase/tests/wp097scope/security-funding.sql`
- `supabase/tests/wp097scope/uncertain-isolation-results.txt`
- `supabase/tests/wp097scope/uncertain-isolation.sql`
- `supabase/tests/wp097scope/verification-local-installed.json`
- `supabase/tests/wp097scope/acceptance.json`

No change to existing initial FX/pricing SQL content this continuation;it is reused. Measured elapsed **975 seconds (16.2 minutes)** from2026-12-28T05:29:13+00:00 to2026-12-28T05:45:27.916057+00:00;local focused work/reporting only,no live provider runtime. Final focused artifact/checksum/credential checks PASS;new isolated test container stopped with its data retained;all pre-existing QA unchanged. **STOP at actual owner-manual SQL boundary.**


## WP09.7 hosted setup PASS — exact real-window owner SQL boundary

2026-12-28T06:17:57.297583+00:00. Owner executed and verified migration198 `20261228053000_wp097_single_account_acceptance.sql` SHA256`b67b58d2f33f2f593e48c3110d410496c0f2022147a4fecbc65687e6c061e414` and supplied phase=consented PASS for all19contracts/ACL/RLS,normalCoin/legacyEnergy preservation,the unchanged3-account cohort fingerprint`99b101ad972271dc5458b108292ce42c`,scoped consentbothtrue,configs2/pricing1,FX1=4.159219/provider2026-12-28T00:02:31Z,exactfunding469.47184463/563.36621355,zero attempts/permits/certificates/counters/exposure,publicconsentunpublished,publicrolloutsdisabled,cutoverinactive and allDBactivationcontrolsdisabled. Recorded as **HOSTED VERIFIED BY OWNER**,not assistant replay. No accepted migration,backup,test orsetupverification was rerun.

### Remaining indispensable configuration,not a new approval package

The accepted owner result still has **certificate_count0 and acceptance disabled**. Existing v4 will fail closed at count admission until the lifetime round is enabled,and cannot authorize generation without expiring reliable cost certificates. These are existing guarded configuration contracts,not another migration/code defect. Hosted SQL remains owner-operated under the standing restriction. The assistant has not enabled any control or sent a provider request.

One consolidated minimal transaction is prepared at `supabase/tests/wp097scope/HOSTED_AUTHORIZE_REAL_WINDOW.sql` SHA256`bf9fcd69fb557d5a5cba84bf1a5d2219766069dfd11504949703fe620dc04671`. In [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new),privately replace ONLY `v_director uuid:=NULL` with the same actual registered Director UUID used for setup. Run the entire BEGIN…COMMIT once when ready for the immediate test window. Intrinsic transaction guards compare only the exact current account/pet/consent/funding/config/pricing/FX/cohort/disabled-controls and zero-round prerequisites;they do not replay prior contract verification. On mismatch/error stop/ROLLBACK;never reset counters or relax guards.

It adds ONLY two 30-minute real-destination certificates with documentation-based pre-dispatch evidence and enables ONLY the private acceptance round. Expected single result:round enabledtrue/requests0/authorizedUSD0;Luna maximumUSD0.0008 and Terra0.008,max_input4000/max_output800,provenancereal,valid_until future;only designatedaccount/pet scopeenabled;publicrollouts andcutoverdisabled. **Execution secret remains false** until the assistant resumes against this result. No new legal grant,customerfunding,pricing/FXchange,rolegrant,publicrollout,images,automation orschema change. Return only the non-secret result;no APIkeys,passwords orsessiontokens. No fresh approval is requested:manual execution is the remaining operational boundary.

The assistant can then temporarily set ONLY `FURGO_AI_EXECUTION_ENABLED=true` through the existing authenticated CLI,comparebundle/JWT/oldsecretdigests under the accepted version-counter exception,and run four sequential authorized cases. No redeployment is needed. Leave the privately signed-in approved integration preview available;only its designated synthetic account is authorized. Do not send prompts,clickGenerate ormanuallyretry meanwhile. If a key/model/count/profile/usage error occurs,stop without exhausting allowance;retain uncertain permits/holds andreuse accepted mockduplicate/concurrency/Stop evidence.

**Cleanup is included in this same handoff:**after testing the assistant sets executionfalse;owner then runs existing `supabase/tests/wp097scope/HOSTED_SCOPED_CLEANUP.sql` with private DirectorUUID. It disables admission/closes scope,records reconciled unused recovery and preserves all counters,financialhistory,originalcohort andunknownholds. Do not close scope before tests unless aborting;it cannot reopen. No automation schedule is introduced to avoid this manual operation.

### Pre-dispatch all-cost basis versus actual live qualification

The exact v4 request pins Standard(`service_tier=default`)and explicit30m cache mode with no breakpoints,tools,image,backgroundprocessing orregional routing;owner confirms companyprojectGlobal. Current official [Luna model](https://developers.openai.com/api/docs/models/gpt-6-luna) and [Terra model](https://developers.openai.com/api/docs/models/gpt-6.1-terra) contracts match the approved reasoning/rates. At4000input/800output,the conservative certificate USD ceilings are0.0008/0.008;Instant requestoutput remains400. Short context avoids documented long-context premium;output caps include reasoning. [Explicit caching](https://developers.openai.com/api/docs/guides/prompt-caching) without any breakpoint neither caches input nor creates cache writes. This is the contractual pre-dispatch zero-write basis,not a claim of observed provider usage. [Official token counting](https://developers.openai.com/api/docs/guides/token-counting) includes message framing and uses identical model,input,instructions;actual count1..4000 must be durable before generation/Energy admission. Free counting consumes a separate sharedattemptslot. Existing profileecho,zero-cache,newbillingcategory andexactcount guards fail closed and retainuncertainty on unexpectedbehavior.

Certificates' provenance`real` identifies the real destination,not a prior live acceptance PASS. Actual restricted-key entitlement,countendpoint access,model/profileecho,zero cache usage and cost/financialreconciliation remain to be measured. Source/model/rate substitution is not allowed. Four planned pairs use8attempts andUSD0.0176 nonrecycledauthorizedexposure;applicationrequestceilings areUSD0.0006/0.008. The lifetime hard guards remainUSD0.50/100 across free,failed,uncertain andsuccessfulattempts. Recordedusage×lockedrates must be distinguished from a separately verified provider billingledger/invoice;no billing access was assumed or new credential requested.

### Actual results and preservation

All4real service/mode cases are **NOT RUN—owner-operated window SQL pending**,not failed or passed. Count0/generation0,tokens0,costUSD0/MYR0,Energyreserved/charged/refunded0. Available syntheticEnergy remains ownerverified469.47184463/563.36621355. RemainingallowanceUSD0.50/100;no counterreset. Execution/admission/publicrollout/images/automation remain disabled;only accountscopedsetup/explicitconsent already completed byowner. No OpenAIcall,hostedmutation,newmigration,deployment,Gitoperation oracceptedtestrerun. All198 migrations andapproveddeferrals preserved.

Minimum remaining launch work after genuine provider acceptance:approved public consent/Terms/privacy and operational requesthandling;ordinarycustomer rewards/conversion through a preservation-safe transition with no legacyreset/unreviewedflagflip;productionclient/cachetransition and finalconfiguration/releaseapproval. Syntheticconsent/funding does not pass those publicrelease gates. Stage2cachewrites,Stage3images,AccountDeletion andoriginalAuthsecretrecovery remain deferred.

Exact changed files(7):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097scope/acceptance.json`
- `supabase/tests/wp097scope/HOSTED_AUTHORIZE_REAL_WINDOW.sql`

Elapsed **304 seconds (5.1 minutes)** from2026-12-28T06:13:50+00:00to2026-12-28T06:17:57.297583+00:00;targeted request/cost preparation andreporting,zero live runtime. Stop ONLY at the indispensable owner-manual control transaction;resume already-authorized testing after its result.

New manual SQL DO block syntax/NULL-Director rejection verified locally without mutations;new isolated container stopped. No existing acceptance suite was rerun.


## WP09.7 actual real-provider attempt — BLOCKED; stopped and cleaned up

Recorded2026-12-28T06:39:29.639951+00:00. Owner verified the real-window transaction with two real-destination certificates expiring2026-12-28T06:57:24.973074Z,roundenabled/zero counters,onlyapprovedcustomer/pet anddisabledpublicrollout/cutover. No migration/deployment/acceptedtest replay. Exactly one synthetic case was attempted;the remainingthree were stopped immediately on unexpectedstate. There were no extra paid diagnostic,duplicate,concurrency orStopgeneration calls. Existing mocked/security/concurrency/Stop evidence reused.

### Four actual results

|Service|Mode/model|Actual result|Counting|Generation admission/claim|Generation usage/cost|
|---|---|---|---:|---:|---|
|Pet Assistant|Instant / gpt-6-luna / none|**BLOCKED:recovery_pending,no text**|1successful,362tokens|1|Unknown;noacceptedterminalusage|
|Pet Assistant|Think / gpt-6.1-terra / low|NOT RUN—stop condition|0|0|Noattempt|
|AI Nutritionist|Instant / gpt-6-luna / none|NOT RUN—stop condition|0|0|Noattempt|
|AI Nutritionist|Think / gpt-6.1-terra / low|NOT RUN—stop condition|0|0|Noattempt|

Synthetic requestID`eea9a389-26af-44e4-8d89-5d8123ca0155`,clientID`b6fd5549-c837-4038-93bc-a8c2a7d9bbc2`;started06:32:39.359Z,finished06:32:49.752Z. Real count claimed06:32:44.776412Z,qualifiedcount362,identity`555b2546fd112bd237ce771257e807023dbf2b5a2ab431423d621ae3cd8165ad`. Same identity is bound to the request;Energy execution input_bound362. Official count access therefore PASS for Pet Assistant's restricted key/Luna only. Otherkey/modelaccess untested. No accepted outputtext orprovider terminalusage was retained.

Generation was admitted/claimed06:32:47.316486Z;executionbecameunknown06:32:49.300147Z. Confirmed failed qualification is **no recognized reliable terminal usage/response**,not a proven invalidmodel,permission,billing orcache defect. The existing handler converts HTTP/transport/profile/usage exceptions to recovery_pending without retaining providerstatus/errorcode/requestID/rawterminalusage. Narrow existing log access returned no providerdiagnostic details;exactcause remains unverified. OpenAI Usage opened read-only but companysession requires private signin;no personalaccount was selected andno providerAPIkeys were read. Next diagnostic is existing request/usage evidence around06:32:47Z,not another paidtrial orunapprovedpatch.

### Exact financial and attempt reconciliation

Lifetime round **requests2** =1count +1generation admission/claim. Freecount cost0;generation actualinput/outputtokensandUSD/MYRcost **UNKNOWN,notzero**. No reliable capturedusage,billingledger orsettlemententry. AuthorizationUSD0.0008 retained,no recycling;remainingUSD0.4992/98attempts. USDexposure ×lockedFX=MYR0.0033273752 equivalent,not a measuredbill.

Request locksconfig2/pricing1/FX1=4.159219,providerobservation2026-12-28T00:02:31Z,Petmultiplier1.25,Energy/MYR10000,buffer1.05,outputcap400. **Energy reserved12.89409881,settledcharged0,refunded0**;executionunknown/usageNULL. Reservation snapshotUSD0.0002362/MYR0.0009824075278/energy12.28009410 is a maximum-output reservation calculation for362+400tokens,**not actual providercost**. Do not settle,release,refund orretry based on that snapshot.

After owner-operated approved cleanup,read-onlyreconciliation confirms:

- Scopeenabledfalse/closedtrue;admissionfalse;counter2/exposureUSD0.0008 retained.
- Nutritionist unused **563.36621355 Energy recovered** with immutable unused_recovery event;wallet0.
- Petwallet **456.57774582 Energy available butisolated**,plus **12.89409881 held** =approved469.47184463. No Petunusedrecovery recorded whileunknown;pending_financial_reconciliation=true. Preservehold andfinancialhistory;repeat supported cleanup onlyafter realoutcome is safelyresolved.
- LegitimateCoin1 andlegacyEnergy100 unchanged;cutoverfalse.
- Originalcohort3/fingerprint`99b101ad972271dc5458b108292ce42c` unchanged;publicconsentunpublished.
- Publicrollouts,bothproductionimagecontrols andautomation remain disabled.

### Execution, function and secret preservation

Only `FURGO_AI_EXECUTION_ENABLED` was temporarily true for the authorized test,then immediately restoredfalse andverifiedbydigest. Allothersecretdigests andall10bundle/JWT/statussettings matchthebeforebaseline;8unrelatedfunctions preserved. BothAIfunctions report **v6** after true/false secret saves (v5duringtest),with the exactacceptedv4bundles;no redeployment,rollback orJWTchange. Provider-managed numericalchanges matchowneracceptedexception. InitialCLIwrite lacking documented--yes wasrefused withoutchange;successfulsetter returned non-JSON andtheverificationadapter wascorrected without repeatingthatwrite. No keyvalue appeared inlogs/chat/files.

The test runner was an off-repository loopback-only page underexistingprivateprevieworigin,using normalSupabaseSDKauthentication foronlydesignatedaccount. Itneverextracted/displayed/loggedtokens,keys orcustomercontext;onlysyntheticprompt,requestIDs,stateandtextlength/hash. Itstopped anddisabledallrunbuttons afterfirstunexpectedresult. ProductionUI/application/Edge sources unchanged. All198migrationfiles retained;no newmigration/Gitoperation,backup,restore orunrelatedacceptance. Newcounter/permit/hold/history remain.

### Genuine remaining blockers and shortest path

**BLOCKED,notconditionalPASS.** Obtainexistingproviderrequest/error/usage evidence;determinewhetherrejection/transportorstrictprofile/usagecontract causeduncertainty. No cause-specificcode,migration,pricing/financialrule orpermissionchange isapproved orassumed. ResolveactualprovideroutcomeandtheheldPetreservation throughsupportedevidence/accounting;neverinventusage. Allfourrealqualificationcases remainincomplete. The one-shot scopeis nowclosed andcannotreopen byexistingcontract;furtherdispatchrequiresa reviewed supportedfollow-upscope/window,preserving2attempts/USD0.0008exposure,noad-hocimmutableupdate orcounterreset. Diagnosewithoutnewpaidcallsfirst.

Aftergenuinefour-casequalification,theminimumexistingpublicreleasegatesremainapprovedpubliclegalconsent/Terms/privacy+operationalrequesthandling;ordinarycustomerrewards/conversionthroughpreservation-safelegacytransition(noreset/noinvalidflagflip);productionclient/cachetransitionandfinalrolloutconfiguration/ownerapproval. Stage2cachewriteaccounting,Stage3images,AccountDeletionandoriginalAuthsecretrecoveryremaindeferred,notpassed.

Exactchangedworkspacefiles(6):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097scope/acceptance.json`

Privateevidence:`/Users/CKdesign/Furgo_Backup/WP097-Actual-20261228T063059Z-54d11c` (browseroutcome,request/cleanupreconciliations,before/afterfunctionmetadataandprivate digestmanifests). Off-repositoryoperationalrunner/previewadapter/metadataandcontrolscriptsremainunder/private/tmp;neverstageorcommit. Measuredelapsed **696seconds (11.6minutes)** from2026-12-28T06:27:54+00:00to2026-12-28T06:39:29.639951+00:00,includingtargetedmetadata,onecase,ownercleanupandreporting;actualcasewalltime10.393seconds. Stopforownerreview;noadditionalproviderdispatch/publicactivation.


## WP09.7 provider evidence inspection — generation confirmed; parser compatibility defect

2026-12-28T06:56:00.796415+00:00. Owner privately signed into the Furgo company account. Read-only Dashboard inspection confirmed project **Furgo AI / proj_ptHRhvxho6nDv6C2vEQmZ7YB**. No inference/countretry,credentialread,codechange,financialwrite,holdrelease,executionenablement ornewmigration.

### New measured evidence

Existing Responses/Chat Completions usage CSV has exactly one nonzero row,forDec28UTC: **gpt-6-luna,defaulttier,one modelrequest,362input/60output/422total tokens**. All362inputtokens are uncachedtext;all60outputtokens aretext. Cache reads,writes,30m writes,12h writes,andallimage/audiotokens arezero. This independently matches the officialcount362 andshowsproviderprocessinggeneratedoutput;model/key/creditunavailability is not supported as the explanation for this observed generation. Dashboardcreditbalance remainsUSD5 atitsdisplayprecision;thatroundedbalance isnotproof ofzerocharges.

Usage-derivedcost atlockedrates: **USD0.0000662**, ×FX1=**MYR0.0002753402978**. Dashboardoverview/spendlimitsdisplayroundedUSD0.000066,consistentwiththecalculation. No fullprecisioncost/invoiceexportwasobtained;distinguishcomputedtoken-cost fromrawterminalusageorFurgosettlement. ExistingEnergyformula wouldgive3.44175372 Energy onlyifoutcome were eligibleforauthorizedreconciliation;**nothingwascharged/refunded/released**. The raw request status/text/terminalbody wasnotavailable;CSV isdailyaggregate,not a per-requestbody orproofofcompletedstatus. Attributionisstrongbecauseapprovedprojectbeganatzero,onlyonegenerationattemptoccurred,andmodel/inputcountmatch;retainthatgranularitylimitation.

Responseslogswereempty. The deployedrequestusesstore=false;thereisnorecoverableresponsebodyintheinspectedsurface. APIerroranalyticsreportedmeasurementsunavailable,notzeroconfirmederrors. DonotguessHTTPstatus,errorcode,providerresponseIDorwhichvalidationranfirstfrombillingalone.

### Concrete failure mechanism found,with explicit confidence limit

Read-onlysourceinspectionfound`supabase/functions/_shared/furgo-ai-provider.ts:81` rejects **any non-null tool_usage**,includinganall-zero object. The [official Responses example/schema](https://developers.openai.com/api/reference/python/resources/responses/methods/create) includes a tool_usage objectwithzeroimage-generationandweb-searchcounters. Presenceisnotproofatoolwasinvokedorcharged.

Aone-offlocalmockdiagnosticimportedtheunchangedexistingproviderwithnetworkfullyintercepted. Withidentical362/60usage,expectedmodel/reasoning/defaulttier/explicit30mcacheechoandzerocache:tool_usageabsent→accepted;documentedall-zero tool_usageobject→**provider_profile_mismatch**. Zerorealnetworkrequestsandzerocodefileswritten. Thisexceptionisconsistentwiththeexistingfullresponsebufferandenginecatchpath:discardtext,markexecutionunknown,retainhold,skipcapture/settlement.

**Confirmed compatibility defect;exact original live trigger still unproven.** The CSVdoesnotcontainrawtool_usage/profileechoorstreamtermination. Thisdefectcanexplainallobservedsymptoms,butcannotbeclaimedastheprovenfirstfailedliveguardwithoutretainedterminal/diagnosticevidence. Otherprofile/usage/streamreceiptmismatchesarenotruledout. Providerprocessingand60outputtokensarenowconfirmed;thepriorbroader“generationcost/usageunknown”descriptionissupersededbythismeasuredproviderusage,whileFurgoledgerusage/outcomearestillunknown.

Minimumcorrectionproposalonly:validateknownall-zerotoolcountersandcontinuetorejectnonzero/unknowncategories;preserveallcount/cache/profile/cost/authcontrols.Addminimalprivacy-safeterminaldiagnosticsifseparatelyapproved.Noneimplemented.Noexistingfinancial-ruleornewmigrationrequirementisestablishedbythisinspection.Holdreconciliationisaseparateowner-approvedsupportedaction;aggregatedcostevidencedoesnotautomaticallyauthorizeit.

### Preserved state and evidence

Executionfalse/admissionfalse/scopeclosed;publicrollout/images/automationoff. Counter2/USD0.0008exposureretained;remaining98slots/USD0.4992.Petavailable456.57774582isolated,held12.89409881;settledcharge/refund0.Nutritionist563.36621355alreadyrecovered.All198migrationfiles,cohort,legitimatebalancesandapproveddeferralsunchanged.NohostedSQLwrite,Gitoperation,livecallorcodechange.

PrivateCSV`/Users/CKdesign/Furgo_Backup/WP097-Actual-20261228T063059Z-54d11c/provider-completions-usage.csv` SHA256`437ae98500c0fcafe88d04971afef94874c90fc389445e014984ed720a2157ee`;sourceDownloadsfileandprivatecopyrestricted0600,noapikeyvalues.CSVcontainsidentifiermetadataandstaysoutsideGit.Privateevidencerecord`/Users/CKdesign/Furgo_Backup/WP097-Actual-20261228T063059Z-54d11c/provider-evidence-diagnosis.json`. Onlyexistingsixreport/evidencefilesupdated:

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097scope/acceptance.json`

Inspection/export began before the first explicit clock at06:52:39UTC;totalelapsedwasnotfullyinstrumentedandisnotinvented.Stopwithcontrols/holdunchanged;noadditionalgenerationorimplementationauthorized.


## WP09.7R2 continuation approval boundary

Provider compatibility correction is locally accepted (47 focused tests;four mocked service/mode handler/SQL flows;8 existing recovery-contract assertions) and deployed individually as v7 to both AI functions with executionfalse. All12packagedsources each match,JWTenabled,eight unrelated bundles/JWT/settings and everysecretdigest preserved. No new live call,financialmutation or migration.

The remaining blocker to live continuation is structural: migration20261228053000_wp097_single_account_acceptance.sql:36 forbids closed→open,setup_wp097_test rejectsclosedstate,require_test_scope rejectsallcounts/generationwhenclosed,and the original scope row is a fixed singleton. No supported owner configuration RPC can reopen orreplaceit. Disablingitsguard,deletingitsrow,editingmigration198 ordirectlyreplacingfunctionswithouta migration would bypass the owner's restrictions.

Separate approval requested for EXACTLY ONE narrow additive continuation migration198→199. Installation must be inert. Keep originalclosedscoperow andenergyjournalimmutable. Add one expiring,owner-operated continuation session for only e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8 / pet7c496927-3618-499d-8bc3-36523a23766d;extend existing account/consent/admission helpers to recognize it while preserving private one-account gates and publicpolicies. Reuse existing unwithdrawn wp097-synthetic-v1 consent events;nevergrantconsentwithSQL. Enablethroughauditedownermanualconfigurationonly. Keepglobalround2attempts/USD0.0008untouched,retainedpermits/history and USD0.50/100hardcaps;no cohort/role/financialpricingchanges.

If the existing failed-delivery reconciliation/cleanup transaction is executed, both original synthetic allocations will be recovered. The continuation needs one explicitly audited/idempotent restoration linked to those specific recovery events, bounded to the prior approved469.47184463 Pet/563.36621355Nutritionist amounts,never duplicate/generalcredit. No automatic fundingoninstallation. Testonlysession/fundingcleanup must retain uncertainholds andhistory. Existing certificates require a refreshed expiring window beforedispatch;no silent FXreplacement. No199file has beencreated and no newmigration/codebypass is authorized yet.

The existing owner-only HOSTED_RECONCILE_FAILED_DELIVERY.sql uses supportedcapture_response(emptytext,verifiedusage,failed)andsettle_execution plus scopedcleanup. It records known providercost without claiming delivery orcharging the customer;it doesnotreopen scope orreset counters. It is prepared and locally recovery-tested,not hostedexecuted. One consolidated manualhandoff can include it and the continuation operations after separate migrationapproval.


## WP09.7R2 — final correction and continuation ready; owner SQL boundary

Recorded 2026-12-28T10:37:05.489249+00:00. **Local acceptance PASS; disabled patch deployment PASS. Live continuation is pending owner-operated SQL.** This supersedes earlier pending-approval wording: the owner explicitly approved exactly one continuation migration,198→199. No further scope-migration approval is requested here.

### Narrow correction and diagnostics

`furgo-ai-provider.ts` accepts only documented known zero `tool_usage` counters. Both tool families and required aggregates must have the qualified shape;nonzero/unknown/malformed fields still fail closed. The aggregate cached-token counter must explicitly be zero. Documented optional nullable detail objects are accepted only with known zero aggregates. No-cache-write,model,reasoning,input/output and immutable-count guards remain. **Standard maps to API `service_tier=default`**, as documented in the [Responses API](https://developers.openai.com/api/reference/python/resources/responses/methods/create.md);the returned tier must still equal default. No alternate tier,model orprice was substituted.

Failure-only sanitized diagnostics record exact fixed validation rule,service/mode,requestUUID,validated provider requestID,HTTPstatus and allowlisted profile/numeric usage metadata. They never serialize prompts,pet/context data,generated text,full bodies,credentials,headers orrawexception messages. Handler passes only service/request correlation. Existing uncertainty,buffering,financial and safety code is unchanged. The original exact live validation trigger remains unproven;the confirmed zero-tool compatibility defect and existing providerCSV do not reconstruct the original terminal body.

### Focused evidence and deployment

**49 focused provider tests PASS.** Four handler/RPC mock service/mode cases pass actual local SQL reservation/settlement/refunds;missing terminal usage retains uncertainty. Eight existing failed-delivery recovery/idempotency assertions PASS. Migration199 adds21scope/funding/consent/expiry assertions and9unknown-recovery assertions,allPASS. Four further handler/RPC cases under the new fixed continuation scope pass. Eight concurrent setup workers restore exactly two linked allocations once;eight concurrent cleanup workers create exactly two recoveries once,with charges+unusedrecovery=restoredEnergy. Old scope/journal/cohort hashes remain unchanged. Inert199 installation preserves11 existing table-content hashes. Nine new/changed function fingerprints,privateACL/RLS and manualquery/placeholderguards PASS. Existing73application/72SQL,historicalfinancial/security/backup and deployment evidence was reused,not broadly rerun. Any old migration installation in the new local fixture was solely necessary fixture consistency,no hosted replay.

Final deployed packages (both JWT enabled,ACTIVE,12/12 retrieved source hashes match):

|Function|Version|Bundle SHA256|
|---|---:|---|
|pet-assistant-chat|8|`61dba6db3ee76255d9cccba9d971961da76ade6b9d20ef8c4226d867bbcd05b9`|
|ai-nutritionist-chat|8|`a56607f5c5ac7ba2028e68e2e2e17cff95ec0655daaa3cbc7bda9c77e29b3405`|

Interimv7 was followed by finalv8 after qualifying documented nullable optional details. Only these two functions were deployed individually through pinnedCLI3.5.0. The eight unrelated bundles/JWT/settings and every secret digest are unchanged;their versions stayed unchanged during these deployments. Execution wasfalse throughout and is freshly verifiedfalse after resumption. Prior gateway/auth guards are unchanged;accepted401/503evidence reused rather than repeating fullauthacceptance. No live OpenAI request was sent.

### Approved migration199

`supabase/migrations/20261228071916_wp097r2_scoped_continuation.sql`

SHA256 **`20a5d5598440122e616b8fac48299cefd6000721c5e3806f5c0c01ea14546092`**. All198 previous migration hashes match the retained baseline;localtotal199,hostedtotal198 until ownerexecution. Installation is inert:new continuation/journal empty,no balances,counters,consent orcontrols changed. The original closed singleton and financial journal remain immutable.

The new owner-operated session is fixed to customer e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8 / pet7c496927-3618-499d-8bc3-36523a23766d,expires45minutes after setup,and cannot be reopened/extended. Existing unwithdrawn wp097-synthetic-v1 consent is reused through normal consent RPCs;no grant is inserted. Global consent/publication restrictions and original cohort remain. Setup requires original financial recovery andzero wallets. It restores only469.47184463Pet/563.36621355Nutritionist,linked uniquely to the exact original unused-recovery events;no duplicate allocation,generalcredit,coinconversion orlegacycutover. Lifetime counters2/USD0.0008 andhardUSD0.50/100caps are never reset. Expiry and unknown outcomes failclosed andcleanup retains unresolvedholds.

### First request financial status and supported handoff

Existing provider evidence confirms362input/60output,zero cache;usage-derivedUSD0.0000662/MYR0.0002753402978 atlockedFX. ActualFurgoexecution remainsunknown/usageNULL;**hold12.89409881 andisolatedavailable456.57774582 remain unchanged**,settledcharge/refund0. Nutritionist563.36621355 was already recovered. No financialSQL has been executed byassistant.

The prepared reconciliation uses the owner's confirmed attribution of that single controlled generation and known failed application delivery. Existing `capture_response` receives emptytext,verifiedusage andoutcome**failed**;existing `settle_execution` therefore chargeszero under the approved failed-delivery policy,records providercost andreturns the reservation. No response text orcompletion/delivery event is fabricated. Existing original cleanup thenaudits/recoverstheunusedPetallocation. Expectedafterownerexecution:executionsettled/failed,charged0,release12.89409881,providerMYR0.0002753402978,both testwallets0,roundstill2/USD0.0008. Originalproviderterminalstatus/requestID remains unavailable;this handoff does not claim it. If the owner does not accept the confirmedsingle-requestusage attribution,do notexecute;retainhold rather thaninventproof.

### One consolidated owner-manual sequence

Use [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new). Keep `FURGO_AI_EXECUTION_ENABLED=false`. Execute only the following named files,**never local fixture/test SQL**. No dbpush or replay of198oldmigrations/acceptedhostedsteps.

1. Run the complete new migration `supabase/migrations/20261228071916_wp097r2_scoped_continuation.sql`,unchanged.
2. Run `supabase/tests/wp097r2/VERIFY_CONTINUATION.sql`,phase=`installed`. Expect phase_expectations_match/all9_contracts_match/rls/role_boundaries/source_links_valid=true,newtablesempty,oldscopeclosed,roundfalse/2/USD0.0008,firstrequeststillunknown/held,noinitialfunding.
3. Privately substitute your actual registeredDirectorUUID in `supabase/tests/wp097r2/HOSTED_RECONCILE_FAILED_DELIVERY.sql` and run its wholetransaction. Expect cleanup pendingfalse and the failed-delivery financialresults above. Run THE SAME verification query with phase=`reconciled`;phaseexpectationstrue,bothwallets0,oldscopeclosed,countersunchanged.
4. When ready for immediate testing,privately substitute the sameDirectorUUID in `supabase/tests/wp097r2/HOSTED_START_CONTINUATION.sql` and run its wholetransaction. This owneroperation restores the approved recovery-linked funds,activates only the new private session andrefreshes existing exact cost certificates to30minutes. It does not change FX/prices,roles,publicrollout,images,automation orlegacycutover. FX1 remains4.159219/2026-12-28T00:02:31Z;the script stops at the approved source's nextupdate boundary rather than silently replacing it.
5. Run THE SAME verification query with phase=`ready`. Expect phase/all9contracts/RLS/roles/source_links=true,newscopeactive45min,oldscopeclosed,Pet469.47184463/Nutritionist563.36621355,two fresh certificates.0008/.008,roundenabledtrue/**requests2/USD0.0008 unchanged**,originalcohortfingerprint99b101ad972271dc5458b108292ce42c,Coin1/legacyEnergy100,publicconsentunpublished andpublicrollout/images/automation/cutoverdisabled. Return the non-secret results;never send passwords,sessiontokens orAPIkeys.

Stop/ROLLBACK on any error,changed snapshot/counter/cohort,missing consent,funding provenance mismatch orFXexpiry. Do not edit guards to force success. Allowneroperationfilesaretransactional/idempotentwhereapplicable. The assistant thenresumes the already-authorized fourrealcases after identity/control checks,temporarily enabling onlyexecution. No additional test approval is requested. The original scope remains closed anditsfunding isnotreusedwithouttheauditedrestoration.

**After testing:**assistantdisablesexecution;owner runs `supabase/tests/wp097r2/HOSTED_CLOSE_CONTINUATION.sql` with privateDirectorUUID,andverificationphase=`closed`. It disablesadmission/closesnewscope,reconcilesonlyunusedsupportedfunds andretainsunknownholds/counters/history. Do not runthiscleanupbeforetests unlessaborting;closedcontinuationcannotreopen.

### Actual live results and remaining release gates

No R2 live retry occurred. OriginalPetInstant:provider362/60/cache0,undelivered,financialpendingownerreconciliation;allfourR2acceptancecasesNOTRUNatthemanualSQLboundary. Historicalattempts2/count1+generation1,authorizedUSD0.0008,remaining**USD0.4992/98attempts**. No newcost,hold,charge,refund orallocation inproduction. Currentexecution/admission/publicrollout/images/automation/cutoveroff;originalscopeclosed;new199notyethosted. Allapproveddeferrals remain deferred,notpassed.

Shortestpath:ownerconsolidatedSQLverification→fourminimalprotectedrealcasesandfinancialreconciliation→disable/cleanup→onlyremainingpubliclegal/privacyrequesthandling,ordinarycustomerreward/conversionreadinesswithoutlegacyreset,productionclient/cachetransition andfinalreleaseapproval. No unrelatedfeature,AccountDeletion,imageactivation orGitoperation.

Exact changed-file inventory (33):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/functions/_shared/furgo-ai-provider.ts`
- `supabase/functions/_shared/furgo-ai-handler.ts`
- `supabase/migrations/20261228071916_wp097r2_scoped_continuation.sql`
- `supabase/tests/wp097r2/HOSTED_CLOSE_CONTINUATION.sql`
- `supabase/tests/wp097r2/HOSTED_RECONCILE_FAILED_DELIVERY.sql`
- `supabase/tests/wp097r2/HOSTED_START_CONTINUATION.sql`
- `supabase/tests/wp097r2/VERIFY_CONTINUATION.sql`
- `supabase/tests/wp097r2/application-results.json`
- `supabase/tests/wp097r2/application-results.txt`
- `supabase/tests/wp097r2/application.mjs`
- `supabase/tests/wp097r2/continuation-application-results.json`
- `supabase/tests/wp097r2/continuation-application-results.txt`
- `supabase/tests/wp097r2/continuation-application.mjs`
- `supabase/tests/wp097r2/continuation-concurrency-results.json`
- `supabase/tests/wp097r2/continuation-contracts.json`
- `supabase/tests/wp097r2/continuation-fixture.sql`
- `supabase/tests/wp097r2/continuation-focused-results.txt`
- `supabase/tests/wp097r2/continuation-focused.sql`
- `supabase/tests/wp097r2/continuation-install-preservation.json`
- `supabase/tests/wp097r2/continuation-uncertainty-results.txt`
- `supabase/tests/wp097r2/continuation-uncertainty.sql`
- `supabase/tests/wp097r2/continuation-verification-local.json`
- `supabase/tests/wp097r2/fixture.sql`
- `supabase/tests/wp097r2/provider-compatibility.test.mjs`
- `supabase/tests/wp097r2/provider-results.tap`
- `supabase/tests/wp097r2/reconciliation-results.txt`
- `supabase/tests/wp097r2/reconciliation.sql`
- `supabase/tests/wp097r2/acceptance.json`

Privateevidence:/Users/CKdesign/Furgo_Backup/WP097R2-20261228T070754Z-13b9b6 (finalpackages underfinal-package). Timing:instrumentedactivework **atleast37.0minutes** across06:59:03–07:29:31.942UTC and10:30:37–2026-12-28T10:37:05.489249+00:00;walltime218.0minutesincludesusage-limit/approval-reviewpause.Ashortpostdeployment/pre-failureintervalwasnotfullyinstrumented;it isnotinventedaspaidexecutiontime. The rejectedhandoffcommandwasnotexecuted;onresumeitpassednormalapprovalreview,noapprovalbypass. **Stopattheowner-manualSQLboundary.**


## WP09.7R2 controlled continuation — BLOCKED, execution disabled

Owner ready verification accepted migration 199: all nine contracts, roles, RLS and recovery-source links passed. The original request is now settled with outcome failed, zero customer charge, recorded provider USD 0.0000662 / MYR 0.0002753402978, and its 12.89409881 Energy reservation returned through the existing audited mechanism. Recovery-linked allocations restored exactly 469.47184463 Pet Assistant and 563.36621355 Nutritionist; cohort, Coin and legacy Energy unchanged. No migration replay.

Only Pet Assistant Instant was attempted. Real counting succeeded at 391 tokens; generation HTTP 200 returned response.completed, Luna / none / default, explicit 30m caching, input 391, output 60, total 451, zero base cache reads/writes. Sanitized diagnostic correlates request efa082d6-6597-48cb-bf0a-808c705fa251 / provider req_570ae6f45cad449aa18ace7da9cf5340 and identifies **tool_image_shape**. It does not retain the image_gen fields, so the missing/unexpected field and all image-tool counters remain unproven. No claim that the original first request failed this exact rule. Application returned recovery_pending and no text; the other three cases were NOT RUN. No retry, code change or validation relaxation.

The new execution remains unknown, usage not posted, charged/refunded zero, held Energy **13.05240908**. Pet available 456.41943555 remains isolated; Nutritionist 563.36621355 awaits supported cleanup. Text-only usage-derived cost is USD 0.0000691 / MYR 0.0002874020329, **not a verified all-cost total or posted settlement** while tool metadata is unresolved. One free count and one generation claim added; lifetime totals 2 counts + 2 generations = **4 attempts / USD 0.0016 authorized exposure**. Remaining **96 attempts / USD 0.4984**. No resets or exposure recycling.

Execution was verified false again at 13:14:13.673607 UTC. All ten bundle hashes/JWT/settings and other secret digests remain unchanged; provider-managed metadata now reports both AI functions v10. Public rollout, images, automation and legacy cutover remain disabled. Owner cleanup is pending through the existing HOSTED_CLOSE_CONTINUATION.sql; it must close admission/scope and retain the uncertain hold, recovering only supported unused funding. No assistant-hosted financial SQL.

The next blocker is the exact image-tool metadata shape and safe cost qualification. Reuse existing provider evidence first; no paid retry or financial release to discover it. If structure is unavailable, a narrowly reviewed structural diagnostic proposal is needed. Real four-case qualification, public legal/privacy consent, ordinary reward/conversion readiness and final release configuration remain open; all approved deferrals remain deferred. No Git operation, unrelated tests, backup, restore, new migration or deployment occurred in this continuation. Exact six report/evidence changes and measured elapsed time are in controlledContinuation within supabase/tests/wp097r2/acceptance.json.


### WP09.7R2 final cleanup verified — 2026-12-28T13:18:39.861179+00:00

Owner ran the supported close transaction: scope_enabled=false, admission_enabled=false, pending_financial_reconciliation=true. Targeted read-only postflight confirms continuation closed/disabled, original scope still closed, round disabled with **4 attempts / USD 0.0016** unchanged. Nutritionist unused **563.36621355** was recovered exactly once and its wallet is zero. Pet available **456.41943555** remains isolated and its **13.05240908** unknown hold is preserved; charged zero, usage/actual MYR remain NULL, no fabricated settlement. Execution stays false. All public rollout/image/automation/cutover controls remain disabled.

Final result **BLOCKED**. Exact live rejection is tool_image_shape, but the raw rejected tool structure is unavailable; no validation relaxation, code patch, redeployment or additional provider call was made. First original failed-delivery settlement is completed with no customer charge; new request-specific financial recovery remains open. Remaining lifetime allowance **96 attempts / USD 0.4984** is retained, not a new authorization or reopened scope. All 199 migrations and approved deferrals preserved. Six existing report/evidence files changed; production source unchanged. This continuation measured **496 seconds** from 13:10:23 UTC through final record, including owner-cleanup waiting. No Git operation. Stop for owner review.


## WP09.7R3 — documented metadata compatibility and safe diagnostics

Status: **focused local acceptance and disabled deployment PASS; four-case live text acceptance remains BLOCKED/conditional**, not marked complete. Reviewed the full current Responses response/usage, cache and approved Luna/Terra contracts against the parser. Sources: [Responses contract](https://developers.openai.com/api/reference/python/resources/responses/methods/create.md), [generated SDK response types](https://raw.githubusercontent.com/openai/openai-python/main/src/openai/types/responses/response.py), [usage types](https://raw.githubusercontent.com/openai/openai-python/main/src/openai/types/responses/response_usage.py), [caching](https://developers.openai.com/api/docs/guides/prompt-caching.md), and both approved model pages.

Confirmed additional defect corrected: optional cache_write_tokens_details now accepts null or omission only after the required aggregate cache-write count is validated as zero. Supplied breakdowns still require exact known zero counters. Image cached_tokens is schema-optional but omitted usage is explicitly unknown under the official contract: omission/null now produces tool_image_cache_unknown, not a misleading shape error, and remains rejected. No unknown cost becomes zero. Existing nullable image detail variants stay compatible. Standard remains exact returned default; missing or changed profile evidence remains unqualified. Models, reasoning, explicit/30m/no-breakpoint inputs, token bounds, unknown/nonzero costs and unsupported tool outputs remain protected.

Latest live failure is confirmed only as tool_image_shape; the original tool object was not retained, so its precise missing/extra field is still unknown. No claim the null-breakdown correction caused that failure or that the next live call is guaranteed to pass. Failure-only diagnostic version2 records static allowlisted metadata field names, presence/types, nested known numeric counters and bounded output-type summaries. Unknown keys are counted rather than printed because keys can themselves contain private content. No prompts, response text, pet data, provider body, credentials, arbitrary strings or exception messages. This is prepared for a future separately authorized bounded run, not invoked live in R3.

**234/234 focused mock tests passed**: all four service/mode combinations;27 optional/null detail combinations each; root tool variants; normal Energy reservation/settlement; missing or malformed terminal usage; unknown/nonzero cost and profile/cache/token drift; immutable counted inputs; no-disclosure uncertainty; diagnostic privacy/bounds; disabled execution/images. Existing SQL/financial/concurrency/security evidence reused; no historical suites or hosted SQL run.

Only pet-assistant-chat and ai-nutritionist-chat deployed, both **v11**, JWT enabled, ACTIVE. Retrieved packages each match all12 accepted local source hashes. Bundles: Pet `0d2671c2b451d638a0db013be587c79552757cea30c212dd34e967c479a558b7`; Nutritionist `3e5526a718041e4d3275bc0c2afdaa7ea723fbca484a549fc7cad03a7f9f7d39`. Eight unrelated bundles/JWT/settings and every secret digest unchanged; execution false throughout. Existing admission, both closed scopes, public rollout/images/automation/cutover disabled status reused; none changed.

Financial preservation: all199 migration hashes unchanged;4 lifetime provider attempts/USD0.0016 exposure;remaining96/USD0.4984. New Pet hold13.05240908 and isolated456.41943555 unchanged;Nutritionist wallet0/recovered563.36621355 unchanged. No customer charge/refund or usage fabricated. Existing failed-delivery capture/settlement/cleanup mechanisms could reconcile once request-specific tool/all-cost evidence qualifies; currently the 391/60 base text estimate is insufficient. The second hold remains. No reconciliation SQL prepared with invented evidence, no manual SQL offered in this package.

### One next owner action — additional migration approval, not execution

No supported no-migration resumption exists for this fixed account: original and continuation scopes are closed, lifecycle triggers prohibit reopening/extending/deleting, the singleton prevents another row, and require_test_scope denies outside an active scope. Certificates, secret changes or manual funding cannot fix that safely. Do not disable guards, reset counters or use another account.

Request approval for **one additive migration,199→200**, introducing expiring audited repeatable sessions for the same approved account/pet/consent, only one active at a time. Preserve all old closures/history, shared lifetime caps/counters, the unresolved hold and isolated balances. Any future restoration must link to actual unused-recovery events with duplicate protection; no fresh duplicate allocations. Install disabled/unfunded; hosted execution remains owner-operated. No migration has been created. This approval is the single next requested owner action; no SQL or paid call is requested now. Future manual SQL will prefill the verified existing Director UUID.

All previous deferrals retained: cache-write accounting, images, Account Deletion/balance-retention policy, original Auth-secret recovery. Remaining blockers are exact live tool metadata/all-cost qualification, second financial reconciliation, safe session continuation and successful four-case real delivery; unchanged public legal/consent, normal customer reward/conversion and release configuration gates remain open. No Git operation or public activation.

Exact changed files (9):

- `supabase/functions/_shared/furgo-ai-provider.ts`
- `supabase/tests/wp097r3/provider-contract.test.mjs`
- `supabase/tests/wp097r3/provider-results.txt`
- `supabase/tests/wp097r2/acceptance.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`

Measured elapsed time: **417 seconds** from13:20:37UTC to2026-12-28T13:27:34.317532+00:00. Private bundle/secret-digest evidence retained outside Git at `/Users/CKdesign/Furgo_Backup/WP097R3-20261228T132225Z-e7ce60`. Stop before paid provider calls, hosted SQL execution or test activation.


## WP09.7R4 — reusable acceptance sessions, LOCAL PASS/manual installation boundary

Owner approved exactly one additive migration199→200: `supabase/migrations/20261228133612_wp097r4_reusable_acceptance_sessions.sql`. SHA256 **`392102f3997b0a4054f04ad361ae8eb168b2e95668215c9f064ccc6bcfa9ab28`**. All199 previous migration hashes unchanged;local200/hosted199. Installation is inert:no session,binding or funding-event rows;no balances,counters,consent,prices,certificates,FX or controls changed. Existing v11 functions and234 compatibility tests reused;no application change or redeployment.

### Reviewed session and funding contracts

`furgo_ai.start_acceptance_session(uuid,integer)` and `furgo_ai.close_acceptance_session(uuid,text)` are private Director-only audited functions. Fixed customer e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8/pet7c496927-3618-499d-8bc3-36523a23766d and existing wp097-synthetic-v1 explicit consent. New session UUIDs permit successive1..60minute windows;the same key is idempotent. One-open partial unique index/global-round lock prevent overlapping sessions. Expired predecessors are closed before succession;closed rows/identity/expiry cannot be rewritten or reopened. Expiration immediately denies requests without scheduled automation. Stale close/start retries cannot alter a newer session.

Requests are immutably bound at admission to their session. Count,Energy reservation,generation claim and disclosure authorization retain existing guards plus the original-session fence;new sessions cannot revive old queued/count/unknown requests. Lifetime counter/exposure are never reset;generation permits count even if dispatch was interrupted before claim. The existing100attempt/USD0.50 constraints and financial algorithms are unchanged.

Funding is conserved against original audited synthetic allocations: **wallet + unresolved held principal + settled charges + recovered pool = original allocation**. Pool derives from immutable original/continuation/session journals;restoration consumes only proven recovered funds,with root/previous-event links and idempotency constraints. Available funds may be recovered/restored across sessions while unresolved holds remain intact. Unproven or legitimate extra funds are never swept as synthetic. Closure disables admission even when a wallet cannot be recovered safely. Existing one-active-execution-per-service index/Wallet busy guard remain intact:an unresolved Pet hold does not block independent Nutritionist tests,but Pet generation requires supported reconciliation first. No fabricated settlement or fresh duplicate allocation.

### Focused acceptance and preservation

**75 checks PASS**:53 lifecycle/authorization/funding/request-isolation checks,11 cumulative-boundary/interrupted-permit checks,8 real-expiry/succession checks,3 final duration/pet/journal boundaries. Eight racing same-key starts,eight closes andeight competing distinct starts prove one active winner/no duplicate funding. Real one-minute expiration was tested without changing clocks or bypassing guards. Attempt101 andUSD.4996+.0008 rejected;new sessions retain counters/exposure. Other owned pets and prior-session requests denied before dispatch. Final60-minute duration uses a shared created/expires timestamp. Fixtures corrected only for service attribution;no production behavior weakened.

Fresh final local installation preserves14 existing table-content hashes,eight financial/count algorithm bodies andthe one-active-wallet index. All10 changed/new function fingerprints,private ACLs,three-table RLS,immutable guards,request trigger andfinal read-only installation query pass. No historical migration audit,backup/restore drill,234-test rerun orunrelated QA suite. New network-none `furgo-wp097r4-db` only;retained QA read-only.

Production evidence remains4 attempts/USD0.0016 exposure;remaining96/USD0.4984;unknown Pet hold13.05240908;isolated456.41943555;Nutritionist wallet0/recovered563.36621355. No hosted SQL,provider call,funding,reconciliation,secret change oractivation. Both closed scopes andall public/image/automation/legacycutover protections remain.

### ONE owner action now

In [Furgo Dev SQL Editor](https://supabase.com/dashboard/project/oefhrnzwyocslrtpgnia/sql/new),execute **only the complete migration200 file**,unchanged. Return SQL success or exact error and stop. Do not run the prepared start/close templates or activate testing. The known Director UUID `b8ef59f6-a404-4d5d-8538-b2591c295953` is prefilled in all owner-operation templates;DDL installation needs no substituted identity.

The reviewed read-only `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql` is prepared and locally passed,but will be provided as the next single action only after the migration result. Expect10contracts/roles/RLS/inert/lifetime/financial/old-scope/control flags true. Later start/close templates are prepared with an explicit idempotency key and Director UUID;start leaves admission/execution disabled. Each later session uses a fresh key,not another migration.

Shortest path:install→verify→fresh session→qualify exact metadata/all-cost behavior using v11 diagnostics within approved bounds→supported Pet hold reconciliation→complete remaining four-case live delivery/settlement→disable/close→owner release review. Independent Nutritionist cases may proceed where safe;do not bypass the Pet wallet guard. Exact rejected tool shape remains unknown;base text estimated cost is not an all-cost proof. All public legal/consent,ordinary reward/conversion andfinal release gates remain open. Cache-write accounting,images,Account Deletion andoriginal Auth-secret recovery remain deferred.

Exact changed-file inventory (23):

- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097r2/acceptance.json`
- `supabase/migrations/20261228133612_wp097r4_reusable_acceptance_sessions.sql`
- `supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`
- `supabase/tests/wp097r4/HOSTED_START_SESSION.sql`
- `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql`
- `supabase/tests/wp097r4/acceptance.py`
- `supabase/tests/wp097r4/expiry-results.json`
- `supabase/tests/wp097r4/expiry.py`
- `supabase/tests/wp097r4/final-boundaries.py`
- `supabase/tests/wp097r4/final-boundary-results.json`
- `supabase/tests/wp097r4/final-installation-preservation.json`
- `supabase/tests/wp097r4/fixture.sql`
- `supabase/tests/wp097r4/function-contracts.json`
- `supabase/tests/wp097r4/installation-preservation.json`
- `supabase/tests/wp097r4/installation-verification-local.json`
- `supabase/tests/wp097r4/lifecycle-results.json`
- `supabase/tests/wp097r4/limits-results.json`
- `supabase/tests/wp097r4/limits.py`

Measured elapsed time **1241 seconds**,13:33:48UTC–2026-12-28T13:54:29.992597+00:00,including real expiry verification. No Git operations. Stop before hosted execution or paid calls;await the single owner migration result.


### WP09.7R4 owner migration execution result

Owner confirms migration200 executed successfully: “Success. No rows returned”. Hosted count200 recorded;do not replay. Contract/financial/control verification is still pending,not marked passed. The next single owner action is the prepared read-only `supabase/tests/wp097r4/VERIFY_INSTALLATION.sql`. No session start,funding,admission,execution orprovider call is authorized by this result.


### WP09.7R4 hosted verification accepted — package complete

Owner supplied installation_pass=true,all10 function signatures/fingerprints matching the reviewed local manifest,andall RLS/role/immutability/single-open/request-binding/inert/lifetime/financial/old-scope/public-control flags true. Migration200 is HOSTED VERIFIED;do not replay or repeat accepted tests. Admission remains false,4 lifetime attempts/USD0.0016 exposure,remaining96/USD0.4984. Unknown Pet execution still holds13.05240908,usage/actualMYR NULL,charged0. No funded session started or test activation performed. SQL does not expose/verify the execution secret;its accepted false deployment evidence is retained. R4 stops here for owner review. Next scoped continuation must address exact provider metadata/all-cost qualification and supported same-wallet hold reconciliation before completing all four real cases. Reusable sessions now remove migration work solely for restarting after closure/expiry. All approved deferrals and production controls preserved.


## WP09.8 — owner-assisted Nutritionist-only preparation

Owner will send Instant/Think chat messages through the normal integration Customer Portal;Codex prepares controls and reconciles backend results. No custom runner or paid request in preparation. Reused hosted-verified migration200,v11 deployment/diagnostics,75session checks and234compatibility checks;none rerun. Existing loopback preview is running withHTTP200 integration-source matches. Customer Portal and Nutritionist UI visibly render,with send/model selection disabled while the scoped consent window is inactive. PreviewURL `http://127.0.0.1:18977/#ai-nutritionist`;home `http://127.0.0.1:18977/#home?portal=customer`. No message sent.

Single owner action:run the existing updated `supabase/tests/wp097r4/HOSTED_START_SESSION.sql` in Furgo Dev/oefhrnzwyocslrtpgnia and return its session_start result. Director b8ef59f6-a404-4d5d-8538-b2591c295953 is prefilled;fixed idempotency key669d94e1-4621-475e-84ac-0e980a10791b creates a45-minute session for the same approved customer/pet and existing explicit consent. Existing audited recovery pool may restore only Nutritionist563.36621355;Pet available456.41943555/unknownhold13.05240908 must remain exactly unchanged. Counters4/USD0.0016,remaining96/USD0.4984 asserted before/after;rollbackonmismatch. No manufactured Energy,settlement orholdrelease. No hosted SQL executed byCodex.

The transaction does not enable admission/execution,refresh expired certificates,changeFX/pricing ortouchpublicrollout/images/automation/legacycutover. Session mechanism remains fixed-account/pet,not a newly introduced per-service allowlist;onlyNutritionistmanualtesting is authorized. v11 bounded metadata-shape diagnostics remain available on rejection without rawcontent/credentials. After the owner result,only targeted state/readiness checks and the next single instruction will follow;nochatyet. All200migrations andapproveddeferrals preserved;no newmigration,code/deployment,Gitoperation orrepeatedsuite. Measured preparation203seconds through2026-12-28T14:53:36.125129+00:00. Exact seven-file inventory inwp098NutritionistPreparation within the existing acceptanceJSON.


### WP09.8 owner session start accepted;single private-window handoff

Owner session669d94e1-4621-475e-84ac-0e980a10791b is open for the approved account/pet/consent until2026-12-28T15:41:00.078271Z. Rounddisabled4/USD0.0016;remaining96/USD0.4984;Nutritionist563.36621355 restored,Petavailable456.41943555/held13.05240908 unchanged. No hosted query orprovider call repeated.

Next single owner action is `supabase/tests/wp097r4/HOSTED_AUTHORIZE_NUTRITIONIST_WINDOW.sql`,Director prefilled. It guards the current session,explicit consent,unchanged balances/counters/locked modelrates/FX/cohort anddisabled production controls,refreshes only the existing two exact costcertificates to atmost30min/sessionexpiry,and enables private admission. It does not change prices/FX,createfunds,releaseholds,activateexecution orpublicrollouts/images/automation/cutover. Same-session retry cannot extend a valid window. Certificate evidence explicitly distinguishes a bounded qualification authorization from verified live all-cost success. User returns nutritionist_window and waits;nochatyet. Currentexecution remainsfalse. Prepared/read only,not executed byCodex. Recorded2026-12-28T14:58:11.057736+00:00.


### WP09.8 Customer Portal readiness BLOCKED;execution OFF before any message

Owner admission/certificate result accepted:sessionuntil15:41Z,certsuntil15:29Z,4/USD0.0016 unchanged. ExistingCLIworkflow brieflyenabledexecution at15:00:19.034835UTC,then disabledagain at15:01:18.712162UTC after normal CustomerPortal displayed563Energy but “AI modes are currently unavailable” anddisabled model/send controls. No message typed/submitted;no count or generation attempt. Targeted read-only backend evidence confirms bothmode_version2 modes enabled,activeapprovedsession,cutoverfalse,andtheexact hosted customer_status cutover gate. All10bundle/JWT integrity andothersecretdigests preserved;provider-managed AI metadata now13,underlyingacceptedv11codeunchanged.

Confirmed readiness gap:`public.furgo_ai_customer_status(text)` in20261222170000_wp082b_management_controls.sql computes financial=allowed AND legacycutoveractive;both modes.available andcan_generate requirefinancial. NormalUI js/furgo-ai-interface.js andmodepreferenceRPC consume that status. The scoped funded backend test path doesnot itself requirecutover,buttheordinaryCustomerPortal readiness path does. Do not activatelegacycutover,resetfunds,forceenablebuttons orswitchbacktoacustomrunner.

Executionverifiedfalse;newproviderattempts0,lifetime4/USD0.0016,remaining96/USD0.4984,Petunknownhold13.05240908 unchanged. No code or newmigration. The single next owner action is existing Director-prefilled `supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`;returncleanup. It closes admission/scope and moves only proven unused synthetic balances toaudited recovery pools,never releasesheldprincipal. Do not sendmessages.

Minimum subsequent correction requires separateapproval underthecurrent no-migration restriction:oneadditive scoped customer-status compatibility correction200→201,keepingnormalproductiongeneration/reward/exchange/cutovercontracts unchanged. OnlytheapprovedactiveNutritionisttestsession would receivegeneration/modelreadinessfromits existing identity/pet/explicitconsent,versionedmodes/pricing/FX,eligibleEnergy andadmission/certificateguards. Existing modepreferenceRPC thenconsumescorrectedstatus;nofrontendbypass/providerpatchneeded. This is a concreteproposedboundary correction,notimplemented. All deferrals and200migrationhashespreserved;noGit/publicactivation. Recorded2026-12-28T15:03:21.143877+00:00.


### WP09.8 owner cleanup accepted;readiness correction approval boundary

Owner confirms session669d94e1-4621-475e-84ac-0e980a10791b closed=true,admission_enabled=false,pending_financial_reconciliation=true. Execution remains verifiedfalse;no newprovider attempt. Lifetime4/USD0.0016 andremaining96/USD0.4984 retained. Supplied cleanup doesnotinclude finalwallet/poolamounts;do not infer or claim exact balances fromit. Existing close mechanism retains unresolved13.05240908 principal.

Single next requestedowneraction:approve exactly one additive migration200→201 correcting only active scoped Nutritionist generation/model readiness inpublic.furgo_ai_customer_status(text),preservingits originalnormalproduction/reward/exchange/cutoverbehavior andall session/enrollment/pet/explicitconsent/model/pricing/FX/funding/admission/certificate safeguards. Existing modepreferenceRPC consumes thatstatus;no UI bypass,legacyactivation orfinancialredesign. Installationmustbeinert;no funded session,provider call oractivation underthisapproval. No migration/code implemented beforeapproval. All200existingmigrationhashes,financialhistory,approveddeferrals anddisabledproductioncontrols preserved.


## WP09.8 — consolidated customer-flow and preserving production transition

**Current blocker:**the implemented `furgo_ai.activate_legacy_cutover(text)` is a reset,not a balance-preserving migration. It snapshots legacy accounts then zerosavailableEnergy,marksallpendinglegacyreservationsreleased,andtransfersno legacyvalue tothenewwallets. It refusesanynonzero newwallet ornewfinancialledgeractivity. Oldledgertables remain,but spendablebalances/reservationstates change. Coins/Credit are not directlydebited bytheprocedure;alloldEnergywriters are fencedafteractivation. Itdoesnotpublishconsent,grantcustomerrolesoropenpublicrollout. Knownlegacy100 ontheapprovedaccount meansblindexecutionconflictswithpreservation;exactcurrentglobalamounts/pendingcounts stillunknown. **Do not run it orsettheflagmanually.**

Cutoveralone isalsoinsufficient:R4sessionstart explicitlyrequirescutoverinactive;syntheticconservation wouldreject newlegitimatecredit mixedintotestfunding;currenthandler/store use acceptance-only countedRPCsandthefixedactive-sessionfence. A production release therefore requirespermanentreadiness androuting separation,notanothertemporaryNutritionist-onlyexception. The previousscopedexceptionproposal is superseded,notimplemented.

|Customer flow|Finding/resolution|
|---|---|
|Modelavailability|Bothmodesconfigured;ordinaryUI generation/modelreadiness unnecessarilycoupled tolegacyfinancialcutover. Permanentlyseparatefundednewgenerationreadiness fromreward/exchange retirementreadiness,withallserverguardsretained.|
|Consent/access|Existingexplicit testconsent andregistration/petcontracts reused. Active-session recognition remainsrequiredfortestonly;publiclegalconsent unpublished andnormalreleasefencesremainopen.|
|PetProfile|Confirmedfirst-useNutritionistdeadlock:chooserhiddenuntilconversationexists,butpetlessfirstrequest cannotbindtoacceptancesession. **Fixedlocally** usingexistingchooserbeforeconversation;first normalrequestRPCpinsownedpet;existingconversationconfirmationunchanged.|
|Funding/rewards/exchange|Requiresanauditedpreservingtransition,notreset. Preservependinglegacy/newholds;separatelegitimatecarryoverfromsyntheticpools. Reward/exchange normalpathremainscutover+consentgated.|
|Counting/generation|Acceptedimmutablecount,sharedUSD.50/100,pricing/FX/Energytests reused. CurrentproductiontransportalwaysusesrealacceptanceRPCs;explicitnormalproductionroute isrequired beforerelease withoutresettingacceptancehistory.|
|Provider/delivery|Lunarealaccessknown;Thinkrealqualificationpending. Latesttool_image_shapeobjectunretained;v11boundeddiagnosticsavailable. Realvisibletextnotyetqualified;no unpricedmetadatarelaxation.|
|Settlement/refunds|Firstfailedexecutionsettledzerocharge;second13.05240908holdremainsunknown. Same-walletbusyguardmuststay. Onlyqualifiedrequest-specificall-costevidencecanjustifyauditedsettlement/refund.|

**Focused local result:**sevenofflineUIchecksPASS:choosebeforefirstconversation,noconfirmRPC/generationonpreselection,selectionsurvivesread-onlyrefresh,firstmockInstantrequestcarriesapprovedpetanddeliversmocktext,existingconversationstillconfirmsownership,generationdenialstaysdisabled,PetAssistantselectionunchanged. CSPblockedallhosted/providerconnections. Nohistorical/fullregression,backuporrestoretest repeated.

A refreshedread-onlyFurgoAIusageDashboard nowshows2Lunagenerationrequests,753input/60output/813total. Retainedfirst362/60andsecond391/60terminal evidencewouldsum753/120/873. Thisnewaggregate discrepancy isunresolved,notall-costproof;noholdreleased,noactualsecondcostclaimed. PrivateobservationretainedoutsideGit.

**Resolution/path:**useoneconsolidatedpermanentproduction-readinesschange:separategenerationreadinessfromretirement;correctexistingcutovertoauditablevalue-preservingcarryover/reservationprotection;keepacceptancesessions/fundingandnormalproductionadmissioncompatible. Anadditivemigrationisgenuinelyneededforthepersistedfunctions/audits;nonecreatedbeforecurrentfinancialimpactisknown. Donotdeletelegacyobjects,bypassfinancialcontrolsoractivatepublicAI. Finishboundedfour-casequalificationandprotectedholdreconciliationbeforefinalpreservingcutover/normalrewards/exchangeandreleasereview.

**Exactlyoneowneractionnow:**run `supabase/tests/wp098-flow/HOSTED_ENERGY_TRANSITION_PREFLIGHT.sql` inFurgoDev andreturn `energy_transition_preflight`. ActualDirectorUUIDisfilled. Itis explicitlyREADONLY/ROLLBACK,returnsaggregatesandapprovedaccountstate,doesnotcallbalancegetters/expiry-releasefunctions,doesnotexecuteCutoverorwritefunds. Locallyvalidated againstisolatedfixture;nohostedSQLexecutedbyCodex. Exactcurrentamounts/legacyholds cannotbeassumedfromolderbackuporcleanupboolean. No subsequentmanualactionprovideduntilresult.

Preservedall200migrationhashes,4attempts/USD0.0016,remaining96/USD0.4984,protected13.05240908hold,legitimatefinancialrecordsandallapproveddeferrals. Execution/admission/publicrollout/images/automationstayoff;nohostedmutation,paidproviderrequest,Gitoperationorproductionactivation. Measuredelapsed**869seconds**,15:31:34UTC–2026-12-28T15:46:03.692052+00:00.

Exactchangedfiles(12):

- `js/furgo-ai-chat.js`
- `supabase/tests/wp098-flow/HOSTED_ENERGY_TRANSITION_PREFLIGHT.sql`
- `supabase/tests/wp098-flow/bootstrap-results.json`
- `supabase/tests/wp098-flow/fixture-server.py`
- `supabase/tests/wp098-flow/pet-bootstrap-fixture.html`
- `supabase/tests/wp098-flow/preflight-local-validation.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097r2/acceptance.json`


### WP09.8 — current Energy transition preflight accepted

Owner-returned read-only evidence at 2026-12-29T00:31:40.73335Z confirms **200 legitimate legacy Energy across two of 11 accounts**, five legacy ledger rows and zero pending legacy reservations. Both available new wallets and the new financial ledger are zero. The existing reset fingerprint matches, and its financial guard would currently permit execution: it would erase all 200 units and carry over none. **Do not execute the existing reset or toggle cutover directly.**

The protected unknown Pet execution still holds **13.05240908**; recovered synthetic pools are Pet **456.41943555** and Nutritionist **563.36621355**. These are separate from legitimate carryover. Admission is disabled; no open sessions; cumulative attempts **4**, exposure **USD0.0016**, remaining **96 / USD0.4984**. Public rollout, images, automation and cutover remain disabled per supplied preflight. Execution has not been changed; last accepted false evidence is retained, not represented as a fresh secret check.

Concrete proposed correction, pending explicit approval: exactly one **inert additive migration200→201**, with directly related code only where required, to (1) snapshot and idempotently carry legitimate legacy units **1:1 into the Pet Assistant wallet only**, without duplicating them into Nutritionist or altering Coins/Credit; preserve and fence legacy history, protect pending/unknown reservations and keep synthetic recovery separate; (2) permanently separate funded generation readiness from reward/exchange cutover readiness, preserving consent/ownership/model/pricing/FX/Stop checks; (3) distinguish normal production counted admission from the bounded acceptance channel using server-owned immutable routing, preserving ordinary Budget Alert Only behavior and all existing Energy/cost authorization, while keeping lifetime acceptance caps and history unchanged. Installation must move no balances and enable nothing. Live cutover requires separate owner review and financial prerequisites; unresolved holds cannot be silently released or reconciled. No additional financial pricing or reward policy is proposed.

Focused acceptance after approval must cover conservation/idempotency, authorization/concurrency, hold and synthetic-pool isolation, unchanged acceptance caps, disabled installation and both customer generation/reward/exchange readiness paths. Existing provider234/session75 and prior financial evidence will be reused where unaffected. No migration201 has been created. All **200 hashes match the retained baseline**; no accepted suites, hosted SQL, provider calls or Git operations were repeated.

Remaining genuine blockers: local permanent readiness/admission/transition correction; authoritative reconciliation of the Pet hold before its wallet can generate; fresh owner-reviewed FX under existing freshness rules; four real service/mode response-and-settlement qualifications; approved public consent and normal reward/exchange release configuration. Nutritionist can proceed independently after readiness correction without releasing the Pet hold. All approved deferrals remain open.

**Exactly one next owner action:** approve the correction scope above for local implementation and focused acceptance only. This approval is required because the current200-migration authorization does not expressly approve another migration or replacement of the financial reset contract. No hosted installation, balance transition or activation is included.

This follow-up changed only the existing deployment report, roadmap, Markdown/JSON gate register, target record and acceptance JSON. Measured follow-up elapsed **115 seconds**, starting2026-12-29T00:37:01Z; prior869-second flow inspection retained separately.


## WP09.8 — Migration201 consolidated correction: local PASS

Owner-approved implementation completed in `codex/furgo-ai-text-integration`. Single migration: `20261229012841_wp098_preserving_energy_text_readiness.sql`, SHA-256 **`2cb023ce5ac24e58c787c8777fcf113a5318680ab9dc68206631cc1a6b35bf18`**. Local total **201**; all **200** previous filenames/bytes/SHA-256 values match the retained baseline. Installation is inert. No hosted SQL, balance transfer, provider dispatch, deployment, secret change or Git operation occurred.

The owner-only transition atomically carries the reviewed **200 Energy at1:1** into the two respective **Pet Assistant** wallets. Immutable carryover records and the existing Director Energy statement record the credits; original legacy balances/history remain frozen, not destroyed. Fresh account/ledger counts and all financial/control prerequisites are checked under locks. The safe existing one-argument function uses reviewed11/5 counts; an explicit Director-only overload accepts newly reviewed counts without a restart migration. Closed sessions, future legitimate acceptance progress and depleted audited pools are supported without counter resets. Unresolved legacy reservations or inconsistent funding fail closed.

Generation/model readiness now uses independent wallets and existing authorization, consent, pet, model and versioned pricing protections rather than legacy cutover. Reward/exchange remains transition-gated. A database-owned immutable request channel separates normal production from bounded acceptance; old requests remain acceptance permanently. Production reuses qualified counting, cost certificates, atomic dispatch, locked FX/pricing and original settlement/refund/Stop bodies. It neither spends nor resets acceptance allowance. The production switch installs false and cannot grant public consent or open rollout. Legitimate carryover/rewards/exchange are partitioned from synthetic funding; cleanup cannot sweep them. The completed Nutritionist first-use chooser fix is included unchanged and served exactly by the integration preview. No Edge redeployment is needed: deployed v11 RPC signatures remain compatible; accepted unrelated bundle/secret evidence is reused.

**Focused evidence:**44 SQL cases PASS, including four local service/mode flows, normal production rewards/exchange, missing/uncertain usage, Stop, accounting, post-cutover sessions and statement access. Five8-worker concurrency checks PASS. Exact final owner installation returns25 matching function contracts and all10flags true. Inert installation preserves25 existing table/view snapshots, nine accounting/Stop bodies and the busy-wallet index. Exact owner transition transaction passes first execution and idempotent retry with ten protected snapshots unchanged. Seven completed UI checks and234provider/75session checks were reused, not rerun. These are local synthetic results, not real-provider success.

Hosted state remains the supplied preflight:4 attempts/USD0.0016; remaining96/USD0.4984; unknown Pet hold13.05240908; recovered pools456.41943555/563.36621355; no open session; execution/admission/public rollout/images/automation off. No hold or isolated funds were released. A text-only estimate was not promoted to verified all-cost evidence. Account Deletion, cache-write accounting, images and original Auth-secret recovery remain deferred.

**Only next owner action:**run the complete Migration201 file in Furgo Dev (`oefhrnzwyocslrtpgnia`) SQL Editor and return its final `verification` object. Director UUID is prefilled. Expect `installation_pass=true`, all25contracts/all10flags true, productionfalse,carryoverrows0,rounddisabled4/USD0.0016 and preserved13.05240908hold. The read-only verifier is embedded, so no second manual action is requested. On any error/unexpected flag,stop and return it;do not replay the migration. The prepared `HOSTED_PRESERVING_TRANSITION.sql` is for separate future approval, not this action.

Remaining release blockers:hosted201 verification and separately approved preserving transfer;fresh owner-reviewed FX and valid private-session/certificate window;four real delivered service/mode cases and financial reconciliation;authoritative recovery evidence for the Pet hold;approved public consent and final client/release configuration. Normal rewards/exchange is locally verified and awaits the preserving transition. Nutritionist can qualify independently while the Pet hold stays protected.

Measured elapsed **1819 seconds** (30m 19s), 2026-12-29T01:27:59+00:00–2026-12-29T01:58:18.302757+00:00. Exact package inventory19files:18written this pass,plus the carried-forward unchanged chooser correction.

- `supabase/migrations/20261229012841_wp098_preserving_energy_text_readiness.sql`
- `js/furgo-ai-chat.js`
- `supabase/tests/wp098-production/HOSTED_PRESERVING_TRANSITION.sql`
- `supabase/tests/wp098-production/VERIFY_INSTALLATION.sql`
- `supabase/tests/wp098-production/acceptance.py`
- `supabase/tests/wp098-production/concurrency-results.json`
- `supabase/tests/wp098-production/concurrency.py`
- `supabase/tests/wp098-production/function-contracts.json`
- `supabase/tests/wp098-production/installation-preservation.json`
- `supabase/tests/wp098-production/owner-installation-local.json`
- `supabase/tests/wp098-production/results.json`
- `supabase/tests/wp098-production/source-integrity.json`
- `supabase/tests/wp098-production/transition-handoff-local.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`
- `supabase/tests/wp097r2/acceptance.json`


### WP09.8 — Migration201 hosted verification accepted

Owner supplied `installation_pass=true`,all25signatures/fingerprints matching the approved local contract file,andall10flags true. Independently reconciled every suppliedactualMD5 against the saved expected list;not merely the result booleans. Migration SHA256 remains`2cb023ce5ac24e58c787c8777fcf113a5318680ab9dc68206631cc1a6b35bf18`. Record as **HOSTED VERIFIED BY OWNER**;do not replay.

Installation remains inert:carryoverrows0,productionfalse,acceptancedisabled4/USD0.0016,remaining96/USD0.4984;unknownhold/syntheticfund/history/role/RLS/publiccontrol/statementflags true. Executionsecret is not asserted bySQL;previousacceptedfalse state is retained without a freshsecretcheck orchange. No provider request,assistant-hostedSQL,transfer or repeatedtest. All201files andprevious200hash evidence retained.

**Exactlyone next owner action:**approve the actual owner-operated preserving transfer prepared in `supabase/tests/wp098-production/HOSTED_PRESERVING_TRANSITION.sql`:200legacyEnergy at1:1 into thetworespectivePetAssistantwallets,withfreshlockedpreflightguards,immutableaudit andunchangedoriginalhistory. NoNutritionistcarryover,noCoin/Creditdebit,noholdrelease,nosyntheticallocation,noacceptancecounterreset,noAI/public/image/automationactivation. The13.05240908hold and456.41943555/563.36621355recoveredpools remain protected. This separateapproval is required by the owner's explicit “No hosted balance transfers…without owner approval” restriction;inertinstallationapproval didnot authorize this transaction. Do not execute thetransfer yet. Providerqualification,Petfinancialreconciliation,FX/privatewindow andpublicconsentreleaseprerequisites remain open;approveddeferrals preserved.


### WP09.8 preserving transition approved;single manual execution handoff

Owner explicitly approves the200legacyEnergyat1:1transfer throughhosted-verified201. Currentsoleaction is the complete `supabase/tests/wp098-production/HOSTED_PRESERVING_TRANSITION.sql` transaction in FurgoDev;actualDirectorUUIDprefilled. SHA256`cac63204e383a0454e1235e79aa740f99d0e9994d154d83300be5062635a07ad`. It revalidates exactfunctionfingerprint,current4/USD0.0016disabledallowance,unknown13.05240908hold,closedsessions/disabledcontrols,then theapprovedfunction locks andrevalidates currentlegacybalances/reservations andfinancialprerequisites before any firsttransfer. Tenrelevantpre-existingfinancial/accesssnapshots mustremainunchanged;anyfailure aborts thetransaction. Safe retry uses existingonce-onlyaudit;no duplicatecredit. Newlyaddedmanualguardscheckedonlyagainstretainedlocalhandofffixture;PASS. No acceptedtests/audits rerun.

Expected `transition_verification`:200carryovertotaltwoowners,legacy200retainedfrozen,unknownhold13.05240908/charged0/usageNULL,rounddisabled4/USD0.0016,productionfalse,all_protected_snapshots_match=true. Executionfalseevidenceretained;no secret read/change. This is approved but **not hosted-executed byCodex**;awaitownerresult beforeanysession/provideraction. No newmigration,providerdispatch,public/image/automationactivation. Realtextacceptance remainsnextpriority aftersuccessfultransition,withallapproveddeferrals retained.


### WP09.8 — preserving Energy transition hosted PASS;Nutritionist setup consolidated

Owner returns first execution `already_active=false`,200Energy/twoowners,legacy200retainedfrozen,all_protected_snapshots_match=true. UnknownPet hold remains13.05240908,charged0,usage/actualMYRNULL. Rounddisabled4/USD0.0016,remaining96/USD0.4984,productionfalse. Record **HOSTED TRANSITION VERIFIED BY OWNER**;no replay/no additionalassistant-hostedSQL. Legacy balances are frozenhistory,not additionalspendablecredit. Prior201SHAandall200previoushashevidence unchanged;no newmigration.

Read-only existingCLI digest check at2026-12-29T02:15:41.253234+00:00 confirms **FURGO_AI_EXECUTION_ENABLED=false**;no secretvalue/digest exposed orretained,zero secretchanges. ExistingloopbackNutritionistpreview remainsHTTP200with exactlocalpet-selectionsource. NoOpenAIrequest hasbeensent.

The priorFX1quote isexpired. Freshsame-source ExchangeRate-API OpenAccess quote is **4.16761USD/MYR**,observed **2026-12-29T00:02:31Z**,nextupdate **2026-12-30T00:07:41Z**,fullavailableprecision retained. PublicpayloadSHA256`637f0c11ea5d0b51de44a63af3efc56fac4f317ec3669971022fe8aeb5560b02`. This is presentedforownerapproval throughmanualexecution,not silentlyapplied. Oldrequest/holdFX1snapshotsremainimmutable.

**Exactlyone next owneraction:**run completeupdated `supabase/tests/wp097r4/HOSTED_AUTHORIZE_NUTRITIONIST_WINDOW.sql` andreturn`nutritionist_window`. DirectorUUIDprefilled. Transaction explicitlyapprovesexactnewFXquote,recordsnewversion/auditevidence,startsnew45minutesession`e1824e6b-7fef-44aa-9a9a-74b4cc434219` usingexistingconsent/ownedaccount/pet,restoresonlyprovenrecoveredfunding,andrefreshesexistingexact-ratecostcertificatesfor30minutes before enablingprivateacceptanceadmission. It **doesnotenableexecution** orpublicrollout/images/automation. Do notsendchatbefore resultreview. Repeat isidempotent;closed/expiredsessioncannotreopen/extend. Anyguarderrorrollsback.

ExpectedNutritionistEnergy563.36621355. Existingsharedsessionmechanismalso restoresPet456.41943555recoveredpool,soPetavailable556.41943555 includesprotectedlegitimatecarryover100;unknown13.05240908hold staysseparate andbusyguardpreventsPetgeneration. No newlyinventedallocation,reward,exchange orCoin/Creditchange. Lifetime4/USD0.0016 andremaining96/USD0.4984 stayunchanged. Models/reasoning/Standardexplicitnocacheprofile,prices,multipliers,buffersandUSD.0008/.008certbounds unchanged. OnlyNutritionistInstant/Thinkmessages areauthorized atthenextreviewedexecutionstage.

NewmanualSQLcomposition testedinexistingisolatedlocalfixture:initialsetupPASS,idempotentrepeatPASS,andcleanuprecoverssyntheticfundswhileleavinglegitimatePet100/unknownholdunchanged. Fixtureversion/cohort/publicationidentifiers adapted toacceptedlocaldataset;actualownerSQL retains hostedconfig2/FX1/originalcohort guards. Noaccepted44/234/75test/auditsuiterepeated. Measuredpreparation472seconds. Sevenchangedexistingfiles recordedinacceptanceJSON;noadditionalreport.

Remaining:ownerconsolidatedsetup,minimumrealNutritionistdelivery/usage/settlementcases,authoritativePetall-costreconciliation beforeitsowncases,thenapprovedpublicconsent/clientreleasecontrols. Cachewrite/images/AccountDeletion/originalAuthsecretdeferrals retained.


### WP09.8 — owner private window accepted;Nutritionist Instant handoff

Owner confirmsFX2=4.16761/sourceautomatic/observed2026-12-29T00:02:31Z;roundenabled4/USD0.0016;session`e1824e6b-7fef-44aa-9a9a-74b4cc434219`activeuntil03:03:35.350971Z;twoexactcostcertificatesuntil02:48:35.371125Z. NutEnergy563.36621355;Petavailable556.41943555withlegitimate100partitioned;unknown13.05240908preserved;productionfalse;remaining96/USD0.4984. This recordsownerperformedsetup,notassistantSQL. Noexistingtest/auditreplayed.

Reviewedwindowhasadequatetime. ExistingauthenticatedCLIworkflowchangedonlyFURGO_AI_EXECUTION_ENABLED totrue,verifiedat2026-12-29T02:21:41.824088+00:00. All10bundleSHA/JWT/statusfieldsandothersecretdigests matchacceptedbaseline;bothAIfunctionnumericalversionsnow14(provider-managedmetadata),notanewcodedeployment. NoAPIkeyorothersecretvalueexposed/changed. Localfalse-onlyexpiryguard verifiedreadybeforeenablement;requestsautomaticexecutionoffat2026-12-29T02:48:05.371125+00:00,30secondsbeforecertificatesexpire. It schedulesnohostedcron/job/providercall. Existingprivacy-safev11diagnosticsretained.

**Onlynextowneraction:**asapprovedsyntheticcustomer,open/refreshNutritionistpreview`http://127.0.0.1:18977/#ai-nutritionist`,selectapprovedownedpet,chooseInstant,sendexactlyone: “Give two brief general feeding tips for my selected pet. Do not invent missing profile details.” Returnwhethertextappearedortheerror;do notretryorsendThinkyet. Codexhasdispatched0providerrequests. Counting/generation/accountingremainunqualifieduntilbackendresultreview. Publicrollout/production/images/unrelatedautomationremainoff;privateacceptancealoneenabled.

CurrentcleanupSQLtemplateupdatedtocurrentsessiononly;oldtemplatepreservedinprivateevidence. It ispreparedforlaterinstructionafterexecutionfalse,notasecondowneractionnow. Reports/roadmap/gatesupdated;all201migrationsandapproveddeferrals untouched. Petcasesremainblockedbyprotectedhold;NutritionistThinkawaitsInstantoutcome.


### WP09.8 Nutritionist Instant — pre-provider scope rejection diagnosed

Owner screenshot showsnoassistantreply. Immediatelystoppedexecution;falseverified2026-12-29T02:26:26.218409+00:00;all10bundle/JWT/statusandothersecretdigestsunchanged,numericalAIversions15only. Targeted READONLYconnectorqueries showrequest9d539911-7c44-4d8c-97b9-6040774d4927created02:25:19.378181Z selected **Coal/af392fbe-b30a-443a-a344-2522a779afce**,whileactivesessionauthorizes **小白/7c496927-3618-499d-8bc3-36523a23766d**. RequestsessionbindingNULL,countattemptNULL,executionNULL,permitNULL. This is anintentionalpre-countscopeguarddenial;no providerrequestorusage-validationfailure,newEnergyreservation orcharge occurred. Lifetime4/USD0.0016,remaining96/USD0.4984 unchanged. No providerlogs/retriedAPIgeneration needed.

The screenshot663Energy includesnormal100daily_reward/daily_free_energy credited02:24:25.795808Z. Read-onlycurrentwalletsPet556.41943555/Nut663.36621355,Coin1. Nut100reward is **legitimate**,not synthetic;eventualcleanupmustpreserveit justlikePet100carryover. Existing201partitionhelper supportsboth;unknownPet13.05240908/stateunknown/usageNULL/charged0 unchanged.

Confirmedfront-endreadinessdefect:petchooser attachedonlytolatestassistantmessage,sooncefirstfailedsendleavesuser-onlyhistorytheexistingchooserdisappears. Minimalcorrectionuseslastvisiblemessageonlywhennoassistant exists;reusesexistingDiscussanotherpet/ownershipRPC,doesnotclearhistoryorrelaxadmission. FourfocusedofflinechecksPASS(chooserexists,userselectionconfirms1time/0sends,historypreserved,deniedgenerationremainsdisabled);priorsevenchecksreused,no broadQA. Livepreviewreloaded,selectedInstant,thenusednormalUItochoose小白. VisibleconfirmationandreadonlyDBagree conversationa7d6b06d-75f5-46c1-bb14-76dd5d392931 confirmedPet7c496927-3618-499d-8bc3-36523a23766d. NoSendclicked.

Re-enablingtheexecutionflagwas **rejectedbyautomaticapprovalreview**:originalone-messageauthorizationwasnotconsideredclearapprovalforafreshsendafterunexpectedresult. The rejectedcommanddidnotrun;no bypass orindirectretry. Pendingsoleownerquestionrequestsexplicitapprovaltore-enablecurrentprivatewindowandonefreshNutritionistInstantmessageusing小白. Executionremainsfalse;certificatecutoff02:48:35.371125Zandlocaloffguard02:48:05.371125Z unchanged. Ifapprovalarrivestoolate,useexistingguardedwindowworkflow;neverextendclosed/expiredauthorization silently. No ownercleanupSQLorsecondactionrequestedwhileapprovalpending.

Exact10-fileinventoryinacceptanceJSON;noSQLschema/Edge/providerchange,newmigration,financialreconciliation,Git/publicactivation. Measured 609seconds **sinceverifiedstop**,not representedastotalpre-stopelapsed. ProviderqualificationandPetall-costrecoveryremainopen;allapproveddeferrals retained.


### WP09.8 fresh Instant attempt explicitly approved

Owner answered“Approve one fresh Instant attempt with 小白”. The priorautomaticreviewblockisresolved bythisspecificapproval,notbypassed. Sameprivatewindow/session/certificateexpiryandfinancialallowance;noextension/newSQL ornewfunds. Executiontrueverified2026-12-29T02:38:07.675296+00:00;all10bundles/JWT/statusandothersecretdigests unchanged,numericalAIversions16metadataonly. Priortrue/falsecontrolevidencearchivedprivatelybeforecurrent snapshots,notlost. Localfalse-onlyoffguard remainsrunningfor02:48:05.371125UTC.

Approved小白profile andInstantalreadyselectedthroughnormalUIandreadonlyDBconfirmed;owner'snextsoleactionisoneSendwiththeapprovedgeneralfeedingprompt. Codexwillpreparethemessage butwillnotclickSend. No previouscount/generationattemptforblockedCoalrequest;4/USD0.0016 remainslastverified,0newprovidercallsbyCodex. No furtherowneraction/cleanupSQLrequestedbeforeoutcomereview. Offlinefixtureserverstopped;original18977previewpreserved. All201migrations andfinancialdeferrals unchanged.


### WP09.8 Nutritionist Instant real case — BLOCKED;exactdiagnosticretained

Ownerreporteduncertainresponse. Executiondisabledimmediately;currentfalseverified2026-12-29T02:48:14.376263+00:00;all10bundles/JWT/status/othersecretdigestsunchanged,numericalAIversions18metadataonly. No newpaidrequest/retrybyCodex. Targetedread-onlyrequest/financial/runtimequeries only;no acceptedtest/auditreplay.

Request`e0c8f730-70c9-4939-8a29-e0ec2da489e3`,created02:45:25.013665Z,approved小白/Instant/config2/pricing1/FX2. Realcounting**360tokens**passed;generationpermitclaimedonce. V11sanitizeddiagnostic at02:45:30.393Z identifies **`tool_image_cache_unknown`**,providerrequest`req_85d01c587b604da5868323bf77a69d42`,HTTP200/response.completed,Luna/none/default,explicit30m,terminal360input/44output/404total,cached0/cachewrite0,outputbound400. Presentimageinput/output/total+breakdownandwebrequestcountersarezero,unknownkeycounts0,butimagecached_tokens/cached_tokens_detailsareomitted. Existingcontracttreatsomittedimagecacheusageasunknown;validationrejectedbeforeacceptedcapture/textdelivery. Exactresponsebody/textnotretainedandnotlogged. This is newly request-linked diagnostic proof,not the previousunprovenrawfailure.

**Financialstatus:**Nutreserved15.49100637,charged0,usage/actualMYR/actualUSDNULL,available647.87520718. Text-onlysubtotalUSD0.000058/MYR0.00024172138is **not verifiedall-cost** andwasnotusedforsettlement. Petunknown13.05240908andavailable556.41943555unchanged. LegitimatePet100carryover/Nut100normalreward/Coin1protected. Lastreadonlyfunding-stateproofshowsrecoverableunusedsyntheticPet456.41943555/Nut547.87520718;bothallocationsconservewiththeirholds. No holdrelease,fabricatedusage,duplicatefunding orcustomercharge.

Lifetime**6attempts/USD0.0024authorized**,remaining**94/USD0.4976**,includingthisonefreecount+onegeneration. Exposureisnotrecycled. No ThinkorPetnewcase. All201migrationhashesandapproveddeferralsretained. Normalpublicrollout/images/hostedautomation/productionremainoff.

**Only next owner action:**runcompleteexisting `supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql` inFurgoDevandreturn`cleanup`. ActualDirectorUUIDandcurrentsessione1824e6b-7fef-44aa-9a9a-74b4cc434219prefilled. Expectedclosedtrue/admission_enabledfalse/pending_financial_reconciliationtrue;recoveronlyunusedsyntheticbalances,leaving100legitimateEnergyineachwalletandbothunknownholds13.05240908/15.49100637,countersandhistoryuntouched. No generationretryorStop/refundinstruction.

Remainingmandatoryblocker:qualifydocumentedprovidersemanticsforomittedimagecachemetadatabeforeanyparserrelaxationorverifiedall-costrecovery. No provider-code/Edge/SQLchangeattemptedhere. Exactsixexistingreport/evidencefilesupdated;metadataevidenceprotectedoutsideGit. Measured364secondsfrom02:46:17UTC.


### WP09.8 cleanup hostedverified;explicit-no-tools candidate LOCALCONDITIONALPASS

Ownercleanupclosedcurrentsession/admissionfalse/pendingfinancialtrue. Targetedreadonlypostflight independentlyconfirms **100legitimateEnergyineachwallet,Coin1**,unknownholds **Pet13.05240908/Nut15.49100637**,charged0/usageNULL/actualMYRNULL. RecoveredunusedsyntheticpoolsPet456.41943555/Nut547.87520718conserveoriginalallocationswithholds. Lifetime6/USD0.0024,remaining94/USD0.4976 unchanged. Executionlastverifiedfalse;no subsequentcontrolchange. No cleanupreplay.

Recheckedonly exact[Responsesusagecontract](https://developers.openai.com/api/reference/python/resources/responses/methods/create.md):omittedimagecachecountsareunknown;toolaggregatescanexcludeincompletecalls,sozeroaggregatesalonecannotjustifypricingzero. [Countingreference](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count) supports `tools`and`tool_choice`. [Toolchoiceguide](https://developers.openai.com/api/docs/guides/function-calling.md) documents explicitnone.

Preparedlocalcandidate `furgo-text-standard-no-cache-no-tools-v2`:bothimmutablecount/generationrequestsset `tools:[]`and`tool_choice:"none"`;returnedresponsemustconfirmbothandcontainonlymessage/reasoningitems. Onlyunderthisprovedinactive-toolprofilecanomittedtoolcachemetadata be treatedas **inapplicable**,notconvertedto0. Every suppliedtoolcounterstillmustbeknownzero;unknown/malformed/nonzerofieldsoravailabletools/tooloutputsreject. Baseusageexactcount/outputlimits,zero-cache-read/write,Standard/default,explicit30m/no-breakpoint,models/reasoning/prices/FX/multipliers/Energyformulas remainunchanged. Newprofileidentitypreventsclaimingoldv1qualification;oldholdscannotbeclassifiedbynewprofile. Addedonlyboundeddiagnosticenum/count,no privatecontent. This reasoningis a **conditionalprospectivecontract**,notactualproviderbillingproof. Actualresponseecho/modelaccountsupportremainunverifiedwithoutlaterauthorisedtesting.

**74/74focusedmocksPASS**acrossbothservices/modes:inactivecacheomitted/null/zero,matchedcount/generationinputs,profile/output/counter/cache/usage/boundrejection,bufferednodisclosure/settlementonfailure,privacy,andmockEnergyreconciliation. NutInstantmock360/44atFX4.16761reserved15.49100637/charged3.62582070/refunded11.86518567is **syntheticnewprofileevidence only**,notsettlementofoldrequest. Historical234/SQL/securityevidence reusedwhereunaffected;no broadQA repeated. CandidateSHA256`901e9ced3a71896fd4c7bab018bd10be04fb0eb505b4d239afe86521784598c0`;all201migrationspreserved,noadditionalSQL/migrationrequired.

**Onlynextownerapproval:**deploythisreviewedpatchtoonlypet-assistant-chatandai-nutritionist-chatwith executiondisabled,preserving8otherbundles/JWT/secretconfiguration. No liveproviderrequest,SQLexecution,holdreleaseorfundingincluded. Patchnotdeployed. Historicalrequest-linkedbilling/fullcostproofandvalid auditedrecovery remainmandatorybeforeeitherbusywalletcanresume;do notliftguards,useanotheraccountor fabricateusage. A laterapprovedwindowmustnewlycertifyv2;theoldsessionisclosedandcannotreopen. Publicconsent/clientreleaseandallpreviousdeferralsremainopen.

Localcandidateworkelapsed **455seconds** (7m35s),from2026-12-29T05:38:01.079877+00:00to2026-12-29T05:45:35.920345+00:00;precedingcleanup/contractinspectionnotincludedinthisinterval. Exactninechangedfiles:

- `supabase/functions/_shared/furgo-ai-provider.ts`
- `supabase/tests/wp098-provider/no-tools-profile.test.mjs`
- `supabase/tests/wp098-provider/results.tap`
- `supabase/tests/wp097r2/acceptance.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/wp096a/TARGET_CONFIRMATION.json`


## WP09.8 — Approved no-tools patch deployed; recovery evidence remains required

Both functions deployed individually to Furgo Dev/oefhrnzwyocslrtpgnia using pinned authenticated CLI3.5.0: **pet-assistant-chat v19**, bundle SHA256 `78f1bf62655315b64863d7c828f51aafd0f503b637e2ee04fcaec08f4a957213`; **ai-nutritionist-chat v19**, `0c81f715ac25c7da0957941b04a34119192742ebf5b622c1a87f94b95ae5a1b5`. Both ACTIVE/JWTtrue. Retrieved12-file packages match approved source. Other8 bundle hashes/JWT/status and all existing secret digests unchanged. Executionfalse digest verified. Four minimal gateway probes PASS:401 unauthenticated and503 disabled for each function. Existing74 focused tests reused, zero reruns. All201 migration hashes unchanged across deployment. No SQL mutation, new migration, secret change, paid provider call, Git operation or activation.

Read-only financial postflight: admissionfalse/productionfalse;6 attempts/USD.0024 authorized,94/USD.4976 remaining; wallets100 each. Pet13.05240908 and Nutritionist15.49100637 remain unknown/usageNULL/actualcostNULL/charged0. No refunds or fabricated usage. Existing images/public rollout/automation disablement and all deferrals retained.

Current OpenAI Furgo AI dashboard Dec23–29 shows2 Luna generations753input/120output, resolving the old Pet aggregate output mismatch, but omitting the Nutritionist360/44 call. Displayed total USD.00014 and rounded input/output/cache line items are not request-linked all-cost evidence. Responses logs have no retained entries. CSV export attempt timed out; no export accepted as proof. New no-tools profile cannot retroactively supply old missing image-cache counters. Neither text subtotal is promoted to actual all-cost.

Existing audited capture_response(emptytext,verifiedusage,failed) and settle_execution support failed-delivery recovery after reliable specific-execution/full-cost evidence; neither can be invoked safely from estimates. **One next owner action:** obtain OpenAI request-specific complete billed usage/cost confirmation for `req_570ae6f45cad449aa18ace7da9cf5340` and `req_85d01c587b604da5868323bf77a69d42`, including hosted-tool and cache/write charges. Only sanitized billing evidence; no prompts/text/credentials. No owner SQL until evidence supports it. Then guarded audited recovery -> fresh reusable private session/certificates for v2 -> four owner-sent real cases -> disable/close/release review. No restart migration needed.

Existing documentation/evidence changed this deployment package only: `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Approved runtime/test patch retained unchanged; no additional development. Private evidence `/Users/CKdesign/Furgo_Backup/WP098-NoTools-20261229T055347Z`. Measured elapsed **847 seconds** from05:50:03UTC to2026-12-29T06:04:10.450043+00:00 (includes provider-dashboard investigation and export timeout). Deployment PASS; historical recovery and four real deliveries remain BLOCKED, not passed.


## WP09.8 — Owner absorbs failed test costs: supported recovery ready

Owner explicitly designates this account synthetic and accepts failed-delivery provider costs. This **supersedes waiting for OpenAI Support as a prerequisite to customer Energy recovery/new tests**;provider billing reconciliation remains pending,not passed. Existing hosted `furgo_ai_capture_usage(uuid,NULL,'failed')` and `furgo_ai_settle_execution(uuid)` already support zero customer charge/full refund with **usageNULL and actualMYRNULL**. Acceptance trigger leaves actualUSDNULL and never recycles reserved exposure. No release_stale, fakeusage,zero-cost claim,financial-rule change or migration needed.

Prepared guarded owner-only full transaction: `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`, SHA256 `2f1608aab9371ae145519798b82ca3d393813f8dd17a1470d9012265c38e4cba`. Director UUID prefilled. Fixed two historical requests only;requires closed sessions/admissionfalse/productionfalse/publicrolloutsdisabled,6/.0024 lifetime,undeliveredunknownholds and original claimed permits. Append immutable owner-decision audit before existing capture/settlement RPCs. Repeated execution verifies existing proofs and performs no duplicate credits/audits. Postchecks protect legitimate wallets,Coin,reward/exchange ledger,counters and synthetic conservation. Expected refunds **Pet13.05240908/Nut15.49100637**;wallet totals **113.05240908/115.49100637**,of which100each is unchanged legitimate Energy. Provider actuals remainNULL/unverified_pending_reconciliation. Isolated refunds are not new funding.

**6focusedlocalchecksPASS**,using synthetic Unix-socket-only temporary PostgreSQL and exact existing settlement/reconciliation/funding function bodies:both refunds/NULL costs/conservation,idempotent rerun,concurrent reruns,nonDirector denial in synthetic auth fixture,changedcounter rollback,conflictinghold rollback. No repeated prior suites;v19/74test evidence reused. Retained QA untouched;temporary server stopped. Results:`supabase/tests/wp098-provider/failed-test-recovery-results.json`. Hostedreadonlypreflight confirms guards;**no hosted recovery or new paid call executed**. All201 migration hashes still match deployment baseline;no runtimecode/Git changes.

**ONE next owner action:**run the complete SQL file in Furgo Dev/oefhrnzwyocslrtpgnia and return `failed_test_recovery`;execution remainsfalse,do notsendchatyet. Expectedbothsettled/failed/charged0,allactualsNULL,rounddisabled6/.0024,remaining94/USD.4976. After accepted result,the reusable session mechanism can resume four real v19 service/mode cases without another migration. Publicrollout,images,automation and all existing featuredeferrals retained. Four actual visible deliveries and verified liveEnergy settlement remain outstanding;not markedpassed.

This turn's exact8changedfiles: `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`, `supabase/tests/wp098-provider/failed-test-recovery-results.json`, `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Measured **438seconds** from06:30:49UTCto2026-12-29T06:38:07.295778+00:00;initialreads beforefirstclockexcluded.


WP09.8 recovery handoff correction (2026-12-29T07:01:02.376838+00:00): the initial owner execution failed before mutations because rollout is on `config_versions`, not `services`. Hosted read-only proof: zero recovery audits;both original holds unchanged;round6/USD.0024 disabled. Updated existing SQL joins services to its active config and requires both disabled;missing/stale configurations fail closed. Six focused read-only guard cases PASS. Prior synthetic fixture mistakenly included services.rollout;this limitation is recorded explicitly;unchanged financial/idempotence checks reused. Leading ROLLBACK clears any aborted editor transaction. Updated SQL SHA256 `0d26a748f1c0704f21524aac0497e16f511263692590ec7301f724878183951d`. No migration/runtime/provider/financial mutation. Only next owner action: replace editor contents with the complete updated `supabase/tests/wp098-provider/HOSTED_FAILED_TEST_RECOVERY.sql`,run in Furgo Dev,and return `failed_test_recovery`;Director prefilled/execution staysfalse. Recovery remains pending until result,not passed.


WP09.8 owner result accepted (2026-12-29T07:09:36.925382+00:00): **both failed test deliveries recovered** through existing audited NULL-usage settlement. Pet13.05240908 and Nutritionist15.49100637 fully refunded;charged0;usage/actualMYR/permitactualUSD remainNULL/unverifiedpending. Wallet113.05240908/115.49100637 includes unchanged legitimate100each plus isolated refunds. Held0;auditedrecoveredpools456.41943555/547.87520718. Lifetime6/USD.0024,remaining94/USD.4976,admissionfalse/productionfalse preserved. Historicalcostreconciliationremainsopen,butdoesnotblocknewowner-fundedtesting.

Updated existing `supabase/tests/wp097r4/HOSTED_START_SESSION.sql` for a fresh reusable session `b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1` (45min),bothservices/bothmodes,v19 explicitno-tools v2,existing FX2unchanged and conservativecertificatesUSD.0008/.008(30min). Existing startprocedure restoresonlyauditedpools;expectedwallet569.47184463/663.36621355,legitimate100each protected. No duplicateallocation/counterreset/closed-sessionreopening. Authorizationauditedwitholdcertificates;unchangedrates/bounds,conditionalnewprofilequalification,notpreviouslivePASS. Executionmustremainfalse;no providercall. SHA256 `cf10d4e24a5be8ac6be3bf8e288fc72de575b1e61651f79d051605ee246165ef`;complete60lines/dollarblockpair/terminalCOMMIT verified. Existing74/v19/sessionfinancialtestsreused;no repeatedQA or newmigration. All201 migrations untouched.

**ONE nextowneraction:**run complete updatedsessionSQLinnewFurgoDevqueryandreturn`four_case_window`;do notsendchatyet. Fouractualservice/modecasesremainpending. Existingpublicrollout/images/automationandfeaturedeferralsretained. Thisturnchangedonlyexisting sessionSQL,WP096Areport,roadmap,gateMD/JSON,TARGET_CONFIRMATIONandwp097r2acceptanceJSON. Measured188secondsfromfirstclock07:06:28UTC;initialreads excluded.


WP09.8 private v19 window accepted(2026-12-29T07:19:47.212972+00:00):ownerSQLresult matches session/account/pet/funding/caps;30min certificatesvaliduntil07:42:43UTC andsession07:57:43UTC. Targetedread-onlypreflight verifies activewindow/consent/modes/publicdisablement. Enabledonly`FURGO_AI_EXECUTION_ENABLED=true`viaexistingCLI3.5.0 workflow;all10bundlehashes/JWT/status andallothersecretdigestsunchanged. Provider-managedAIversionsnow20,sameapprovedv19code. Timerturnsexecutionoff07:41UTC;noSQLautomation. Originalround6/USD.0024,remaining94/USD.4976 unchanged;no newproviderdispatchbyassistant.

Loopbackpreviewrestarted18977;HTTP200exactindex/chat integration source. NormalUIconfirmedconsent,selectedInstant,selectedowned小白andtypedapprovedsynthetic95-characterfeedingprompt;Sendenabledbutnotclicked. No newbug/codechange:initialdisabledpet/sendcontrolsneededexplicitmodelselection(defaultnotset). Readinessbackendallowed/consenttrue,botholdrequeststatesfailed,activeexecutions0.

**Onlynextowneraction:**clickSendonceinpreparedNutritionistInstantpreviewandreporttext/error;no retry/Thinkyet. Fourreallivecasesremainpendinguntilactualdelivery/usage/Energyreconciliation. Publicproduction/rollouts/images/automationremainoff. Existingdeferralsand201migrationsunchanged. Existing6report/gate/evidencefilesupdated,no newplanningreport;privatecontrolrecordsoutsideGit. Measured405secondsfrom07:13:02UTC.


WP09.8 **Nutritionist Instant actual PASS** (2026-12-29T07:23:25.952042+00:00):request`1ddd6af8-820b-4eef-8093-03144cb5aa3d`,approved小白,owner-visibleusabletextplusonepersistedassistantmessage. Officialcount387;executioninputbound387=terminalinput387,cached0/output36;onecount+onegeneration,no retry. Accepteddeployedv19terminalparserenforcesLuna/none,Standard/default,explicit30m,no-breakpoints,notools/inactiveproof,validzero-cachewrite/profile/limits. No rawproviderbody/privatecontentexport. Lockedconfig2/pricing1/FX2=4.16761;Nutritionistmultiplier1.50/Energy10000/buffer1.05. RecordedactualusagecostUSD**.0000567**/MYR**.000236303487**,notindependentinvoicereconciliation. Reserved**15.66823399**,charged**3.54455231**,refunded**12.12368168**,wallet**659.82166124**;fixed-pointarithmeticmatchesDB. Requestcompleted/executionsettled/completed/oneclaimedpermit. Lifetime**8/USD.0032**,remaining**92/USD.4968**. HistoricalfailedcostsremainNULLpending;customerrefundsunchanged.

NormalUIselected**Think**,samepetandconversation;prepared132-character generalsyntheticfood-transitionprompt;Sendenabledbutnotclicked. **Onlynextowneraction:**clickSendonceandreturntext/error;no retries/othercasesyet. NutritionistThinkandbothPetmodesnotyetpassed. Privateexecutionstillenabledwithinexistingwindow;publicproduction/rollouts/images/automationoff;expiryguard07:41UTC. No newSQLmutation,paidcallbyassistant,development,migration,Gitoperation or repeatedsuite.201migrationfilesuntouched. Existing6reports/evidencefilesupdated. Measured141secondsfrom07:21:04UTC.


WP09.8 **Nutritionist Think actual PASS** (2026-12-29T07:30:08.411190+00:00),request`b12926f9-29eb-4f20-a101-bcc6a67e4bbb`. Owner-visibleusabletext;DBoneassistantmessageforapproved小白;ShihTzu/femalereferencesmatchtargetedsyntheticprofile. Terra/low,config2/pricing1/FX2(4.16761). Officialcount**467**=reservedinputbound=terminalinput;cached0/output**76**(limit800);onecount+onegeneration,no retries. Passingv19terminalguardsexactmodel/reasoning,Standard/default,explicit30m,no-breakpoints/no-tools/cacheandcostmetadata;no rawbodyretained. Recordedusagecost**USD.000847/MYR.00352996567**,notindependentinvoicereconciliation. Reserved**293.21324346**,charged**52.94948505**,refunded**240.26375841**,wallet**606.87217619**;decimalreconciliationPASS. BothNutritionistmodesnowPASS;Petbothmodespending. Lifetime**10/USD.0112**,remaining**90/USD.4888**. HistoricalfailedcostsremainNULLpending/customerzero.

NormalUIselectedHomePet小白,openedPetAssistantandselectedInstant. Dismissedfirst-useFreeEnergyclaimdialogwithoutclaim/newfunding. Prepared129-character generalsyntheticenrichmentprompt;Sendenabled/notclicked. **Onlynextowneraction:**onePetAssistantInstantSendandreturnresult;no retry/Thinkyet. Preview`http://127.0.0.1:18977/#pet-assistant`. Privateexecutionwindowretained,automaticoffguardconfirmedrunning07:41UTC;publicrollout/images/automationoff. No newmigration/runtimecode/SQLmutation/providerdispatchbyassistant/Gitoperation or repeatedsuite;all201migrationsuntouched. Existing6evidencereportfilesupdated. Measured152secondsfrom07:27:36UTC.


WP09.8 **PetAssistant Instant actual PASS** (2026-12-29T07:33:16.884991+00:00),request`89430049-9420-4dca-87b7-7fa10739db71`. Ownerconfirmeddisplay;normalpreviewusabletwoindoorenrichmentgameswithShihTzureference;DBoneassistantmessageforapproved小白. Luna/none,config2/pricing1/FX2=4.16761,Petmultiplier1.25. Count**425**=inputbound=terminalinput;cached0/output**50**(max400);onecount+onegeneration/no retry. Successfulv19terminalvalidationprofileprotectionsreused. Recordedcost**USD.0000675/MYR.000281313675**,notindependentinvoicereconciliation. Reserved**13.26472121**,charged**3.51642094**,refunded**9.74830027**,wallet**565.95542369**;decimalreconciliationPASS. Lifetime**12/USD.012**,remaining**88/USD.488**. HistoricalfailedcostsremainNULLpending/customerzero.

ThreeactualcasesPASS;**PetAssistantThinkonlyremaining**. NormalUIselectedThinkfor小白andprepared146-character generalsyntheticroutineprompt;Sendenabled/notclicked. **Oneowneraction:**clickSendonceandreportresponse/error;no retry. Existingprivateexecutionwindow/certificate07:42:43UTC andautomaticoff07:41UTC retained;publicrollout/images/automationoff. No SQLmutation/newmigration/development/providerdispatchbyassistant/Gitoperation/repeatedsuite;201migrationsuntouched. Existing6reports/evidencefilesupdated. Measured90secondsfrom07:31:46UTC.


## WP09.8 — Four real text cases PASS; execution OFF; audited cleanup prepared

FinalPetAssistantThinkrequest`e67ff4f9-01d3-4594-80f6-3c4e026f9a2f`:ownerconfirmsusabletext;DBoneassistantmessagefor小白;requestcompleted/executionsettled/completed. Terra/low;count517=inputbound=terminalinput,cached0/output48,max800;config2/pricing1/FX2=4.16761/multiplier1.25. Exactfixed-pointcost/reservation/settlementreconciled.

| Actual case | Input / output | Recorded USD / MYR | Energy reserved | Charged | Refunded |
|---|---:|---:|---:|---:|---:|
| Nutritionist Instant | 387 / 36 | .0000567 / .000236303487 | 15.66823399 | 3.54455231 | 12.12368168 |
| Nutritionist Think | 467 / 76 | .000847 / .00352996567 | 293.21324346 | 52.94948505 | 240.26375841 |
| Pet Assistant Instant | 425 / 50 | .0000675 / .000281313675 | 13.26472121 | 3.51642094 | 9.74830027 |
| Pet Assistant Think | 517 / 48 | .000757 / .00315488077 | 247.07936361 | 39.43600963 | 207.64335398 |

All4owner-deliveredresponsesandcorrectpetbindings,4qualifiedcountrecords/4claimedgenerationpermits/4assistantmessages,exactinputbindingandzerocachedtokens. Successfulunchangedv19terminalparserenforcesStandard/default,explicit30m/no-breakpoints,emptytools/tool_choice none,approvedreasoning/models,no unexpectedcache/toolcostmetadata;no rawresponsebodyorprivatepromptlogs. Priorconcurrency/security/Stop/financialevidencereused;noextra paidtests. Thesearevalidatedusageatlockedrates,**not independentinvoiceverification**. HistoricaltwofailedcostsremainNULL/pending/Furgoabsorbed/customerzero.

Totals**4count+4generation=8newattempts;1796input/210output;USD.0017282/MYR.007202463602;Energyreserved569.22556227/charged99.44646793/refunded469.77909434**. Lifetime**14attempts/USD.02authorized**,remaining**86/USD.48**;neverreset/recycled. Activeholds0. Originalcohortfingerprintunchanged`99b101ad972271dc5458b108292ce42c`;publicproduction/rollouts/images/automationdisabled.

ExecutionfalseverifiedbysecretdigestafterCLIoff;all10bundlehashes/JWT/statuspreserved;allsecretdigestsreturnedtoprewindownames/digests. AIfunctionsnumericallyv21,sameapprovedv19bundles;expiryfalseguardmayfurtherincrementmetadatawithoutcodechange. All201migrationhashesmatchdeploymentbaseline. No extraSQLmutation/development/migration/Gitoperation/providerdispatchbyassistant.

Finalauditedcleanup **prepared,notexecuted** in existing`supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`;Director/currentnonceprefilled,SHA256`3716db0729bda20984dcec7621e6aafe0ff4ddbdf42fa0b6dc1bbb7d4600099d`. ExistingcloseRPCwilldisableadmission,permanentlyclosesessionandrecoveronly**Pet426.51941406/Nut506.87217619**unusedsyntheticfunds. Legitimatewalletsremain**100each**,Coin1/history/pools/charges/counterspreserved. Expected`final_cleanup_verification`:closedtrue/admissionfalse/heldfalse,historicalprovidercostspending2,round14/.02. **Onlynextowneraction:**runfullupdatedcleanupSQLinFurgoDevandreturnthatresult. Executionalreadyoff;admissionremainsenableduntilownerclosure.

Shortestremainingreleasepath:verifyauditedcleanup/disabledadmission -> approvedpublicprivacy/AIconsentandnormalcustomerreward/exchangehostedreadiness,usingacceptedprior evidence -> reviewedfrontend/releasepreflightandseparateowneractivationapproval. No remainingconfirmedtextresponsecompatibilitydefectfromthese4cases. Stage2cachewrites,Stage3images,AccountDeletionandoriginalAuthsecretdeferralsretained,notpassed. Finalturnexact7changedfiles:`supabase/tests/wp097r4/HOSTED_CLOSE_SESSION.sql`, `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Measured278secondsfrom07:34:50UTC;ownerwindowstarted07:12:43UTC,firstsend07:20:35UTC.


## WP09.8 final disposition — real text acceptance and audited cleanup PASS

Owner`final_cleanup_verification`acceptedat**07:41:52UTC29Dec2026**:session`b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1`permanentlyclosed;admissionfalse;executionfalse(separatelyverifiedoffpluscompletedexpiryguard);no pendingfinancialholds. Publicproduction/rollouts,imagesandautomationdisabled. Originalcohortfingerprintunchanged`99b101ad972271dc5458b108292ce42c`. Legitimatewallets**Pet100/Nut100**preserved. Syntheticavailable/held0;auditedrecoveredpools**Pet426.51941406/Nut506.87217619**,charges**42.95243057/56.49403736**. Exactrootallocation=charges+recovered foreachservice;no duplicates/counterreset/historyloss. Lifetime**14attempts/USD.02authorized**,remaining**86/USD.48**. Historicalfailedprovideractualsremain**2pending**,Furgoabsorbed/customerzero,notfullyreconciledandnotfabricated.

Allfouractualowner-visibletextcasesPASSwithcorrectpetbinding,officialcountmatchingterminalinput,acceptedprofilevalidationandlockedFX/pricing/Energysettlement. Newround**4count+4generation=8attempts**,input**1796**/output**210**;recordedvalidatedusagecost**USD.0017282/MYR.007202463602**. Energyreserved**569.22556227**,charged**99.44646793**,refunded**469.77909434**. Theseareproviderterminalusageatlockedrates,notindependentinvoiceverification. No extraliveStop/concurrencycalls;acceptedmock/security/concurrencyevidenceandactualhistoricaluncertainty/recovery reused. No remainingconfirmedtextresponsecompatibilitydefectfromthese4cases.

**No further owner cleanup action required. STOPforownerreview.** Shortestremainingreleasepreparation:approvedpublicAIprivacy/consent;completeonlyoutstandingnormalcustomerreward/Coin-Energyexchangehostedreadinessusingexistingacceptedtests/evidence;reviewfrontend/productionconfigurationandobtainseparateactivationapproval. No publicactivationhere. Stage2cache-writeaccounting,Stage3images,AccountDeletion/balance-retentionandoriginalAuth-secret-recoverydeferralsretained. All201migrationhashespreviouslyverifiedandunchanged;all10bundles/JWT/allothersecretdigestspreservedacrossexecutiontoggles;numericversionsmayincrementwithoutcodechange. OriginalMain/AIworkspaces,retainedQAandbackupartifactsnotmodified. No Gitoperations.

Measuredcontrolled-acceptancewalltime**1730seconds(28m50s)**from07:13:02UTCfirstwindowreviewto07:41:52UTCownercleanupreceipt,includingownerinteractions;notCPU/Codex-only. Earliermigration/recovery/patchworkexcludedandseparatelyrecorded. Finalizationtimestamp2026-12-29T07:43:01.472055+00:00. Exact6existingfilesupdatedthisfinalization:`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp096a/TARGET_CONFIRMATION.json`, `supabase/tests/wp097r2/acceptance.json`. Acrossliveacceptancepreparationalsoonlyexisting`supabase/tests/wp097r4/HOSTED_START_SESSION.sql`and`HOSTED_CLOSE_SESSION.sql`wereupdated;no newmigration/runtimechange/duplicateplanningreport.


## WP09.10 — final Stage 1 text release preparation (2026-12-29T11:22:43.297683+00:00)

**CONDITIONAL READY for release packaging; public activation BLOCKED by the specific operations below.** No new product defect, additional migration or repeat provider test is established. UI-02 owner visual PASS and the four real service/mode PASS cases remain accepted. This section supersedes earlier remaining-work descriptions where those still describe the already completed acceptance, recovery or Energy transition as outstanding; their evidence and approved deferrals are retained.

### Normal-customer Energy disposition

| Requirement | Reused evidence and actual result |
| --- | --- |
| First free claim, both wallets | WP02 financial acceptance records first claims for each service; first claim is the same daily reward, not an extra 100. WP09.8 production checks cover an ordinary non-test customer after carryover. |
| Daily reward and interval enforcement | WP08.2B accepted effective-day/MYT-midnight and 1–7-calendar-day controls; `tests/wp082b/interval-concurrency.json` proves one credit from two racing claims and a locked 3-day next date surviving a later interval reduction. `additional.sql` preserves the old cycle boundary. No rerun. |
| Coin conversion/independent accurate balances | WP02 replay/conflict/concurrent Coin debit evidence; WP09.4R `financial-consent.sql` preserves Credit and the other wallet; WP09.8 production 44 assertions include ordinary customer rewards/conversion, synthetic-vs-legitimate partition and carryover statements. 1 whole Coin →100 Energy for selected service, once only. |
| Consent, pet, registration | Server financial access requires registration, current service access, current per-service consent and completed preserving transition. Owned Pet Profile is enforced at generation admission/final dispatch; rewards/conversion do not invent a separate pet prerequisite. No new generation/reservation/charge for a no-pet request. Consent withdrawal blocks new consent-dependent financial use without deleting balances. |
| Director reward configuration | Existing amount/enabled/calendar-interval versions and nine-tab controls accepted WP08.2A/B; role matrix, optimistic version conflicts and immutable audit reused. Current hosted rewards:100 each, enabled, interval1, midnight MYT. Future settings do not retroactively rewrite earned claim boundaries. |

**Outstanding focused check completed:**11 hosted reward/configuration/access/consent function fingerprints match the previously accepted catalog records (see `wp0910/RELEASE_INVENTORY.json`). This is code-contract/configuration verification, not a new hosted claim or Coin conversion. The retained local QA Docker daemon was unavailable for an optional direct fingerprint read; it was not started and no environment was changed. Saved accepted fingerprints supplied the comparison instead. No financial fixture or suite was rerun, no customer's funds were used and no public consent was fabricated. Normal-customer Energy is implementation-ready; real public entry stays gated by approved consent/rollout publication.

Preserving transition is already hosted accepted:200 legitimate legacy Energy across2 owners credited1:1 to their Pet Assistant wallets; original legacy records retained frozen. No repeat transfer. Latest hosted read confirms transition audit200/2, acceptance14 attempts/USD.02, disabled admission/production and no open sessions. Owner cleanup balances100 per service, no financial holds, original cohort and synthetic pool reconciliation remain accepted. Historical2 unknown provider actual costs remain pending/Furgo absorbed/customer charge0; these are not a new launch blocker.

### Public wording prepared, unpublished

Exact English/Bahasa Melayu AI Settings disclosure and replacement/addition text for Privacy1.1/Terms1.1 are in **`wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md`**. It covers permitted pet context, OpenAI/overseas processing, history/clear/withdrawal, financial/audit retention, request handling, separate wallets, reservations/settlement/refunds/uncertainty and veterinary limitations. It excludes images and does not promise full account deletion, automatic chat expiry, automatic retries or ZDR. Existing company support contacts are retained. Versions/dates/publication settings have not changed.

The existing legal registry, Director drafts and explicit per-service consent can publish approved text without a new migration. Retain legal1.0; stage1.1 with both languages and synchronize registration policy settings only at approved publication. Do not use synthetic consent as public consent, grant consent for customers or bypass the owner-approved text guard. The exact bilingual text and support request-handling responsibility require owner approval before publication. Verify the project's optional training-data-sharing controls are off before adopting the corresponding commitment. Full account-deletion balance/retention work remains deferred; handling applicable individual privacy requests is not deferred.

Sources checked narrowly: [Malaysia PDPC privacy notice guidance](https://www.pdp.gov.my/wp-content/uploads/2025/01/A-Quick-Guide-to-PRIVACY-NOTICE.pdf) supports bilingual notice preparation; [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data) supports the draft's provider-retention limitations. Product promises were checked against accepted Furgo contracts. No comprehensive legal audit or compliance certification is claimed.

### Runtime, operations and controls

Both Instant/Think services are real-provider PASS with delivered messages, exact count/input binding, correct owned pet context, zero unexpected cache use and reconciled Energy. Accepted totals reused:1796 input/210 output;USD.0017282/MYR.007202463602;Energy reserved569.22556227/charged99.44646793/refunded469.77909434. These are terminal usage at locked prices, not an invoice claim. No additional paid requests. Lifetime caps remain14/USD.02;86 attempts/USD.48 left, unchanged.

Both deployed AI functions currently show numerical **v22**, ACTIVE/JWT true, with accepted v19 code bundles unchanged:Pet`78f1bf62655315b64863d7c828f51aafd0f503b637e2ee04fcaec08f4a957213`;Nutritionist`0c81f715ac25c7da0957941b04a34119192742ebf5b622c1a87f94b95ae5a1b5`. All8 unrelated bundle hashes remain accepted. No redeployment or secret change. Read-only CLI metadata confirms execution digest matches false; both model-key names remain installed, values never read. Both rollout configurations remain disabled atv2/pricingv1; production false; acceptance false; all8 jobs disabled;0 AI schedules;0 open sessions. No secrets/digests are copied into the report.

Normal production uses its own database-owned channel/rate controls and independent wallets, not the acceptance lifetime allowance. **Production budget behavior remains Alert Only**; neither the OpenAI USD75 budget nor the Furgo budget is represented as a hard monthly cap. Acceptance alone retains atomic USD.50/100-attempt caps including free counting. Emergency Stop, consent recheck, versioned pricing/FX, payload identity, no-cache/no-tools profile, uncertainty and settlement/refund contracts retain accepted evidence.

**Real configuration gap:**`qualified_text_certificate` also protects production counting and reservation. Both certificates are expired (07:42:43UTC). Preserve fail-closed behavior. Before release, an approved audited renewal must retain actual qualified profile/rates/bounds and define a time-limited renewal/requalification responsibility. Do not remove expiry or blindly turn the acceptance window on. Existing certificate/settings-audit configuration can perform this; no new SQL migration is identified.

**Real deployment gap:**`furgo-ai-automation` is implemented/locally accepted but absent from the10 hosted functions; no AI cron is registered. Minimum Stage1 operations are recovery every minute, FX08:00MYT daily, Alert Only budget evaluation every5minutes, financial reconciliation00:30MYT daily and bounded technical-log cleanup01:00MYT daily. Weekly estimates00:45MYT Monday are optional until sufficient verified exact-group samples exist; keep the UI unavailable instead of inventing estimates. `retention` is image expiry/cleanup, not text-history expiry; both image retention and Storage scans stay disabled. Daily customer claims enforce dates in SQL and do not need a reward-grant cron.

Prepare a separately approved individual deployment of the existing dispatcher/shared dependencies; keep it disabled until protected scheduler authentication is configured and a focused hosted no-generation invocation/lease/alert/recovery check passes. Required private configuration:existing Supabase URL/service role;`FURGO_AI_AUTOMATION_SECRET`;`FURGO_AI_AUTOMATION_ENABLED`;`FURGO_AI_AUTOMATION_ALLOW_LIVE_FX`. Scanner secrets are not a Stage1 dependency with image jobs off. Review gateway JWT plus private automation header in the existing pg_cron/pg_net template; do not disable JWT, expose keys in cron SQL or reuse notification secrets silently. No external message test is required:alerts use the Director website inbox. The existing8 unrelated functions are not deployment targets.

### Git and release inventory

`main` **bc2770653404cfee29af4daeb8a8f25fd241392b** is an ancestor of integration HEAD **0e786b3b1d8b7989fcbd20d332120dfe48cc7745**,0 Main-only/13 integration-only commits. No committed branch divergence, direct tracked-file overlap with Main's current uncommitted edits, or missing literal relative runtime import is found. UI-01 is already included by commit1596766 and accepted Chrome/WebKit evidence; approved UI-02 source hashes still match its visual-acceptance inventory. No UI revision is needed.

The release must include approved uncommitted counting/provider/handler changes, the Nutritionist first-use and UI-02 frontend changes, migrations197–201 and their focused acceptance evidence, in addition to the13 existing integration commits. Exact runtime paths/hashes and current Git inventory are in `wp0910/RELEASE_INVENTORY.json`. This is a preparation inventory, not permission to blanket-stage every untracked file. Exclude `.temp`, local servers/caches, credentials, backups, private usage exports and unrelated Main work. Review synthetic fixture/evidence content before any separately approved commit.

Main's25 untracked migrations comprise7 approved dependency files already identical in integration and18 not imported. Do not import/replay the18 or treat absent hosted migration history as permission for `db push`. All201 local hashes equal the pre-UI02 accepted baseline. The25 original hosted SQL steps and migrations197–201 are already accepted; none require execution here. Stage1 scheduler registration/consent/configuration are operations, not new migration-chain entries.

Recommended integration:preserve the dirty original Main workspace; prepare a focused reviewed commit/release candidate from this integration worktree only after Git approval, then use the current ancestor relationship for a reviewed fast-forward or isolated release checkout as separately authorized. Do not stash, reset or absorb unrelated Main work. Release frontend/static assets from the accepted candidate; preserve existing hosted-only policies and unrelated Edge Functions.

The unchanged service worker is network-first with `cache:'reload'` and offline fallback (`furgo-pages-v3`); no cache-only dependency or mandatory new cache-version defect was established. On actual frontend release, verify one fresh/one previously loaded customer client receives coherent scripts/styles and that offline fallback fails safely against disabled/stale contracts. Do not claim this future deployed-artifact check already passed or repeat all UI screenshots. No Cloudflare publication or cache change was performed.

### Only remaining Stage1 blockers / shortest release path

1. Owner approval and coordinated publication of the exact bilingual public AI consent/Privacy/Terms; current public consent versions are NULL. Verify optional provider training-data sharing is off and assign support handling before publication.
2. Renew/audit the two qualified production cost certificates and agree an expiry/requalification operating procedure. Current certificates expired 2026-12-29T07:42:43.036868Z; normal production fails closed before counting without them. No new migration is needed for reviewed configuration.
3. Deploy/protect/verify the existing text maintenance dispatcher and approve only Stage 1 schedules: recovery, FX, budget, financial, technical; weekly estimates may remain unavailable. Image retention/storage schedules stay disabled.
4. Review and separately authorize focused local Git packaging and frontend release (UI-01/UI-02 plus accepted AI changes). Perform only deployed-artifact/cache transition smoke checks after that new deployment.
5. Separate final owner release approval for normal production admission, both service rollout versions and execution; acceptance remains disabled.

No new confirmed application defect is left by this focused preparation. No additional migration is proposed. Cache-write accounting/optimization, production images/vision, expanded memory, Marketplace recommendations, full Account Deletion and original Auth-secret recovery remain deferred, not passed. Historical pending provider actuals remain visible. Ordinary pet deletion, isolation, wallet and financial contracts remain mandatory and retain their accepted evidence.

**ONE next owner action:**review and approve (or request edits to) the exact bilingual wording in `wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md`. Approval of wording alone will not publish consent/policies or activate production. No manual SQL is requested in this package; Director UUID for later applicable owner SQL remains`b8ef59f6-a404-4d5d-8538-b2591c295953`.

Measured elapsed **896 seconds (14m 56s)** from11:07:47UTC to11:22:43UTC,including evidence reads,focused read-only checks and preparation;not CPU time. New paid calls0;test suites rerun0;migrations0;hosted mutations/deployments0;Git mutations0. Exact6 changed files this package:`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`, `supabase/wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md`, `supabase/wp0910/RELEASE_INVENTORY.json`. Original Main/AI workspaces,retained QA and backups received no writes. Runtime files,201 migrations and accepted real-provider/UI evidence unchanged.


## WP09.10 — owner-approved final legal modules, unpublished (2026-12-29T11:37:14.846581+00:00)

Owner approved the reviewed legal pack with2 final amendments:the consent checkbox explicitly covers OpenAI transfer/processing outside Malaysia in English and Bahasa Melayu;Energy cannot be converted back to Coins/Credit/cash,transferred to another customer,or moved between AI services. Both amendments are included in the final consent disclosure and Terms Energy section. All other approved substantive wording is retained. Exact checkbox strings are in `wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md` and `js/legal/ai-text-v1.js`.

Prepared standalone **Privacy1.1/Terms1.1 EN/MS modules**,retaining the complete previous policy sections except the approved AI replacement/addition. Previous1.0 files are byte-for-byte unchanged. `legal-content.js` registers1.1 with`published:false`,null dates and **currentVersion1.0 unchanged**;no registration setting advanced. Central telephone display uses the approved`+60 14-361 8699`,unchanged callable`+60143618699`. Company remainsFurgo Tech Sdn. Bhd.;email support@furgo.app. These contact values match the currently served production legal configuration after whitespace normalization. No email/phone delivery test or independent ownership certification was performed.

`js/legal/ai-text-v1.js` prepares2 independent service records (Pet Assistant/Nutritionist),version`ai-text-v1`,major revision,unpublished,bilingual disclosure **6353 characters** below the20000 limit. Both existing frontend consent entry points (AI Settings and first-reward consent) select the exact bilingual amended checkbox for this version. They retain the prior label for prior/test versions;explicit customer checkbox/RPC acceptance remains required. No layout,chat generation,Stop,financial or backend contract changes. Approved UI-02 chat/client/CSS source hashes and four-case evidence remain unchanged. This small legal-label change is owner-authorized;no new visual redesign or repeated UI acceptance suite.

**Prepublication verification completed:**Furgo organization OpenAI Dashboard Sharing page,with linked Furgo AI project`proj_ptHRhvxho6nDv6C2vEQmZ7YB`,shows Disabled for model feedback,evaluation/fine-tuning data and API input/output sharing. Read only;no Save or settings change. Source`https://platform.openai.com/settings/organization/data-controls/sharing`. Contact source`https://furgo.app/js/legal-content.js`freshly fetched. OpenAI default abuse-retention limitations remain disclosed;no ZDR claim. Hosted readonly baseline confirms existing consent documents2/events2/corrections0,enabled document/event immutability guards,public required versionsNULL;documents fingerprint`98af0969c563385f42d9a5850d455328`,events`e03241f5fcba5ed49795f54cdcb8686c`. Registration iscurrentlyenabled/published1.0 with existing05Dec2026dates;not paused or changed by this package. Acceptance14/USD.02 disabled;productionfalse. No consent is granted for customers.

**Existing registry configuration prepared,not executed:**`wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`,SHA256`e4ec19f36989556ee351b5ec47da6aae7442b3b44997e21c07c62fccb1068e95`,is an owner-operated,transactional,idempotent configuration operation,not a migration. Director UUID`b8ef59f6-a404-4d5d-8538-b2591c295953`is prefilled. It checks disabled controls/closed sessions/accepted counters/registration1.0/history fingerprints,locks both consent-required rows,registers only exact owner-approved immutable legal approvals and creates2 unpublished drafts through existing Director RPC. It aborts on conflicting texts/duplicates/history change. It never calls publication,changes consent-required versions,grants consent,changes registration,adjusts funds or enables execution. UTC is explicit for history fingerprints. Existing legal data and registration snapshot are checked unchanged before commit. No new table,function or migration. Manual SQL has source/contract review and was **not** executed or represented as locally runtime-tested;the retained Docker daemon was not restarted.

Expected`unpublished_legal_preparation`:drafts2,approved_service_records2,public_documents_created0;public_required_versions_unset,existing_documents_preserved,existing_events_preserved,registration_versions_unchanged,production_disabled,acceptance_disabled alltrue. This output confirms inert preparation only,not public publication. Repetition reuses the same records;changed historical baseline requires review instead of bypassing the guard.

Focused **new** local module checks PASS:both languages/versions load,1.1 is unpublished with no dates,1.0 registration remains ready,1.1 cannot pass publication/registration readiness,both service records and exact amended labels exist,prior consent fallback unchanged;frontend interface syntax PASS. No previous application/provider/UI/SQL suites repeated. System Node's unsupported default-module flag was replaced with its supported SourceTextModule runner;successful checks recorded in`wp0910/LEGAL_PREPARATION.json`. All201 migration hashes remain unchanged. No hosted mutation,deployment,paid call,Git mutation,push or activation.

Shortest remaining path:prepare only these unpublished registry/drafts →separately approved coordinated frontend/legal1.1 publication and registration synchronization/per-service consent publication →renew qualified cost certificates and deploy/verify only required text maintenance →separate owner approval for production admission/rollout/execution. Do not advance registration before coherent public1.1 pages are live. Existing account acceptance records and synthetic consent stay intact;never grant the new AI consent for customers. Cache writes/images/expanded memory/Marketplace recommendations/Account Deletion/original Auth-secret recovery remain deferred. Historical2 provider costs pending remain a reconciliation item,not an additional release blocker.

**EXACTLY ONE next owner action:**in Furgo Dev SQL Editor,execute the COMPLETE prepared`wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`and return only`unpublished_legal_preparation`. No further manual action is issued until its result. No publication authorization is inferred. Measured **408s(6m48s)** from11:30:26UTC to11:37:14UTC including owner-source verification/preparation. Exact13 changed files:`js/legal/privacy-1.1.js`, `js/legal/terms-1.1.js`, `js/legal/ai-text-v1.js`, `js/legal-content.js`, `js/furgo-ai-interface.js`, `supabase/wp0910/PUBLIC_AI_TEXT_LEGAL_DRAFT.md`, `supabase/wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`, `supabase/wp0910/LEGAL_PREPARATION.json`, `supabase/wp0910/RELEASE_INVENTORY.json`, `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`, `supabase/WP091_EXECUTION_ROADMAP.md`, `supabase/WP091_MASTER_GATE_REGISTER.md`, `supabase/WP091_MASTER_GATE_REGISTER.json`.


## WP09.10 — hosted unpublished legal preparation PASS (2026-12-29T13:17:54.269995+00:00)

Owner returned the exact expected`unpublished_legal_preparation`:2 drafts,2 approved service records,0 public documents;acceptance/productiondisabled;existingdocuments/events preserved;publicrequiredversionsunset;registrationversionsunchanged. Accepted as owner-operated hosted evidence for`wp0910/PREPARE_UNPUBLISHED_CONSENT.sql`(SHA256`e4ec19f36989556ee351b5ec47da6aae7442b3b44997e21c07c62fccb1068e95`). No replay,hosted query or repeated test is needed. The two separate`ai-text-v1` service records are prepared,not published;no customer's consent has been granted. Privacy/Terms1.1 remain unpublished,withcurrentregistration/publicpolicies1.0 unchanged.

This closes **unpublished registry/draft preparation only**,not L-01 publication or production activation. Approved English/BahasaMelayu amended wording and previously verifiedcontacts/optionalOpenAIsharingDisabled retained. All201migrations,UI-01/UI-02 and four-case evidence unchanged;no runtime orfinancialwork in this receipt finalization. No assistant-hosted mutation,paidcall,Gitmutation,push,publication oractivation. Historical provider-cost pending items and allapproveddeferrals retained.

Shortest remaining path:focused local release-candidate commit/review from existing exact inventory →separately approved frontend/coordinatedlegalpublication with registration synchronization →qualified certificate renewal and requiredtextmaintenance deployment/verification →separatefinalproductionapproval. These are sequencing notes,not additional owner execution instructions. **ONE next owner action:**Approve a focused local release-candidate commit of the existing approved release inventory, excluding caches/credentials/private data/unrelated Main changes; no push, publication, merge or activation. Proposed localcommitmessage:`Complete Furgo AI text release candidate and approved legal preparation`. Use existing`wp0910/RELEASE_INVENTORY.json`;retain201migrations andacceptedimplementation/evidence;excludeunrelatedMainwork,the18unapprovedMainmigrations,caches,backups,credentials and privateproviderexports. Staged integrity/credential checks must pass before any subsequently authorized commit;no fullQA rerun. No commit is created in this turn.

Receipt finalization elapsed **63s**,from13:16:51UTC to13:17:54UTC;theowner'sSQLexecutionduration is unknown and is not invented. Exact6documentationfiles updated:`supabase/wp0910/LEGAL_PREPARATION.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`.


## WP09.10 — focused local release-candidate commit (2026-12-29T13:22:45.099795+00:00)

Owner authorized a local commit of the finalized release inventory. Candidate baseline`0e786b3b1d8b7989fcbd20d332120dfe48cc7745`,branch`codex/furgo-ai-text-integration`;UI-01 commit`1596766d2a0d039be93c21e30dce9ff8a30a9726`and all prior commits are retained. The candidate includes approved counted-text/provider compatibility,UI-02 and Nutritionist first-use changes,the5 already accepted additive migrations197–201,Energy transition,unpublished legal1.1/ai-text-v1,required focused evidence and deployment records. Existing196 committed migrations are unchanged;201/201 local SHA256 values match the finalized inventory. Runtime source hashes and four-case evidence match approved inventories. No acceptance suite is rerun.

Exact candidate inventory **188 files**,stored in`wp0910/RELEASE_INVENTORY.json.localReleaseCandidate`. Only the2 untrackedCLIcachefiles`supabase/.temp/cli-latest`and`supabase/.temp/linked-project.json`are excluded;they are preserved locally. QA server/fixture sources under accepted evidence directories are reproducibility sources,not cache or private runtime artifacts. No backups,private usage exports,unrelatedMainchanges or18 unapproved Main migrations enter this commit. Approved evidence screenshots are offline synthetic UI fixtures. Credential scans find no private keys,OpenAI keys,JWTs,password-bearing database URIs or backup payloads. Assignment-pattern hits are declared local mock authentication/service-role literals and descriptive authorization notes,not usable credentials. Email/address-field review finds only the approved public support contact and synthetic test domains;no private customer contact records found. Do not treat this focused scan as a claim that arbitrary existing repository history was audited.

Before commit,verify the exact index against188-file allowlist,hash every staged blob against its approved worktree content,recheck all201 staged-tree migration hashes,run staged diff integrity and credential/private-file checks,and ensure originalMainHEAD/status/modified-file hashes remain unchanged. No hook/approval bypass. Commit message:`Complete Furgo AI text release candidate and approved legal preparation`. The full resultingSHA is the Git commit containing this inventory and will be reported directly fromGit;it is not embedded recursively in its own content. Do not add a second documentation-only commit solely to record thatSHA.

All legal1.1 modules remainpublishedfalse/null dates;currentregistration1.0 and independentAIconsentrequiredversionsNULL remain accepted. No hosted operation,provider call,publicconsentpublication or productionactivation is part of this local commit. Lifetime14attempts/USD.02,remaining86/USD.48 and nofinancialholds retain accepted evidence;historical2 unknown provider costs remain pending. Allfeaturedeferrals retained.

Remainingreleaseoperations:separately authorize/protect/deploy existingStage1textmaintenance and its requiredjobs;renew qualifiedcostcertificates with an expiry/requalification policy;review/publishfrontend plus coordinatedlegal1.1/serviceconsent and synchronize registration only then;separatefinalownerapproval for normalproduction/rollouts/execution. **ONE next owner action after the local commit:**approve the existingStage1 text-maintenance deployment/configuration package (recovery,FX,budget,financial,technical only;imagejobs/publicAI/acceptance remain disabled),with precise manualSQL to follow under that authorization. No maintenance or SQL is executed in this commit package.

Measuredcommitpreparationelapsed174s from13:19:51UTCto13:22:45UTC;actualGitcommitcompletion/timing/status reported in the final response. Candidate documentation prepared before staging;final staged integrity must pass before commit.


Local release-candidate staged integrity (2026-12-29T13:24:31.843044+00:00):188-file allowlist,staged blobs,201 migrationSHA256/prior196blobIDs,credential/private-data exclusions and originalMainpreservation checked. Initial whole-indexdiffcheck reported trailing padding/CRLF only in6 exact verbatim evidencefiles:supabase/tests/wp097r2/continuation-focused-results.txt,supabase/tests/wp097r2/continuation-uncertainty-results.txt,supabase/tests/wp097scope/focused-results.txt,supabase/tests/wp097scope/security-funding-results.txt,supabase/tests/wp097scope/uncertain-isolation-results.txt,supabase/wp095/MIGRATION_DEPLOYMENT_INVENTORY.csv. Accepted evidence bytes/hashes are preserved;no whitespace normalization of transcripts/CSV. Every other stagedfile must pass the normaldiffcheck;all stagedcontent is checked for conflictmarkers/credentials. No Gitwhitespaceconfiguration orhook/approval bypass. Details inRELEASE_INVENTORY.json.localReleaseCandidate.stagedIntegrity.


## WP09.10 — Stage1 text-maintenance hosted deployment/configuration PASS (2026-12-29T13:47:33.587490+00:00)

Owner-approved existing maintenance implementation deployed **only`furgo-ai-automation`**,targetFurgoDev/oefhrnzwyocslrtpgnia,from unchanged releasecandidate`e2a93ba3ace260b11db93451610686125a7f77ed`. Initialdeploymentv1,current**v3**afterauthorizedsecretconfiguration;bundle`048a81742e915f7abba7f7c76ca540ca52ec6c50dc0860303ac27ce4b072e1d8`,ACTIVE,**JWTverificationtrue**. All5 packaged runtime sources match approvedlocal bytes;3 type-only imported files uploadedbyCLIareerasedfromruntimebundle. Existing10otherfunctionbundles/JWT/status match preflight;their numericversionsmayincreasewithprovider-managedsecretconfiguration. No otherfunction was redeployed. All201 migrationhashes unchanged;no migration/extension/paidupgrade/sourcecodechange/Gitmutation.

### Active schedules

One newprotecteddispatcher **`furgo-ai-text-maintenance` (cronjob6),`* * * * *`,GMT/UTC**. Existingdatabasejob-slot/lease logic applies approvedindividualintervals;theseare not five separate cronHTTP invocations.

| Enabledjob | Approved effective interval (Asia/Kuala_Lumpur) | Hosted result |
|---|---|---|
| recovery | Everyminute | Successfulinitialrun and scheduledsuccessive13:42,13:43,13:44,13:45UTCslots;0settlements/0staleunknowns in first run. |
| fx | Daily08:00MYT (00:00UTC) | Initialeligible-slotcatch-up success once;actualfreeExchangeRate-APIrequest validated;FXv3,USD/MYR4.16761,providerobserved2026-12-29T00:02:31Z. ExistingrequestFXsnapshotsunchanged. |
| budget | Every5minutes | Initial13:40UTCslotcaughtup at13:41;next13:45slotran automatically. Directorwebsiteinbox delivered2configuration-unavailablealerts initially,0duplicatesnextslot;production remainsAlertOnly. |
| financial | Daily00:30MYT (16:30UTCpreviousday) | Initialeligible-slotcatch-up success;0reward/exchange/settlement/cost/snapshotmismatches;no financialrepair. |
| technical | Daily01:00MYT (17:00UTCpreviousday) | Initialeligible-slotcatch-up success;deleted0oldlogs;permanentfinancial/consent/recoveryrecordsnotcleanup targets. |

Image`retention`/`storage`andoptional`estimates` remain disabled/idle/0attempts. Do notenableimagescanner/expiryjobs. All5preexistingcronentries preserve IDs,names,schedules,activeflags andcommandMD5. No notification schedules orsecrets reused/altered. No publicAIrollout/generationoracceptanceenabled. One dispatcher with approvedslots is the existingarchitecture,not newinfrastructure.

### Focused hosted checks and safety

- Target/project andinstalledCLI3.5.0syntax verified. Changelog/currentofficialauth/schedulingdocs checked only for thisdeployment;no relatedbreakingchange required schemawork. CLIinitialagent-modeconfirmation returnedNothingchanged;theowner'sexplicitapproval was then supplied usingCLI`--yes`. No approval/hook bypass.
- ExistingworkerrequiresbothgatewayJWTandprivateautomationheader. Used existingpublicanonJWTonlyforgatewaycompatibility;it doesnotauthorizeworkeroperations byitself. Fresh256-bitdedicatedautomationsecretgeneratedinsideVault,installedprivatelyas`FURGO_AI_AUTOMATION_SECRET`;missing/wrongheader rejects401. No user sessions or privilegedAPIkeysneeded forcron. JWTverificationwasnotdisabled andno code/authcontractrelaxed.
- Beforeenablement:noJWT401;authorizeddisabledworker503`automation_disabled`. Withworker enabledbutallDBjobsdisabled:noJWT401,missingsecret401,wrongsecret401,correctauth200/jobs[]. Then2simultaneousauthorizedcalls afterconfiguration returned200andpartitioned5jobs,exactlyoneinitialsuccess/attempt each;FXeffect once. CronsubsequentlyreturnedHTTP200/notimeout;dailyjobsstilloneeffect/run. Prior accepted fencing/stale-lease/backoff/concurrencyproof reused;no full suite repeated.
- OnlynewEdgeconfiguration names:`FURGO_AI_AUTOMATION_SECRET`,`FURGO_AI_AUTOMATION_ENABLED=true`,`FURGO_AI_AUTOMATION_ALLOW_LIVE_FX=true`. Allpreexistingsecretdigests unchanged,including`FURGO_AI_EXECUTION_ENABLED=false`. Only2newVaultentries:`furgo_ai_automation_secret`and`furgo_ai_automation_gateway_jwt`;oldnotificationVaultciphertext fingerprintunchanged. No grant change,existingsecretrotation orexistingsecretdecryption. TheCLIread-onlyDBrolecouldnotdecryptthenewVaultauth;approvedconfiguration-rolepath suppliedtheprivateprovisioningtransferwithoutgrantchanges orloggingvalues. Restrictedrecovery sourceoutsideGit:`/Users/CKdesign/Furgo_Backup/WP0910-AI-Maintenance/automation-secrets-disabled.env`,mode0600,parent0700;restoreflagsdisabled. No secrets in reports/croncommand/Git. Croncommand referencesVaultnames at runtime.
- ProtectedEnergywallets,Coinwallets,AIfinancialledger,executions,executionentries match preflightMD5 snapshots exactly;no charged/released/settledfinancialrecord changed bythispackage. Syntheticaccountlegitimatebalances100eachremain;no pendingholds. Lifetime14attempts/USD.02,remaining86/USD.48,admissionfalse/publicproductionfalse/bothrolloutsdisabled. TwohistoricalunknownprovidercostsremainNULL/pending;no inventedtotals. Financialmaintenance'sproviderUnverified7/unanchoredEnergyWallets2 are existingprovenance/methodologyadvisories (includingcarryover/syntheticorigins),not newcost orsettlementmismatches andnot anunjustifiedlaunchblocker.
- Scheduleddailycatch-up andshortobservedruns areverified;not a multi-dayuptimeclaim. Existing30-daytechnicalretentionand80/90/100budgetthresholdacceptance reused;no artificialhostedthresholdfinancialmutation,email/SMS/WhatsApptest orOpenAIcall. Only1approvedfreeFXfetch;othermaintenancehasnoAIproviderpath.

ExactexecutedconfigurationSQL(no secretvalues),authorizationresults,sourcehashes,race/scheduleobservations,preservationandlimitations are in`wp0910/TEXT_MAINTENANCE_ACCEPTANCE.json`. Configuration was completed through existingauthorizedCLI/MCP;**no owner-operatedSQL needed**. Director UUIDwasprefilled inconfigurationtransactions. Dailyclaim eligibilityremainsSQLcalendar-enforced,no newreward-grantcron.

### Remaining release work / ONE owner action

Maintenance deployment/configuration iscomplete;do not rerun/redeploy it. Remaining:renewexpiredqualifiedproductioncostcertificates;separatelyapprovedcoordinatedfrontend/legal1.1/per-serviceai-text-v1 publication and registration-synchronization;focusedactualdeployedclient/cachecheck;finalownerproductionadmission/rollout/executionapproval. Localreleasecandidateis alreadycommitted,nopush/merge/legalpublication/activationhere. Allapprovedfeaturedeferrals andpendinghistoricalprovidercostrecords retained.

**ONE next owner action:**Approve a seven-day renewable validity window for the two already qualified cost certificates, subject to rechecking unchanged official rates/profile before renewal;no generation,acceptance or public activation. Thisis a proposedoperatingvaliditypolicy,not analreadyapproved duration ornewproviderqualificationclaim. Beforeanyrenewal,recheckofficialunchangedrates/profile,retainexistingqualifiedLuna none/USD.0008andTerra low/USD.008 bounds,maxinput4000/maxoutput800,andrecordDirector-versionedevidence/audit. Abort anymismatch;no silentmodel/pricesubstitution. Renew only2existingrecords;no migration,newpaidtestorprofilechange. Expirycontinuesfailclosedbeforecount/reservation;noautomaticcertificateextensionisaddedtomaintenance. Thisapprovalwouldnotenablegeneration/acceptance/publicrollout. Ifownerprefersanotherwindow,thatpolicydecisioncomesbeforeSQLratherthanassumingindefinitevalidity.

Measuredelapsed **868s(14m28s)** from13:33:05UTC to13:47:33UTC,includingdeployment/configuration/realcronobservation/privateprovisioning/reportpreparation;notCPUtime. Exact6repositoryfileschanged:`supabase/wp0910/TEXT_MAINTENANCE_ACCEPTANCE.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`. No runtime/migration/evidencebaselinefilewasaltered. ReleasecandidateHEADremainsunchanged;theseareuncommittedpost-releasecandidatedeploymentrecords.

Sources:[Supabase scheduledEdgeFunctions](https://supabase.com/docs/guides/functions/schedule-functions),[EdgeFunctionauthorization](https://supabase.com/docs/guides/functions/auth). Thefunction'sprivateheaderistheactualworkercredential;publicgatewaycompatibilitytokenaloneisnotacceptedauthorization. No APIkey/secretvalueisreproduced.


## WP09.10 — seven-day certificate renewal verified/prepared; owner execution BLOCKED (2026-12-30T00:24:56.198304+00:00)

Owner approved a seven-day renewable validity window. **No renewal has executed.** Bothrowsstill expire`2026-12-29T07:42:43.036868Z`;read-onlypostflight00:21:25UTC30Dec showsrenewalaudits0/completionnotices0,acceptancefalse/14attempts/USD.02,productionfalse. Do not representplannedexpiryassuccess. Existingexpiredcostgateis fail-closed;publicrollouts/generation/imagesremainoff. Directorreceived1newwebsiteinboxnotification explainingtheblockedexecution/unsupportedautomaticverification,withnocertificateorfinancialchange.

### Verification PASS (no provider test)

Officialcurrentmodel/pricingpagesconfirm unchangedUSDpermillion input/cached/output:Luna`.10/.01/.50`,Terra`1/.05/5`;reasoning`none`/`low` supported. Maxinput4000isbelowthe272Kshort-contextthreshold. Certificateceilingsremain`.0008/.008`withmaxinput4000/maxoutput800;actualInstantoutputcap400/Think800. GlobalStandard/defaultprocessing hasno regional/premium/backgroundrouting;approvedproject/sourceunchanged. Explicitcachemodewithoutbreakpointsdoesnotcreatecachewrites percurrentofficialdocumentation;emptytools/tool_choice none andterminalusage/profilevalidatorsretaintheno-unpriced-costboundary. Cache-write/imageaccountingisnotignoredoractivated.

Currenthostedmodesall4matchactiveconfig2/pricing1/approvedratesandcaps;bothrolloutsdisabled. Cost-gatefunctionMD5`5e732db898f68b74a5d851de60f2019d`matchesacceptedMigration201;deployedAIbundle/JWTidentitiesunchanged(v24metadata),maintenancev3unchanged. Source,201migrationSHA256andaccepted4caseevidencehashesunchanged;releasecandidate`e2a93ba3ace260b11db93451610686125a7f77ed`preserved. Existingexecutionfalseverifiedbyfreshmetadata/digestonly;nosecretvaluesaccessed. No paid/unpaidOpenAIrequest,token-countattempt,providerregression,testsuitemigration ornewinfrastructure.

Sourcesrechecked00:22:14UTC30Dec:[Lunamodel](https://developers.openai.com/api/docs/models/gpt-6-luna),[Terramodel](https://developers.openai.com/api/docs/models/gpt-6.1-terra),[Standardpricing](https://developers.openai.com/api/docs/pricing),[explicitcaching](https://developers.openai.com/api/docs/guides/prompt-caching). Currentrates/profilematchisadatedmanualverification,not anautomaticverificationservice orpriceguarantee. Revalidatebeforeexecutionifconditionschangeorhandoffisdelayed.

### Automatic renewal disposition

Existingmaintenanceonlyrunsrecovery,FX,budget,financial,technical(anddisabledimage/estimatesjobs);it doesnotfetch/verifyauthoritativeOpenAIratecards/profilecontracts orrenewcertificates. **Automaticrenewalnotenabled.** No blindcronextension,newmigration,newserviceorunsupportedverifier added. Directorwebsiteinboxnoticecreatedsuccessfully(`ai-cost-certificates-owner-action-20261230`);owneroperatoralsoseesthisreport. No claimofnewautonomousrate-change detection orscheduledexpiryreminders. Ifsource/profilechangesorverificationisunavailable,theoperator mustnotrenew;existingexpiryfailsclosedandtheDirector mustbenotified through theexistingnotificationmechanism. Allnormalmaintenancecontinuesasaccepted;nojobconfigurationchangehere.

### Execution restriction and safe handoff

Thefirstfullguardedhostedrequestexpireditsconnectorconfirmation. Aread-onlycheckconfirmedunchangedrows/audit0. Automaticapprovalreviewthenrejectedasimplifiedretrybecauseit omittedtheoriginalwallet/ledger/execution/Coin-statepreservationassertions. It didnotexecute. Thefulloriginaltransaction,withALLfinancialassertionsrestored,alsoexpireditsconnectorconfirmation. We didnotbypass thisbyusingCLIorindirectexecution. No successfulcertificateupdateorrenewalauditexists.

PreparedcompleteownerSQL **`wp0910/RENEW_QUALIFIED_TEXT_CERTIFICATES.sql`**,SHA256`75a8bf159c237bb3fea60acf46539ec5172b492f43a28c112fa5eae75e5d780b`. DirectorUUID`b8ef59f6-a404-4d5d-8538-b2591c295953`prefilled. It lockstheacceptedbaseline,requirescurrentdisabledcontrols/closedscopes/14attempts/USD.02,exactmodel/config/rates/oldexpiryandcost-gatefingerprint;renewsONLY2expiry/evidencefieldsfor7daysfromtransactionclock;retainsallwallet/execution/entry/ledger/Coinpreservationhashchecks;recordsimmutableold/newauditandDirectorwebsiteinboxnotice. No pricing/bounds/FX/financialhistory/consent/rollout/activation edits. Mismatchrollsbackatomically;neverremoveassertionsorblindlyrerun. ThisisconfigurationSQL,notamigration. Ownerresultmustconfirm2validcertificateswithsame7dayexpiry,auditdays7/financial_preservedtrue/automaticrenewalfalse,remaining14/.02andallactivationcontrolsoff.

**EXACTLY ONE requiredowneraction:**In Furgo Dev SQL Editor execute the ENTIRE RENEW_QUALIFIED_TEXT_CERTIFICATES.sql and return certificate_renewal. This guarded manual prerequisite must complete before coordinated frontend/legal release. Returnonly`certificate_renewal`;onerror,STOPandreturntheerror. Coordinatedfrontend/legalpublicationapprovalwillbe nextafterthisresult;it isnotrequested orauthorized prematurelyinthisblockedpackage.

Renewalresultmanifest:`wp0910/COST_CERTIFICATE_RENEWAL.json`. All201migrations,legitimatebalances,financialhistory,remainingUSD.48/86attempts,releaserecords/UIchangesandallapproveddeferrals preserved.2historicalunknownprovidercostsstaypending. No publication,push,commit,merge,publicactivationorpaidresources.

Totalwalltime **31677s(8h47m57s)** from2026-12-29T15:36:59Zto2026-12-30T00:24:56.198304+00:00,includinglongconnectorconfirmationwaits;activeexecutiontimecannotbereliablyseparatedandisnotinvented. Exact7filesupdated:`supabase/wp0910/RENEW_QUALIFIED_TEXT_CERTIFICATES.sql`,`supabase/wp0910/COST_CERTIFICATE_RENEWAL.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`.


## WP09.10 — owner-executed seven-day cost certificate renewal PASS (2026-12-30T00:33:15.872996+00:00)

Ownerreturnedfull`certificate_renewal`andallrequiredpostconditionsmatch. Auditv1verified`2026-12-30T00:31:14.949198Z`,bothcertificatesvalidthrough **2027-01-06T00:31:14.949198Z (08:31:14.949198MYT)**,exactly7days. LunaUSD.0008/TerraUSD.008boundsand4000input/800certificateoutputlimitsunchanged. `financial_preserved=true`;automaticrenewalfalse;Directorcompletionnotice1. Acceptedasevidenceoftheownerexecutingthefullfinancial-guardSQL;no rerun,connectorretry,providerrequestoradditionalrenewal.

Roundremainsdisabled/14attempts/USD.02;remaining86attempts/USD.48. Production/rollouts/imagejobsdisabled. AutomaticrenewalnotenabledbecauseexistingmaintenancelacksanauthoritativeOpenAIrate/profileverifier;existingexpiryfail-closedandDirectormanualrevalidationnotice retained. Historical2unknownprovidercostsremainpending,not fabricated or promoted toverified. No runtime/migration/financial/secret/publication/Gitmutationbyassistantinthisreceiptfinalization;201migrationchain,releasecandidatee2a93ba3ace260b11db93451610686125a7f77edandacceptedreal/UIevidencepreserved.

Thiscloses thecurrentcost-certificate renewal execution blocker. EarlierBLOCKED/expired status paragraphsarehistoricalattemptrecords;lateststatusis**HOSTED OWNER EXECUTION PASS**. Donotreplay`RENEW_QUALIFIED_TEXT_CERTIFICATES.sql`orresetanycounter. Further renewals requirefreshunchanged-rate/profileverification andauditedauthorizationunderapproved7daypolicy.

Remainingcoordinatedreleaseitems:choosepublication/effectivedateforPrivacy1.1/Terms1.1;preparematchingfrontendpublicationconfigurationandreviewedreleasecandidatewithapprovedbilingualai-text-v1;obtainexplicitGitHub/Cloudflare/publicationauthorization;publishcoherentlyandthensynchronizeregistrationmetadata/exactserviceconsentthroughapprovedmechanisms;focuseddeployedclient/cachecheck;separatefinalpublicAIadmission/rollout/executionapproval. Keepcurrentpolicies/registration1.0andunpublished1.1modules unchangeduntilcoordinatedpublication. Nevergrantconsentoncustomerbehalf.

**EXACTLY ONE nextowneraction:**Confirm30December2026 as the coordinated frontend/Privacy1.1/Terms1.1 publication and effective date. Date confirmation does not itself authorize a GitHub push,legal publication or public AI activation. Proposeddateis thecurrentMalaysia date,not anassertedpublication. No secondmanualsteporpush/publicationrequestisissuedinadvance. Afterdateconfirmation,theconcretereviewablepublicationconfiguration/candidatecanbepreparedwithoutpublishing.

Existingmanifest`wp0910/COST_CERTIFICATE_RENEWAL.json`updatedwithownerresult;roadmap/gateregister/releaseinventoryupdated. Receiptfinalization58s (00:32:17–00:33:15UTC);ownerexecutiondurationnotmeasuredorinvented. Exact6documentationfiles:`supabase/wp0910/COST_CERTIFICATE_RENEWAL.json`,`supabase/wp0910/RELEASE_INVENTORY.json`,`supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`,`supabase/WP091_EXECUTION_ROADMAP.md`,`supabase/WP091_MASTER_GATE_REGISTER.md`,`supabase/WP091_MASTER_GATE_REGISTER.json`. Allapproveddeferralsretained.


## WP09.10 — durable production pricing policy: minimum migration approval required (2026-12-30T01:16:59.259334+00:00)

**Owner policy accepted;implementation has not started because exactly one additive migration is indispensable.** Mandatory7dayrenewal is superseded for normalproduction pricing only. Production qualification must remain valid until superseded,revoked or invalidated by a confirmed pricing/profile incompatibility. Existing boundedacceptance certificates and alltheir expiry/cap/counter protections remain unchanged. Currentinstalledcode stillcouplesproductiontoacceptanceexpiry;do not claim thispolicy alreadyworks. Publicproduction/generation/rollouts/imagesremain disabled.

### Exact confirmed blockers (scoped inspection only)

1. `20261229012841_wp098_preserving_energy_text_readiness.sql:298–312` defines`furgo_ai.qualified_text_certificate`,whichreads`acceptance_certificates`with`valid_until>clock_timestamp()`andrequires rates equal the lockedrequestpricing. Production count/reserve/finalclaim invoke it (lines323/352/370). Consequently simply editingprices throughDirectorcurrently requires matchingmodel-widecertificates and production canexpire with theacceptancecertificates. HostedbodyMD5`5e732db898f68b74a5d851de60f2019d`matches thisinstalledcontract.
2. Existing`js/pages/admin-ai-settings.js` alreadyhasInput/CachedInput/Outputfields,currentconfirmationdialog and calls`furgo_ai_save_model_settings`. ThatRPC createsimmutablepricing/configversions through`furgo_ai_publish_pricing`,preservesoldrequestanchors andauditschanges. It hasno officialevidenceargument orvalidation. Existingalternatepublish/activateentrypoints also need the same evidence boundary. HostedRPCfingerprints matchacceptedsource (`save_model_settings`91995279bcfb2c05f29bf20aab01a7a1;publish_pricing4bd3d1e7d5899c1f4e1f647213f91d42).
3. Theseareinstalleddatabasefunctioncontracts,not editabledeploymentsettings. Preservingall201existingmigrationhashes while changingserver-enforcedauthorization requiresone newmigrationfile. No existingqualified permanentproductionrecord/evidence lifecycle canbe selectedbyconfigurationalone. No ad-hoc unversionedfunction replacement or sharedacceptanceexpiry extensionwillbeused as aworkaround. **No newmigration orcodeiswritten beforeownerapproval.**

Hostedread-onlystate:productionpermits0,productionfalse;acceptanceroundfalse/14/USD.02;the2acceptancecertificatesretainJan6expiryandUSD.0008/.008bounds. Currentgeneration/imagesremainoff. No balances,financialrecords,prices,certificate fields orlegalcontentchanged.

### Minimum consolidated correction proposed (one migration201→202)

- Reuseexisting immutable pricing/configversions andknownqualifiedStandard/global/no-cache-write/no-tools profile. Addonlyprivateproductionqualification/evidence/lifecycle records neededfor service/model/profile andpricing-version binding;RLS/server-roleboundaries andpermanent audit. Initializefrom acceptedcurrentprofile/pricingevidence without enablingpublicexecution. Thereisno productioncalendar expiry.
- Changeonlyproductionbranchofcountadmission,reservation andfinaldispatch to use durablequalification andderive conservativeUSD boundsfrom the request'slocked prices andexistinginput/outputlimits. Acceptancecontinuesits existingexpiry/permit/cap mechanismsunchanged. Do notglobalize theacceptanceUSD.50cap toproduction;productionbudgets remainAlertOnly. Reject invalidnumericprices,missingqualification,revocation orconfirmedprofileincompatibility before affectedpaidgeneration;preserveStop/ownership/consent/provenance/rate/uncertainty checks.
- ExtendtheexistingDirectorpricing-saveRPC/form torequireofficialsource URL,checkeddate,evidence/reference note andexplicitconfirmation beforeapplyingprices. Storethe evidence with the newimmutablepricingversion andactor. Serverenforceit,includinglegacy/alternatepricepublish/activation paths;anoldclient cannotbypass therequirement. UsecurrentManageAIarea;no newtab/customerlayout orlegalwordingchange. Includequalified/revokedstatus andconfirmedinvalidationalongsideexistingcontrols.
- Normalpricesupersession applies tonewrequests. Existingtransactions retain theiroriginalpricing/FX/multiplier snapshotsandpermits;ordinaryupdates donot reprice orinvalidate in-flighttransactions. Confirmedrevocation/incompatibility is handled distinctly atthefinaldispatchguard. No uncertainholdrelease orfabricatedusage/settlement. OrdinaryfutureDirectorpriceadjustments requireonlythe portal/evidence/confirmation,not SQL,Codex ora deployment.
- Preserveexistingpubliccount/reserve/claimRPCshapes wherepossible;Edgefunctionredeploymentisnot establishedas necessary. `standardTextCostBound`inprovider.ts computesafixed-rateillustrative value whose numericresultis discarded in thelivepath;it isnot theproductionfinancialauthority. Focusedchecks must prove newprices use database-snapshot boundswithoutahardcodedrate dependency;do notintroduceproviderchangeswithoutanevidencedneed.
- No newpricemonitor,cron,infrastructureor ingestionfromtheowner'sexternalChatGPTtask. It remainsadvisory inputtoDirector review,not automaticbackendverification. AnofficialURLandDirector attestationisrecordedhonestlyasmanualevidence,notrepresented asmachine-certifiedprovidertruth. A confirmedchange/incompatibilityinvalidatesaffectedqualificationuntilreviewedresolution.

### Focused acceptance to perform only after approval/implementation

Timeadvancebeyond7days:productionqualifiedpricingstillvalid,acceptanceexpiredstilldenied. Directorprice/evidence/confirmation/role/versionconflict/bypasschecks. Oldrequest/newrequestversionlockingacrossordinarypricechanges andconcurrentsaves;dynamicbound/reservation/settlement/refundaccuracy. Confirmedrevocation/invalidprofileblocksaffectedgeneration,other serviceisolated. Duplicate/admissioncounters andUSD.50/100acceptancecapsunchanged;no permissivecache/imageusage. Existing Stop,consent,owned-pet,request-limit anddisabledcontrols retained. ReuseacceptedWP08.2A/B/WP09.8 testsand4realcaseevidence;no newpaidprovider tests orfullhistoricalQA. No tests rerun forthisinspection-onlydecision.

Proposedruntimefiles:one newSQLmigration(timestampassignedafterapproval),existing`js/pages/admin-ai-settings.js`,andonlydirectlyrequired existingmanagement helpercode ifnecessary;focusedSQL/UItest fixtures/results andexistingrelease docs. No provider/backendredesign. Legacy financial/reward/walletimplementationdoesnotneedrewriting. No actualrates,acceptancecertificates,balances orlegaltextarechanged bythisplan.

**EXACTLY ONE nextowneraction:**Approve exactly one additive migration(201→202)and directly related existing Manage AI pricing-form/RPC changes and focused local acceptance for the production pricing lifecycle described here;stop before hosted SQL/deployment/publication/activation. Afterthatcorrection/requiredhostedhandoff,prioritizecoordinatedfrontend/legalreleaseandseparateAIactivationapproval. Do notrequireanadditionalpublication-dateconfirmation before fixingthisconfirmedproductionreadinessblocker.

All201migrationhashes,approvedruntime/UI/legalwording andacceptedrealcaseevidencehashesmatchtheexistinginventory;releasecandidateHEAD`e2a93ba3ace260b11db93451610686125a7f77ed`preserved. Cachewriteoptimization/images/expandedmemory/Marketplacerecommendations/AccountDeletion/originalAuthsecretrecoveryremain deferred.2historicalprovideractualcostsremainpending;not amandatory blocker for thispolicycorrection. Elapsed**229s(3m49s)** from01:13:10UTC to01:16:59UTC,inspection/planningonly. Exact6documentationfilesupdated:COST_CERTIFICATE_RENEWAL.json,RELEASE_INVENTORY.json andexistingWP096Areport/roadmap/mastergateMD/JSON. No implementation,migration,hostedmutation,Gitmutation,paidcall orpublication.


## WP09.10 — Migration202 durable production pricing: LOCAL PASS, hosted pending (2026-12-30T01:54:02.847300+00:00)

Owner approved exactly one additive migration. Implemented `supabase/migrations/20261230012223_wp0910_durable_production_pricing.sql` (SHA-256 `d23d06ded8e09540bbd8dd8e43ffc610bdf0bab2f753116158db52541e79d299`), plus the existing Manage AI pricing form/RPC changes. Local count **202**, all **201 prior hashes unchanged**. Release commit `e2a93ba3ace260b11db93451610686125a7f77ed`, approved customer UI/legal modules and four-case real-provider evidence preserved. No Git mutation, hosted SQL/deployment, paid API request or activation. This supersedes the earlier “awaiting migration approval” status, not historical evidence.

Production qualification is private, immutable and audited, with no calendar expiry. Counting, reservation and final dispatch derive conservative USD exposure from the locked rates/profile/token limits. Superseded pricing or confirmed price/profile revocation blocks **new paid dispatch**; existing holds and settlement retain original pricing/FX snapshots. Standard/global/no-cache-write/no-tools model/reasoning and fixed token limits remain pinned. Existing acceptance branches/certificates/expiry/counters/caps are unchanged: last hosted accepted state disabled,14 attempts/USD.02,86/USD.48 remaining. No renewal/monitoring service was added;external ChatGPT monitoring is advisory only.

Manage AI retains Input/Cached Input/Output prices and existing review confirmation, adds mandatory official-source URL, current MYT check date, evidence note and explicit attestation. Backend rejects missing/malformed/unconfirmed evidence, non-Directors, stale versions and legacy evidence-less publish/activate/save routes. Each approved save creates immutable pricing/configuration/evidence/audit records. Separate confirmed revocation supports current pricing or provider-profile invalidation across both services. Ordinary rate changes need no SQL/Codex/deployment after this database/frontend patch is released. Provider-profile incompatibility needs separate qualification;price saving cannot override it.

Focused local results: **42 SQL lifecycle checks,4 synthetic changed-rate service/mode reservation/settlement/refund flows,2 final profile-budget checks,5 concurrency checks,17 frontend interaction checks PASS**. Zero provider calls. Existing application/financial/security/four-real-case/UI evidence reused;no repeated broad audit or historical suite. Exact results,synthetic flow amounts,13 expected fingerprints and source integrity are in `supabase/tests/wp202-pricing/`. The three existing production wrappers differ only by the approved production-qualification helper replacement/record type;their acceptance delegates and all prior source migrations remain intact. No Edge Function redeployment required.

Local environment limitation: Docker was unavailable,so an isolated native PostgreSQL16.16 Unix-socket-only fixture used existing schema-only recovery references plus required AI schema and synthetic enrolled users. No production records/Auth identities or secret values restored. Managed webhook/extension DDL excluded;PG17-only MAINTAIN grants omitted locally. Prior201 historical-data postflight was not replayed or claimed passed on an empty fixture. Exact predecessor bodies matched accepted fingerprints. This is focused local SQL/application evidence,not a hosted Supabase17 acceptance;owner postflight is still required.

A schema-inspection command earlier displayed a webhook credential embedded in existing backup DDL. It was not copied into implementation/test/report files or changed. Original backup is untouched;the incident does not constitute credential remediation. No credential value is repeated here.

The migration has a disabled-state/body prerequisite guard,transactional financial/acceptance/configuration preservation checks,and an embedded13-contract postflight before COMMIT. It seeds only4 already-qualified unchanged Stage1 service/model price records,not new prices or activation. Its result must show all_contracts_match/new_tables_rls/role_boundaries_match/images_disabled/public_rollouts_disabled=true,qualification_count=4,revocation_count=0,production_enabled=false,round=false/14/.02 and unchanged Jan6 acceptance certificate expiry. SQL cannot read/assert the execution secret;it is neither changed nor exposed. A separate reusable read-only query is provided as `supabase/tests/wp202-pricing/VERIFY_INSTALLATION.sql`;do not execute additional steps speculatively.

**Exactly ONE next owner action:** In Furgo Dev (oefhrnzwyocslrtpgnia) SQL Editor, execute the complete Migration202 file once and return its pricing_lifecycle_installation result. Director UUID is prefilled. Stop on any error or false safety flag;do not enable generation or replay earlier migrations. Use the file's complete transaction,not a partial selection. If SQL Editor offers automatic RLS changes,choose **Run without RLS** so it executes the approved SQL unchanged;the migration explicitly enables RLS itself. No other deployment,publication or activation action is authorized by this handoff.

Shortest remaining path after successful owner postflight:package/review this patch with the existing frontend candidate,coordinate approved bilingual Privacy/Terms1.1 and per-service ai-text-v1 publication/registration metadata/client cache transition,then seek separate final production admission/rollout/execution approval. Text maintenance already accepted;historical2 unknown provider costs remain pending without fabricating totals. All approved feature/recovery deferrals remain.

Measured elapsed **1949s (32m 29s)** since2026-12-30T01:22:23Z,including isolated-fixture setup. Exact changed files for this correction:

- `supabase/migrations/20261230012223_wp0910_durable_production_pricing.sql`
- `js/pages/admin-ai-settings.js`
- `supabase/tests/wp202-pricing/source-integrity.json`
- `supabase/tests/wp202-pricing/VERIFY_INSTALLATION.sql`
- `supabase/tests/wp202-pricing/changed-price-settlement.sql`
- `supabase/tests/wp202-pricing/concurrency.py`
- `supabase/tests/wp202-pricing/function-contracts.json`
- `supabase/tests/wp202-pricing/manage-ai.test.mjs`
- `supabase/tests/wp202-pricing/pricing-lifecycle.sql`
- `supabase/tests/wp202-pricing/profile-budget.sql`
- `supabase/tests/wp202-pricing/results.json`
- `supabase/wp0910/COST_CERTIFICATE_RENEWAL.json`
- `supabase/wp0910/RELEASE_INVENTORY.json`
- `supabase/WP096A_PRODUCTION_BACKUP_AND_SQL_PLAN.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`


## WP09.10 — Migration202 hosted owner verification PASS (2026-12-30T02:01:56.836007+00:00)

Owner returned the full `pricing_lifecycle_installation` result. All13 contracts match;role boundaries/RLS PASS;4 durable qualifications,0 revocations;production calendar expiry false. Production and both public rollouts remain disabled;images disabled. Acceptance remains disabled with14attempts/USD.02 authorized,86attempts/USD.48 remaining. Both bounded acceptance certificates retain exactJan6 expiry andUSD.0008/.008 bounds. Financial preservation is accepted from successful execution of the complete guarded transaction,not an independent new financial audit. SQL does not read the execution secret;no independent secret-read claim is made.

Migration202 is now **HOSTED OWNER-EXECUTED / VERIFIED PASS**. Do not replay it or previous SQL. Local202migration inventory and all201 previous hashes remain unchanged;no assistant hosted operation,provider call,deployment,Git mutation,legal publication or activation. Existing local tests and real-chat/UI evidence reused unchanged. Owner receipt is retained in existing `supabase/tests/wp202-pricing/results.json` and lifecycle entries;no duplicate report. Updated Manage AI frontend still needs the final review/package/release. No Edge redeployment required.

**Exactly ONE next owner action:** Confirm 30 December2026 as the coordinated frontend/Privacy1.1/Terms1.1 publication and effective date. Date confirmation alone does not authorize push,publication or public AI activation.

After date confirmation,prepare the concrete coordinated frontend/legal release candidate and registration synchronization for review;publication/push/activation each remain subject to existing owner authorization boundaries. No new tests or credential operations performed. Existing webhook credential exposure remains recorded without repeating its value or claiming remediation. All approved feature/recovery deferrals and2 unknown historical provider costs remain preserved.


## WP09.10 — final coordinated release prepared;webhook credential rotated (2026-12-30T02:35:17.657894+00:00)

**PREPARED / NOT PUSHED / NOT PUBLISHED / AI NOT ACTIVATED.** Owner confirmed30December2026 for actual coordinated frontend/Privacy1.1/Terms1.1 publication and effectiveness,conditional on actual publication that MYT date. Local release-candidate metadata selects1.1 with that date;the five approved legal wording modules are byte-identical to release commit e2a93ba3ace260b11db93451610686125a7f77ed. Public hosted registration remains1.0,AI required versions NULL,approved AI drafts unpublished. If the date is missed,stop and seek a revised owner date;never backdate. Local metadata `published:true` describes the prepared deployable candidate,not a claim of actual website publication.

Migration202 remains owner-executed/hosted-verified PASS;all202 SQL hashes unchanged. Related Manage AI form is included in the final candidate. No additional migration/Edge code deployment/paid provider call/new feature or repeated historical audit. Completed four real cases,UI01/UI02,Energy/financial evidence and all approved deferrals preserved. Two historical provider costs stay pending reconciliation without inventing totals or reopening settled customer holds.

### Targeted credential remediation completed

Rotated only `FURGO_PUSH_WEBHOOK_SECRET` and the matching `furgo-notification-push` trigger header on `public.portal_notification_personal`. No shared service-role/Auth/OpenAI/Vault/retry/VAPID key rotation. Existing authenticated CLI3.5.0 and a temporary write-blocking transaction coordinated the two consumers;commit waited for authentication probes to accept the new credential and reject the old/unauthenticated calls. The probe's unsupported event shape returned skipped,so no notification was sent. Measured transition after writer lock **9.384s**;do not misrepresent this as zero writer delay. No persistent coordination object,new infrastructure or migration.

All other **38 secret digests unchanged**,execution=false digest preserved. All **11 hosted function bundles/JWT settings unchanged and ACTIVE**. Provider secret configuration increased numerical versions only:AI functions24→25,automation3→4,notification-push25→26;other counters likewise+1. This is the previously accepted metadata behavior,not a code redeployment. Existing service availability/authentication/bundle preservation checked narrowly;no Email/SMS/WhatsApp or push delivery tests and no full Auth acceptance repeated. Exact metadata in RELEASE_INVENTORY.json.webhookCredentialRemediation.

Current owner-held `~/Furgo_Backup/notification-secrets.env` updated privately with only the new webhook entry,permissions0600;no values in Git/chat/report/log output. Verified original SQL backups remain untouched and historical;their embedded old credential is revoked. Recovery must use the current private source to bind both consumers before notification activation. No new backup/restore drill. Targeted official references:[Edge secrets](https://supabase.com/docs/guides/functions/secrets),[database webhooks](https://supabase.com/docs/guides/database/webhooks).

### Concrete release candidate and focused checks

`js/legal-content.js` contains the confirmed local1.1 metadata;`service-worker.js` changes only the cache name to `furgo-pages-v4-ai-text-20261230` so the existing network-first update replaces the old Furgo cache while retaining unrelated caches. Existing customer chat UI,approved legal wording and API contracts unchanged. **12 metadata/registration/cache/publication-boundary checks PASS**. Prepared `supabase/wp0910/HOSTED_COORDINATED_LEGAL_PUBLICATION.sql` uses existing `furgo_ai_apply_privacy` for the exact two approved drafts,then synchronizes registration metadata last,preserves required_terms_version NULL,all historical receipts/documents/financial state,and never grants consent/enables AI. Exact transaction passed in the isolated local fixture with ROLLBACK;wrong-date/conflicting-disclosure guards rejected. This is preparation evidence only,not hosted publication. Existing PostgreSQL16 fixture limitation remains;accepted hosted17 contracts were reused.

Public static-file probe returned403,so no fresh deployed hash/content was inferred. This is not evidence of a website outage and does not replace the future real deployed-client check. No publication was attempted;existing accepted public1.0 evidence and current hosted1.0 configuration are retained.

### Final Git integration and publication sequence (planned,not authorized/executed)

1. Approve the exact **24-file** final local inventory,then stage only that allowlist,check credentials/integrity and create the focused local commit `Prepare coordinated Furgo text AI release and durable production pricing`. Existing e2a93ba release commit remains parent/history. No staging/commit performed in this package.
2. Review actual final SHA and obtain separate coordinated frontend/legal release authorization. Current remote/local main both bc2770653404cfee29af4daeb8a8f25fd241392b;integration e2a93ba is14commits ahead/0behind. No committed conflict exists;recorded dirty original Main files/assets unchanged. A non-force push of the approved descendant SHA to origin main can publish without checkout/reset/merge in original Main. Recheck ancestry and actual Cloudflare Pages furgo-web-app production branch before any approved push. No whole-chain `db push` or migration replay.
3. After separately authorized frontend publication,verify actual Cloudflare deployment/served hashes,V1.1 bilingual policy dates,Manage AI and cache/client transition. Both public generation and rollouts stay off. Registration deliberately fails closed during any brief frontend/hosted-metadata mismatch;coordinate the next step promptly.
4. Only after that verification and separate owner approval,owner executes the prepared dated legal/registration transaction once,with Director b8ef59f6-a404-4d5d-8538-b2591c295953 prefilled. SQL cannot verify the website/execution secret. Verify returned metadata/public wording and preserve every existing consent record. If anything fails,stop with generation off;do not silently reset consent,downgrade published legal records or backdate.
5. Seek separate final production admission/rollout/execution approval. Acceptance/images remain off;existing five text maintenance jobs remain configured. No paid acceptance replay is necessary merely to release. Ordinary evidenced pricing changes will then use Manage AI without SQL/deployment.

Full allowlist/hashes and function preservation are in existing RELEASE_INVENTORY.json;approved legal/date/rollback-fixture results in existing LEGAL_PREPARATION.json. Excluded caches,credentials,private rotation files/backups and unrelated Main work. Targeted literal checks found neither revoked nor replacement credential in candidate files;no credential-pattern findings.

**Exactly ONE next owner action:** Approve the focused final local release-candidate commit from the finalized RELEASE_INVENTORY.json. This authorizes local staging/commit only;no push,merge,legal publication or public AI activation.

Measured preparation window 2026-12-30T02:21:37.794487+00:00→2026-12-30T02:35:17.657894+00:00:**819s**;earlier initial scoped inspection was not separately timed,so no precise full-turn wall time is invented. Credential transition independently measured above.


## WP09.10 — owner push and served frontend verification PASS (2026-12-30T03:23:02.632686+00:00)

Owner personally pushed reviewed commit `722d4ebd481babef677959a5cc9ece81542180a1` to GitHub main;remote independently matches that exact SHA. The reported credential-helper warning did not prevent the completed push. No assistant push/merge/commit or credential change in this receipt step.

Production `https://furgo.app/` now serves exact committed bytes for6focused files:legal metadata,service worker,Manage AI settings,and3approved AI/legal modules. Browser-read verification confirmed Privacy1.1/Terms1.1 in English andBahasaMelayu,30December2026/30Disember2026 effectiveness/update dates,AI sections/Energy restrictions and no draft-preview banner. Cache code is `furgo-pages-v4-ai-text-20261230`. This is actual served frontend/public Privacy/Terms publication on the confirmed date,not a claim that the still-pending hosted AI registry was published. No Cloudflare deployment ID was queried;served hashes andrendering are the evidence.

Focused read-only hosted state:registration Terms/Privacy remain1.0,required_terms_version NULL;bothAIrequired versions NULL,ai-text-v1publicdocuments0. Production/admission/rollouts/images remain disabled;round14/USD.02 unchanged. Existing execution=false secret digest verified without reading/exposing its value. No provider request,hosted mutation,new migration,paid test or repeated historical suite. Accepted202migration/UI/realchat/credential-remediation evidence preserved.

The publicfrontend/hosted-registration mismatch now needs prompt coordinated synchronization;new registration intentionally fails closed until versions match. The prepared transaction uses only already-approved legal drafts andsettings/audit mechanisms,grants no customer consent,preserveshistorical records/financials and leavesAIoff. It must execute on30December2026MYT;otherwise stop for a revised date. No replay ofMigration202or earlierSQL.

**Exactly ONE next owner action:** Approve the prepared hosted legal/registration synchronization transaction in Furgo Dev (oefhrnzwyocslrtpgnia),using HOSTED_COORDINATED_LEGAL_PUBLICATION.sql;no AI activation or paid calls. The transaction remains unexecuted pending this separate approval.

After separate approval and successful owner execution of that one guarded transaction,only final owner production admission/rollout/execution approval remains. Do not repeat paid acceptance simply to release. All approved deferrals and2unverified historical provider costs remain retained. Existing reports/register updated with this receipt;postcommit documentation is not staged/committed/pushed.


## WP09.10 — hosted legal/registration synchronization verified PASS (2026-12-30T03:30:00.883963+00:00)

With explicit owner authorization,executed the exact reviewed `wp0910/HOSTED_COORDINATED_LEGAL_PUBLICATION.sql` once on Furgo Dev/oefhrnzwyocslrtpgnia (SHA25604d78ce858f4343eb69d9b74be637fa7d44d3a53792cec49daf9e63fb435f079). Complete guarded transaction committed;no schema/migration execution,deployment or paid provider call. Publicfrontend was already verified at722d4eb.

Registration Privacy/Terms/internalpolicy versions now1.1,URLs pointto1.1,effective/update dates30December2026;policy_published=true,required_terms_version remainsNULL. Existing customers were not forced into a new global acceptance rule. New registration nowmatches deployed1.1frontend metadata. Both service consent documents are published asai-text-v1 with approved exactdisclosure MD5 9402f78d76215e06469b93bbf926fb7e and matchingrequired versions. One coordinated publication audit record. No customer consent granted.

Independent read-only postflight:all2existing consent events preserve exact MD5 e03241f5fcba5ed49795f54cdcb8686c;all2historical documents preserve98af0969c563385f42d9a5850d455328;corrections remain0. Financial preservation passed inside the reviewed transaction. Existing202migration hashes unchanged. Bothnewdocuments approved/requiredversionmatches=true,published30December2026MYT.

Execution=false digest verified without reading the secret value;production_enabled=false,bothrolloutsdisabled,acceptance=false,imagesdisabled. Lifetime14attempts/USD.02 unchanged;remaining86/USD.48. No history reset,no activation,no liveAIcall,no Git staging/commit/push. Maintenance and all approved deferrals untouched;2unknown historical provider costs staypending. Structured result/baseline/postflight recorded inexisting RELEASE_INVENTORY.json,LEGAL_PREPARATION.json andgate registry.

**STOPPED before final AI activation.** Separate final owner approval for AI production admission,public rollouts and execution. Stop here;no activation,acceptance dispatch,image activation or paid testing authorized by this synchronization.


## Furgo AI Stage1 production activation PASS (2026-12-30T03:37:30.077859+00:00)

Explicit owner-approved activation completed in Furgo Dev/oefhrnzwyocslrtpgnia at **30December2026,11:37:30MYT**. Existing execution flag istrue;existing audited production setter and both rollout RPCs atomically enabled normal production and `all` customer rollout. Pet Assistant/AI Nutritionist eachconfigurationv3,pricingv1;Instant(gpt-6-luna/none)andThink(gpt-6.1-terra/low)enabled. No additional migration,Edge code deployment,source change orGit staging/commit/merge/push. Only these existing deployment records updated to reflect launch.

Public Privacy/Terms1.1 and eachservice'sai-text-v1remainrequired. Read-only access check under the approved registered owned-pet customer found both modes available/eligible. Without fresh public ai-text-v1consent,can_generate/can_exchange/rewardclaimremainfalse asrequired;historicalsyntheticconsentdoesnot satisfypublicconsent. No customer consent granted byCodex. Existing100Energy manual per-service reward/interval rules,1Coin→100Energy,independentwallets andreservation/settlement/refund/recovery preserved. Existing Director emergency Stop RPC/authorization remains;accepted Stop andconcurrency tests reused,not repeated on liveproduction.

Activation transaction financial/consent snapshots matched. Initial postflight unchanged:3wallets/300Energy/1Coin/7executionentries/2consentevents. Existing202migrationhashes and722d4eb releasecommit/source/approvedUI/legalwording preserved. Durableproductionpricing qualifications4,no calendar-expiry reintroduced;existing production request/rate/cost/profile safeguards retained. Production budget behavior remainsAlertOnly(overallMYR10/day300/month,Pet6/180,Nutritionist4/120);no accidental acceptance cap applied to normal production.

Acceptance remainsdisabled14attempts/USD.02,remaining86/USD.48;no reset. Images remainoff inbothapplicationandSQLeligibility,capacity0,imagejobsdisabled. Standard/global explicit-no-breakpoint no-cache-write/no-tools profile unchanged;unexpectedusage/profile stillfailsclosed. All5approvedtextmaintenancejobshealthy/enabled;optionalestimates/imagejobsstilloff.

Both Edge endpoints ACTIVE/JWTtrue **v26** and unauthenticatedPOSTs rejected401 beforeproviderdispatch. All11functionbundles/JWTsettings unchanged;provider-managed numerical counters increased1 withtheexecution secret configuration (automationv5,etc.),not a code redeploy. Other38secretdigests unchanged. No credentials printed. No paid/provider requests initiated;initial productioncountattempts0/permits0. Fouractualservice/modeacceptance results and allfocusedfinancial/security/UI/pricing evidence reused.

**Stage1activationblockers:none identified.** Customers must giveexplicitconsent andmeetordinaryowned-pet/Energy eligibility;this isrequired access behavior,not a launchblocker. Allapprovedfeature/recoverydeferrals retained;2historicalprovider costs remainpendingwithout inventedreconciliation. Fullactualpostflight/function/customer-access evidence is recorded inexisting RELEASE_INVENTORY.json.stage1ProductionActivation,LEGAL_PREPARATION.json andgate registry. No further owner action required to complete activation.


## WP10 — identity and Director instructions: local PASS,hosted release pending

Canonical selected-pet identity fixes missing name/species and birthday/adoption age qualification. Shared mandatory safety remains authoritative;custom settings and retrieved knowledge cannot grant data/financial permissions. Three private RLS tables/ten restricted RPCs and immutable per-request versions are indispensable because existing prompt functionality had no draft/publication/history store. No historical migration or financial/activation record is modified. New Migration203: `20261230040603_wp10_ai_instructions_identity.sql`,SHA256`2d2c8e9037dfdc3117aa3566c5af012c2d039ef86a7b5f1b04c8269d01d4d26b`. All202historical hashes and accepted four-case provider evidence match. Original Main protected hashes match.

Independent Pet Assistant/Nutritionist identity/rules/data-access drafts;shared/service relevant knowledge CRUD with audit;mock Test,Publish and new-version rollback implemented. Runtime publication applies to subsequent requests without redeployment;in-flight versions remain pinned. Existing nine Manage AI tabs retained plus AI Instructions. Customer layout/Thinking/Stop/recovery preserved;only “Response complete.” success notices removed.

Focused local acceptance:49SQL+25application+10handler+7concurrency+12browser=103PASS,0fail,0provider calls. Complete migration installed in isolated PostgreSQL16.16 clone;hosted17 verification remains pending. No full suites/backups/provider acceptance repeated. Detailed exact file inventory/results in existing RELEASE_INVENTORY.json.wp10Instructions and tests/wp10/RESULTS.json. Measured retained implementation window at this record:1820seconds from 2026-12-30T04:06:03.275096+00:00;earlier investigation start not retained,so this is a lower bound rather than a fabricated total.

**Exactly one current owner action:**run the complete guarded Migration203 once in Furgo Dev/oefhrnzwyocslrtpgnia SQL Editor(actual Director UUID prefilled),return`wp10_installation`. Embedded ten fingerprints/role boundaries/RLS/seed heads/preservation must pass. Production remains on accepted Stage1 until this receipt;no hosted mutation,deployment,commit,push or paid call performed by WP10. Then release only two compatible AI bundles,prepare focused commit/owner push,and verify live served frontend/access. Keep live rollout and text maintenance as accepted;images/cache writes/acceptance disabled. All approved deferrals and pending historical provider costs retained.


## WP10 — Migration203 hosted verified;two AI functions deployed PASS (2026-12-30T06:57:15.754431+00:00)

Owner installation receipt accepted:all10contracts/role boundaries match,RLS=true,threev1/revision0heads,knowledge0,requestbindingtrigger1,oldcontextunchanged,live/financialpreservation=true. No replay or repeated migration validation. OnlytwoAIfunctions deployed individually asv27/JWTtrue. Bundles:Pet`b5e7ed6d2aaec6a794d7cc22f6856ded27c7d0e878c28af7f079018ef20e01cf`,Nutritionist`dbe2c64fd7bdab87fd59aeea83cc0af904aaaea268300e935ac696a992bdf313`. Fourteen downloaded entrypoint/shared sourcefiles match accepted local bytes. Nineunrelated functionbundles/JWT/settings/versions/status and39secretdigests unchanged. Executionremainedtrue;no new secret or activationchange.

Fourmissing/invalidJWTchecks401;twoCORSpreflights200. Focusedread-only hostedstatus retainsproduction=true,bothallrollouts/config3,publicai-text-v1required,fourdurablequalifications/no revocations,acceptance=false14attempts/USD.02,imagesoff,fivetextjobson. Aprivatefunction was correctlydenied totheread-onlyDBrole;usedtable-readstatuswithoutchangingpermissions. No authenticatedpaidWP10semanticbehavior claimed;103localchecks andacceptedfourcaserealproviderevidence reused. Providerdispatches/paidtests/hostedSQLmutationsbyCodex=0.

Detailedreceipt,versions/hashes,sourcepackaging,focusedchecks,timing andlimitations:tests/wp10/HOSTED_RELEASE.json. Deploymentphasewalltimeatthisrecord:8209seconds,includingownerresumeinterruption;activeexecutionnotcontinuouslymeasured. Localimplementationwindowpreviously1820secondsisretained.

Remainingboundary:focusedlocalreleasecommit,oneowner-operatedguardedGitPush,thenproductionfrontendverification. NoadditionalSQL,activation,paidtestorconsentpublicationrequired. KeepStage1liveandallapproveddeferrals/images/cachewrites/acceptancedisablementunchanged.


## WP10 — production release verification PASS (2026-12-30T07:34:46.970344+00:00)

Owner pushed `188cf11d10c506aef19d58a6b1555d9007ebd9b2` to Main;remote ref verified. Commit29files. Production exactbytechecks returned200for`js/furgo-ai-chat.js`,`js/pages/admin-ai.js`,`js/pages/admin-ai-instructions.js`,`service-worker.js`;cache`furgo-pages-v5-wp10-instructions`. Allthreeapproved legalmodulesalso200/unchangedhashes. Productionbrowserrendersloginwithnoobservedconsoleerrors;directAIInstructionsroutecorrectlyredirectssigned-outvisitorstologin. NormalwebclientretrievalpassedafterbarePythonUserAgent403;nohosting/securitysettingchange.

Migration203ownerreceiptandAIv27/JWTtruebackenddeploymentalreadyverified;reuse14packagedsourcechecks,nineunrelatedfunction/39secretdigestpreservation,103focusedlocalchecksandfourpreviousrealchatcases. NoadditionalSQL/deployment/activation/providerrequest/fullsuite. NormalStage1livecontrols/maintenance remainasaccepted;acceptance/images/cachewritesoff;allfinancial/consent/pricing/historyanddeferralsretained. NoauthenticatedDirectorwalkthroughornewpaidWP10identitysemanticgenerationclaimed. Nooutstandingdeploymentblockeridentified.

Fullpostpublicationevidenceinexistingtests/wp10/HOSTED_RELEASE.json,RELEASE_INVENTORY.json.wp10Instructions andgateregister. Finalreceiptupdatesarelocaldocumentationonly;noadditionalstage/commit/push. Originalreleasedcommitandall203migrationfilesremainunchanged. Activeexecutiontimewasnotcontinuouslymeasured;retainedimplementationwindow1820secondsanddeploymentwallwindowincludingresumeinterruptionremainrecordedwithoutmisstatingownerwaitingasactivework. **WP10complete;no furtherowneractionrequiredfordeployment.**


## WP11 — local acceptance complete; Migration204 owner boundary (2026-12-30T08:52:51.340807+00:00)

Single approved additive migration: `supabase/migrations/20261230075620_wp11_personalization_data_context.sql`; SHA-256 `efcaed559b137d136cfe2cf98308565a48483aa714510daa6133f4f5091015bd`. All203 historical migration hashes match; local total204. Installation remains inert and preserves existing live text controls, financial/consent history, request instruction versions and acceptance counters. No hosted SQL or provider calls have occurred in WP11.

Confirmed missing Instant fallback corrected for both services. Completed authorized dated data/aggregation, generic-versus-owned-pet Nutritionist context, optional confirmed per-pet preferences with revision/reset/deletion protection, validated existing-feature/Local Finder navigation and responsive chat refinements. Existing exact counting, Energy and provider safeguards reused unchanged. Food/water quantities remain unknown where sources record only intake counts; no fabricated unit conversion. Optional preferences require explicit confirmation and notice; legal/consent versions unchanged.

Focused local PASS:103application +52SQL +5concurrency +20browser =180checks; final isolated fresh install and nine contracts pass. PostgreSQL16local/17hosted caveat; no new paid semantic or authenticated production walkthrough claimed. Evidence/inventory: `supabase/tests/wp11/README.md`, `RESULTS.json`, `FILE_HASHES.json`, and existing release inventory `wp11Personalization`. Historical accepted real-provider cases and old QA remain preserved.

Only current owner action: execute complete Migration204 once in Furgo Dev and return `wp11_installation`; Director UUID prefilled. Stop on error. Compatible two-function deployment and frontend release follow only after receipt. All approved image/cache-write/Marketplace/automatic-expanded-memory/Account Deletion/Auth-secret-recovery deferrals remain open. Measured wall time since retained baseline: 55.7minutes, including waits; earlier investigation is not included in that lower-bound measurement.


### WP11 hosted backend verified — 2026-12-30T12:41:28.656134+00:00

Owner Migration204 receipt accepted:9contracts/roles match,private RLS/cascade/inert install and protected snapshots pass;production/all rollouts retained,acceptance disabled14/USD0.02,images disabled. No replay. Both AI functions deployed individually asv28/JWTtrue;all14packaged files per function match tested local source. All9unrelated function records preserved and39secret digests unchanged;7Supabase-managed timestamps changed only. Both unauthenticated POSTs401 and production CORS200. Read-only controls confirm published ai-text-v1,4durable qualifications/0revocations and existing5text maintenance schedules;image jobs off. No provider calls or hosted SQL mutations by Codex.

Frontend awaits focused local commit and one owner Git Push from parent188cf11;remote main still188cf11. No additional SQL or activation action required. Existing test/result/historical evidence retained. Exact44-file inventory and deployment evidence are in the existing release inventory and `supabase/tests/wp11/HOSTED_RELEASE.json`. Paid WP11 semantic and authenticated production UI tests are not claimed. Next boundary:owner Git Push,then served-byte/cache/access verification.


### Approved WP11 amendments — 2026-12-30T13:06:18.236466+00:00

Local/backend PASS;frontend publication pending. AI Instructions is second with existing content keys and Director enforcement retained;four AI notification routes corrected. Response Copy buttons and their own spacing/clipboard handler removed;native selection retained. A single canonical shared JavaScript language policy drives immutable server prompt language and local safety/identity/clarification/estimate replies,plus frontend personality/greeting/urgent prompts. Priority is current explicit request,current identifiable customer message,recent authorized customer conversation language,then English. English/Bahasa Melayu/Chinese and mixed messages supported. Unidentifiable server input uses at most3authorized history pages;lookup failure/no established language defaults English. Website,knowledge,profile,personality and editable rules are not language authorities. Established button labels remain unchanged.

Focused amendments only:57language/affected handler +17tab/notification +8offline browser =82PASS/0FAIL. Original180WP11 evidence and204migration hashes unchanged. Exact preflight payload/settlement tested with mock providers in both services/modes;no paid semantic test claimed. No SQL,new migration or paid request. Both functions finalized asv30/JWTtrue with15matching packaged sources each;9unrelated function records and39secret digests unchanged. Initialv29 packaging put the module outside Functions;CLI correctly refused extraction. Moved canonical module to existing_shared path with frontend re-export,then verified finalv30 safely. Existing text generation remains live;no admission,image,cache-write,financial,legal or maintenance control changes.

Evidence and exact inventory:`supabase/tests/wp11/AMENDMENTS.json`;original results remain historical,not overwritten. Measured wall time from first retained amendment artifact:12.5minutes,excluding initial inspection. Focused follow-up commit then ONE owner guarded Git Push from remote main188cf11 covers both local WP11 commits. After owner push,verify production assets/cache/access;no additional owner SQL or paid call required.
