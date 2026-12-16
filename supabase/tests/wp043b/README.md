# WP04.3B.1 isolated acceptance

Run from the AI worktree root. The cached Docker images must already exist.
Install only the pinned test dependencies in this directory with owner-approved
package-source access. Set FURGO_PLAYWRIGHT_PATH to the existing Playwright
1.55.1 package directory. Chrome must be installed at the path in the browser
runner.

    npm ci --prefix supabase/tests/wp043b --ignore-scripts --no-audit --no-fund
    python3 supabase/tests/wp043b/setup.py
    FURGO_PLAYWRIGHT_PATH=/absolute/path/to/playwright-core python3 supabase/tests/wp043b/connected.py

The setup creates a disposable internal Docker network and synthetic database.
The connected runner serves the app on 127.0.0.1:18743, uses real local Auth
and PostgREST, and mounts a test-only mock Edge fixture. Ctrl-C stops the
runner and removes its containers and network. Do not run against a hosted
project. Name conflicts stop setup.

To run a browser scenario while the runner is active, create the desired
marker in this directory and then create run-browser. The runner consumes
the markers. Available scenario markers are run-extended, lifecycle-only
(with run-extended), security-browser, portal-browser, financial-browser,
rewards-browser and pet-switch-browser. A run-browser without a scenario
marker executes the initial connected request. Some scenarios change synthetic
balances and configuration. Start a fresh environment for a clean run.

Run the authorization SQL against the named disposable container only.
It rolls back its changes. Strict compilation uses deno-globals.d.ts for
standalone checking. Actual Edge execution is verified separately.

The application's SDK import is @2 without a lockfile. The isolated test pins
2.120.1 from the official npm registry. This does not pin or change the
application's deployed dependency.
