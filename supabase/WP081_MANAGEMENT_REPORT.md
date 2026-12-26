# WP08.1 local implementation and acceptance

Implemented only WP08.1 on `codex/furgo-ai-integration`, starting HEAD `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. WP07 accepted; T-01 remains open. No staging, commits, merges, pushes, hosted operations, paid resources or live OpenAI calls.

## Product and permissions

Independent `#admin-ai` page linked from Admin Portal Advanced Management. Existing router Director guard plus page guard; the server uses existing `furgo_ai.is_director()` (authenticated UID, registration approval and authoritative portal Director level). Session storage does not grant database authority. All nine exact tabs navigate; only Financial Dashboard is operational. Other tabs explicitly unavailable. Data comes exclusively from new read-only `furgo_ai_management_dashboard()`; no private content, identifiers, images, paths, secrets or provider credentials in its projection.

Additive migration `20261222150000_wp081_management_dashboard.sql` creates a private RLS budget table with the approved 10/300, 6/180 and 4/120 MYR defaults and an immutable trigger. No existing AI budget configuration was found. Only authenticated receives RPC EXECUTE; anonymous and service role have no EXECUTE grant, and all non-Director callers are denied internally. Client table access and budget updates are denied. No budget editing or stop behavior. Existing immutable config_audit remains the settings audit foundation; this stage introduces no settings mutation endpoint requiring another audit writer.

## Accounting and limitations

Execution records supply persisted actual_myr, usage and settled charges once; execution_entries are not joined into an additional cost sum. Requests count all created request records, including requests with no execution. Input includes cached input; cached is a subset. Output includes reasoning. Reserved Energy is separate from completed charges. Unknown costs are counted, never guessed. Daily/monthly scope uses MYT execution/request creation time, and credit issuance time, as stated in the UI. Thus these are execution-cohort usage totals, not cash-book settlement-date statements.

Financial ledger supplies exchange and free/welcome issuance. Welcome is the first daily claim, not a second reward. Wallet balances exclude held reservations. Outstanding unused Coins come only from the shared current wallet, so previously converted Coins are not counted again. Coin potential cost is a single min/max service-allocation range using current activated pricing and fixed 100 Energy/Coin. Each service's available and held estimates are separate, using its current multiplier and Energy/MYR rate. Missing active pricing returns unavailable estimates. All aggregate arithmetic is PostgreSQL numeric; UI truncates decimal displays to eight places without mutating records.

Recorded API cost is historical persisted usage cost under locked pricing/FX, not provider invoice reconciliation. Unified Energy wallets lack free/converted provenance; issuance is reported separately. No replacement accounting architecture was introduced. Synthetic QA records below verify aggregation, not a new settlement algorithm or actual OpenAI expenditure.

## Targeted acceptance

Fresh isolated `furgo-wp081-db` / `furgo-wp081-auth` and internal network; all 184 migrations installed. Existing containers were inspected only. Default Docker pool exhaustion required a verified unused explicit subnet. No retained container was restarted or modified.

Nine scope/period reconciliations passed (Overall/Pet Assistant/Nutritionist × all/day/month). Synthetic records: each service recorded MYR 0.0006225 cost, 1,000 input, 200 cached, 100 output and 5 charged Energy; one additional unknown Pet Assistant execution holds 12 Energy. Overall: MYR 0.001245, 2,000 input, 400 cached, 200 output, 10 settled Energy, 12 held Energy. Synthetic arbitrary charge records test projections; they are not claims of production settlement pricing. Wallets: 983/995 available Energy. Seven unused Coins give potential RM0.04666666…–RM0.056, counted once. Zero issuance rows correctly aggregate to zero.

SQL passed Director access, customer/anonymous denial, Manager/Executive authoritative portal-level denials, denial without a Director portal grant (Store/Driver/customer authority), anonymous/service-role execute revocation, and private budget update permissions. Browser module tests passed seven unauthorized local roles, all nine names, eight unavailable destinations, empty and error states, 390/1440 layouts and no page errors/outer horizontal overflow. Tables scroll within panels on mobile. Loading is visible during the delayed fixture RPC; no fake totals replace errors. Browser uses the real module with a synthetic RPC response captured from the real SQL query; this is not a full connected Auth/PostgREST browser acceptance. Actual production login and hosted JWT qualification remain unclaimed. No WP01–WP07 acceptance suites repeated.

Evidence: [SQL projection](tests/wp081/financial-projection.json), [browser results](tests/wp081/browser-results.json), [mobile](tests/wp081/dashboard-390.png), [desktop](tests/wp081/dashboard-1440.png), [empty](tests/wp081/empty.png), [error](tests/wp081/error.png), [preservation](tests/wp081/preservation.json). SQL fixture and authorization sources and browser harness are alongside the evidence. Fresh synthetic fixture initialization must run only once against a new disposable database, never retained environments.

## Preservation and remaining work

All 183 prior migration hashes and every preexisting file except js/app.js, js/pages/admin.js and styles.css preserved. Prior QA evidence and migration hashes remain unchanged. Retained container identities, states/start times and mounts match (normal periodic health-check logs excluded) the pre-test snapshot; reservations/quarantines were not mutated. The original main workspace received no writes. Production image eligibility and activation paths remain disabled.

Remaining WP08 tabs, editing/audit writers, notifications, statements, privacy/Storage monitoring and automation remain later authorized stages. All WP06 production gates, T-01, actual invoice/provider reconciliation and WP09 activation decisions remain open. Stop at WP08.1.
