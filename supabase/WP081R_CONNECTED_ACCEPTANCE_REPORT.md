# WP08.1R — connected Director dashboard acceptance

**PASS. The outstanding local connected Auth/PostgREST browser acceptance is complete. Ready for separately authorized WP08.2 development; WP08.2 has not begun.** T-01 and every WP09 production gate remain open. Production activation stays disabled.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`; branch `codex/furgo-ai-integration`; HEAD remains `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. No staging, commits, merges or pushes. The WP08.1 report and accepted evidence remain unchanged; this report closes only its connected-acceptance limitation.

## Actual connected setup

New isolated `furgo-wp081r-db`, `furgo-wp081r-auth`, `furgo-wp081r-rest` and `furgo-wp081r-gateway` containers; internal network with an explicitly verified unused subnet. The unchanged 184-migration chain and existing WP08.1 synthetic fixture were installed once. This is fixture initialization, not a rerun of accepted suites. Six distinct accounts were created through actual local Auth, with authoritative registration/portal/store/driver assignments. Browser tests used the actual login form, real index.html/app.js routing and Admin Portal components, and actual Auth-issued sessions.

The loopback adapter redirects Supabase service addresses and loads the installed SDK locally. Auth and PostgREST responses are forwarded unchanged. Financial data is never mocked. External browser origins are denied; function/provider and Storage operations are unavailable. No hosted requests, OpenAI calls or paid resources. Local Realtime is not provisioned; the existing disconnected-live-update banner is visible in screenshots. Snapshot RPC reads, sign-in, role verification and refresh operate through actual services. This acceptance does not claim hosted JWT/revocation, Realtime or production qualification.

## Results

38 targeted connected checks passed, plus the delayed-response/forged-role test. No browser page exceptions.

| Scenario | Actual result |
| --- | --- |
| Director actual login → Admin Home Advanced Management → Manage AI | PASS; authoritative Financial Dashboard renders. |
| Customer, Manager, Executive, Marketplace Store (`supplier`), Driver | Fresh actual UI login denies Manage AI; direct-route navigation and refresh also deny. |
| Anonymous | Director sign-out clears data; anonymous direct route and refresh deny. |
| Direct financial RPCs | Each of the six unauthorized session types rejected by all three RPCs: management_dashboard, financial_summary and financial_configuration. Authenticated requests: HTTP 403 / SQLSTATE 42501; anonymous: HTTP 401 / 42501. No financial payload returned. |
| Same-document Director → each unauthorized authenticated identity | Auth event clears Director data; role and route restore from real authority; refresh does not recover cached financial data. No financial payload persisted in browser session/local storage. |
| Delayed Director response | Actual PostgREST 200 fetched before switching to Customer, delivered afterward; old content cannot render into the detached dashboard. |
| Forged browser-only Director role | Server returns HTTP 403 / 42501 and page shows unavailable with no financial table. Refresh restores authoritative Customer identity. A browser-only shell is not privileged data access. |
| Nine-tab structure | Exact approved nine labels preserved. Eight incomplete destinations explicitly unavailable; no mutation controls and only read-only dashboard RPCs during tab navigation. |
| Mobile / desktop | 390 and 1440 px actual full portal screenshots; internal table scrolling, no document overflow. |

## Financial reconciliation

The actual browser RPC result matches every accepted WP08.1 scope/period metric, budget and reward field (all/day/month × Overall/Pet Assistant/Nutritionist). Separate read-only PostgreSQL reconciliation also confirms the underlying fixture records.

| Scope | Recorded API cost MYR | Input / cached subset / output | Charged Energy | Held Energy | Daily / monthly budget MYR |
| --- | ---: | --- | ---: | ---: | --- |
| Overall | 0.001245 | 2000 / 400 / 200 | 10 | 12 | 10 / 300 |
| Pet Assistant | 0.0006225 | 1000 / 200 / 100 | 5 | 12 | 6 / 180 |
| Nutritionist | 0.0006225 | 1000 / 200 / 100 | 5 | 0 | 4 / 120 |

Three request records total (two Pet Assistant, one Nutritionist). One unresolved unknown Pet Assistant reservation remains held at 12 Energy with zero charge. Available wallets remain 983 / 995 Energy. Seven unused Coins give one potential conversion-cost range RM0.04666666…–RM0.056; they are not counted once per service or again after conversion. Available Energy potential costs are RM0.07864 / RM0.06633333…; held Pet Assistant potential RM0.00096 is separate. No free/welcome/exchange issuance rows exist in this accepted fixture, so those totals remain zero. Budgets are alert-only. Fixture arbitrary charge values test projections; they do not assert new settlement pricing or verified actual provider invoices.

## Confirmed correction

Only `js/pages/admin-ai.js` changed among preexisting files: removed a duplicated precision-notice sentence found in the connected rendering. No routing, authorization, financial SQL, accounting, nine-tab layout or customer UI redesign. No migrations added or edited.

## Evidence and preservation

[Connected results](tests/wp081r/connected-results.json), [actual RPC payload](tests/wp081r/authoritative-dashboard.json), [independent database reconciliation](tests/wp081r/database-reconciliation.json), [session-race results](tests/wp081r/session-race-results.json), [mobile screenshot](tests/wp081r/director-390.png), [desktop screenshot](tests/wp081r/director-1440.png), [post-switch screenshot](tests/wp081r/customer-after-delayed-director-response.png), [preservation](tests/wp081r/preservation.json), [exact changed-file inventory](tests/wp081r/changed-files.json). Reusable targeted source and setup notes are in tests/wp081r.

All **184 migration hashes preserved**. All 156 preexisting containers, including the required **154 retained containers**, preserve IDs, states/start times and mounts; routine health-check log timestamps excluded. No writes to retained databases, quarantines or unresolved reservations. All other baselined files and prior QA evidence preserved. All 483 tracked files in the original main workspace retain their pre-acceptance hashes. The new test database's unknown reservation remains unresolved; the production image-accounting predicate remains false for both configured models.

No hosted operations, live provider calls, staging, commits, merges, pushes or WP08.2 work. The isolated loopback fixture remains available for review; credentials stay private under /tmp and are not included in evidence. Stop after WP08.1R.
