# WP07.1 — Customer AI Interface Foundation

2026-12-21. **Partial acceptance; required contract/design gaps remain.** Local interface work only, stopped at WP07.1. Branch `codex/furgo-ai-integration`; HEAD remains `73762b95d179171987c38561c3742a4e9a469302`.

## Completed interface work

- Both pages reuse existing Furgo components, orange/green Energy Cards, Pet Assistant pet imagery/selection and Nutritionist character asset. Nutritionist has no permanent pet switcher. Existing layout collisions introduced by the extra reward/status controls were corrected without replacing assets.
- Shared Energy controller uses `furgo_ai_wallet`, `get_furgo_coin_energy_balance`, `furgo_ai_claim`, `furgo_ai_exchange`, `furgo_ai_consent_status` and `furgo_ai_set_consent`. Energy strings are floored with BigInt; server precision and accounting are unchanged. Unsafe numeric responses are rejected. Loading/error balances show an em dash instead of a fabricated zero. Successful changes animate subtly and honor reduced-motion settings.
- Manual welcome/daily claim popup: unchecked explicit consent, exact published service/version/disclosure from the server, existing Privacy Policy/Terms links, current-version grant before claim. Successful claims and explicit server duplicate denials hide the reward control for the remainder of this mounted page/day. Welcome and daily use the same claim RPC and server uniqueness boundary. No automatic reward or legal publication.
- Add Energy popup: FURGO AI heading, service title, prominent authoritative Coins, default 1 Coin, round decrement/increment controls, 100 Energy per Coin and floored resulting Energy. Financial writes remain server-only RPC settlement. Busy controls block duplicate clicks; an ambiguous exchange retries the same operation UUID/amount while this page instance remains mounted. No transaction history, automatic conversion, reverse exchange or transfers.
- AI Settings stays in a native modal with focus handling, Escape/backdrop closure and independent versioned consent withdrawal/re-consent. The existing history adapter supports historical viewing and confirmed Clear Chat after withdrawal. Nutritionist now loads its server history. Model controls display unavailable rather than guessing configuration or exposing internal/provider fields. Generation/Continue submission stays disabled while customer mode availability cannot be established.

## Required gaps — not implemented through invented contracts

1. **Daily reward and welcome eligibility projection:** `furgo_ai_wallet` returns only service, energy and display_floor. There is no customer read RPC for first-claim status, claimed MYT day, enabled reward amount/reset, financial cutover or next eligibility. Claim is a mutation, not an eligibility query. Therefore this UI cannot distinguish a true first visit, automatically open a proven first-time welcome, or suppress an already claimed opportunity after navigation/reload/on another device until the server denies it. The UI explains eligibility is confirmed on submission. It must not be considered accepted for durable daily-state UX. A successful grant followed by failed claim can leave consent granted without a reward; retry remains server protected.
2. **Customer model metadata and preferences:** configuration exists privately and in Director management, with no customer-safe mode availability/display-name/default-preference read/write contract. Instant/Think and Set As Default are shown unavailable; independent saved defaults and functional model selection are blocked. Existing Pet Assistant preference helpers save pet selection but provide no approved AI model preference contract. No Director/internal configuration RPC was exposed to customers.
3. **Approved design estimates/disclaimer:** no separate approved design document or exact estimate disclaimer was found in the checkout; the existing styling/assets and explicit task requirements were used. An asynchronous request for that reference received no response during this work. Usage estimates are marked unavailable. No usage figures or legal/disclaimer text were invented or published. The stored WP03 AI legal additions remain unpublished.
4. **Exchange recovery after page destruction:** operation identity survives retries/closing/reopening within the mounted controller, not a full reload. Server idempotency protects identical operations; durable customer pending-operation recovery needs an existing approved read/recovery contract before a stronger reload guarantee can be claimed.

These are limitations, not a full WP07.1 pass. No new database migration, financial/security architecture, rollout override or production activation was introduced. WP07.2 was not begun.

## Local validation

`supabase/tests/wp071-interface-browser.cjs` runs real headless Google Chrome with isolated browser RPC fixtures and blocks all non-loopback network requests. It reuses the repository's browser contract-fixture pattern and installed Playwright runtime. **13 named test groups passed; zero browser exceptions; zero provider dispatches.**

Covered both wallets/consents, welcome/current-version grant, unchecked defaults, duplicate clicks, explicit daily duplicate denial, authoritative Coin settlement, lost-response idempotent retry, insufficient Coins, stale consent version, withdrawal/re-consent, authorized historical viewing/deletion after withdrawal, loading/errors, large exact decimal flooring and forced generation submission denial. Responsive checks at **390 × 900, 768 × 900 and 1440 × 900** verified no horizontal overflow and no Energy heading/button or Coins/status overlap. Model preference persistence is blocked, not passed. These mocks exercise client integration with the existing RPC shapes; they do not establish new connected SQL/Edge acceptance or real-provider behavior. Accepted WP06 suites were not repeated and no QA environments were started or changed.

Reproduce from this checkout:

```sh
FURGO_PLAYWRIGHT_PATH=/absolute/path/to/installed/playwright-core node supabase/tests/wp071-interface-browser.cjs
```

ES-module syntax checks passed for all three affected JavaScript modules; `git diff --check` passed. `WP071_PRESERVATION.json` verifies all 181 migration SHA-256 values against the WP06 final manifest. Only the two page modules and stylesheet differ among previously tracked files; all prior tracked QA evidence/backend code is unchanged. Quarantine environments and existing untracked directories were left untouched. Production image controls/unauthorized activation paths were not changed or invoked; this is not a live production-state certification. No hosted/paid/live OpenAI operations, staging, commit, merge or push occurred. The original main workspace was not edited.

## Exact changed and added files

Modified:

- `js/pages/pet-assistant.js`
- `js/pages/ai-nutritionist.js`
- `styles.css`

Added:

- `js/furgo-ai-interface.js`
- `supabase/tests/wp071-interface-browser.cjs`
- `supabase/WP071_INTERFACE_REPORT.md`
- `supabase/WP071_PRESERVATION.json`
- `supabase/tests/wp071-evidence/results.json`
- `supabase/tests/wp071-evidence/pet_assistant-welcome-mobile.png`
- `supabase/tests/wp071-evidence/nutritionist-welcome-mobile.png`
- `supabase/tests/wp071-evidence/nutritionist-add-energy-mobile.png`
- `supabase/tests/wp071-evidence/pet_assistant-390.png`
- `supabase/tests/wp071-evidence/pet_assistant-768.png`
- `supabase/tests/wp071-evidence/pet_assistant-1440.png`
- `supabase/tests/wp071-evidence/nutritionist-390.png`
- `supabase/tests/wp071-evidence/nutritionist-768.png`
- `supabase/tests/wp071-evidence/nutritionist-1440.png`

Screenshots contain synthetic QA consent and financial/history fixtures, not published policy or production records. Machine-readable named results are in `supabase/tests/wp071-evidence/results.json`.
