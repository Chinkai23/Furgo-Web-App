# Hosted release preparation — Legacy Service Availability

Status: **owner postflight reviewed and passed; database stage verified. Edge Functions and frontend have not been deployed by the agent.** No hosted SQL or release action has been executed. Local acceptance remains approved; previously passed local suites were not repeated.

The intended target is **`oefhrnzwyocslrtpgnia` — Furgo Dev**, region `ap-northeast-2`, status `ACTIVE_HEALTHY`, PostgreSQL `17.11.0.003`. The management API confirmed this exact project reference. Confirm the same reference in SQL Editor before running any supplied SQL. A SQL database named `postgres` does not by itself identify a project.

## Current step: manual read-only preflight

Run **only [01_preflight_read_only.sql](01_preflight_read_only.sql)** now, then return every result set. It starts a read-only transaction and does not create bookings, change switches, call payments, alter roles, expose user identities, read secret values, or modify migration history. Trigger webhook arguments are deliberately not returned because they can contain credentials.

The hosted migration-history API returned an empty list. This does **not** mean the existing schema is missing; the tables are present. It means migration names cannot establish whether the precise prerequisites and role boundaries are installed. Management table metadata does not expose the needed stored function bodies, trigger interactions or policy definitions. The manual preflight resolves that gap without the agent executing hosted SQL.

Expected preflight findings:

- All required functions exist, particularly `current_portal_level(uuid)` and `furgo_ai_service_options(text,text[])`.
- The AI catalog definition matches the accepted WP11 contract, fingerprint `dd1b1703278e473da2cb0d3b9c781b72`. Any mismatch is a review item, not permission to overwrite deployed logic.
- Director resolution returns rank 3; Managers/Executives resolve to 2/1; all `rank_mismatches` are zero. The returned authorization definition must retain its default-deny behavior and protected database role lookup.
- The reserved `legacy-availability` row, new functions and policies are absent before first application. If any exist, stop to determine whether this release has already/partially been installed; the supplied migration is not a rerun script.
- Relevant tables have RLS enabled; audit constraints accept the new action and bounded before/after settings payload. Existing policies are retained.
- Any UPDATE trigger that writes legacy `app_data` mirrors must be checked for historical compatibility before applying the new document guard. The preflight flags likely mirror writes without returning potentially secret-bearing trigger bodies.
- Save the `UNCHANGED_FUNCTIONS`, `EXISTING_POLICIES`, `EXISTING_TRIGGERS` and `DATA_FINGERPRINTS` outputs. The postflight produces comparable outputs. Table counts from metadata are estimates; these SQL counts provide the exact manual baseline. Legitimate traffic may change data between runs and must be distinguished from a migration effect.

Do not run the migration until these results have been reviewed. Do not move to Edge Function deployment until the owner returns successful migration and verification results.

## Complete approved SQL package

- **[01_preflight_read_only.sql](01_preflight_read_only.sql)** — run first, read-only, and return results.
- **[02_approved_migration.sql](02_approved_migration.sql)** — the complete approved 166-line migration, byte-for-byte unchanged from `supabase/migrations/20270101090000_legacy_service_availability.sql`. Supplied for review and later manual execution, not executed here.
- **[03_verify_read_only.sql](03_verify_read_only.sql)** — run manually after the reviewed migration succeeds; return every result before any Edge Function deployment.

Migration SHA-256:

```text
86ec36f30cce1d33ceaef21c1ff03e5b04422d43b6411154d89e0ef97afd8169
```

The migration seeds three strict booleans OFF and a revision, restricts direct writes to its reserved settings key, adds Director-only audited optimistic-concurrency writes, guards actual new canonical inserts and obsolete document additions, preserves historical updates/UPSERTs, wraps the existing AI catalog implementation, and publishes settings changes through the existing Realtime publication. It contains no DELETE/TRUNCATE of business data, no booking UPDATE, no payment/refund change, no old table/code removal, and no future marketplace dependencies.

Its `ON CONFLICT DO NOTHING` preserves a pre-existing settings row rather than silently resetting it. Therefore, an absent reserved row is a first-release prerequisite; do not assume a rerun would force OFF. The postflight must report exactly one row and all three OFF.

The migration is transactional. If SQL Editor reports an error, do not continue, rerun fragments, or deploy functions. Capture the error and transaction status; rollback the failed transaction if SQL Editor leaves it open. Review before retrying. Do not manually delete existing data or the preserved AI implementation to make a rerun work.

Manual SQL Editor application does not automatically provide a CLI migration-history record. Preserve the execution result and approved file fingerprint; do not subsequently run a broad `db push` against the empty ledger.

## What the read-only hosted review confirmed

The relevant hosted table columns, primary keys, data types, RLS-enabled flags and audit check constraints match the approved migration's structural requirements. `service_settings`, the three booking tables, `app_data`, `portal_access`, and `admin_audit_logs` exist. No customer record payloads were fetched by the agent. See [hosted-metadata.json](hosted-metadata.json) for compact evidence.

Six live public frontend assets fetched from `https://furgo.app` match the accepted base `main` exactly: `js/app.js`, `js/app-data-sync.js`, `js/supabase.js`, `service-worker.js`, `js/pages/daycare.js` and `js/furgo-ai-chat.js`. The deployed Supabase client targets the intended project. The deployed service worker is the pre-release `furgo-pages-v13-footer-mascot` shell. Direct `index.html` returned a redirect, so no claim of an HTML byte comparison is made.

The live frontend already contains the existing client-side booking-write containment. Applying the database migration first does not introduce a new client RPC requirement into the deployed frontend. Its existing booking/settings reads, history routes and lifecycle RPC signatures remain unchanged. Old clients may still display legacy booking links until the static release/worker update; new booking inserts are rejected server-side once the migration is applied. The precise new unavailable popup is provided by the new frontend; old clients can continue displaying their existing generic save error. This is a safe rolling compatibility interval, not full UI retirement before the frontend update.

Both deployed AI bundles contain 15 source files. Comparing each downloaded file with main, ignoring trailing newline representation from the retrieval tool, found that the approved shared-handler availability changes are the only differences; no deployed-only functionality would be overwritten by those changes. The deployed Push source also matches main apart from the approved availability changes. All other bundled dependencies match.

This source/schema review supports compatibility. It does not substitute for the pending manual catalog checks, a hosted functional test, or real provider/payment/push execution. No such state-changing test was performed.

## Exact Edge Functions for the later stage

| Function | Observed deployed version | Preserve `verify_jwt` | Update scope |
|---|---:|---|---|
| `pet-assistant-chat` | 31 | `true` | Existing entrypoint plus existing dependencies; only `_shared/furgo-ai-handler.ts` changes |
| `ai-nutritionist-chat` | 31 | `true` | Existing entrypoint plus existing dependencies; only `_shared/furgo-ai-handler.ts` changes |
| `notification-push` | 28 | `false` | Existing entrypoint; only queued legacy booking destination validation is added |

Do not deploy `notification-config`, `furgo-ai-automation`, registration/Auth/WhatsApp functions, promotion packages, an image function, or any other function for this release. Do not bulk-deploy the functions directory. Existing import-map settings must remain unchanged; both AI functions currently report `import_map=false`. Pin the target project explicitly at the later deployment stage because the repository's local `config.toml` identifies `furgo-local`.

Retain all existing secrets and configuration without changing, listing or exporting secret values. The updated source introduces no new environment variable names:

- Existing AI configuration uses `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FURGO_AI_EXECUTION_ENABLED`, `FURGO_PET_ASSISTANT_OPENAI_KEY` and `FURGO_NUTRITIONIST_OPENAI_KEY` as before. Preserve every other installed secret too.
- Existing Push uses `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FURGO_PUSH_WEBHOOK_SECRET`, `FURGO_PUSH_RETRY_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` as before.
- Preserve AI rollout flags, modes, pricing, prompts, consent, history, ownership, streaming, provider selection, image restrictions, Energy/Coin and safety behavior. Availability filters only the three booking recommendations/actions and their configured catalogs.
- Preserve Push webhook/retry authentication, endpoint validation, preferences, queue claims/completion, idempotency, retry/backoff, expiry and invalid-subscription handling. Existing order updates keep `#orders`, so historical service and Marketplace notifications remain independent of booking availability.

Downloaded deployed source snapshots are retained locally outside the repository at `/private/tmp/furgo-service-availability-hosted-review/edge-baseline`. No deployment bundle was uploaded and no function was invoked.

## Preservation review and remaining evidence

Existing canonical bookings are guarded only on actual INSERT. READ/UPDATE/DELETE and UPSERT conflict-updates retain existing authorization and triggers. Existing cancellation/refund, pending-payment completion and expiry functions are not replaced. No standalone live service payment gateway-initiation endpoint was found in the inspected frontend/function inventory; current service payment RPCs require an existing owned booking. The preflight/postflight fingerprints verify that their definitions, grants and existing triggers stay identical.

The `app_data` guard returns immediately for unrelated keys. Service settings other than the reserved key keep existing policies. Marketplace, Local Finder, Pet Taxi order management, AI care discussion, Pet Exercise, Auth, PWA storage, order records and financial data receive no business-data migration. No global service-disable switch is added to those features. Cross-service add-ons on newly inserted legacy bookings obey their own switch.

The original accepted implementation's client-side booking-write containment, pass purchase/redemption restrictions and demo payment limitations remain in place. ON controls visibility and backend admission subject to the existing restrictions; it does not re-enable production service payments.

**Pending before claiming hosted preservation:** review the returned Director helper, all effective policies, trigger interactions, original AI catalog contract, exact data/function fingerprints, and post-migration grants. Merely knowing table columns match is insufficient to declare hosted runtime behavior fully verified.

## Deployment order and pause gates

1. **Now:** owner runs only the read-only preflight and returns all results. Agent reviews compatibility; no hosted SQL is executed by the agent.
2. **After preflight review:** owner manually executes the unchanged complete migration. Keep all three services OFF.
3. **Immediately after:** owner runs the read-only postflight and returns its outputs plus the SQL Editor success/error result. Compare the existing function/policy/trigger/data snapshots. Postflight expected: all OFF, exact role grants, five new availability/helper functions, the public catalog wrapper and its preserved original implementation, three restrictive policies, four enabled guard triggers and Realtime publication membership. The getter must be callable by anon/authenticated/service-role; the setter by authenticated with an internal Director check; internal helpers and the renamed original must not be client-callable.
4. **Pause:** do not proceed to Edge Functions until successful SQL results have been reviewed and the owner directs the next stage.
5. **Later authorized stage:** update only the three named Edge Functions, preserving their existing JWT flags, source dependencies and every installed secret. Verify their versions and focused responses without paid/provider/push actions unless separately authorized.
6. **Later frontend stage:** publish the approved static JS/CSS and service worker together. Exclude `release/`, test fixtures, the local preview server and the synthetic browser client from the production runtime. The existing production `js/supabase.js` must remain in use. Let the PWA update normally; the database already protects stale clients.
7. **After release:** perform owner-approved focused hosted acceptance with appropriate roles, old/new clients and historical orders. Leave all services OFF unless the owner explicitly enables one. Do not exercise real payments, refunds or push sends as casual smoke tests.

No hosted SQL, commit, merge, push, deployment, secret modification or repeat of the previously passed local suites was performed during this preparation.

Documentation reviewed: [Supabase deployment](https://supabase.com/docs/guides/functions/deploy), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security), and [current changelog](https://supabase.com/changelog.md). Relevant current guidance supports per-function deployment and preserving the distinction between function authorization, table grants and RLS. The inspected changelog's recent extension/pooler changes do not affect this additive migration; it installs no extensions and changes no connection setup.

## Owner result received — partial preflight

The owner supplied only `DATA_FINGERPRINTS`; the seven table baselines are saved in [owner-preflight-data-baseline.json](owner-preflight-data-baseline.json). This is a pre-migration baseline, not evidence that the migration ran or that Director/trigger compatibility passed.

Next, manually run [01b_remaining_preflight_read_only.sql](01b_remaining_preflight_read_only.sql). It returns the remaining eleven original sections as rows in a single result set, avoiding SQL Editor's separate-results display issue. It does not repeat the supplied data fingerprint scan. Export/copy all eleven rows. The approved migration and Edge deployment remain on hold pending review.

## Complete preflight reviewed — cleared for manual SQL step

All eleven outstanding sections from the owner execution at `2027-01-01T09:14:31.432979+00:00` were received and reviewed. See [preflight-review.json](preflight-review.json) and [owner-preflight-catalog.json](owner-preflight-catalog.json). Prerequisites and the exact accepted AI catalog contract match. Director/Manager/Executive assignments each have zero rank mismatches; the Director helper denies unknown roles. The reserved settings key, functions and policies are absent, as required for first application. All seven target tables have RLS enabled; audit constraints and the existing Realtime publication are compatible.

The three booking UPDATE triggers call the exact repository-reviewed notification implementation and do not write `app_data`, so no historical mirror interaction was identified. The baseline contains 23 unchanged function signatures, 254 existing policies and 156 existing triggers; the earlier seven-table data baseline remains saved. These will be compared with postflight, rather than treating preflight as proof of post-release preservation. Existing broader read-helper execution grants are left unchanged and do not bypass the new setter's authenticated Director check.

**Next action only:** owner manually runs the entire [02_approved_migration.sql](02_approved_migration.sql) in project `oefhrnzwyocslrtpgnia` and returns SQL Editor success/error. Do not run partial fragments or rerun after an error without review. No Edge Functions or frontend deployment is cleared by this preflight.

After migration success, use [03b_verify_single_result_read_only.sql](03b_verify_single_result_read_only.sql) for the read-only postflight. It packages the same eleven checks from the original verification script into one result set, avoiding the earlier SQL Editor result-tab issue. Do not execute it before the migration. Return all eleven rows before proceeding to Edge Functions.

## Owner-reported migration success

The owner reported `Success. No rows returned` after the manual migration step. This is the expected SQL Editor response for the DDL transaction; it is not itself verification of deployed state. See [owner-migration-result.json](owner-migration-result.json).

**Next action only:** manually run [03b_verify_single_result_read_only.sql](03b_verify_single_result_read_only.sql) in project `oefhrnzwyocslrtpgnia` and return all eleven result rows. This checks strict OFF defaults, effective function privileges, preserved AI implementation, restrictive policies, guard triggers, Realtime membership and the saved function/policy/trigger/data baselines. No Edge Function or frontend release proceeds until these results are reviewed. Do not rerun the migration.

## Postflight reviewed — database stage verified

All eleven owner-supplied post-migration sections were received. See [postflight-review.json](postflight-review.json) and [owner-postflight-results.json](owner-postflight-results.json). Exactly one authoritative availability row exists; Grooming, Pet Hotel and Pet Daycare are all strictly OFF. All seven expected function grant boundaries match, all six returned function bodies exactly match the approved migration, all three new reserved-key policies are restrictive, all four new guard triggers are enabled with the intended event scope, and settings are published through the existing Realtime publication. The renamed original AI catalog implementation retains its exact preflight body fingerprint.

The saved baseline comparison found **no changes** to 23 monitored function definitions/grants, 254 existing policies or 156 existing triggers. All seven tracked record counts and content fingerprints match the pre-migration baseline exactly, including existing Grooming and Marketplace orders, old settings, app_data and portal access. This verifies the recorded migration effects; it does not assert that real payment/refund/provider/push operations were executed.

The database stage is complete. Do not rerun the migration. The next release stage concerns only `pet-assistant-chat`, `ai-nutritionist-chat` and `notification-push`, retaining existing JWT settings and every installed secret. No Edge Function deployment, frontend publication, hosted SQL execution, commit, merge or push was performed by the agent during this postflight review.
