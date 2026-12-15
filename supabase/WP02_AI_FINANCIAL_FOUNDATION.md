# WP02 financial foundation

## Deployment state

The additive migration follows WP01. Both services retain their disabled defaults. No hosted deployment, reset, provider call, consent persistence, settlement or scheduled job is included.

The private furgo_ai schema has RLS enabled and no client table grants. Public RPCs expose narrowly scoped operations. Director checks use the existing portal and registration authority. Customers use their authenticated identity for wallet operations. The service role alone can record automatic FX outcomes and calculate request costs. No application role can activate cutover or edit financial records directly.

## Wallets and rewards

Each customer has separate Pet Assistant and Nutritionist wallets, initially zero. Missing wallet rows read as zero. Balances use numeric(38,8), with no business cap or expiry. Display floors are strings, and financial values are returned as decimal strings. Storage overflow fails the transaction.

furgo_ai_exchange locks the shared Coin wallet and the selected Energy wallet, then checks the operation UUID and balance. Whole positive Coins convert at 100 Energy each. The debit, credit, shared Coin-only ledger entry and new financial ledger entry commit together. Replay returns the original result; conflicting reuse fails. There are no refunds, transfers or manual adjustments.

furgo_ai_claim locks the selected wallet and records a unique customer/service/MYT day claim. The first claim also establishes first-claim eligibility for that service. Welcome and daily rewards are the same claim. Initial reward is 100 Energy per service per day, with no expiry or automatic credit. A configured reset minute opens claims for the current Malaysian calendar day; no prior day can be claimed. Director reward versions become effective on future calendar days. Disabling a reward does not require a claim for entry. The separate Coin check-in configuration records 1,1,1,1,5,5,20. The existing check-in RPC remains unchanged and does not yet consume this configuration.

The production consent boundary returns false. WP03 must replace furgo_ai.consent_allowed with a private, server-authoritative check for current consent to the exact user, service and required policy version, including withdrawal. Both exchange and claim also require current registration access, service rollout and active cutover. Withdrawal must leave balances untouched. There is no production bypass.

## Pricing and FX

Initial inactive pricing references are Luna input 0.10, cached 0.01 and output 0.50 USD per million tokens, with reasoning none. Terra uses 1.00, 0.05 and 5.00 respectively, with reasoning low. Pet Assistant and Nutritionist multipliers are 1.25 and 1.50. Energy per MYR is 10,000 and the reservation buffer is 1.05. Coin conversion remains 100.

Director publishing creates immutable price versions. Activation creates a new WP01 configuration version and requires valid FX and prices for all configured modes. Concurrent updates use row locks and expected versions. Request insertion locks the active FX version while retaining the WP01 configuration and pricing anchors. Old requests retain their original versions. Requests created without active pricing are nonbillable. WP04 must reject them before any provider execution.

Cost in USD is ((input minus cached input) times input rate + cached input times cached rate + output times output rate) divided by 1,000,000. Output includes reasoning tokens once. Cost in MYR is USD times the locked USD/MYR rate. Energy is round(MYR times Energy per MYR times multiplier, 8). The buffered calculation rounds upward to eight decimals. This is a calculation only. WP04 owns reservation and settlement.

No FX rate is seeded. Director overrides require the expected active version. A future trusted automatic update replaces the active rate on success; failure records an event and retains the last rate. A stale valid rate remains usable. WP08 owns the 08:00 MYT scheduler, notifications and provider attribution. The approved provider is ExchangeRate-API Open Access.

## Ledger and reporting

The immutable financial ledger records before/after balances, source and operation identifiers. Exchanges link to a new Coin-only entry in the existing shared ledger. Unified balances do not establish free versus paid provenance. Coin face value is distinct from actual provider cost. No provider cost is recorded by WP02.

The Director summary reports current outstanding balances, credits, claims and an indicative MYR liability using the active conversion and multiplier. A missing price yields no estimate. This is a theoretical potential cost, not realized expense or profit. For future statements, filter financial_ledger by customer, service and time, order by created_at and id, and use the first energy_before and last energy_after for each wallet. Sum wallet balances for aggregate statements. Aggregate energy_amount by kind for credits and extend the ledger for WP04 debits and actual costs. Coin balances come from the existing shared wallet; historical Coin opening/closing reporting must include all existing Coin writers.

## WP09 cutover

The migration does not invoke cutover. First complete the required isolated restore drill and financial reconciliation, deploy and verify WP03/WP04 authorization and replacement callers, review hosted schema compatibility, and obtain deployment approval. Drain legacy Energy traffic and in-flight workers. Confirm account deletion and pet deletion behavior against the legacy ledger guards before deployment. These guards can block cascading deletes or updates to legacy ledger references after cutover, which requires an explicit privacy and retention decision.

During the approved maintenance window, a privileged database owner may explicitly call the private function furgo_ai.activate_legacy_cutover with the exact confirmation text RESET LEGACY ENERGY FOR WP09. It locks legacy tables, records prior balances and pending reservations, zeros legacy Energy, closes pending reservations without credit, initializes both wallets at zero and activates the guards in one transaction. Repetition is a no-op. Coins, historical ledger rows, chat and unrelated data are retained.

After cutover, legacy Energy writers are rejected. The legacy balance reader routes to the new Pet Assistant wallet. Old purchase and provider endpoints must be retired or rerouted through the consent-aware path before resuming traffic. A failed cutover rolls back transactionally. After successful cutover, do not restore old Energy or re-enable old writers as a routine rollback. Use a reviewed forward fix and reconcile transactions; disaster recovery requires the verified backup and a separate recovery plan.

## Local verification

Use a fresh disposable network-disabled Supabase-compatible PostgreSQL instance with Auth and Storage schemas initialized. Apply the repository migration chain in order. Run tests/furgo_ai_foundation_local.sql and tests/furgo_ai_financial_local.sql with psql and ON_ERROR_STOP. Both use rollback-only synthetic fixtures. The concurrency harness takes the disposable Docker database container name and requires no network, mounts or published ports. It creates persistent synthetic fixtures and a test-only consent override inside that disposable database, so destroy the test container after use. Never use it against a real project.

The standalone WP01 TypeScript compiler limitation remains documented in WP01. Hosted recovery, production compatibility and actual provider usage remain unverified deployment gates.
