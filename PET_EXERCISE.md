# Pet Exercise • local checkpoints

Base 44c567d7d6066bc2128236e303815e2bad8b221f on codex/furgo-pet-exercise.

1. Keep the tracker outside pet-care-pages.js renders. Store owner, pet, UUID, active time and segmented fixes in IndexedDB. Guard account changes and worker reloads. Recover interrupted walks at the last checkpoint.
2. Finish locally before retrying the same UUID via an additive SQL RPC. Merge pending and confirmed sessions by ID with read-only historical totals in Pet Care and Home. Keep manual entries independent. Restrict legacy document reads and isolate new routes.
3. Check interruption, GPS, offline retries, display units, history, role isolation and compatibility locally. Review migration, backup, restore and device tests before release.

## Local checkpoints

Git staging was blocked at index.lock. The three cumulative patches under /private/tmp/furgo-exercise.cIdc6aoY are temporary review copies. The V2 checkout holds all changes.

- Stage 1 • Restored and compared 332 application and migration files against the Git baseline in an isolated directory.
- Stage 2 • js/pages/exercise-controller.js owns sensors, wake lock, timing and retry. exercise-store.js handles checkpoints and daily totals. exercise-ui.js binds the tracker and history. Home, Pet Care, sign-out, index and worker use the same session state.
- Stage 3 • Synthetic controller and worker tests passed. Existing Pet Care, push/navigation, and recovery checks passed. App module linking and whitespace checks passed. PostgreSQL initdb failed at shared memory allocation. Chrome headless exited 134. SQL and device gates remain open.

## Recovery and data

Recording requires visible foreground access. Hidden pages and long gaps interrupt recording. Resume creates a new segment. Recovery stops at the last committed checkpoint. Offline Finish moves one UUID into the account outbox atomically. Online, visible and timed retries use that same UUID. Auth and registration still apply to cold startup. Recovery after an offline reload can require reconnecting and signing in.

One active session per owner uses a revision and tab lease. Pending records remain scoped to the original account and browser. An inaccessible pet blocks its upload. Checkpoints can be lost to browser eviction. Same-origin scripts can read device storage. Successful uploads clear the pending copy. New sessions are retained until pet or account deletion via cascade. Approve retention, deletion and disclosure wording before release. Explain route sensitivity and map viewport requests. Keep coordinates, notes and tokens out of logs.

Read historical daily totals as recorded, including manual adjustments. Preserve stored precisions, use existing Malaysia end-day rules and avoid estimating missing activity. Hide browser-only routes without account binding. The restrictive policy narrows direct reads of legacy records. Review privileged document readers separately. Admin reporting should use totals only.

## Owner release steps

1. Create a private database backup including profiles, app_data, policies, functions and grants. Restore to an isolated test database. Check document counts and sync versions, registration function and pet ownership keys. Apply supabase/migrations/20261230233000_pet_exercise.sql there. Use synthetic fixtures with supabase/tests/pet_exercise_security_local.sql only in the disposable database. Check anonymous, gated, owner, second customer, staff and admin access to the table, both RPCs and legacy records. Check pet deletion, concurrent writes, conflicting replays and lost responses. Review every privileged app_data reader from the diagnostics before asserting owner-only privacy.
2. After review, apply the complete migration once in Hosted Supabase and run supabase/diagnostics/pet_exercise_verify.sql in full. Compare the legacy aggregate counts with the backup. Review the local branch and publish through the normal owner workflow. Release the frontend and worker together. No Edge Function is required.
3. For rollback preserve unsynced devices and back up new sessions. Roll back the exercise client and worker through the reviewed release workflow. Retain the private table, session rows and legacy owner policy. Revoke authenticated execution on the new RPCs if necessary, then verify denial and unrelated Pet Care access.

## Device acceptance

Use synthetic walks on iOS Safari, iOS Home Screen, Android Chrome and installed Android PWA. Check permission denial, stationary noise, slow movement, weak fixes, no GPS, precise 1 km boundary, battery saver, wake release and reacquisition. Switch Wi-Fi and cellular, lose tiles, pause, navigate, background, force close, refresh and update the worker. Verify recovery excludes uncertain time and route bridges. Finish offline across Malaysia midnight, repeat Finish, sign out, switch accounts and retry on two tabs and devices. Verify history totals, manual notes and legacy routes. Check Home, other Pet Care forms, Health, AI, authentication, Marketplace, registration gates, synchronization and push.

Run node on supabase/tests/pet_exercise_local.cjs and supabase/tests/pet_exercise_worker_local.cjs. Controller checks use simulated browser storage and sensors. Worker checks use synthetic network and cache APIs.

## Pre-release verification update

- Owner-verified Chrome Phase 1: **PASS** — IndexedDB checkpoint was written before browser restart; recovery invented no GPS route.
- Owner-verified Chrome Phase 2: **PASS** — real Chrome reload recovery, offline Finish, account isolation, lost-ACK retry and duplicate synchronization passed. These owner-run checks were not repeated.
- Isolated real Chrome service-worker update: **PASS** — v1 installed and controlled the test page. During an active-session marker, v2 installed as `waiting`; the existing client stayed controlled and was not reloaded. After closing that client, v2 activated and controlled the next client. The worker intentionally does not call `skipWaiting`, so an open client can defer activation. This verified the lifecycle guard with an isolated local profile, not physical mobile behavior.
- Hosted Supabase metadata compatibility: **PASS, read-only** — `public.app_data` and `public.pet_profiles` exist and have RLS enabled; the current registration-access function is present and callable by authenticated users. The proposed exercise schema, table and RPCs are absent, so this migration is not applied. No existing `app_data` policies have the migration's policy names. Existing broad table grants remain mediated by RLS. Existing pet-care save/delete RPCs are separate from the proposed SELECT restrictions. The exercise routes are not returned by the reviewed privileged pet-context functions. Service-role credentials bypass RLS by design and must remain server-only. Hosted migration ledger was unavailable, so migration state was checked by target-object presence rather than ledger version.
- Deployed-frontend compatibility review: **PASS by static review; hosted end-to-end NOT VERIFIED** — current clients read pet-care documents through the owner-filtered versioned path and save/delete through existing actor-checked RPCs. The migration is additive and does not rewrite old values or documents. The restrictive legacy-document read policy intentionally removes cross-customer pet-record access from staff/admin direct reads; owner access remains subject to registration. Release the migration before the frontend so old clients retain their existing RPC paths while the new table and RPCs are introduced. Review Director/Manager/Executive reporting expectations before release because direct reads of private legacy routes/notes become owner-only.

### Migration order and recovery

1. Take and retain a consistent database backup before applying the migration. Include schema, grants, policies, functions, `app_data`, pet profiles and auth references; protect it as sensitive data and do not print route or note contents in logs. Restore it to an isolated database and run the complete migration there first.
2. Confirm the target schema/table/functions are absent, then execute the complete `supabase/migrations/20261230233000_pet_exercise.sql` once in Hosted Supabase after owner review. It is transactional and creates new objects plus restrictive legacy-read policies; it does not backfill or rewrite existing exercise documents. Run the complete read-only `supabase/diagnostics/pet_exercise_verify.sql` afterward and compare legacy aggregate counts with the pre-migration backup. Review its privileged-reader list and test synthetic role/ownership cases before frontend release.
3. Release the reviewed frontend and service worker after the migration is verified. No Edge Function deployment is required. Do not run the migration again if target objects already exist; inspect the partial/complete state and resolve it deliberately.
4. For rollback, first roll back the frontend/worker and preserve unsynced device outboxes. Back up new session rows. Keep the session table and rows, and keep `exercise_legacy_owner` in place so rollback does not restore broad route visibility. If needed, revoke authenticated execution from the two new RPCs after reviewing the exact statements; then verify denial, owner legacy access and unrelated Pet Care operations. Do not drop/cascade exercise data as a routine rollback.

### Physical-device acceptance still required

Use synthetic accounts and routes; check that location remains foreground-dependent and that no missing interval or route bridge is fabricated.

| Platform | Acceptance checks |
| --- | --- |
| iOS Safari | Location permission and denial; foreground GPS; lock/unlock and screen-awake behavior; Wi-Fi/cellular transition; pause/resume; navigation warning; refresh/reopen recovery; offline Finish and retry; verify no claim of background GPS continuity. |
| iOS Home Screen PWA | Repeat Safari checks in installed mode; verify wake-lock availability/reacquisition on the actual OS version, app switching/suspension, worker update and return recovery; confirm finish, account isolation and route privacy. |
| Android Chrome | Permission/accuracy filtering; Wake Lock request, release and reacquisition; screen lock, battery saver and app switching; network transition independent of GPS/map tiles; worker update, offline Finish and same-ID retry. |
| Android installed PWA | Repeat Chrome checks installed; verify wake-lock lifecycle, process suspension/relaunch, worker update activation, durable recovery, account switching and duplicate-free synchronization. |

**Release gate:** local SQL/security, owner-run real Chrome recovery and isolated Chrome service-worker update passed. The owner applied the Hosted migration and its diagnostic completed. Catalog-level Hosted checks now pass. Authenticated Hosted runtime checks and physical-device checks remain outstanding. Backup and restore verification are **SKIPPED by owner decision**, not passed. Do not publish the frontend until the remaining applicable checks are closed.

## Hosted migration preparation

- Final manual SQL Editor file: `supabase/migrations/20261230233000_pet_exercise.sql`.
- SHA-256: `8d0a8f6a773a24f221822ec90981a2c73de05f1bd4393bfe807413b10fe0eedb`.
- Dependencies confirmed in the existing Hosted schema review: `auth.users`, `auth.uid()`, `public.pet_profiles`, `public.app_data`, and `furgo_registration.current_access_allowed()`. The new migration is the last timestamped migration in this branch. Apply it once, in full, after the required preflight checks; run `supabase/diagnostics/pet_exercise_verify.sql` afterward.
- Backup and restore verification: **SKIPPED by owner decision**. This is not a pass and is not a completed safety check.
- Owner reported successful Hosted SQL Editor execution and successful post-migration diagnostics. This assistant performed only read-only Hosted inspection afterward. Commit, push and deployment have not been performed.

## Final Hosted post-migration verification

Project `Furgo Dev` (`oefhrnzwyocslrtpgnia`) was active and healthy during read-only checks.

- **Catalog objects: PASS.** `furgo_exercise.sessions` exists with RLS enabled; `public.app_data` and `public.pet_profiles` still exist with RLS enabled. Session columns, both auth/pet foreign keys, the UUID primary key, owner/day index, duration/distance/source/notes/segments checks and the Malaysia `exercise_day` generated column are present. No exercise-table RLS policies grant direct access.
- **Direct privileges: PASS.** `anon`, `authenticated` and `service_role` have no schema USAGE or direct table SELECT/INSERT/UPDATE/DELETE. `postgres` remains the trusted owner. The RPCs are security-definer functions with an empty search path; anon cannot execute either, authenticated can execute both, and the Hosted default ACL also grants service_role execution. Both RPC bodies still require a non-null `auth.uid()` matching `p_actor` and the registration gate; `finish_pet_exercise` additionally checks that the pet belongs to that actor. Treat service-role credentials as trusted server secrets.
- **Legacy route policy: PASS at catalog level.** The anonymous restrictive SELECT policy excludes `furgo-demo-pet-records`. The authenticated restrictive policy permits that key only for the customer-owned row when `current_access_allowed()` passes. Existing `app_data` registration gating remains present. The registration gate is security-definer with an empty search path and calls both mailbox and account access checks.
- **Data aggregate: PASS for current-state invariants.** The new session table has 0 rows, 0 duplicate IDs and 0 pet/owner mismatches. `app_data` has 2 legacy pet-record rows and 0 missing sync versions. The migration source contains no data rewrite/backfill. A numeric pre/post snapshot was not available here, so exact historical row-count equality was not independently proven.
- **28 privileged `app_data` functions: reviewed.** None returns exercise segments, route fields, coordinates or notes. `delete_pet_with_care` is the sole reviewed function that references `furgo-demo-pet-records`; it returns only the deleted pet UUID and requires actor equality plus ownership of the pet before deleting that owner's documents. The Director insights function's `segments` are product/service analytics, not GPS segments. Two pre-existing anon-executable functions in this set (`apply_pet_taxi_qr_scan` and the marketplace approval trigger) do not return pet routes or notes; the QR function returns before data access for a null caller. These are unrelated existing grants, not new exercise access.
- **Migration conflict: PASS by catalog review.** Both new RPC signatures, the table, the target policies and expected constraints are present; no duplicate target names or partial migration state was found. The observed schema matches the migration's additive DDL. No live data was changed by this inspection.
- **Deployed frontend compatibility: PASS by static review plus current aggregate check; authenticated end-to-end NOT VERIFIED.** Existing Pet Care reads stay owner-scoped and registration-gated; saves and pet deletion still go through their existing actor-checked RPCs. The two legacy documents remain present. No authorized synthetic account credentials/session were available in this environment, so there was no authenticated hosted owner/foreign-owner/gated-user execution. No production test records were created.

### Remaining publication blockers

1. Run authenticated checks with authorized synthetic accounts: owner read/write for an owned pet; foreign customer cannot read or finish for it; gated user denied; retry with same ID is idempotent and changed replay conflicts. Include Director/Manager/Executive/Admin attempts to read another customer's legacy route through direct queries and reviewed APIs. Do not create production test records.
2. Complete the physical iOS Safari, iOS PWA, Android Chrome and Android PWA acceptance checklist above.
3. Owner review and publication through the normal GitHub/frontend workflow remain outstanding. No push or deploy is authorized here.

Backup and restore verification remains **SKIPPED by owner decision**. It is not a pass; it is excluded from the owner's approved release gates.

## Final acceptance runbook

### Authenticated runtime

Use only already-authorized synthetic registered Customer A and Customer B accounts, their synthetic pets, and an already-authorized gated synthetic account. Start in separate clean browser profiles. If the approved accounts/pets are unavailable, record runtime checks as **NOT VERIFIED**; do not create production test records or use real customer routes.

1. As A, open Exercise, finish a short manual duration-only session and a separate GPS session using synthetic movement. Confirm A can read both, history deduplicates by UUID, and retrying the same finished session does not add a second record.
2. As B, confirm B’s history does not include A’s sessions. Attempt to read A’s legacy pet-record key and finish against A’s pet; both must be denied or return no A data. As the gated account, confirm the registration gate denies exercise RPC access.
3. With existing authorized synthetic Director, Manager, Executive and Admin sessions where available, attempt legacy pet-record reads for A. Confirm route and notes are not returned by direct app_data reads or the reviewed privileged readers. Do not probe unrelated production customer records.
4. Verify a saved route remains owner-bound after account switch, a lost acknowledgement retry uses the original session UUID, and exact replay is idempotent. Record only status/result, never coordinates or notes.

### Physical devices

Use the approved secure preview origin only after owner publication; do not deploy as part of this acceptance run. For each platform in the device matrix, record OS/browser versions, installed versus browser mode, permission result, Wake Lock support/reacquisition/release, GPS behavior, network transition behavior, worker version behavior, and recovery outcome. Use synthetic sessions only. Test foreground network changes separately from map tile loading; test screen lock/background as possible interruption, not promised background GPS. After returning, verify recovery uses only committed checkpoints and does not bridge unknown gaps. Finish offline then reconnect and confirm one session UUID appears once. Repeat with account switching and role privacy. Mark every item PASS/FAIL/NOT VERIFIED and keep physical checks pending until exercised on-device.

### Release and rollback

Publish the reviewed frontend and worker only after the owner closes runtime and device gates. During a release, verify the new worker waits rather than reloading an active tracker, and that it controls a fresh client after the old client closes. If rolling back the client, retain the additive schema, session rows and owner-only legacy policy; preserve pending device outboxes for a compatible client retry. No Edge Function deployment is needed. Do not run the migration again.
