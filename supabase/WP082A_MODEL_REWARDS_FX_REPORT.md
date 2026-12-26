# WP08.2A — Director Model, Rewards and FX Management

**Local implementation and focused acceptance PASS within the existing contracts below.** Only Dynamic Model Settings, Rewards Management and Manual FX Update were added to the accepted Manage AI page. The exact nine tabs remain. No WP08.2B work, production activation, hosted operations, live OpenAI/external FX calls, paid resources, staging, commits, merges or pushes.

Branch `codex/furgo-ai-integration`; HEAD remains `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. Accepted WP08.1/WP08.1R evidence is retained.

## Explicit dependencies identified before implementation

- Existing mode tables/execution code pin input to 4000 tokens / 1200 characters and output to 128–400 Instant / 256–800 Think. These budgets are displayed read-only. Editable budgets require coordinated execution/provider contract changes and remain unavailable; no replacement execution architecture was introduced.
- Energy claims support one claim per Malaysian calendar day, with configurable daily opening minute. Other claim intervals have no existing contract and remain unavailable. Welcome is the first daily claim, not an additional credit.
- Existing Coin check-in used a hardcoded schedule despite existing future-effective reward_versions. The additive migration connects the existing issuer and status reader to that versioned configuration, preserving the same check-in, Coin wallet and shared ledger tables. No replacement reward architecture or manual customer balance-adjustment endpoint.
- New model identifiers/reasoning settings are local declarations only. They may be added and selected as disabled replacements. Actual production eligibility for replacements remains unavailable pending WP09 provider validation and a separately reviewed provider adapter. Existing execution remains pinned to the approved exact model/reasoning pairs. Initial model identifiers/multipliers, 105% buffer and 100 Energy/Coin remain unchanged by installation.

## Configuration and permission contracts

One additive migration: `20261222160000_wp082a_model_reward_fx_management.sql` (185 total). No existing migration modified.

- `furgo_ai_register_model(text,text[],bigint)` validates declaration syntax/reasoning and stores immutable local mock-only validation metadata. CAS protects candidate versions. Every record explicitly says actual_provider_validated=false, production_eligible=false and image_eligible=false; its eight validation categories identify mock/unverified boundaries.
- `furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)` locks the service and expected configuration version, reuses existing immutable pricing publishing, and atomically creates the matching two-mode configuration. Service rollout is preserved, never opened by this UI. Names, supported reasoning selection, model IDs, USD/million input/cached/output rates, availability and multiplier are confirmed together. Fixed budgets and buffer are preserved. The database insert guard also fences the older configuration/activation paths against enabling replacement model/reasoning pairs.
- Existing `furgo_ai_configure_reward` remains the future-effective writer, expected-version lock, reset-minute and validation authority. Three independent reward forms schedule after the latest pending version, never earlier than tomorrow MYT. Coin initial schedule remains 1,1,1,1,5,5,20. Customer Coin labels/opening-state now consume the authoritative status without a layout redesign.
- `furgo_ai_manual_fx(text,bigint)` adds strict plain-decimal lexical validation before calling existing Director override/FX CAS. Rejects exponent notation, whitespace, commas, zero/negative rates, >12 decimals and out-of-range values. Existing typed numeric override is retained for compatibility. No scheduler or provider fetch added.
- `furgo_ai_settings_state()` is the Director-only projection of existing configuration plus model candidates, latest 50 FX rates and latest 100 audit records. Full immutable audit history stays in the private database.

New tables `furgo_ai.model_candidates` and `furgo_ai.settings_audit` have RLS, no client/service-role table grants, immutable update/delete triggers and no customer mutation route. New public RPCs grant EXECUTE only to authenticated and verify existing `is_director()` internally. Important writes require frontend confirmation with reviewed values/version; stale writes fail rather than overwrite. Existing numeric financial writers remain protected by their Director checks.

Audit triggers cover configuration, pricing parameters/model prices, reward versions, FX rates and model declarations, including changes through preexisting RPCs. Records contain Director identity (or explicit system/null identity for trusted automatic FX), timestamp, setting/service, previous/new values and relevant version. No keys, conversations, images, signed URLs or provider secrets.

## FX behavior

Displays approved ExchangeRate-API Open Access attribution, effective rate, automatic/manual source, observation/success timestamps, latest failure/status and historical rates. Failure is an in-page Director alert retaining the last valid rate; it does not suspend requests. Manual save follows confirmation; next trusted automatic success replaces it. Actual scheduled provider integration/notifications remain WP08.4. Local acceptance writes synthetic trusted outcomes only, with no live HTTP provider calls.

## Focused acceptance and reconciliation

- Rollback SQL contract checks: model registration, schema/price restrictions, disabled replacement selection, denial through old activation path, independent service versions, stale-version rejection, future-effective rewards, duplicate claims, FX failure/manual/recovery, immutable audits, unchanged historical anchors and unresolved executions. No accepted unrelated suite rerun.
- Five new synthetic provider checks pass: both pinned identities/API payload/reasoning, streaming deltas/terminal usage, cached-input subset, output budgets; unknown mode rejection; eight-decimal service-specific arithmetic; all image eligibility false. These are injected mocks and do not validate the provider.
- Connected browser: 14 checkpoints pass using the actual Admin Portal/Auth/PostgREST/PostgreSQL; important-change confirmations/cancellation, model addition, independent service save, all three rewards, lexical FX validation, stale FX rejection, authorized audit identity, 390/1440 layouts, and new RPC denials for Customer/Manager/Executive/Marketplace Store/Driver/anonymous. Broader session security reuses accepted WP08.1R evidence. Zero browser page exceptions. First attempts exposed only harness dialog ordering and JSON-number assertion errors; model-v4 save was reused, not repeated.
- Real two-session concurrency: exactly one Nutritionist config save commits; one receives SQLSTATE 40001. No partial version activation.
- Actual customer contracts preserve independent defaults (Pet Assistant Instant / Nutritionist Think), configured display name Quick Assistant, current 100-Energy daily amounts despite tomorrow's 120/90 settings, one welcome/daily credit and duplicate denial (23505), existing Energy Card and disabled zero-Coin inline top-up. No customer chat/generation/provider request.
- Rollback temporal fixtures show a currently effective 125-Energy reward and 2-Coin day-one schedule reach the existing claim contracts once, with exact +125/+2 reconciliation. These synthetic effective-day inserts are QA-only, never an application bypass.
- FX mock failure retains manual 4.61 and visibly alerts; automatic mock recovery replaces it with 4.57. Old request FX remains v1.

Durable acceptance data: original API-cost projection RM0.001245 and 10 charged Energy are unchanged; unknown reservation remains 12 Energy. Original wallet total 1978 plus exactly one real synthetic welcome credit of 100 = **2078 Energy**. Coins remain **7**, with no exchanges or manual adjustments. Exactly one reward claim and one financial-ledger credit exist. All original request anchors remain config3/pricing1/FX1. Future model/reward/FX settings do not recalculate settled entries. Accepted fixture arbitrary charge values remain projection fixtures, not verified provider invoices.

## Evidence, preservation and remaining gates

[Browser results](tests/wp082a/browser-results.json), [SQL contracts](tests/wp082a/contracts.log), [temporal reward checks](tests/wp082a/temporal.log), [mock validation](tests/wp082a/mock-validation.log), [concurrency](tests/wp082a/concurrency.json), [customer/FX integration](tests/wp082a/customer-fx-integration.json), [financial reconciliation](tests/wp082a/financial-reconciliation.json), [preservation](tests/wp082a/preservation.json), [exact changed files](tests/wp082a/changed-files.json).

Screenshots: [models mobile](tests/wp082a/tab-1-390.png), [models desktop](tests/wp082a/tab-1-1440.png), [rewards mobile](tests/wp082a/tab-2-390.png), [rewards desktop](tests/wp082a/tab-2-1440.png), [FX mobile](tests/wp082a/tab-3-390.png), [FX desktop](tests/wp082a/tab-3-1440.png), [failure alert](tests/wp082a/fx-failure-mobile.png), [automatic recovery](tests/wp082a/fx-recovery-mobile.png), [customer Energy/inline](tests/wp082a/customer-energy-inline-mobile.png). Local Realtime is not provisioned, so the existing disconnected-live-update banner is visible; actual RPC reads and Auth work normally.

All **184 prior migration hashes**, previous QA evidence and all **160 preexisting containers** (including the required 154) preserve identities/states/start times/mounts, excluding ordinary health-log timestamps. Retained databases/reservations/quarantines received no writes. All 483 tracked original main-workspace files retain hashes. Only preexisting files changed in this stage: js/pages/admin-ai.js, js/pages/tokens.js and styles.css; the settings module, migration, report and focused evidence are additive. No WP07 AI customer-interface redesign.

Outstanding dependencies remain fixed-budget editing, non-daily claim contracts, actual replacement-model/provider/image validation, WP08.4 scheduled FX/notification delivery, T-01 and every WP09 gate. Neither mock success nor this local pass opens production model/image activation. Stop after WP08.2A.
