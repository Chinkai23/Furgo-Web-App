# WP09.5 hosted deployment preparation — disabled text deployment candidate

Baseline: codex/furgo-ai-text-integration @03c8c41935650ceb1af22062a1fc0f3546579376. All196 migration bytes match HEAD. No acceptance suites repeated. **Preparation complete; database execution is blocked until the target, history/baseline and backup decisions below are resolved.** No hosted mutation or live provider call was performed.

## A. Actual hosted findings (2026-12-27 UTC)

The authorized connector identifies organization Furgo and project oefhrnzwyocslrtpgnia, named **Furgo Dev**, ACTIVE_HEALTHY, ap-northeast-2, PostgreSQL17.11.0.003. This matches js/supabase.js's configured project ref. The name does not prove its production designation: owner must confirm this exact target before backup/deploy.

Migration API returns an empty list; both supabase_migrations schema and schema_migrations relation are absent. Existing schema is populated, so empty history is not an empty database. No history repair was performed. furgo_ai schema, AI bucket and both AI chat Edge Functions are absent. Coin wallets and legacy Pet Assistant Energy account/reservation/ledger tables exist with RLS; no new Credit ledger/account tables were found. This does not classify or reset legacy Credit snapshots.

Eight targeted public function definitions match MD5 fingerprints from the accepted196-migration QA schema: registration pre-request, favorites, document-key predicate, document writer, cart writer, delete_pet_with_care, subscription writer and shared-data stamp. Pet version column/trigger and relevant restrictive document/cart/subscription policies exist. Thus **do not replay the seven imported migrations** solely to fabricate history. This establishes effective contracts, not proof that each historical file/data update ran.

Compared scoped policies:27 textual differences reduce to auth.uid qualification; hosted policy dependencies resolve to auth.uid. One additional hosted pet-edit restriction (Other owners pet edits use remarks RPC) must be preserved. Three local Pet Taxi settings policies are absent hosted; two local AI legacy-history owner policies are expected absent with AI schema. Do not replace hosted policies wholesale with the local catalog. Pet Taxi discrepancy is a baseline clarification; no correction or import of unapproved main migrations is authorized. RPC role grantees are comparable; local administrator/grantor identity differs. Registration pre-request is configured on authenticator. Auth hooks exist, but actual Dashboard hook URLs, JWT lifetimes, signing settings and service config are not exposed by these reads and still need owner verification.

[Evidence](wp095/HOSTED_PREFLIGHT_EVIDENCE.json) contains catalog metadata/hashes and Edge revisions only, with no customer rows or secret values. [Read-only SQL](wp095/READ_ONLY_PREFLIGHT.sql) allows owner rechecking if connection access later fails.

## B. Ordered SQL candidate and exact inventory

[196-row CSV](wp095/MIGRATION_DEPLOYMENT_INVENTORY.csv) records every filename, version, SHA256, observed status, execution decision, dependency and verification. It separates164 baseline files (not selected; historical application unknown), seven current-contract-matching imports (no replay), and25 candidate new AI files below.

The conservative accepted **AI schema unit** is25 ordered files, not196. Later text reservation/history/dashboard functions refer to image tables/accounting wrappers, so disabled image foundation SQL remains part of this unmodified unit; installing structure is not image activation or Account Deletion implementation. Splitting that unit to omit image migrations would require a new reviewed dependency/design change, outside this package. Sequential order below is conservative, not a claim that every file has only one dependency. The baseline must include the verified document/pet chain, current registration/roles, Coin/legacy Energy and notification contracts before this unit.

| Candidate filename | Version | Unit order |
|---|---|---|
| 20261215043717_furgo_ai_shared_foundation.sql | 20261215043717 | 1 |
| 20261215045943_furgo_ai_financial_foundation.sql | 20261215045943 | 2 |
| 20261215053653_furgo_ai_consent_conversations.sql | 20261215053653 | 3 |
| 20261215070000_furgo_ai_context_mappings.sql | 20261215070000 | 4 |
| 20261215070100_furgo_ai_execution.sql | 20261215070100 | 5 |
| 20261216011415_wp05_ai_safety_nutrition_actions.sql | 20261216011415 | 6 |
| 20261216093000_wp051_pet_switch_safety.sql | 20261216093000 | 7 |
| 20261216100000_furgo_ai_private_images.sql | 20261216100000 | 8 |
| 20261216112348_furgo_ai_pet_image_isolation.sql | 20261216112348 | 9 |
| 20261216112751_furgo_ai_retirement_message_fencing.sql | 20261216112751 | 10 |
| 20261217005529_furgo_ai_image_reconciliation_read.sql | 20261217005529 | 11 |
| 20261217080000_furgo_ai_image_writer_provenance.sql | 20261217080000 | 12 |
| 20261217080100_furgo_ai_account_cascade_retirement_guard.sql | 20261217080100 | 13 |
| 20261217160000_furgo_ai_image_accounting.sql | 20261217160000 | 14 |
| 20261217180000_furgo_ai_image_lock_order_and_sweep_bound.sql | 20261217180000 | 15 |
| 20261218080000_furgo_ai_image_execution.sql | 20261218080000 | 16 |
| 20261219090000_furgo_ai_history_image_references.sql | 20261219090000 | 17 |
| 20261221090000_furgo_ai_customer_interface.sql | 20261221090000 | 18 |
| 20261221093000_furgo_ai_chat_interface.sql | 20261221093000 | 19 |
| 20261222150000_wp081_management_dashboard.sql | 20261222150000 | 20 |
| 20261222160000_wp082a_model_reward_fx_management.sql | 20261222160000 | 21 |
| 20261222170000_wp082b_management_controls.sql | 20261222170000 | 22 |
| 20261222180000_wp083_statements.sql | 20261222180000 | 23 |
| 20261222190000_wp084_automation.sql | 20261222190000 | 24 |
| 20261226120000_wp092_pet_eligibility_acceptance.sql | 20261226120000 | 25 |

**None is executable approval.** Absent history prevents a safe generic db push; duplicate0027/0035 prefixes also prevent treating local file count as CLI history. Do not rename, consolidate or rerun migrations. Owner must approve either a selected owner-run SQL ledger with exact file hashes, or a separately reviewed history-baselining procedure, before changes. Reconcile relevant baseline schema/data from a secure schema export/restore; preserve hosted-only policies and existing wallet writers. Any missing baseline contract or real incompatibility needs a scoped disposition. No corrective migration is established by current evidence.

The legacy Energy cutover function is a separate balance-affecting action, **not migration apply**. Its snapshot/reset/guard semantics require reviewed live balances/holds, drain, backup and separate explicit owner approval. Do not invoke it, change real balances or release retained reservations during preparation. Do not seed QA actors/certificates or mock Energy into hosted data.

## C. Backup and recovery prerequisites

Project plan tier, existing recovery points and PITR entitlement were not returned by available connector tools. Owner must inspect Dashboard Database→Backups and billing; no Pro/Free/PITR assumption or paid upgrade is approved. Official guidance: paid plans offer scheduled database backups; Storage object bytes need independent backup. [Supabase backups](https://supabase.com/docs/guides/platform/backups).

Before SQL, owner approves and performs:

1. Confirm target/ref, plan and maintenance window; record current production Git/static version, eight Edge versions/hashes below, Auth/API/Storage/cron settings and existing recovery-point time.
2. Create verified complete schema/data backup including public financial/customer/pet/order/booking records, Auth users/identities/password hashes, registration/audit, roles/grants and migration-history absence. Retain a manifest of counts/checksums and bounds. Protect exports encrypted/off-repo with restricted access. No values/connection passwords in Git, chat or shell history.
3. Default CLI db dump excludes managed auth/storage and omits data/custom roles unless explicitly requested; it is not a complete backup. Use provider-supported full backup or reviewed privileged logical export with explicit Auth/data/role coverage and separately captured managed-schema customizations. A pg_dump service-file connection can keep credentials out of argv; exact permissions/coverage must be verified, errors must stop the backup. Do not assume an Auth API user list replaces password/identity backup. [CLI dump reference](https://supabase.com/docs/reference/cli/supabase-db-dump).
4. Independently preserve all existing Storage objects and metadata/policies/bucket settings with object hashes and versions where supported. Current AI bucket is absent; existing non-AI Storage still matters. Do not delete objects or quarantine fixtures.
5. Securely inventory secret names, owners, source-vault locations and rotation/version references; owner ensures recoverable values in an approved secret store. Function/env/Auth provider config is not assumed recoverable from database backup. Custom-role passwords also need secure independent recovery.
6. Rehearse restore into an explicitly approved isolated target, checking constraints/RLS/grants, Auth relationships, customer/pet/booking/order records, Coin/Credit/Energy/holds, Storage retrieval and function/config compatibility. Existing WP09 local clean-install evidence is reusable for schema expectations, **not** production backup/restore acceptance. No restore/new resource is authorized now.
7. Rollback plan: disable new execution, admission and schedulers; retain unknown outcomes/evidence; revert only compatible Edge/static versions. Do not drop financial tables, blindly reverse migrations or restore old Energy after cutover. Database restore can discard subsequent business transactions and requires owner reconciliation/approval. Check current http-extension schema placement during restore; recent changelog requires extensions for new installs.

## D. Edge deployment inventory

Minimum initial new text functions: **pet-assistant-chat** and **ai-nutritionist-chat**, directories supabase/functions/<name>, index.ts entrypoints. Both use the shared handler/foundation/provider/engine/store/safety/nutrition/history/actions graph. They are absent hosted, so this is creation, not replacement.

| Function/action | Secrets/config by name | Auth/JWT | Deployment action after approval | Verification |
|---|---|---|---|---|
| pet-assistant-chat | SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, FURGO_PET_ASSISTANT_OPENAI_KEY, FURGO_AI_EXECUTION_ENABLED=false | Keep JWT verification enabled; handler also validates Auth user; test deployed gateway/user JWT compatibility | supabase functions deploy pet-assistant-chat --remote=oefhrnzwyocslrtpgnia | Disabled503; no cost/reservation; authorized/foreign/no-pet/consent/Stop checks only during approved internal qualification |
| ai-nutritionist-chat | Same platform names; independent FURGO_NUTRITIONIST_OPENAI_KEY | Same as above | supabase functions deploy ai-nutritionist-chat --remote=oefhrnzwyocslrtpgnia | Same, plus null selected-pet path and shared conversation isolation |
| furgo-ai-automation (not initial minimum) | SUPABASE_URL/SERVICE_ROLE_KEY, FURGO_AI_AUTOMATION_ENABLED=false, FURGO_AI_AUTOMATION_SECRET, FURGO_AI_SCANNER_SECRET, FURGO_AI_AUTOMATION_ALLOW_LIVE_FX=false | Handler authenticates custom secret; scheduler JWT/gateway decision needs explicit qualification, no silent verify_jwt override | Later separate deploy Dashboard action and disabled scheduling only after approval | Disabled503, unauthorized denial, job fencing/alerts; no physical cleanup/FX calls until separately approved |
| Existing eight functions | Preserve their current secret/config sources and verify_jwt settings | Preserve current auth/webhook boundaries | No redeploy for initial AI-only scope | Availability/version unchanged; any separately proposed auth replacement needs exact bundle diff and regression |

CLI command examples follow the [current official reference](https://supabase.com/docs/reference/cli/supabase-functions-deploy). Local help/version verification was blocked because this CLI attempted writing telemetry outside the permitted workspace; the installed version was not established. Owner must verify its help/target flags before later use, or use Dashboard Deploy for each named function. Never use deploy-all, --prune or overwrite hosted non-AI functions.

Current hosted inventory (preserve; full entrypoint/version/hash evidence is linked above):

| Function | Version | verify_jwt | Bundle SHA256 |
|---|---|---|---|
| furgo-registration | 23 | false | 3463db8e12bfa119c16b94023637ad5d0aa76872b976e311e5a0bcc2f087309f |
| furgo-whatsapp-webhook | 5 | false | cdb823e2a1f63026f136e0fafd338dce53fd36bb00e4d11cfad979c29980aa5f |
| furgo-auth-usage-job | 22 | false | d0299a1c72a29f6e5989295afd32776489a269cc447d484e2572ef6bd19cd4a5 |
| furgo-resend-webhook | 21 | false | 420675dc785c1613920b311f9e7096c4e4dfd2359976621146f09f854f3c2c13 |
| furgo-send-whatsapp | 6 | false | b2d5a3e355994d62c666237a5e99b1fa5cc05dde82bcd787752a4915e474542c |
| notification-config | 7 | true | 7eef8e27b40c3f5f7ab6c72232b065536a931cb7244edab2664d9a33b16b30d1 |
| notification-push | 7 | false | b306688cf84b9848cfbf9393f56c1d674a38f926b58d731f17b26f138d32e017 |
| furgo-send-auth-email | 22 | false | 4afc4be7d58e33bc649b6897bc39132221121adaf1dc515e1acf521f1cbfbb83 |

Main's registration changes are already in local baseline, but hosted parity is **not established by version number**. furgo-registration, furgo-send-whatsapp and furgo-whatsapp-webhook share changed registration helpers. If a later deployment proposes replacing them, compare source/bundle and approvals first; do not silently update them as part of AI deploy.

Actual text image-module dependencies: handler imports imageCapability; engine imports aggregateUsage; these load pure image-token/validation modules. The text path does not initialize ImageMagick/WASM or call image upload/count/generation. Do not deploy furgo-ai-image or package/run its WASM as a text prerequisite. Preserve source/assets and both SQL/module image eligibility controls false; text's shared env switch must not enable image dispatch.

## E. Secrets, OpenAI and configuration

No secret values were read, printed, created or changed. Platform env keys remain server-only. Keep independently revocable Pet Assistant/Nutritionist credentials in Supabase Edge secrets and owner-controlled vault; rotate separately, never reuse the unrelated avatar key. Preserve historical key/provenance references. Future verifier/scanner key rotation must preserve immutable receipt verification; image keys are not required for the disabled initial text functions.

Owner checklist: company-owned OpenAI Project; two approved independent service keys; minimal key access; manual prepaidUSD5, auto recharge disabled; monthlyUSD75 **Alert Only**. Do not substitute alert thresholds for a hard cap. No project/key/billing/credit action occurs here.

Official model pages checked2026-12-27 list gpt-6-luna with none and gpt-6.1-terra with low reasoning support and text input/output. [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra). Actual company-account access is unverified. Documented standard input/cached/output per million: Luna0.10/0.01/0.50USD; Terra1/0.05/5USD, plus applicable cache-write/premium conditions. No rates were activated. Recheck exact request tier, cache settings, reasoning/usage and all billable categories before certification.

Live acceptance requires a reliable all-cost authorization bound/certificate, locked pricing/FX and USD0.50/100 shared admission. The text byte estimate is not proven exact tokenization; a certificate evidence string alone is not proof. Existing actual-cost calculations use aggregate input/cached/output and need reconciliation for any additional billed category before financial correctness can be asserted. Existing real-provider request/usage provenance also remains P-05 work. Keep round disabled/no real certificate until these are resolved. Retain unknown permits and Energy holds, no reset/refund/redispatch; further paid testing requires separate approval.

Initial config: database rollout disabled for both services; Edge execution false; image module and SQL eligibility false; automation jobs/scheduler disabled. FX remains locked/approved manual unless live FX separately authorized. Retain current registration pre-request and existing role grants. Review Auth token lifecycle/API key compatibility and frontend service-worker cache transition during hosted qualification. No actual hosted secret existence or flag values are asserted for absent AI functions/schema.

## F. Ordered procedure and qualification boundaries

1. **Read-only preparation:** owner confirms target designation and plan/recovery access; resolve baseline/history/Pet Taxi policy discrepancy and produce exact selected SQL ledger. Do not turn empty history into automatic196-file deployment.
2. **Separate backup/restore approval:** perform C, validate manifests/restore and access boundaries; approve downtime/drain and targeted rollback.
3. **Separate database approval:** recheck catalog immediately before changes; execute only signed-off25-file AI unit plus any separately approved prerequisite reconciliation. Verify each file's objects/ACL/RLS, defaults and existing wallet/data invariants; abort at unexpected schema/error. Keep cutover uncalled and all controls disabled.
4. **Separate Edge/config approval:** provision only required secret names through private owner channel; deploy the two new functions disabled; preserve all eight existing functions. Verify503/no cost, gateway, private schemas and no image access.
5. **Hosted/internal qualification after deployment:** actual Auth/role/no-pet/consent/history/Stop/financial/old-client/cache tests; approve legacy cutover semantics and replacement callers separately. Qualify required recovery/monitoring operations (manual approved operation or separately qualified automation); do not enable all eight jobs by default.
6. **Separate OpenAI acceptance approval:** demonstrate reliable cost bound and usage/provenance pipeline first, fund/configure approved project, then bounded synthetic text acceptance across both services. Stop atUSD0.50 authorized exposure or100 requests, whichever first; no expanded budget implied. Reconcile actual usage and billing before release.
7. **Explicit text release decision:** only after applicable gates pass; independent service rollout and emergency controls. Image and Account Deletion remain deferred under existing gates. Scheduling, GitHub push and public activation each require their own approval.

## G–I. Remaining blockers, owner actions and time

Deployable prerequisites are the new disabled SQL/Edge artifacts after baseline/recovery resolution. They are not provider acceptance or public activation.

Mandatory unresolved text gates:09-06 history/baseline reconciliation; D-01 verified real backup/restore; D-02 hosted cache/client transition; D-03/D-04 target/secrets/Auth/deploy/operational approval; L-01 legal publication/consent and operational privacy-request handling; L-02/L-03 actual pet deletion/legacy financial references and ordinary wallet/cutover compatibility; L-04 hosted Director/customer authorization; P-01–P-05 real account/models/pricing/cost bounds/streaming/Stop/usage/billing/provenance. No new product defect was established in this package. All account-deletion and image-specific deferrals remain recorded, not passed.

Owner next actions: confirm Furgo Dev ref is the production target; inspect plan/backups/PITR; approve targeted baseline/history clarification and a complete backup/restore method. **Actual backup, restore, SQL execution, Edge deployment, billing/keys, paid tests, Git push and activation remain separately unapproved.** No corrective migration or paid upgrade is requested by this report.

No continuous task timer was started, so full wall-clock elapsed cannot be reliably stated. Tool execution timestamps/timings remain in the conversation; no test/runtime estimate is substituted for measured elapsed. No acceptance suites, backup or restore were executed. All196 migration hashes match approved HEAD; original workspaces, QA evidence/reservations and Git index were not modified. Only this plan/supporting catalog data and justified gate/roadmap notes are local documentation updates.

Measured observation window: first explicit UTC clock reading2026-12-27 00:12:27 through 2026-12-27T00:15:39+00:00, **193seconds**. This excludes earlier preflight activity and is not represented as the full task elapsed time.
