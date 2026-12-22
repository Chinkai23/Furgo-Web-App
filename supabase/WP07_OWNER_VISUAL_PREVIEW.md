# WP07 — renewed owner visual acceptance

Owner visual acceptance has **passed for both services**. The independent WP07 local commit is explicitly approved; WP08 and production activation remain unauthorized.

## Live isolated mock preview

The current preview is running at **port 18775**. This supersedes the former port 18774 visual-test fixture, which is stopped and retained with its test records.

1. Open [local sign-in](http://127.0.0.1:18775/owner).
2. Choose `life-a@example.test` for consented pages with synthetic Energy, or `life-c@example.test` for the first-time welcome/consent state.
3. Copy the synthetic password locally and paste it into the password field:

```sh
pbcopy < /tmp/furgo-wp07reviewvisual/password
```

- [Pet Assistant](http://127.0.0.1:18775/fixture?service=pet_assistant&images=1)
- [AI Nutritionist](http://127.0.0.1:18775/fixture?service=nutritionist&images=1)
- [Unavailable-image presentation](http://127.0.0.1:18775/fixture?service=pet_assistant&images=0)

Close any eligible welcome popup to inspect the page without claiming. Open **AI Settings using the top-right gear**. Click the composer **plus icon** for Add Images, then Upload Image for the file picker. Instant/Think is to the right of the input, before Send.

For image states, use a synthetic fixture such as `/tmp/furgo-wp07-final/clean-tree/supabase/tests/wp072/fixtures/small.png`. Selection/preview is local and free. Type a message to enable the separate Prepare Images action, then explicitly Send if you want a deterministic mock response and View image history state. These actions affect only the new isolated test data. No real provider call occurs. The actual production image controls remain disabled; `images=1` is the existing QA-only projection/composition.

The card initially shows one free-reward action when eligible. Claim manually to reveal the inline minus/Add/plus bar; quantity starts at 1 Coin. Changing quantity is free; clicking the center Add action performs the explicit exchange using only synthetic Coins. Its result/recovery modal is not an amount-entry popup. Settings retains default preference and consent controls. Claims, exchanges and sends are manual; no action is necessary merely to inspect the visuals. Stop may retain the existing engine's pending-settlement state; do not run privileged recovery or force-release any test reservation. The current fresh preview has no pending executions as delivered.

## Latest targeted corrections

[Current screenshots, actual browser results and exact file list](WP07_FINAL_TARGETED_UI_REPORT.md) supersede the earlier model-menu/bubble/footer screenshots only. The approved Energy Cards and dark AI Settings remain unchanged.

- Click Instant/Think for the dark anchored popover, with the same descriptions and default controls.
- Enter sends; Shift+Enter inserts a newline. IME composition blocks submission. Mobile advertises the standard Send action.
- To see free representative customer/AI bubbles, use consented owner A, close an eligible welcome popup without claiming, type `hi`, and send. This existing local greeting does not charge Energy. No generation is necessary just to inspect the page.
- Click Urgent Help with an empty composer. The exact emergency popup opens locally; Close restores focus. Owner C has 0 Energy and no consent, and can still open it after dismissing the welcome popup without claiming.
- Either Find a Pet Clinic action opens the existing Pet Clinic category. The preview bridges its supported hash into the actual portal router. Allowing location is optional; tests used no real location. The normal location-permission state and preview-only disconnected Realtime banner may appear.
- A pre-existing general Nutritionist request before conversational pet selection has a separately documented backend limitation (T-01). Use its existing pet clarification/selection workflow for normal mock requests. No backend behavior was changed for this UI task.

## Current approved-reference restoration

The latest authoritative A/B/C design is implemented on both pages. [Current screenshots and focused acceptance](WP07_APPROVED_DESIGN_RESTORATION.md) supersede the earlier reconstructed visual screenshots.

- State A: sign in as `life-a@example.test`; close an automatic welcome popup without claiming. Both cards still have their actual eligible reward.
- State B: manually claim the free reward for that service. The same action area becomes inline minus / Add 100 Energy / plus. Increment to inspect 200/300 Energy; only the center action submits an exchange. Clicking through a claim changes disposable data intentionally.
- First-time unchecked consent: `life-c@example.test` remains untouched for owner inspection. Welcome/consent is independent per service.
- Settings: top-right gear; Default Model expands within the dark popup. Privacy & Consent shows the actual service/version. Withdrawal and Clear Chat are real synthetic-account actions.
- Model selector: click the text Instant/Think immediately before Send. The popover opens directly above it, with the exact approved descriptions. Choose a mode, reopen to Set As Default. Escape or outside click closes it.
- Footer: centered emergency disclaimer and the two orange action links below the composer.

| Page | Mobile | Desktop |
| --- | --- | --- |
| Pet Assistant | [Screenshot](tests/wp07-approved-evidence/chrome-pet_assistant-390.png) | [Screenshot](tests/wp07-approved-evidence/chrome-pet_assistant-1440.png) |
| AI Nutritionist | [Screenshot](tests/wp07-approved-evidence/chrome-nutritionist-390.png) | [Screenshot](tests/wp07-approved-evidence/chrome-nutritionist-1440.png) |

Screenshots of reward/inline bars, dynamic quantities, dark Settings, open model popovers and centered footers for both engines are indexed in the current correction report. Current screenshots use synthetic accounts; the response-only large-balance tests never change a real wallet. The literal `QA ONLY` disclosure comes from this fixture's authoritative synthetic consent version, not a published legal change.

## Preview lifecycle

The server and seven `furgo-wp07reviewvisual-*` services are running for inspection. No protected QA environment is started. If stopped, run from the integration worktree:

```sh
python3 supabase/tests/wp07-review/preview.py start --tree /tmp/furgo-wp07-final/clean-tree --instance wp07reviewvisual --port 18775
FURGO_QA_SDK_PATH=/tmp/furgo-wp07-final/tooling/node_modules/@supabase/supabase-js/dist/umd/supabase.js python3 supabase/tests/wp07-review/preview.py serve --tree /tmp/furgo-wp07-final/clean-tree --instance wp07reviewvisual --port 18775
```

Do not start a second server when the URL is already reachable. To stop, Ctrl-C the server terminal, then use the same helper with `stop` and the same instance/port. Credentials expire after 24 hours; use a new dedicated suffix/port if a fresh fixture is needed, never reset retained data.

Owner visual acceptance and the independent local commit are approved. Production activation, hosted operations, merges, pushes and WP08 remain unauthorized.


## Nutritionist pet-row correction

[Current mobile/desktop screenshots and results](WP07_NUTRITIONIST_PET_LAYOUT_REPORT.md). Sign in as `pet-layout-chrome@example.test`, open Nutritionist, then click Discuss another pet below the latest AI reply. Three owned choices wrap below the reply. The existing private password file is unchanged. Both browser passes were retained; only the Node preview server was refreshed, with no container restart.
