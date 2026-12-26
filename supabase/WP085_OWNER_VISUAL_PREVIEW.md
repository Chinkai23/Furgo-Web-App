# WP08.5 owner visual preview

The isolated preview remains available at [preview instructions](http://127.0.0.1:18887/owner) and [Admin Portal sign-in](http://127.0.0.1:18887/#login). Both URLs returned HTTP 200 during final verification. This is one local Auth/PostgREST/PostgreSQL preview stack, not hosted/staging. Records, accounts, legal fixture text and monitoring observations are synthetic. No provider or physical Storage API runs. Production dispatch and image eligibility remain disabled.

## Sign in safely

Director email: **wp085-director@example.test**. Retrieve its synthetic password locally without printing it into chat:

```sh
pbcopy < /tmp/furgo-wp085/password
```

Paste into the local sign-in password field. The private file is mode 600 and is excluded from evidence. Do not use production credentials. Optional customer account: **wp085-customer@example.test**, same synthetic password; its actual QA balances are 200 Pet Assistant Energy,100 Nutritionist Energy and 0 Coins. Both independent v1 consents are granted by that synthetic customer. Its real historical estimates remain unavailable.

After Director login, open **Advanced Management** on Admin Home, then **Manage AI**. Select any of the nine approved tabs below. On mobile the tab strip scrolls horizontally; the active tab is brought into view. Financial tables scroll inside labeled keyboard-focusable regions. Use Left/Right arrows while a table region is focused. WebKit/Safari uses native Option+Tab navigation when the system preference skips links; no system preference was changed.

## Every tab and actual screenshots

| Tab | Preview after sign-in | Chrome mobile / desktop | WebKit mobile / desktop |
| --- | --- | --- | --- |
| 1. Financial Dashboard | [Open](http://127.0.0.1:18887/#admin-ai?tab=0) | [390](tests/wp085/chrome-tab-0-390.png) · [1440](tests/wp085/chrome-tab-0-1440.png) | [390](tests/wp085/webkit-tab-0-390.png) · [1440](tests/wp085/webkit-tab-0-1440.png) |
| 2. Dynamic Model Settings | [Open](http://127.0.0.1:18887/#admin-ai?tab=1) | [390](tests/wp085/chrome-tab-1-390.png) · [1440](tests/wp085/chrome-tab-1-1440.png) | [390](tests/wp085/webkit-tab-1-390.png) · [1440](tests/wp085/webkit-tab-1-1440.png) |
| 3. Rewards Management | [Open](http://127.0.0.1:18887/#admin-ai?tab=2) | [390](tests/wp085/chrome-tab-2-390.png) · [1440](tests/wp085/chrome-tab-2-1440.png) | [390](tests/wp085/webkit-tab-2-390.png) · [1440](tests/wp085/webkit-tab-2-1440.png) |
| 4. Manual FX Update | [Open](http://127.0.0.1:18887/#admin-ai?tab=3) | [390](tests/wp085/chrome-tab-3-390.png) · [1440](tests/wp085/chrome-tab-3-1440.png) | [390](tests/wp085/webkit-tab-3-390.png) · [1440](tests/wp085/webkit-tab-3-1440.png) |
| 5. Budget Management | [Open](http://127.0.0.1:18887/#admin-ai?tab=4) | [390](tests/wp085/chrome-tab-4-390.png) · [1440](tests/wp085/chrome-tab-4-1440.png) | [390](tests/wp085/webkit-tab-4-390.png) · [1440](tests/wp085/webkit-tab-4-1440.png) |
| 6. Budget Notifications | [Open](http://127.0.0.1:18887/#admin-ai?tab=5) | [390](tests/wp085/chrome-tab-5-390.png) · [1440](tests/wp085/chrome-tab-5-1440.png) | [390](tests/wp085/webkit-tab-5-390.png) · [1440](tests/wp085/webkit-tab-5-1440.png) |
| 7. Statements | [Open](http://127.0.0.1:18887/#admin-ai?tab=6) | [390](tests/wp085/chrome-tab-6-390.png) · [1440](tests/wp085/chrome-tab-6-1440.png) | [390](tests/wp085/webkit-tab-6-390.png) · [1440](tests/wp085/webkit-tab-6-1440.png) |
| 8. Privacy Management | [Open](http://127.0.0.1:18887/#admin-ai?tab=7) | [390](tests/wp085/chrome-tab-7-390.png) · [1440](tests/wp085/chrome-tab-7-1440.png) | [390](tests/wp085/webkit-tab-7-390.png) · [1440](tests/wp085/webkit-tab-7-1440.png) |
| 9. Emergency Stop | [Open](http://127.0.0.1:18887/#admin-ai?tab=8) | [390](tests/wp085/chrome-tab-8-390.png) · [1440](tests/wp085/chrome-tab-8-1440.png) | [390](tests/wp085/webkit-tab-8-390.png) · [1440](tests/wp085/webkit-tab-8-1440.png) |

All tablet 768 px captures also exist in `tests/wp085/` with the same `*-tab-N-768.png` naming. Screenshots are actual connected browser captures at their recorded fixture snapshots; subsequent customer smoke tests add 300 Energy without changing settled API costs or held reservations. The running preview shows the later balances; exports retain their original download snapshot.

Additional evidence: [notifications/read state](tests/wp085/notifications-read-desktop.png), [recovery and Storage monitoring](tests/wp085/monitoring-workflow-desktop.png), [pending-save protection](tests/wp085/chrome-saving-disabled-mobile.png), [loading](tests/wp085/chrome-loading-mobile.png), [error/retry](tests/wp085/chrome-error-mobile.png), [empty statement](tests/wp085/chrome-empty-statements-mobile.png), [synthetic estimate display](tests/wp085/chrome-pet_assistant-synthetic-estimate-models.png), [connected unavailable estimate](tests/wp085/chrome-nutritionist-connected-estimate-unavailable.png).

Important changes retain actual browser-native confirmations. [Their exact messages and accept/cancel outcomes](tests/wp085/confirmation-transcripts.md) are recorded. **Native confirmation-dialog screenshots could not be captured because the native capture tool failed/expired. This remains an evidence gap.** To inspect one manually, edit a synthetic form and select its Review button; choose Cancel to retain its value. No fabricated dialog screenshot substitutes for this missing capture.

All eight scheduled jobs remain disabled. Their seeded last-run summaries are historical QA observations, not live production monitoring. Storage scan results are advisory and never certify physical headroom. Positive estimate screenshots are visibly labeled response-only synthetic fixtures; no such estimates were committed or published as real history.

The four new `furgo-wp085-*` containers and the loopback 18887 adapter remain running for this preview. Other newly created browser/worker processes have exited. Earlier retained environments were left untouched. No approval to start WP08 Final Review, stage/commit WP08 or begin WP09 is implied. Await owner visual acceptance.
