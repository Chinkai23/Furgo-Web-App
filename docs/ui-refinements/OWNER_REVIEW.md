# Furgo V2 UI refinements — approved release review

Owner-approved release work on `codex/furgo-ui-refinements`, isolated at `/private/tmp/Furgo-Web-App-ui-refinements`, based on latest fetched/pushed V2 main `c4570adeeb9fbf679035549d839c5ba08c9f98ac` (includes Service Availability). Integration into V2 main is approved after checks. Unrelated worktrees remain unchanged. No V1, hosted Supabase or Edge Function changes are included; pushing and deployment remain manual.



## Changes

- The orange circle, white border, navigation target, accessible Pet Chat name, account-scoped selection, private image handling and original artwork remain intact. The crop mask admits the full upper head and ears, including left/right/top overhang during rotation. Only the lower region follows the circle's bottom arc, preventing a flat neck edge below its curved corners. The image's proportions and previously approved breed-specific scale/position are preserved. No image file was generated or modified.
- Idle effects now have **3-second pauses between effects**. The first effect is randomized, then Head Tilt and Soft Bounce alternate. Pop In, Tap Effect, serialized animation lifecycle, one controller/timer per app root, hidden-page suspension and reduced-motion behavior remain in place. Existing main used 10-second pauses, despite the request's reference to an older 20–30-second setting.
- Discover, all six default discovery items, its spacing rules and its show/hide wiring were removed. The Search bar, query results, relevant matches, escaped Recent Searches, Clear all/Escape behavior and legacy service availability filtering remain. No service availability logic or authority checks changed.
- Mobile/touch editable controls have a 16 CSS px font floor, including text inputs, search/email/password/date/number fields, textareas, selects and editable content. Checkboxes/radios and non-text buttons are excluded. Larger 22px OTP and 32–48px weight fields retain their sizes. The rule applies at mobile widths, on touch tablets and through an iOS-specific CSS capability condition for wide iPad/pointer use. Desktop fine-pointer typography remains unchanged.
- The viewport remains `width=device-width, initial-scale=1.0`. No maximum-scale/user-scalable restriction, focus-zoom transform, keyboard interception or scroll-reset workaround was added. Existing browser zoom and scroll handling remain in place. See Apple's [viewport documentation](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/UsingtheViewport/UsingtheViewport.html) for viewport configuration context; physical-device focus behavior still needs acceptance testing.
- Shell cache advances to `furgo-pages-v15-ui-refinements`. The public image revision remains `705e600d1745f886b410` because image bytes/aliases are unchanged. No cache privacy rules changed.

## Input audit

Source scan: **134 JavaScript files**, including 59 with input/control/contenteditable references. Computed-font audit: **75 actual page renderers / 290 controls** across Customer, registration, Admin/management, Store/Supplier, Seller, Driver and service forms. Source/data-driven controls created only after live account operations were not exhaustively instantiated; the shared rule applies to those controls when they appear.

[Per-control audit CSV](input-font-audit.csv) records exact module, renderer, field index/tag/type/id/name, and before/after computed sizes. Contenteditable true/plaintext-only and the two larger-field exceptions were also probed.

| Simulation | Fields below 16px before | Fields below 16px after | Larger-field probes |
|---|---:|---:|---|
| Phone, 390px, touch | 242 / 290 | 0 / 290 | OTP 22px; weight 32px retained |
| Tablet, 1024px, touch | 242 / 290 | 0 / 290 | OTP 22px; weight 48px retained |
| Desktop, 1440px, fine pointer | 242 / 290 | 242 / 290 | All 290 field font sizes unchanged |

All 75 current renderers completed. One baseline desktop module fetch transiently failed for an input-free Coin Top-ups renderer; the 290 desktop controls were all measured and matched by module/renderer/index. Mobile/tablet baseline and current audits completed all 75 renderers.

## Verification

- **34 focused tests passed:** image caching/privacy/resolution, recovery, mascot motion lifecycle/timers, Service Availability state and AI service gating.
- **60 supported account/sync/transaction tests passed.** The two previously confirmed Chat History failures are outside this change; that code/test file is unchanged.
- Pet Exercise lifecycle/GPS/recovery/lost-acknowledgement/retries/history and offline worker/cache-boundary checks passed (140 assets).
- Existing full Service Availability browser regression passed: default OFF, authoritative ON/OFF, direct/encoded/history routes, filtered search/recents, preserved merchant matches/history, open-form preservation, Director-only controls, fail-closed RPC errors, desktop/mobile layout. One early run timed out at the final mobile startup; a complete rerun passed.
- Actual application checked at 390px touch emulation and 1440px desktop with eight mascots: Furgo Dog, Husky, Bulldog, Corgi, Persian, Siamese, Sphynx and Furgo Cat. Home/footer selected URLs match; navigation and accessible label remain intact; no horizontal page overflow was observed in those Homepage checks. Sampled Pop In/Tilt/Bounce poses verify free head/ear space and stable button geometry.
- Real idle events in both browser viewports alternated; starts were about 3.5–3.6 seconds apart, reflecting a 3-second pause plus the preceding 500/600ms animation. Reduced-motion suppression passed. Timer/hidden/resume/duplicate-controller behavior passed the existing focused fake-clock tests.
- Search retained filtered Recent Searches and Local Finder merchant matches while disabled Grooming/Hotel/Daycare booking entries stayed absent. Discover is absent. Escape restores recents and hides results.
- Focus/type/blur checks passed for Search, Pet Chat and AI Nutritionist. Phone computed font sizes are at least 16px. Chromium visual viewport scale stayed at 1 during focus and a simulated viewport-height reduction. The existing fixed Homepage footer kept its 15px bottom offset before, during and after that resize simulation. No production scrolling or keyboard code was changed.
- Syntax, Git diff whitespace and image manifest checks passed. Image bytes, all 37 legacy compatibility aliases, protected branding, splash HTML/controller, reconnection, Exercise and Service Availability modules remain unchanged.

## Physical iOS acceptance still required

**All mobile results above are Chromium emulation, not physical iOS Safari or an installed iOS PWA.** These checks establish the CSS font floor and layout behavior; they do not prove that a real Safari focus transition never zooms, or reproduce the OS keyboard, native select/date pickers, safe-area changes or iOS scroll restoration.

Before release, check iPhone Safari and Home Screen PWA in portrait/landscape, plus iPad with touch and hardware keyboard/pointer. Focus Search, Pet Chat and Nutritionist, then representative account, address, payment, registration/OTP, Admin, Seller, Store and Driver fields. Confirm no unwanted focus zoom, pinch zoom still works, the keyboard opens/closes normally, focused controls stay reachable, footer/composer positions recover, and Back/navigation/scroll positions remain sensible. Check native pickers and dense forms with real authorized account data.

All five refinements are approved for local commit and integration. The owner will verify Avatar synchronization and physical iOS focus/keyboard behavior on the production website. No automatic push or deployment is authorized.

## Immediate Avatar-save synchronization

The Avatar selection page now emits `furgo-pet-avatar-saved` only after its existing owner/session/version-guarded save and account-scoped cache update succeed. The footer reads the same `selectedHomeAssistantPet`/`petAvatarUrl` state as Homepage; the event carries no alternative image or account payload. No extra database read or navigation/re-render is needed. An unchanged source/identity remains a no-op, while a changed saved avatar plays the existing Pop In once. Image callbacks also reject stale cloud sessions and detached/obsolete frames.

Actual Avatar-page checks passed at 390px and 1440px: selection preview does not change the footer, confirmed save updates it in place with one Pop In and one mocked persistence call, failed save preserves the previous mascot without a success event, and subsequent Profile/Home navigation agrees with the saved image. All 34 focused regressions remain passing.


## Final Git release review

Fetched `origin/main` matches the branch baseline `c4570ad`; integration can fast-forward without rewriting previous releases. Final focused regression, syntax, image manifest, worker cache boundary and Git whitespace checks passed. Production shell cache is `furgo-pages-v15-ui-refinements`; unchanged image bytes retain the existing image revision and all compatibility mappings. Temporary preview servers, mock save controls, scripts, screenshots and logs are excluded from the release tree. The input audit CSV is retained as review evidence. The two previously baseline-confirmed Chat History failures remain outside this release.
