# WP07.2 — Customer AI Chat and Image Interface

Verdict: **local customer interface acceptance PASS, with the explicit recovery and resource limitations below.** This does not approve production image activation, live provider use or deployment. WP07.3 was not started.

Worktree: `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`  
Branch: `codex/furgo-ai-integration`  
Unchanged HEAD: `73762b95d179171987c38561c3742a4e9a469302`

## Resume and preservation

The interrupted work already contained the shared chat implementation, additive customer discovery/history contracts and successful connected smoke work. The usage-limit interruption occurred before the proposed resumable `wp072/browser.cjs` matrix was written/executed. Local processes and container states were inspected before continuing. Subsequent passed groups were checkpointed and reused; fixes reran only unfinished groups. Failed harness attempts remain identifiable in the evidence rather than being presented as passes.

WP07.1 and WP07.1R remain locally accepted. Their reports, test evidence, approved assets and all **182 prior migration hashes** are preserved. There is one additive migration, for 183 migration files total. The prior containers, including quarantine environments, retain their original state and mounts. The original main workspace was not written. No commits, merges, pushes, staging, hosted operations, paid resources or live OpenAI requests occurred. All seven new WP07.2 QA containers and the loopback browser server were stopped after evidence collection; QA data and the unresolved financial hold remain retained.

Exact preservation evidence: [preservation.json](tests/wp072-evidence/preservation.json). Exact incremental files and hashes: [WP072_CHANGED_FILES.json](WP072_CHANGED_FILES.json). Pre-existing uncommitted WP07.1/R files are distinguished from WP07.2 changes using the pre-work baseline, not just `git diff`.

## Delivered interface

- Both pages use one shared customer chat controller while retaining approved orange/green Energy Cards, pet imagery, Nutritionist character, existing settings/rewards/exchange and Pet Assistant's pet selector. Nutritionist pet choices appear within the conversation.
- Escaped multilingual text, simple readable bold formatting, character/avatar to the left and Copy as the only response action. Registry actions and response recovery controls are separate. No Regenerate, Like or Dislike controls.
- Multiline composer with five-line expansion, existing 1200-character input bound, duplicate guards, authoritative loading/paused/completed/error states, SSE parsing and read-only recovery. Stop/status call the existing authenticated RPCs directly; a second Edge worker is unnecessary. Stop appears only after authoritative admission/status confirms a stoppable state. A false Stop result is reported honestly.
- Server-discovered pending requests survive refresh/device changes. Ambiguous delivery retains the exact original identity and body; Check Delivery never creates a request, and Retry Same Request never creates a fresh identity. No local Energy deduction or automatic continuation.
- Explicit continuation uses the existing durable parent contract, fresh child identity and pricing snapshot. Original request pet/mode are retained. Image continuations require freshly prepared images; historical bindings are not reused.
- One Pet Assistant conversation per owned pet and one customer-wide Nutritionist conversation, 20-message cursor pages, chronological merging, older-scroll preservation and a new-message affordance. Clear Chat confirmation fences old network responses and metadata against the cleared generation. Auth changes clear private DOM immediately.
- Up to three JPEG/PNG files, 10 MiB each, local previews, explicit preparation, honest indeterminate upload/processing progress, unresolved/failure/removal states and blocked sending until prepared. Actual WASM processing and private Storage were exercised, including a 1600-pixel input served as a 1280-pixel processed image. Upload/previews did not change Energy.
- Historical images use authorized five-minute signed URLs. View failure/expired/deleted handling retains text and offers retry; owner deletion remains available after withdrawal. Existing accepted C5 expiry tests were reused rather than repeated.
- Smart Action IDs are allowlisted and resolved through the server registry at click time with current ownership checks. Model URLs are never rendered as links. Clinic navigation remains a free local action. Free emergency help, read-only context and medical safety filtering remain intact.

## Minimal contracts and confirmed fixes

New migration: `20261221093000_furgo_ai_chat_interface.sql`.

1. Customer `furgo_ai_chat_state` projects owned canonical conversation, selected Nutritionist pet, pending states and exact own client-request lookup. It exposes the existing false image eligibility result, not privileged configuration.
2. Existing `furgo_ai_history` adds persisted response metadata while retaining ownership, generation and optional-image fences.
3. Server-only `furgo_ai_store_response_metadata` persists registry/safety metadata only for an existing authorized current-generation assistant message. Late writes cannot restore cleared history. Customers/anonymous callers cannot execute it.

Connected testing confirmed that discovery must permit the authorization helper's row locks: its initially proposed `STABLE` classification was removed. The final migration was applied once to a separate fresh restoration of the accepted 182-migration QA baseline. Catalog checks confirm volatile discovery and server-only metadata permissions. This is not claimed as a new exhaustive migration-from-zero WP06 run.

Private-image browser calls now use exact configured-origin CORS (`FURGO_AI_CUSTOMER_ORIGIN`, `Vary: Origin`). Actual approved-origin OPTIONS returned 204 with the exact origin; an unapproved origin returned 403 without an allow-origin header. An earlier wildcard proposal was rejected by automatic approval review and replaced with this narrower implementation.

No financial ledger, pricing, consent, RLS or settlement architecture was replaced. Production application `imageCapability(...).eligible` and SQL `image_accounting_eligible(...)` remain false for both configured models. Production image preparation returns unavailable and creates no execution.

## Actual focused results

[Browser checkpoint](tests/wp072-evidence/browser-results.json): **13 passed groups, zero page errors**. Existing WP07.1/R browser evidence and unrelated WP06 suites were not rerun.

| Group | Actual connected coverage |
| --- | --- |
| text-copy-input-actions | Input bounds, five-line composer, multilingual reply, duplicate Send, real clipboard Copy, approved grooming route |
| pagination-scroll | 20-message page, older cursor, order and older scroll position |
| continuation-device | Limit continuation, one child despite double click, independent browser login discovery |
| nutrition-pet-clarification | Owned pet confirmation/switch, immutable earlier pet context, no permanent switcher |
| clear-and-lost-response | Held late response cannot restore cleared chat; lost successful response recovered without new dispatch |
| images-wasm-storage | Format/size/count rejection, actual three-image processing, remove, two-image binding, 1280-pixel signed view and reload |
| withdrawal-historical-emergency | Generation/upload disabled, historical view/delete retained, free emergency help and clinic navigation |
| paused-reward-and-isolation | Zero-Energy pause, manual daily reward, explicit duplicate-protected continuation, foreign image/action denied |
| nutrition-image-continuation | Manual 1-Coin exchange, original paused request retained, fresh child image binding and successful mock response |
| safety-production-gates | Actual production image gate rejection, unavailable UI, free medical protection, unsafe-output filtering |
| session-isolation | Sign-out clears private UI and discards a held late response |
| stop-and-responsive | Accepted Stop; honest unknown outcome; both services at 390/768/1440 pixels; shortened 540-pixel focused viewport |
| recovery-upload-failure-pet-switch | Refresh/Check Response preserves hold with no dispatch; actual Pet Assistant selector loads another pet's history; indeterminate progress, invalid-PNG failure, removal/no charge; deleted image denied |

[SQL log](tests/wp072-evidence/contracts.log): **14 named PASS checks**, plus expected SQLSTATE denial assertions, in a rolled-back fixture. These cover metadata/history pagination, exact identity recovery, customer isolation, withdrawal, Clear Chat fencing, volatile authorization locks, denied anonymous/helper grants and both closed SQL image gates.

Strict TypeScript, customer module syntax and `git diff --check` passed. Exact-origin CORS and both application gates are recorded in [static-checks.json](tests/wp072-evidence/static-checks.json). Final migration/catalog evidence: [clean-install.json](tests/wp072-evidence/clean-install.json).

## Financial and Storage reconciliation

All local smoke and browser executions are included, including those whose client transport/harness failed. None were silently removed from accounting.

**25 execution rows:** 22 settled, two paused with zero reservation, one unknown after accepted Stop. Each settled request has one settlement entry; every entry satisfies `reserved = charged + released`.

- Settled reserved: **592.91780625 Energy**.
- Settled charged: **143.92125000 Energy**.
- Settled released: **448.99655625 Energy**.
- Outstanding unknown reservation: **33.06318750 Energy**; retained, not reported as a settled charge or forcibly refunded.
- Opening Energy 2000 + manual reward 100 + manual exchange 100 − charges 143.92125000 − hold 33.06318750 = closing available **2023.01556250**.
- Coins: opening 17 − one manual 1-Coin exchange = **16**. One authoritative exchange record links to the shared Coin ledger; Energy credit is exactly 100. No duplicate settlement entries or negative wallets.

| Customer/service | Opening | Credits | Charged | Unsettled hold | Closing available |
| --- | ---: | ---: | ---: | ---: | ---: |
| A / Pet Assistant | 1000 | 0 | 112.83750000 | 33.06318750 | 854.09931250 |
| A / Nutritionist | 1000 | 0 | 14.17500000 | 0 | 985.82500000 |
| B / Pet Assistant | 0 | 100 | 5.90625000 | 0 | 94.09375000 |
| B / Nutritionist | 0 | 100 | 11.00250000 | 0 | 88.99750000 |

[Exact decimal reconciliation](tests/wp072-evidence/financial-reconciliation.json).

Actual Storage cleanup used owner authorization and the existing claim → Storage DELETE → generation/token ACK sequence. **Eight writers = eight terminal receipts = eight confirmed cleanups**, zero unresolved upload attempts, zero private objects, zero reserved Storage bytes and zero accounting discrepancy. Cleanup changed no Energy. Invalid-PNG processing created no writer. [Storage evidence](tests/wp072-evidence/storage-reconciliation.json).

## Screenshots

Actual connected Chrome evidence, with synthetic customers and mock responses:

- [Pet Assistant mobile](tests/wp072-evidence/pet_assistant-390.png), [tablet](tests/wp072-evidence/pet_assistant-768.png), [desktop](tests/wp072-evidence/pet_assistant-1440.png).
- [Nutritionist mobile](tests/wp072-evidence/nutritionist-390.png), [tablet](tests/wp072-evidence/nutritionist-768.png), [desktop](tests/wp072-evidence/nutritionist-1440.png).
- [History pagination](tests/wp072-evidence/history-mobile.png), [conversation pet selection](tests/wp072-evidence/nutrition-pet-selection-mobile.png).
- [Prepared images](tests/wp072-evidence/prepared-images-mobile.png), [private image response](tests/wp072-evidence/image-response-mobile.png), [fresh-image continuation](tests/wp072-evidence/nutrition-image-continuation-mobile.png).
- [Actual upload progress](tests/wp072-evidence/upload-progress-mobile.png), [invalid-image failure](tests/wp072-evidence/upload-failure-mobile.png).

## Exact implementation files

Modified against the pre-WP07.2 baseline:

- `js/furgo-ai-client.js`
- `js/furgo-ai-interface.js` — existing WP07.1/R controller; only shared-chat hooks/availability cooperation added.
- `js/pages/pet-assistant.js`
- `js/pages/ai-nutritionist.js`
- `styles.css`
- `supabase/functions/_shared/furgo-ai-actions.ts`
- `supabase/functions/_shared/furgo-ai-handler.ts`
- `supabase/functions/furgo-ai-image/index.ts`

Added production source/contracts:

- `js/furgo-ai-chat.js`
- `supabase/migrations/20261221093000_furgo_ai_chat_interface.sql`

QA sources, synthetic fixtures, reports and evidence are individually enumerated with SHA-256 in [WP072_CHANGED_FILES.json](WP072_CHANGED_FILES.json). Reproduction/boundaries: [QA README](tests/wp072/README.md). Credentials, raw private object paths and JWTs are excluded from evidence.

## Remaining limitations and preserved gates

1. Stop was authorized and recorded, but the existing execution engine classified the interrupted output as **unknown**. The UI correctly retains recovery controls and disables fresh submission for that conversation. Refresh/Check Response creates no dispatch. The 33.06318750 reservation remains held. Definitive provider/usage reconciliation remains the existing recovery boundary; no outcome or refund was fabricated to obtain a pass.
2. Production images remain unavailable behind both existing controls. QA capability projection and C5 dispatch wrappers exist only in the loopback harness. This report is not image activation approval.
3. Sequential WASM worker reuse encountered the existing bounded-runtime resource issue. QA verified settled writer receipts and absence of active executions, then recycled only its own Edge parent before acknowledging successful uploads. Resource limits were not relaxed, uncertain writers were not retried, and production code contains no such recycling. WP09 resource qualification remains required. The unknown Stop hold was created after representative image preparation; no worker recycle occurred to clear that hold.
4. Real provider transport, hardware mobile keyboard behavior and deployed-origin integration are untested by design. Shortened viewport/focus and safe-area CSS are representative browser evidence. Existing medical safety filtering can buffer text before exposing it; the customer transport does not bypass that protection.
5. Approved historical usage estimates remain unavailable pending the accepted WP08 estimation dependency. Existing honest unavailable state and exact reference-only disclaimer remain unchanged. No usage numbers or legal text were invented.

Stopped after WP07.2.
