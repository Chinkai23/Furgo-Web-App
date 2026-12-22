# WP07.1R focused local acceptance

These fixtures use uniquely named `furgo-wp071r-*` Docker containers and an internal network. The setup reuses `wp043b/setup.py`, cached pinned images, real local Auth and PostgREST, all preserved filename-ordered migrations and the one additive customer-interface migration. It never starts retained QA/quarantine containers, never prunes networks, never pulls images and has no Edge/provider transport.

Run from the worktree root. Set `FURGO_PLAYWRIGHT_PATH` to an already installed Playwright directory. Docker access is required. Container/network name conflicts stop setup. Synthetic credentials remain in `/tmp/furgo-wp071r` with mode 0600, not in evidence.

```sh
python3 supabase/tests/wp071r/setup.py
python3 supabase/tests/wp071r/seed.py
docker exec -i furgo-wp071r-db psql -XAtq -v ON_ERROR_STOP=1 -U supabase_admin -d postgres < supabase/tests/wp071r/contracts.sql
docker exec -i furgo-wp071r-db psql -XAtq -v ON_ERROR_STOP=1 -U supabase_admin -d postgres < supabase/tests/wp071r/additional.sql
node supabase/tests/wp071r/server.cjs
```

With the loopback server running, in another terminal:

```sh
FURGO_PLAYWRIGHT_PATH=/path/to/playwright-core node supabase/tests/wp071r/connected.cjs
FURGO_PLAYWRIGHT_PATH=/path/to/playwright-core node supabase/tests/wp071r-interface-browser.cjs
```

`contracts.sql` and `additional.sql` roll back all their writes. Run the initial contract suite before connected browser fixtures, which intentionally commit synthetic daily rewards, exchanges and preferences for recovery/reconciliation. Re-running the connected suite requires a fresh dedicated environment or restoring its pre-browser synthetic checkpoint; do not change real balances or remove ledger guards to reset fixtures.

The loopback server proxies real Auth/PostgREST using the established Docker-exec transport because this Docker runtime leaves internal-network published-port bindings empty. Browser tests abort all non-loopback traffic. They use local sign-out for the second-device relogin step; global sign-out correctly revokes the other device and is not bypassed.

After evidence capture, stop the server and only the three newly created containers:

```sh
docker stop furgo-wp071r-auth furgo-wp071r-rest furgo-wp071r-db
```

Keep the original WP07.1 test/evidence files unchanged. `wp071r-interface-browser.cjs` adapts those 13 regression groups to the completed contracts and writes to `wp071r-evidence/mock`. Connected evidence and exact decimal reconciliation are recorded separately in `wp071r-evidence/connected-results.json`.

Historical reference usage estimates deliberately remain unavailable. WP08 must provide an approved, privacy-safe service/mode reference dataset and estimation projection, with validated sample eligibility/coverage and compatibility with the existing immutable pricing and FX snapshots. The WP02 request cost calculator prices known token usage; it does not estimate future conversation size or establish historical reference usage. No token counts, conversation counts or usage values are fabricated. The approved disclaimer is displayed verbatim.
