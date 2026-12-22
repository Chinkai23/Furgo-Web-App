# WP07.1R — Customer Contract Completion

2026-12-21. **PASS for local WP07.1 customer-interface and customer-contract acceptance.** This verdict supersedes the missing-contract limitations in the unchanged historical `WP071_INTERFACE_REPORT.md`. Historical usage estimates remain explicitly unavailable under the WP08 exception authorized for this revision; the approved disclaimer is shown. No WP07.2 work was begun. This local verdict does not close any WP06/WP09 production gate.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`. Branch: `codex/furgo-ai-integration`. Starting and ending HEAD: `73762b95d179171987c38561c3742a4e9a469302`. Nothing was staged, committed, merged or pushed.

The completed WP07.1 pages, orange/green Energy Cards, all assets, pet selection, Nutritionist character, consent/history controls, original tests/screenshots and previous QA evidence are preserved. Incremental changes to existing files are confined to `js/furgo-ai-interface.js` and three appended recovery-button CSS rules in `styles.css`.

## Completed contract gaps

**Authoritative rewards:** `furgo_ai_customer_status` reads the existing wallet, first-claim and daily-claim records, current reward version/reset minute, current consent and rollout/cutover boundaries. It uses `furgo_ai.local_day(clock_timestamp())` and the same Malaysian reset comparison as the existing claim RPC. Welcome eligibility permits the explicit first-time consent step while claim eligibility itself requires current consent. Withdrawal suppresses welcome/claim eligibility. The UI now opens welcome only from authoritative eligibility, hides claimed rewards immediately after the confirmed claim and restores the correct state from the server after refresh, relogin and another device. Device time/storage never determines eligibility. Claims still use the existing immutable reward/financial mechanisms and unique service/day boundary.

**Availability and preferences:** customer projection exposes only Instant/Think, configured display names, availability and an opaque configuration version. No provider model IDs, reasoning configuration, credentials or prices are returned. Availability reflects authorization/rollout, enabled modes, activated pricing/FX and financial readiness. Preferences persist in private per-owner/per-service rows. Set As Default checks the current configuration version and available mode, then stores the choice durably. An unavailable saved choice is retained and shown unavailable; it never falls back to another mode. The preference selector freezes the submitted choice while saving. Settings and generation controls wait for initial authoritative metadata rather than opening stale loading-state controls.

**Durable exchange recovery:** a private one-row-per-owner/service operation envelope records only the immutable operation UUID, whole Coin amount and any definitive rejection. It stores no balances or financial ledger and holds no funds. Preparation never exchanges Coins. Submission locks the envelope and delegates to unchanged `furgo_ai_exchange`, preserving its atomic debit/credit and operation idempotency. Recovery derives success only from the authoritative ledger and returns the immutable result separately from current wallet balances. A missing/lost response is not success. Refresh/reconnection discovers the same pending or settled operation; the UI blocks fresh exchanges until review and never submits a fresh exchange automatically. A pending operation can only be explicitly retried with its original identity/amount. Done/Dismiss explicitly acknowledges a settled or definitively rejected operation; a genuinely pending operation cannot be acknowledged away. Late wrapper submissions with an acknowledged/stale identity are denied. Withdrawal blocks new settlement but preserves owner-authorized result recovery/acknowledgement. The existing wallet/ledger architecture and 1 Coin = 100 Energy conversion are unchanged. Only the single current recoverable operation is projected; no customer transaction-history endpoint was added.

One additive migration creates two private RLS-enabled tables, two private helper functions and these six authenticated, owner-scoped RPCs:

| RPC | Purpose |
| --- | --- |
| `furgo_ai_customer_status(service)` | Exact decimal wallet strings, consent, current reward eligibility, safe mode metadata and saved default. |
| `furgo_ai_set_mode_preference(service, mode, config_version)` | Version-checked independent durable preference. |
| `furgo_ai_prepare_exchange(service, coins)` | Durable immutable operation identity/amount; no financial settlement. |
| `furgo_ai_submit_exchange(service, operation)` | Existing atomic exchange using only the stored amount and identity. |
| `furgo_ai_exchange_status(service)` | Owner-only recovery of the current operation/result, including after withdrawal. |
| `furgo_ai_ack_exchange(service, operation)` | Explicit terminal-result acknowledgement; pending acknowledgement is denied. |

The migration is `supabase/migrations/20261221090000_furgo_ai_customer_interface.sql`, SHA-256 `3fdef27359d917bf03bc60f0c7b5b3dc0e446ce6638954f44e18a1a711355d34`. All **181 prior migration hashes match**; the current total is **182**. No existing migration, financial function, RLS policy, consent function, rollout function or production provider/image module was edited. New private tables/helpers have no browser direct grants; anonymous customer-RPC execution is revoked.

**Estimates:** the existing WP02 calculator prices known request token usage from immutable pricing/FX snapshots. It supplies no verified historical reference conversation-size dataset or customer reference-usage estimate. The projection therefore returns `estimates.available=false`, reason `wp08_historical_reference_required`; the UI says estimates are unavailable and displays exactly:

> Energy estimates are for reference only. Actual usage may vary depending on the conversation.

The precise WP08 dependency is an approved, privacy-safe historical reference dataset and customer estimation projection per service/mode, with validated sample eligibility/coverage and compatibility with existing pricing and FX snapshots. WP08 must establish that reference methodology/data before numbers can be displayed. No token counts, conversation counts or usage values were fabricated. No unapproved legal documents were published.

## Actual focused acceptance

| Validation | Result |
| --- | --- |
| Fresh local installation | All 182 filename-ordered migrations installed in a new dedicated internal Docker QA environment. |
| Targeted rollback SQL | **38 named assertions + 15 expected SQLSTATE denial checks passed.** |
| Reused WP07.1 regression groups | **13/13 passed**, copied/adapted to the new contracts; original harness/results/screenshots remain unchanged. |
| Connected Chrome + real local Auth/PostgREST | **12/12 groups passed**, zero browser exceptions, zero provider requests. |
| Final connected settings check | Save control locks the submitted choice, confirms the durable default and restores it after reload. |
| Responsive evidence | Actual connected screenshots at **390, 768 and 1440 × 900**, both pages; no horizontal overflow. Reused UI groups also verify Energy-control spacing. |
| Syntax/diff | Updated ES module and Node/Python harness syntax passed; `git diff --check` passed. |

SQL checks cover the existing MYT reset boundary, current consent-version requirements and withdrawal, welcome/daily independence, replay and duplicate protection, independent preferences, stale configuration/disabled mode denial, private-table/helper ACLs, foreign ownership and cross-service denial, immutable recovered results versus later current wallet balances, insufficient Coins and exact reconciliation. Each SQL suite rolls back all its fixtures.

The connected browser exercises an actually committed exchange whose response is dropped, then reloads and recovers its exact result. Repeated same-identity submissions produce one ledger entry. It also refreshes after prepare commits but before its response arrives: zero exchange entries exist until explicit retry, and concurrent submissions of that pending identity settle once. Real foreign Auth sessions cannot submit/acknowledge another customer's operation or read its preference/result. Relogin and a fresh browser context restore independent defaults and reward state. Insufficient Coins, withdrawal between prepare and submit, unavailable reads, disabled saved models/rollout and manual recovery all passed. No live OpenAI, paid or hosted resource was used; no Edge/provider transport was started for this package. Unrelated accepted WP06 suites were not repeated.

Fixture corrections during acceptance were limited to the established Docker-exec proxy for internal-network ports, synthetic Auth null token fields, waiting for an attached rather than visible empty status element, and device-local sign-out for the simultaneous-session test. Global sign-out correctly revoked the other session; no authorization check was bypassed. The final settings test exposed and verified the initial metadata-loading guard fix.

## Financial reconciliation

All amounts below are exact database decimal values, not browser display rounding.

| Synthetic customer / wallet | Opening | Reward | Coin conversion | Closing |
| --- | ---: | ---: | ---: | ---: |
| A Coins | 10 | — | −3 | **7** |
| A Pet Assistant Energy | 12.99999999 | +100 | +100 | **212.99999999** |
| A Nutritionist Energy | 40.12345678 | +100 | +200 | **340.12345678** |
| B Coins | 7 | — | −7 | **0** |
| B Pet Assistant Energy | 0 | 0 | +700 | **700.00000000** |

Combined Coins: **17 − 10 = 7**. Combined Energy: **53.12345677 + 1,000 + 200 = 1,253.12345677**. Exactly **three exchanges and two rewards**, five financial rows, and **three matching shared Coin-only ledger entries**. Repeated/lost-response/rejected operations created no extra deductions or credits. Insufficient/withdrawn attempts created no financial rows. All terminal UI envelopes were explicitly acknowledged; **zero unacknowledged operations** remain in the new QA environment.

Evidence: `supabase/tests/wp071r-evidence/financial-reconciliation.json`, `connected-results.json`, `preference-final.json`, `mock/results.json`, both SQL transcripts and the browser transcripts. Screenshots include both service pages, uncertain/recovered exchange and desktop AI Settings. They contain synthetic QA data/disclosures, not published legal policy or production records.

## Preservation and final boundaries

All 181 committed migration hashes and every other baseline file except the two deliberate interface/style edits remain unchanged, including original WP07.1 page modules/assets and all previous QA evidence. **123 retained container identities, full states and mount records match the pre-task inventory**; no retained/quarantine environment was started, reset or modified. Only the new `furgo-wp071r-db/auth/rest` containers were used, and all three are stopped. The loopback fixture server was stopped. The original main workspace was not edited.

Both application image capabilities and both SQL model eligibility checks remain false; unchanged production source/activation paths were verified. All WP06/WP09 image, resource, JWT, distribution/legal, hosted integration and explicit activation gates remain open. This package did not activate production rollout, call a real provider, use paid resources, stage files, commit, merge or push. There is no automatic exchange, reverse exchange, transfer, customer Energy history or automatic reward. **Stop point: WP07.1R complete; WP07.2 not begun.**

Reproduction instructions are in `supabase/tests/wp071r/README.md`. The original `WP071_INTERFACE_REPORT.md` is preserved as historical evidence; this report supplies the updated WP07.1 verdict.

## Exact incremental files

Modified relative to the start of WP07.1R:

- `js/furgo-ai-interface.js`
- `styles.css`

Added:

- `supabase/WP071R_CHANGED_FILES.json`
- `supabase/WP071R_CUSTOMER_CONTRACT_REPORT.md`
- `supabase/migrations/20261221090000_furgo_ai_customer_interface.sql`
- `supabase/tests/wp071r-evidence/additional-sql.txt`
- `supabase/tests/wp071r-evidence/clean-install.txt`
- `supabase/tests/wp071r-evidence/connected-browser.txt`
- `supabase/tests/wp071r-evidence/connected-results.json`
- `supabase/tests/wp071r-evidence/contracts-sql.txt`
- `supabase/tests/wp071r-evidence/financial-reconciliation.json`
- `supabase/tests/wp071r-evidence/mock/nutritionist-1440.png`
- `supabase/tests/wp071r-evidence/mock/nutritionist-390.png`
- `supabase/tests/wp071r-evidence/mock/nutritionist-768.png`
- `supabase/tests/wp071r-evidence/mock/nutritionist-add-energy-mobile.png`
- `supabase/tests/wp071r-evidence/mock/nutritionist-welcome-mobile.png`
- `supabase/tests/wp071r-evidence/mock/pet_assistant-1440.png`
- `supabase/tests/wp071r-evidence/mock/pet_assistant-390.png`
- `supabase/tests/wp071r-evidence/mock/pet_assistant-768.png`
- `supabase/tests/wp071r-evidence/mock/pet_assistant-welcome-mobile.png`
- `supabase/tests/wp071r-evidence/mock/results.json`
- `supabase/tests/wp071r-evidence/nutritionist-1440-connected.png`
- `supabase/tests/wp071r-evidence/nutritionist-390-connected.png`
- `supabase/tests/wp071r-evidence/nutritionist-768-connected.png`
- `supabase/tests/wp071r-evidence/pet_assistant-1440-connected.png`
- `supabase/tests/wp071r-evidence/pet_assistant-390-connected.png`
- `supabase/tests/wp071r-evidence/pet_assistant-768-connected.png`
- `supabase/tests/wp071r-evidence/preference-final.json`
- `supabase/tests/wp071r-evidence/preference-final.txt`
- `supabase/tests/wp071r-evidence/preservation.json`
- `supabase/tests/wp071r-evidence/recovered-exchange-mobile.png`
- `supabase/tests/wp071r-evidence/reused-browser.txt`
- `supabase/tests/wp071r-evidence/settings-desktop-connected.png`
- `supabase/tests/wp071r-evidence/summary.json`
- `supabase/tests/wp071r-evidence/uncertain-exchange-mobile.png`
- `supabase/tests/wp071r-interface-browser.cjs`
- `supabase/tests/wp071r/README.md`
- `supabase/tests/wp071r/additional.sql`
- `supabase/tests/wp071r/connected.cjs`
- `supabase/tests/wp071r/contracts.sql`
- `supabase/tests/wp071r/preference-final.cjs`
- `supabase/tests/wp071r/seed.py`
- `supabase/tests/wp071r/server.cjs`
- `supabase/tests/wp071r/setup.py`

`WP071R_CHANGED_FILES.json` is the machine-readable incremental inventory with file hashes.
