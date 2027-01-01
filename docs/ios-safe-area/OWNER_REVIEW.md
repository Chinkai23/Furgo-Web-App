# iPhone PWA top safe-area — approved release review

Isolated branch `codex/furgo-ios-safe-area`, based on **local main `d3f16ff`**, including the approved unpushed page refinements `b171d25` and Exercise summary link `d3f16ff`. Owner approval authorizes a local commit and integration into V2 main. V1, hosted Supabase, Edge Functions and unrelated worktrees are unchanged. Push and deployment remain manual.


## Investigation and changes

The supplied image shows a pale area above the orange Homepage. Existing markup used `theme-color: #fffbf8`, the root used cream, and viewport-fit was absent. There is no status-bar-style override. Homepage artwork is drawn by `.mobile-home::before`; its fade begins at 72%/76% down the image, not at the top. Search/footer blur effects are local controls, not full-screen top overlays. The probable source is the browser/OS safe-area fill sampling a cream canvas/theme, rather than an app-owned top band; the exact OS behavior cannot be proved from a screenshot.

- Enable `viewport-fit=cover` without restricting zoom. Background can reach the edge while existing Home/Search/Local Finder/AI page safe-area spacing is retained. Other pages get one app-level top inset; registration/legal pages already handle their insets and are excluded. Landscape horizontal insets are applied once. The wide-Home top rule now includes its safe-area inset too.
- Initial HTML theme, manifest launch theme and pre-module page chrome are Furgo Orange `#fe7801`, matching the unchanged splash. A small classic script tracks direct page replacement and splash visibility, coalescing color updates with requestAnimationFrame. Home uses orange; other pages use their opaque header/page background or the original cream fallback. Recovery splash uses orange and returns to the page color after dismissal. No route fetch, timer, forced reload or authentication dependency was added.
- Keep original Home artwork, sizing, gradients, input font floor, keyboard/scroll handling, fixed footer rules, logo and tagline. No images changed. Shell cache advances to `furgo-pages-v18-ios-safe-area`; public image revision remains `705e600d1745f886b410`.
- Do not introduce `black-translucent` or force indicator colors. WebKit's current guidance says that status-bar mode is deprecated and OS compositing is controlled by iOS. Sources: [WebKit safe-area design](https://webkit.org/blog/7929/designing-websites-for-iphone-x/) and [WebKit status-bar guidance](https://www2.webkit.org/show_bug.cgi?id=317153#c2).

## Verification and limits

34 image/cache/recovery/animation/availability tests pass. Offline shell/cache boundaries pass across 141 assets. Syntax, image manifest and Git whitespace checks pass. At 390px, actual Home/Profile/Search pages were verified with zero insets and with CSS-injected 59px top / 34px bottom inset values. Home has zero app-level top padding and a single 22+59=81px header inset, while art starts at y=0. Profile gets one 59px app inset and its own cream chrome. Search retains its own inset, orange header theme, 16px input font and visual viewport scale 1. Footer bottom offset is 15px without an inset and 49px with the simulated 34px bottom inset. Legal pages keep their own inset once; recovery chrome returns to the prior page color.

**These are Chromium/CSS safe-area simulations, not physical iOS testing.** Screenshots do not render real status-bar indicators, Dynamic Island or iOS-native gradient/compositing. No claim is made that an OS-owned overlay can be removed by CSS or that iOS draws arbitrary artwork under its status bar on every version.

Owner should verify the installed iPhone PWA and Safari on the affected iOS version: cold orange splash, Home top color/transition, normal resume, Home-to-other-page navigation, readable indicators on orange/light/dark pages, portrait/landscape Dynamic Island clearance, pinch zoom and Search/AI keyboard focus. Confirm footer/composer position and scroll restoration after keyboard close. Safely close/reopen after the worker update; existing no-forced-reload behavior is preserved. iOS may retain launch/theme snapshots independently of the web page.

Approved for local commit and integration after final regression checks. Physical iPhone PWA verification will be performed by the owner after release. Temporary synthetic preview servers, scripts and screenshots were removed from the local review workflow and are not included in the commit. No automatic push or deployment is authorized.
