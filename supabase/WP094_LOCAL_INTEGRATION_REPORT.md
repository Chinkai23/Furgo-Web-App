# WP09.4R final local acceptance — PASS

Resumed from the previous stop without repeating migration installation. All seven imported migrations and all189 original files retain their recorded hashes; current inventory196. No production migration or application implementation was changed during this resumption.

## Confirmed fixture cause and correction

The favorites failure was **RLS visibility**, not rejected-write corruption. A dedicated rollback control showed the unchanged saved payload/version exists to the administrator while an unenrolled authenticated SELECT sees zero rows; the unchanged registration pre-request guard rejects that user with PT403. The original assertion passes for fully enrolled users. No policy, assertion or production function was weakened.

The test-only enrollment helper seeds synthetic verified Auth identity/phone, non-login password marker plus password-setup receipt, current policy receipt, adult confirmation and completed enrollment. All existing password and policy completion triggers remain active; no legacy-account exception or enrollment bypass is used. Original test assertions are preserved; only actor setup changed. The initial helper omitted password evidence and was corrected when the real completion trigger rejected it. Browser fixture MIME/selector corrections affected only the offline test harness.

## Completed focused evidence

- Seven affected document tests0142/0143/0144/0145/0146/0148/0151 PASS: versioned writes, stale/duplicate versions, payload validation, direct-write RLS rejection, ownership isolation and atomic Pet Profile/document deletion preserving other pet references.
- Explicit unenrolled RLS visibility/API denial control PASS; enrolled positive controls PASS.
- Mock handler/actual local SQL contracts PASS for both services: one/multiple owned pets, deletion of one/last profile, restored eligibility after addition, direct/stale no-pet rejection without reservation/charge, emergency responses and missing-usage recovery. Eight normal mock calls plus one missing-usage mock; zero real provider calls. Missing usage retains the hold and has no settlement entry.
- Financial/consent PASS: two Coins debit exactly once on replay,200 Energy credit to Nutritionist, Pet Assistant wallet unchanged, existing Credit snapshot unchanged, withdrawal denies reservation without changing balances. This preserves ordinary legacy Credit snapshots; it does not import or qualify unapproved0155 Credit-ledger features.
- Enrolled synthetic fixture reproduces the existing Director dashboard positive and customer/anonymous denial checks. Existing WP08 nine-tab/UI and other role evidence remains valid because those source contracts were unchanged. No broad role/export/image suites repeated.
- Offline browser PASS: both no-pet empty states/approved Add Pet route, privacy settings/no automatic reward, eligibility refresh; actual app.js imports and login route renders with mocked SDK and external transport blocked. Approved Pet Chat/shared navigation remains unchanged. Prior WP09.4 strict handler TypeScript/app.js syntax evidence is reused.
- Both SQL/module image eligibility controls remain disabled. Final isolated-QA cleanup disables text rollout, acceptance admission and enrollment; automation remains disabled. Counters and uncertain holds were retained, never reset/refunded. Production switches were not touched. Original-main/AI references,189 prior migration hashes and184 protected container snapshots matched; see final-preservation.json.

Evidence lives in tests/wp094r: enrolled-results.json, registration-control.sql/results, application-results.json, financial-consent.sql/results, browser-results.json, final-controls.json and final-preservation.json. Earlier failure logs are retained as historical observations, not current acceptance failures. Previously installed196-migration chain evidence is reused. Shared acceptance-round concurrency is unchanged and reuses WP09.2 evidence; current mock dispatch exercised its actual permits and reconciliations.

## Candidate hosted preparation and remaining gates

Candidate inventory:196 filenames/hashes in tests/wp094r/inventory.json (189 baseline plus seven imports). This is not an apply-all instruction. Actual hosted schema/history/data must determine missing approved migrations and reconciliation for duplicate0027/0035 versions, effective RPC/RLS definitions and legacy wallet writers. Remaining18 untracked main migrations were not imported. No corrective migration is required by the completed tests.

Text Edge candidates: pet-assistant-chat and ai-nutritionist-chat/shared AI modules. Preserve main registration changes: furgo-registration, furgo-send-whatsapp and furgo-whatsapp-webhook with their shared registration modules; review related existing email/auth deployment dependencies during preflight. Retain furgo-ai-automation disabled pending scheduled-job qualification; retain furgo-ai-image/assets disabled for later image qualification.

Configuration names/inventory: server-only independent FURGO_PET_ASSISTANT_OPENAI_KEY and FURGO_NUTRITIONIST_OPENAI_KEY; SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY; FURGO_AI_EXECUTION_ENABLED; private acceptance round/certificates; exact-model approved pricing/usage bound evidence; Auth/JWT/gateway, private RLS, legal/consent versions, monitoring/alerts and emergency controls. Automation additionally requires FURGO_AI_AUTOMATION_ENABLED/SECRET, FURGO_AI_SCANNER_SECRET and FURGO_AI_AUTOMATION_ALLOW_LIVE_FX. Image receipt/verifier keys and WASM qualification remain deferred with image gates, not enabled for text. No secret values are included.

No newly confirmed local integration defect remains in tested scope. Remaining text-release blockers are hosted migration/data/writer preflight, backup/restore, legal/privacy-request approval, live model/account/pricing/bounds, real usage/billing/streaming/Stop/provenance and controlled deployment/activation. Normal pet/legacy-ledger compatibility on real production-like data still needs hosted preflight; this local fixture is not proof of all existing financial provenance. USD0.50/100 acceptance limits, prepaid/no-recharge and production Budget Alert Only policies remain. Account Deletion and its balance/retention treatment remain DEFERRED; production image qualification remains deferred.

Next step requires owner approval for hosted deployment **preparation/preflight**, not deployment/SQL execution, paid testing or activation by implication. No hosted/provider/paid/push/production operations occurred.

Measured resumed wall window from first enrollment fixture write through final control/hash verification: **702.6 seconds**, excluding initial reads and subsequent documentation/commit overhead. The long-running mock harness completed successfully; elapsed includes local Docker RPC overhead.

Exact commit scope: seven approved migration imports; existing WP094_LOCAL_INTEGRATION_REPORT.md, WP091_EXECUTION_ROADMAP.md, WP091_MASTER_GATE_REGISTER.md/json; directly related tests/wp094r fixture/runners/logs/inventory. No changes to application source, existing migrations or original workspaces. Local integration merge remains652fba4ac30cd22ecef6dbd71c1cb7240a6b079e; the acceptance/import commit is its child and reported in Git/final response.

---

Historical checkpoints follow (superseded where explicitly resolved above):

# WP09.4R required dependency integration — acceptance stopped

The seven approved migrations were imported byte-identically. All189 existing hashes are preserved; final current inventory is **196**. The other18 main-only migrations were not imported. No existing migration was changed and no new corrective migration was created. The complete196-file chain installed in filename order in a newly isolated furgo-wp094r-db/Auth environment, confirming installation compatibility and resolving the missing document/pet RPC definitions. Earlier WP09.4 missing-file status below is historical.

**Focused acceptance stopped on its first test failure**, as instructed. The reused 0142_version_favorites_security.sql test exited3 at its final authenticated row assertion: `Rejected write changed data` (PL/pgSQL inline block line43; source file line45). It creates synthetic Auth users but does not complete registration or enroll them as legacy users. The combined0169+ registration contract installs restrictive authenticated policies using furgo_registration.current_access_allowed(). The assertion uses authenticated SELECT and can therefore fail because the saved row is invisible. This test result alone does not establish payload mutation or a schema defect. No assertion or production RLS was weakened, and no acceptance retry was performed.

Minimal proposed next action: correct only synthetic actor setup to satisfy the existing registration contract, retain the incomplete-registration denial control, then rerun the focused document/pet/RLS tests and remaining approved application/financial acceptance. This is an acceptance-fixture correction, not a proposed new migration. If a genuine writer or lifecycle defect is then reproduced, stop for scoped correction approval. No additional migration dependency has yet been shown indispensable.

Not executed after the stop: remaining six document/pet tests, combined no-pet/mock text, ordinary Coin/Credit/Energy, consent/Director, shared runtime/routing/browser and SQL image-disablement acceptance. Existing valid WP01–WP09.2 evidence remains reusable but cannot be labeled fresh combined acceptance. Prior WP09.4 strict TypeScript and app.js syntax checks remain valid; no application files changed in WP09.4R. Production AI, automation and image controls were not enabled. Account Deletion and image production qualification remain deferred.

Imported filenames / SHA256:

- `0142_version_favorites.sql` — `0a2de7279edcd7426384d5c6cee52c11d66bc14ddc7124cf44d8fcef394a20ff`
- `0143_prepare_customer_documents.sql` — `fcf31d04dd15baf1267dce014b460f383be66313fb9f1025366f9af15ef316fe`
- `0144_version_marketplace_cart.sql` — `a94f9163d024b985b0a171eb8e6ed848c266cffc58cc103f9b6e725132c4c6d2`
- `0145_delete_pet_with_care.sql` — `34940b873695d6a38d4db438250def793eedede39e8d277abaf7c8b0142744c3`
- `0146_version_pet_assistant_history.sql` — `163cbe5ecb89d929ed762c531369139ec6921e89016fd669d077d04ca26d5d21`
- `0148_version_masked_payment_methods.sql` — `f1ebf92590d4025be66de8ebe83209bc97bd127234d22bfa3a8a8f778af179b1`
- `0151_version_subscription_previews.sql` — `412d72d552f7cbb3763a424a969ade9246c5356288f37cd9e648078faae48440`

Evidence: [inventory](tests/wp094r/inventory.json), [migration install](tests/wp094r/migration-install.json), [first test](tests/wp094r/0142_version_favorites_security.sql), [failure log](tests/wp094r/0142-results.txt), [test result index](tests/wp094r/document-test-results.json). Setup runner creates a fresh local QA environment; it contains no persisted credential values. Test command: docker exec -i furgo-wp094r-db psql -XAtq -v ON_ERROR_STOP=1 -U supabase_admin -d postgres < supabase/tests/wp094r/0142_version_favorites_security.sql.

Current candidate hosted inventory is the196 local migration files, subject to actual hosted-history/schema preflight; not an apply-all list. Duplicate0027/0035 versions still require history reconciliation. The original214-file union is not the approved deployment set. Required Edge/configuration inventory and text blockers in the prior report below remain applicable. No additional Edge/function/configuration change was made. Hosted preparation is premature until the local acceptance blocker is resolved.

Exact WP09.4R changes: seven listed migration imports; tests/wp094r/setup.py, inventory.json, 0142_version_favorites_security.sql, 0142-results.txt, document-test-results.json, migration-install.json; this report; existing WP091_EXECUTION_ROADMAP.md and WP091_MASTER_GATE_REGISTER.md/json. Earlier uncommitted WP09.4 documentation remains present. No local commit was created because acceptance did not pass. Branch HEAD remains652fba4ac30cd22ecef6dbd71c1cb7240a6b079e.

Measured elapsed from import inventory creation to verification: **111.0seconds**, excluding initial inspection/report-save overhead. All writes were confined to the approved new integration worktree and new local QA environment; original Main/AI workspaces,189 original migrations, retained QA environments, reservations and holds were not written. No hosted, live-provider, paid, push or production operation occurred.

---

# WP09.4 local integration checkpoint — BLOCKED

Committed-branch integration completed; combined application acceptance is blocked on owner disposition of required uncommitted main migration dependencies. No full integration acceptance pass is claimed.

## Inputs and result

Original main: bc2770653404cfee29af4daeb8a8f25fd241392b. AI:3b65b6026e2ff07138694b3004172994361fb4f2. Both original references/workspaces remain unchanged. New branch:codex/furgo-ai-text-integration. New worktree:/Users/CKdesign/.codex/worktrees/furgo-ai-text-integration/Furgo Web App. Necessary local merge commit:**652fba4ac30cd22ecef6dbd71c1cb7240a6b079e** (two-parent merge retaining both approved histories). No push.

The3/10 committed divergence merged automatically. app.js review confirms main's expectedUserId session fence, CAPTCHA selection and Google handler remain alongside AI setup/routing/Director access. No text merge conflict or CSS conflict occurred. Application syntax and strict TypeScript handler checks passed. Existing WP07/WP08 UI and UI01 content were retained without redesign. No additional application correction was made.

## Asset and dirty-main disposition

Approved AI Icon-36.png is retained byte-identically. Original main's different untracked asset remains in place and has no current JS/styles.css reference in main; integrated shared.js references the approved icon only for Pet Chat. No rename/copy is necessary for current usage. If the unused main icon is later adopted, give it a distinct filename. No asset was discarded or overwritten.

All original main committed/uncommitted/untracked work remains intact. Only the committed nine-path main delta entered this candidate. The missing dependencies are not simply a naming conflict: current app-data-sync calls save_versioned_customer_document and delete_pet_with_care, while neither has a definition anywhere in the189 committed migrations. Main's0143/0145 define them;0142 is prerequisite.0143 explicitly warns it is preparation-only and blocks old writers. Later0144/0146/0148/0151 replace shared document/key/stamping logic needed by current cart/history/payment/subscription callers. Importing only one RPC definition is not a safe complete solution. Main's other untracked financial/service migrations are not implicitly approved for inclusion.

**Owner decision needed:** approve importing/reviewing the required existing main dependency subset (0142,0143,0145 and effective0144/0146/0148/0151 document definitions), plus any prerequisites demonstrated by that selected graph; explicitly decide whether the remaining Phase4–6 ordinary Coin/Credit/service features belong to this integration. Those existing migration files would be copied byte-identically, not rewritten. A new corrective migration, if subsequently indispensable, requires separate approval. No such new migration has been proposed or created here. This is why full compatibility tests stop at this checkpoint.

## Migration inventory

Actual merged branch:189 migrations, each matching the original approved integration hash. Main has189 on disk,164 shared names (all hashes equal) and25 main-only untracked files. Candidate filesystem union:**214**. Neither inventory is a hosted apply instruction. Duplicate0027/0035 versions remain; no renumbering or migration execution occurred. The existing25 AI-only migrations remain as recorded in WP09.3/WP09.2. Main-only candidate filenames are:

- `0140_customer_status_audit.sql`
- `0141_version_supplier_contacts.sql`
- `0142_version_favorites.sql`
- `0143_prepare_customer_documents.sql`
- `0144_version_marketplace_cart.sql`
- `0145_delete_pet_with_care.sql`
- `0146_version_pet_assistant_history.sql`
- `0147_version_admin_pet_remarks.sql`
- `0148_version_masked_payment_methods.sql`
- `0149_guard_legacy_financial_snapshots.sql`
- `0150_guard_unbacked_service_refunds.sql`
- `0151_version_subscription_previews.sql`
- `0152_contain_legacy_service_writes.sql`
- `0153_contain_privileged_service_writers.sql`
- `0154_manual_coin_topup_review.sql`
- `0155_credit_ledger_foundation.sql`
- `0156_pass_entitlement_foundation.sql`
- `0157_pass_credit_settlement_foundation.sql`
- `0158_service_booking_foundation.sql`
- `0159_service_pricing_capacity_foundation.sql`
- `0160_service_reservation_release.sql`
- `0161_reservation_expiry_foundation.sql`
- `0162_expired_reservation_state_guard.sql`
- `0163_local_finder_rejection_deletes.sql`
- `0168_marketplace_whatsapp_enquiries.sql`

Hosted preflight must later inventory actual schema/migration history, resolve duplicate-version registration, select only missing approved migrations, verify effective RPC/RLS and wallet-writer definitions and existing data/backups, then get explicit owner SQL approval. Do not replay189 or214 files against hosted Supabase. No assertion of combined migration install compatibility is made while the dependency set is unapproved.

## Focused evidence and remaining work

Completed now: committed merge; app.js semantic diff review; node --check js/app.js PASS; strict TypeScript check of shared AI handler graph PASS;189 migration hashes verified; approved Icon36 and independent disabled image code preserved. No SQL/runtime/browser/role/financial suite was repeated because the missing dependency graph prevents a representative combined test environment. Existing WP01–WP09.2 evidence remains reusable but is not a new combined acceptance result.

Still required after dependency approval: isolated selected migration upgrade; startup/shared registration-session-routing regression; Customer/Admin/Store/Driver boundaries and Director nine-tab access; Pet Chat navigation; both mock text services/owned-pet lifecycle; ordinary Coin/Credit/shared wallet and separate Energy reconciliation; pet deletion/document concurrency and isolation; consent/history/withdrawal; emergency/unknown outcomes; USD0.50/100 permits and independent image disablement. Run only dependency-affected checks. No unresolved new local code defect was confirmed beyond the missing migration inventory/runtime-contract blocker.

Production AI/automation configuration was not enabled. Image module eligibility remains false and no SQL flag was changed; both image controls remain gated. Existing local SQL image/permit evidence is reused, not reexecuted. Account deletion remains owner-deferred; privacy/legal activation and normal pet/financial/security protections remain mandatory. All later image requirements remain recorded.

Candidate Edge inventory: pet-assistant-chat and ai-nutritionist-chat/shared AI modules for text; preserve main registration/auth modules and existing notification functions. furgo-ai-automation remains separately disabled pending scheduler/secrets/operational acceptance; furgo-ai-image and pinned assets remain disabled for later qualification. Hosted deployment/configuration is not authorized. Exact model/account/pricing/bounds, real usage/billing/streaming/Stop/provenance, privacy-request process/approved legal versions, backup/restore, main writer compatibility, legacy Energy cutover and hosted security/monitoring remain text blockers.

## Exact changed paths and time

The merge changes these nine paths relative to the AI parent:

- `js/app.js`
- `js/pages/register.js`
- `js/registration.css`
- `js/registration.js`
- `supabase/functions/_shared/registration-http.mjs`
- `supabase/functions/_shared/registration-request.mjs`
- `supabase/functions/_shared/registration-whatsapp.mjs`
- `supabase/tests/0169_registration_browser.py`
- `supabase/tests/0170_auth_hooks_local.mjs`

Additional uncommitted documentation in this new worktree only:WP094_LOCAL_INTEGRATION_REPORT.md; WP091_EXECUTION_ROADMAP.md; WP091_MASTER_GATE_REGISTER.md/json (carried forward with owner-approved WP09.3 deferral and updated checkpoint). Original AI worktree planning edits remain untouched. No extra implementation files, migration files, cache/private data or main untracked changes were imported.

Observed elapsed from new worktree directory creation through report preparation:**86.3 seconds**; initial request reading is excluded. QA containers, reservations, retained holds and prior evidence were not written. No hosted, provider, paid, staging beyond the authorized merge's internal index work, pushes or production operations occurred. The merge commit is the sole local commit created. Stop pending owner approval of dependency inclusion; hosted preflight is recommended only after focused local integration acceptance passes.

## Exact finalized file inventory

- `supabase/WP094_LOCAL_INTEGRATION_REPORT.md`
- `supabase/WP091_EXECUTION_ROADMAP.md`
- `supabase/WP091_MASTER_GATE_REGISTER.md`
- `supabase/WP091_MASTER_GATE_REGISTER.json`
- `supabase/migrations/0142_version_favorites.sql`
- `supabase/migrations/0143_prepare_customer_documents.sql`
- `supabase/migrations/0144_version_marketplace_cart.sql`
- `supabase/migrations/0145_delete_pet_with_care.sql`
- `supabase/migrations/0146_version_pet_assistant_history.sql`
- `supabase/migrations/0148_version_masked_payment_methods.sql`
- `supabase/migrations/0151_version_subscription_previews.sql`
- `supabase/tests/wp094r/0142-enrolled-results.txt`
- `supabase/tests/wp094r/0142-results.txt`
- `supabase/tests/wp094r/0142_version_favorites_security.sql`
- `supabase/tests/wp094r/0143-enrolled-results.txt`
- `supabase/tests/wp094r/0143_customer_documents_security.sql`
- `supabase/tests/wp094r/0144-enrolled-results.txt`
- `supabase/tests/wp094r/0144_marketplace_cart_security.sql`
- `supabase/tests/wp094r/0145-enrolled-results.txt`
- `supabase/tests/wp094r/0145_delete_pet_with_care_security.sql`
- `supabase/tests/wp094r/0146-enrolled-results.txt`
- `supabase/tests/wp094r/0146_history_security.sql`
- `supabase/tests/wp094r/0148-enrolled-results.txt`
- `supabase/tests/wp094r/0148_masked_payment_methods_security.sql`
- `supabase/tests/wp094r/0151-enrolled-results.txt`
- `supabase/tests/wp094r/0151_subscription_previews_security.sql`
- `supabase/tests/wp094r/ai-fixture-results.txt`
- `supabase/tests/wp094r/ai-fixtures.sql`
- `supabase/tests/wp094r/ai-request-fixture.sql`
- `supabase/tests/wp094r/application-results.json`
- `supabase/tests/wp094r/application.mjs`
- `supabase/tests/wp094r/browser-results.json`
- `supabase/tests/wp094r/browser.cjs`
- `supabase/tests/wp094r/document-test-results.json`
- `supabase/tests/wp094r/enrolled-results.json`
- `supabase/tests/wp094r/enrollment-fixture.sql`
- `supabase/tests/wp094r/final-controls.json`
- `supabase/tests/wp094r/final-preservation.json`
- `supabase/tests/wp094r/financial-consent-results.txt`
- `supabase/tests/wp094r/financial-consent.sql`
- `supabase/tests/wp094r/inventory.json`
- `supabase/tests/wp094r/migration-install.json`
- `supabase/tests/wp094r/registration-control-results.txt`
- `supabase/tests/wp094r/registration-control.sql`
- `supabase/tests/wp094r/resume.py`
- `supabase/tests/wp094r/setup.py`

## Local commit finalization

Recovered after automatic approval review could not run because of a usage limit; the interrupted command was not executed and no commit existed. Reused completed acceptance without rerunning tests. The46-file approved inventory,196 migration hashes, staged integrity and credential-pattern checks were verified. This report and the approved inventory are included in the dedicated local commit titled `Integrate required Furgo document and pet lifecycle dependencies`; its full SHA is recorded in Git and the final response. Original branch references are unchanged. Recorded final-controls evidence confirms text, image, automation and acceptance-round disablement; no production configuration was accessed or changed. No hosted/provider operations or push occurred. Account Deletion and image production qualification remain deferred.
