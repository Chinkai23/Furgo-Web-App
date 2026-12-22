# WP07.3 — Customer UI/UX Integration and Acceptance

**Verdict: PASS for focused local customer integration, with the preserved dependencies below. Ready for an independent WP07 Final Review. That review and WP08 have not begun.** Production activation remains unapproved.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`  
Branch: `codex/furgo-ai-integration`  
Unchanged HEAD: `73762b95d179171987c38561c3742a4e9a469302`

## Scope and preservation

WP07.2 was accepted with its documented limitations. Its implementation, fixtures, reports and browser/financial/Storage evidence were reused. All WP07.1/R and WP07.2 evidence remains byte-identical. No accepted component was rebuilt, visual asset replaced, business rule changed or migration added.

Preservation checks cover **all 183 current migration hashes**, including the required prior 182, and **all 133 pre-existing container states/mounts**, including the required 126 and seven WP07.2 containers. The original main workspace's Git status and diff hashes are unchanged. The new seven-container WP07.3 environment and loopback server are stopped and retained. No hosted operations, live OpenAI calls, paid resources, staging, commits, merges or pushes occurred.

[Preservation evidence](tests/wp073-evidence/preservation.json) · [Exact changed-file manifest](WP073_CHANGED_FILES.json)

## Confirmed defects and fixes

Only three existing customer source files changed:

| File | Confirmed problem and resulting behavior |
| --- | --- |
| `js/furgo-ai-interface.js` | WebKit did not focus a clicked Settings button, so native dialog closure restored the wrong focus. Dialogs now have an accessible heading and an explicit opening focus target, restored on dismissal. Withdrawal previously left an enabled reward opportunity and an active-consent paragraph on screen. It now disables eligibility immediately, reloads server status and rebuilds Settings with accurate consent/regrant controls. |
| `js/furgo-ai-chat.js` | Pending/unknown recovery did not explain reserved Energy clearly. Customer wording now distinguishes pending settlement, stopped-and-settled and policy-released outcomes. Existing read-only polling previously removed recovery controls without updating the terminal notice. It now retrieves the terminal status, with session/generation fences. Terminal recovery and lost-delivery recovery also refresh the authoritative Energy Card; screenshots exposed that it otherwise retained the earlier reserved balance. Cancelled server outcomes display as stopped. Technical image/removal messages were replaced with plain, honest customer wording. |
| `styles.css` | AI Settings used an unstyled native capability selector with its label touching the control. It now uses the existing Furgo select treatment, spacing and touch height. |

No backend financial, ownership, consent, rollout or settlement contract was changed. No automatic retry, refund, continuation or generation was introduced. The additional polling reads existing status and wallet RPCs only.

Approved pet/character assets, orange Pet Assistant and green Nutritionist Energy Cards, left-aligned response imagery, Copy-only response actions and independent wallet/model behavior are retained. Nutritionist pet selection remains conversational. Legal content was not changed or published. “QA ONLY” in screenshots is the existing synthetic fixture's disclosure, not newly published customer legal text.

## Actual browser acceptance

**14 focused browser groups passed: nine Chrome and five WebKit; zero uncaught page errors.** Existing accepted backend suites were reused rather than repeated.

- Chrome: welcome/rewards/exchange/defaults; responsive dialogs/focus; connected chat/images; continuation/withdrawal/Clear Chat/account isolation; Stop/pending refresh; Settings select consistency; withdrawal state consistency; history pagination; lost-response wallet refresh.
- WebKit: responsive dialogs/focus; Settings select consistency; connected chat/historical images; history pagination; withdrawal state consistency.

[Chrome checkpoint](tests/wp073-evidence/browser-chrome.json) · [WebKit checkpoint](tests/wp073-evidence/browser-webkit.json)

Both services were checked at **390, 768 and 1440-pixel widths**. Assertions cover horizontal overflow, popup dimensions/scrolling, Escape dismissal, focus containment/restoration, five-line composer expansion, a shortened 540-pixel focused viewport and reduced-motion behavior. Actual image preview/removal, WASM preparation, a 1280-pixel processed historical image and signed retrieval were exercised. Older history loads 20 then 16 messages without duplicates and retains scroll behavior; accepted WP07.2 intelligent-scroll evidence supplies the existing new-message behavior regression.

Connected workflows verify unchecked first-time consent, one welcome/daily claim per service, hidden redeemed rewards, a manual 1-Coin/100-Energy exchange, independently persisted defaults across relogin, owned pet context, conversational Nutritionist clarification, streaming/explicit duplicate-protected continuation, history reload, consent withdrawal, Clear Chat, account isolation, registry navigation and free emergency replies. Lost response recovery refreshes the wallet without another dispatch. Accepted WP07.1R cross-device exchange/default and authorization evidence remains applicable; this phase does not claim a new exhaustive authorization matrix.

**12 existing Customer Portal route checks passed**, six each in Chrome and WebKit, using the actual `app.js` router: Home, Grooming with pet context, Pet Data, Local Finder clinic category, Privacy and Terms. Titles, route retention, rendered content and no horizontal overflow were checked. [Route results](tests/wp073-evidence/portal-results.json)

The portal fixture supplies no Realtime server, pet-records bucket or remote maps service. Expected unavailable-service console diagnostics are recorded separately; there were no uncaught page errors. This is local route/render regression, not hosted booking, document Storage, map or Realtime qualification. The initial `.mjs` MIME issue was in the new fixture server and was corrected there, not in production code.

Strict QA TypeScript, customer/runner syntax and `git diff --check` passed. [Static checks](tests/wp073-evidence/static-checks.json)

Superseded fixture/harness attempts and before-fix screenshots/logs remain identifiable in the evidence directory. Successful generation and financial records were retained and reconciled; passed groups were checkpointed instead of rerun unnecessarily.

## Stop and recovery

The accepted WP07.2 ledger snapshot was reviewed without starting or writing its retained database. Its **33.06318750 Energy reservation**, request `bdcb36c0-5a77-454c-91e4-e6244e7cfe69`, and accepted evidence hashes are unchanged. It was not aged, settled or released.

Separate WP07.3 fixtures verify:

1. An actual mock-provider Stop is authorized and recorded. The customer sees pending settlement/reserved Energy after refresh, with no redispatch. This new Stop's **26.70806250 Energy** remains held independently of the WP07.2 reservation.
2. A deterministic, explicitly supplied reliable mock usage receipt is captured through existing privileged contracts. The existing recovery worker settles once, including duplicate invocation. Customer status changes to stopped/settled and the Energy Card matches the authoritative wallet.
3. Only a disposable final-release fixture's timestamp is aged past the existing five-minute policy boundary. Early release returns false; the existing privileged recovery worker releases it once; duplicate release returns false. The customer sees returned Energy and a matching wallet.
4. Authenticated customers cannot invoke settlement or refund functions. There is no redispatch or negative wallet. Candidate work is restricted to the exact disposable request under test, so neither real Stop hold is selected.

[Recovery assertions and ledger entries](tests/wp073-evidence/recovery.json)

No scheduler was installed. WP08 still owns scheduler integration and operational recovery behavior. WP09 still requires actual provider usage/billing verification and approval of production recovery policy. A stopped worker, timeout or absent object never closes a Storage writer. Energy stale-release policy was tested only on text-only disposable fixtures and was not used as writer-closure evidence.

## Financial reconciliation

This reconciliation includes **every WP07.3 execution and superseded harness attempt**, not just the final screenshot requests. It excludes the untouched retained WP07.2 environment.

- **14 executions:** 10 settled, three approved-policy releases and one unknown Stop.
- **13 terminal ledger entries**, each unique by request and satisfying reserved = charged + released.
- Terminal-entry reserved: **316.60453125 Energy**.
- Charged: **70.59375000 Energy**; released: **246.01078125 Energy**.
- New WP07.3 pending hold: **26.70806250 Energy**, not counted as a settled charge.
- Opening 2000 + manual rewards 200 + manual exchange 100 − charges 70.59375000 − pending hold 26.70806250 = **2202.69818750 available Energy**.
- Coins: opening **24**, one manual **1-Coin** deduction, closing **23**; exactly 100 Energy credited for that exchange.
- Zero duplicate settlement entries and zero negative wallets.

| Customer/service | Opening | Credits | Charges | Pending hold | Closing available |
| --- | ---: | ---: | ---: | ---: | ---: |
| A / Pet Assistant | 1000 | 0 | 20.98125000 | 26.70806250 | 952.31068750 |
| A / Nutritionist | 1000 | 0 | 49.61250000 | 0 | 950.38750000 |
| C / Pet Assistant | 0 | 200 | 0 | 0 | 200.00000000 |
| C / Nutritionist | 0 | 100 | 0 | 0 | 100.00000000 |

Other fixture Energy wallets remain zero. [Exact decimal reconciliation](tests/wp073-evidence/financial-reconciliation.json)

## Storage reconciliation

Actual local WASM and private Storage produced **one issued writer, one genuine terminal receipt and one confirmed cleanup**. Owner-authorized deletion used the existing claim → actual Storage DELETE → generation/token ACK flow. Final state: **zero private image objects, zero reserved bytes, zero unresolved upload attempts and zero accounting discrepancy**. Cleanup did not change Energy.

[Storage reconciliation](tests/wp073-evidence/storage-reconciliation.json)

The accepted bounded QA recycling pattern was reused only after writer/receipt closure and absence of active execution. Resource limits were not relaxed. No production recycling or retry architecture was added.

## Representative screenshots

Both pages and Energy Cards:

- Chrome: [Pet Assistant mobile](tests/wp073-evidence/chrome-pet_assistant-390.png), [desktop](tests/wp073-evidence/chrome-pet_assistant-1440.png); [Nutritionist mobile](tests/wp073-evidence/chrome-nutritionist-390.png), [desktop](tests/wp073-evidence/chrome-nutritionist-1440.png).
- WebKit: [Pet Assistant mobile](tests/wp073-evidence/webkit-pet_assistant-390.png), [desktop](tests/wp073-evidence/webkit-pet_assistant-1440.png); [Nutritionist mobile](tests/wp073-evidence/webkit-nutritionist-390.png), [desktop](tests/wp073-evidence/webkit-nutritionist-1440.png).

Popups and conversation states:

- [Welcome consent](tests/wp073-evidence/chrome-pet_assistant-welcome-consent.png), [Nutritionist welcome](tests/wp073-evidence/chrome-nutritionist-welcome-consent.png).
- [Add Pet Assistant Energy](tests/wp073-evidence/chrome-pet_assistant-add-390.png), [Add Nutritionist Energy](tests/wp073-evidence/chrome-nutritionist-add-390.png).
- [Final AI Settings / model selector](tests/wp073-evidence/chrome-pet_assistant-settings-final-390.png), [WebKit Settings](tests/wp073-evidence/webkit-nutritionist-settings-final-390.png), [withdrawn consent controls](tests/wp073-evidence/webkit-withdrawal-controls.png).
- [Image conversation](tests/wp073-evidence/chrome-image-conversation.png), [WebKit historical retrieval](tests/wp073-evidence/webkit-historical-image.png), [Nutritionist conversation](tests/wp073-evidence/webkit-nutrition-conversation.png).
- [Continue Response](tests/wp073-evidence/chrome-continuation.png), [pending Stop after refresh](tests/wp073-evidence/chrome-pending-after-refresh.png), [settled Stop and wallet](tests/wp073-evidence/chrome-late-usage-recovered.png), [policy release and wallet](tests/wp073-evidence/chrome-final-release-recovered.png), [lost response and wallet](tests/wp073-evidence/chrome-lost-response-authoritative-balance.png).
- [WebKit history pagination](tests/wp073-evidence/webkit-history-pagination.png), [shortened keyboard viewport](tests/wp073-evidence/webkit-keyboard-five-lines.png).

Screenshots show synthetic accounts, deterministic mock replies and balances authoritative at capture time. Desktop and tablet popup screenshots are also enumerated in the manifest.

## Dependencies and readiness

- Approved WP08 historical reference estimation data/methodology is still unavailable. The existing honest unavailable state remains, with the exact disclaimer: “Energy estimates are for reference only. Actual usage may vary depending on the conversation.” No estimates were fabricated.
- Both production application and SQL image eligibility controls remain disabled. All WP09 gates remain open, including resource qualification, JWT lifecycle/stateless revocation limitations, actual Storage writer closure, hosted transport/retries, physical accounting, provider vision/counting/billing verification and production configuration/rollout approval.
- Physical mobile keyboards/notches and real devices were not certified. Chrome and WebKit viewport/focus/safe-area CSS checks are representative browser evidence.
- The fixture's absent Realtime/maps/pet-records services and the two independently retained Stop holds remain explicit limitations, not hidden successes or fabricated refunds.

The customer integration is **ready for WP07 Final Review with these documented boundaries**. No Final Review, WP08 work, deployment or production activation was performed.

Exact incremental source, QA and evidence files with hashes: [WP073_CHANGED_FILES.json](WP073_CHANGED_FILES.json). Reproduction/boundaries: [QA README](tests/wp073/README.md).
