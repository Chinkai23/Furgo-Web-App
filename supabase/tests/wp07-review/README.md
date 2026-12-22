# Independent WP07 review checks

`preview.py` adapts the accepted WP073 fixtures into a new disposable archive/overlay tree, unique `wp07review...` container names and a free loopback port. It never selects retained environments. Its generated files/credentials live only under `/tmp`; they are not proposed source changes. It provides a local owner sign-in form, reuses actual customer modules/contracts, and injects only deterministic mock providers.

`clean-browser.cjs` is a narrow clean-tree check: owner sign-in, both pages at 390/1440, popups, image local preview/removal, surrogate-pair input counting and unchecked first-time consent. It performs no reward, exchange, preference or generation submission. Set `FURGO_PLAYWRIGHT_PATH` to externally installed Playwright Core. It is not a rerun of accepted WP07 or WP06 suites.

`catalog.sql` is read-only effective-catalog and zero-activity review on the new clean-install database. Accepted security/financial/Storage suites remain the supporting evidence. Production image controls stay false. Do not invoke retained recovery or infer Storage writer closure from any timer, stopped process or Energy release.

See `../../WP07_OWNER_VISUAL_PREVIEW.md` for exact start/serve/stop commands, prerequisites and credentials handling. Nothing in this directory authorizes hosted operations, production activation, commits or WP08 implementation.

`r01-guidance.cjs` verifies only the approved image guidance on both services at 390/1440, existing help-area placement, overflow/composer separation and unchanged unavailable-image controls. It performs no uploads, financial submissions or generation. Preview restart waits for database readiness before starting dependent QA services.


## Latest owner references A/B/C: focused restoration

`approved-restoration.cjs` uses separate Chrome/WebKit disposable actors from `approved-actors.sql` (run once only against the active `furgo-wp07reviewvisual-db`, or adapt names/ports to a NEW isolated fixture). It performs real manual reward, exchange, preference, consent and empty-chat-clear interactions; existing accepted financial steps are reused after interruption. `approved-recovery.cjs` then performs one real 1-Coin exchange with its successful response deliberately lost, refresh/replay recovery, popover default persistence and authoritative Coin stepper bounds. Do not rerun it against an already consumed actor to recreate financial evidence. No provider requests occur.

`approved-captures.cjs` refreshes only final visual captures, using untouched owner A for State A and disposable acceptance customers for State B, without financial submissions. `approved-states.cjs` uses response-only availability/zero-Coin/error fixtures without changing wallet/configuration data. The main script's large balances are also response-only. Earlier accepted browser sources/evidence remain historical; use these scripts for the current custom model menu and inline card.

Set `FURGO_PLAYWRIGHT_PATH` to the external Playwright Core directory. Set `PLAYWRIGHT_BROWSERS_PATH=/tmp/furgo-wp073/browsers` and `VISUAL_ENGINE=webkit` for the WebKit main/capture pass; Chrome is default. The local password is read from its existing mode-600 private file and never emitted. All browser requests are restricted to port 18775 loopback. Preserve all retained environments; these fixture SQL files never authorize changes to them.

Current commands after the existing mock preview is healthy:

```sh
# On a NEW disposable fixture only: create the new acceptance actors once.
docker exec -i furgo-wp07reviewvisual-db psql -XAtq -v ON_ERROR_STOP=1 -U supabase_admin -d postgres < supabase/tests/wp07-review/approved-actors.sql
node supabase/tests/wp07-review/approved-restoration.cjs
VISUAL_ENGINE=webkit node supabase/tests/wp07-review/approved-restoration.cjs
node supabase/tests/wp07-review/approved-recovery.cjs
node supabase/tests/wp07-review/approved-captures.cjs
VISUAL_ENGINE=webkit node supabase/tests/wp07-review/approved-captures.cjs
node supabase/tests/wp07-review/approved-states.cjs
```

Use the exported external-tool environment above. The currently delivered actors already exist and have completed these checks: do not reset/reseed them or repeat accepted financial submissions. For owner inspection, use `/owner` and its A/C choices. Physical mobile keyboard and hosted qualification remain unclaimed.


## Final targeted UI correction

`targeted-actors.sql` creates three NEW disposable customers (Chrome/WebKit with 1,000 Energy per service, plus a zero-Energy/no-consent customer). Run it once only against the dedicated preview fixture; never reseed retained customers. `targeted-ui.cjs` verifies Enter/IME/duplicates, actual mock conversations, dark menus/bubbles/single-line footer at 320/390/768/1440, exact Urgent Help and both clinic buttons through the actual portal router. Initial accepted send tests are reused if their settled execution already exists, avoiding duplicate test charges. Nutritionist uses its approved conversational pet selection. `targeted-reconcile.py` performs read-only exact-decimal settlement/wallet/Storage checks.

Use the same external Playwright/SDK/browser environment described above. Run `node supabase/tests/wp07-review/targeted-ui.cjs`, then with `VISUAL_ENGINE=webkit`, and `python3 supabase/tests/wp07-review/targeted-reconcile.py`. No new dependencies or hosted/provider transport. The current actors have completed their checks; do not reseed them.

`preview.py` adds only a fixture hash bridge for the registry's exact clinic route into `/portal`, which imports the existing app router. Product navigation is unchanged. Restart only the loopback Node preview after inspecting its listener/process; no container restart is required. The UI-only T-01 diagnosis and physical mobile-keyboard limitation are documented in `../../WP07_FINAL_TARGETED_UI_REPORT.md`.


Pet-row layout: `pet-layout-actors.sql` seeds NEW actors once only; `pet-layout.cjs` covers 390/1440px, both engines, multiple pets, contexts/history and scroll. Both accepted passes are retained; do not repeat them to reconstruct evidence. `pet-layout-preview.cjs` verifies owner login/choices without submissions. The private `pet-layout-owner-ready` marker enables the extra login option only in the seeded fixture. See the dedicated layout report.
