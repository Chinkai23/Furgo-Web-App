# Furgo Performance & Connection Optimization

The owner approved the final implementation and a local commit on `codex/furgo-performance`, based on `4445dc86226eac28e5960fe91a365ed46d3693be`. Work remains isolated in `/private/tmp/Furgo-Web-App-performance`. V1, main and unrelated worktrees are unchanged. No hosted SQL, merge, push or deployment is authorized.

[Local app](http://127.0.0.1:43175/) · [Final image report](release/FINAL_IMAGE_RELEASE.md) · [Final Git review and checks](COMMIT_REVIEW.md). Local preview links require the local server to remain running.

## P1A — loading, caching and dependencies

The generated public-image allowlist now covers 158 runtime assets. Image cache keys contain file digests; the cache namespace contains the complete content/alias revision. A same-name replacement cannot read its predecessor’s cache entry. Cache misses bypass stale HTTP copies; repeat requests use the versioned worker cache. Images are cached on demand, with the protected splash logo seeded for offline startup. Run `node tools/performance/version-images.cjs` after future asset changes, followed by `--check`. The included CI workflow checks manifest freshness; it has not been published by this task.

Only exact same-origin allowlisted paths without queries qualify. Authorization requests, signed URLs, foreign origins, private uploads, redirects, private/no-store responses and cookie/authorization-varying responses remain excluded. Public image fetches omit credentials. Responsive public-image resolution handles approved variants and historical builtin paths; private images keep their existing behavior. Switching to a private image removes public responsive attributes.

Loading hints and intrinsic dimensions are applied before DOM insertion. Primary artwork remains eager; non-critical public images load lazily. Existing CSS sizing and layout are preserved. Actual rendered-box observation selects suitable approved density variants. Leaflet JS/CSS load when an Exercise map opens, with existing offline/SVG fallback and retry on network return. Its integrity hashes remain intact.

Worker registration and its offline graph download start during idle time after the first authorized page. The broad application module graph and stylesheet remain substantial; external Supabase module delivery remains a startup dependency. No app package dependency or broad route/auth refactor was introduced.

## P1B — audit and approved image implementation

The original read-only audit covers 921 standalone repository images, including 109 runtime assets. It separates runtime files from evidence/documentation/templates, identifies 104 lossless candidates and five manually reviewed brand assets, and records exact paths, bytes, dimensions, alpha requirements, usage, rendered sizes and proposed targets. Audit estimates describe the original inventory; they are not final measured savings.

[Image Audit Report](IMAGE_AUDIT_REPORT.md) · [Inventory](image-audit.csv) · [Lossless candidates](lossless-candidates.csv) · [Brand review](manual-brand-review.csv) · [Format/resolution proposals](format-size-approval.csv) · [Observed usage](image-usage.csv) · [Round 1 measured results](lossless-results.csv).

Following owner approval, verified strict lossless encodes were applied where worthwhile, followed by the approved high-quality responsive WebP replacements. Final runtime storage is **15,812,048 bytes across 158 assets**, saving **42,256,013 bytes (72.77%)** against the original 58,068,061 bytes. There are 86 promoted approved WebP variants, 37 removed PNG paths, 13 retained losslessly optimized PNGs and no exact runtime duplicates. Six protected logo/PWA/Google assets are byte-identical to baseline. Twelve distinct legacy PNGs remain because their active or historical dependencies lack an approved equivalent replacement.

All removed builtin paths have exact allowlisted browser/worker aliases; persisted avatar ownership/version/path fields are preserved. No database migration was performed. Raw external PNG hotlinks without the updated worker do not have server redirects; older clients must safely close/reopen to activate the update. Queries, fragments and foreign URLs remain outside alias handling. See the [final image report](release/FINAL_IMAGE_RELEASE.md) for the complete removed-file list, retained dependencies and compatibility limits. Temporary image previews, obsolete encoders, intermediate logs and unused candidate variants are excluded from the release tree.

## P2 — lifecycle-aware recovery

A shared recovery manager reconciles the main data reader and active Store/Seller readers after online, visibility, focus, persisted pageshow, supported network-change and timer-drift events. Events coalesce; hidden/offline pages do not start reads. Readers use existing authoritative account-scoped cloud data and transaction/version guards. Realtime payloads invalidate reads; writes, payments and uncertain saves are never replayed.

One managed channel per reader is retained, old channels are removed before replacement, and stale callbacks after account changes are rejected. Channel retry delays are 1.5/3/6/10 seconds; read retry delays are 1/2.5/5/10 seconds. Retry and later lifecycle events can restart recovery without an endless request loop.

Recovery has two seconds of silent grace. Safe reads run in the background. When necessary main data is unavailable, the existing splash overlays the retained page; active Exercise remains visible. At approximately 15 seconds, Retry and safe browsing controls appear. Reconnection does not change route or reload. Forms, dialogs and Exercise DOM remain intact; portal editors can defer repaint. Healthy resume and ordinary internal navigation show no splash. Genuine authentication, permission, payment and save failures remain actionable. A successful read clears only its own sync issue, including when a newer unrelated failure has identical text.

## P3 — initial HTML splash

The existing orange `#fe7801`, exact `Image/Icon/Logo 2.png` and baked-in tagline appear in the startup HTML with minimal inline styling and prioritized logo loading. Branding can paint before app JavaScript/session initialization. Styles load without blocking the shell, and the splash dismisses when the first authorized page and its styles are ready. It does not wait for non-critical images or a fixed delay.

Startup failures expose Retry; startup Retry can reload before an editable page exists. P2 Retry never reloads. Worker controller changes no longer reload an active form or Exercise session. Updates wait for existing clients to close and activate on the next visit. The manifest background matches orange; iOS standalone metadata is retained. The operating system controls the pre-HTML PWA launch screen, so physical-device launch transitions remain outside local browser emulation.

## Measurements and limits

The retained [controlled startup measurements](startup-network-results.json) use local Chrome at 390×844, with workers blocked in both variants to avoid the baseline worker’s automatic reload resetting timings. Slow network is 150 ms latency, 750 Kbit/s down and 256 Kbit/s up. These are one paired sample per condition from the initial P1/P2/P3 implementation, before the approved image rounds, not production percentiles or authenticated portal timings.

| Metric | Baseline | Performance implementation |
|---|---:|---:|
| Cold first paint | 1,136 ms | 28 ms |
| Cold splash element present | 1,361 ms | 15 ms |
| Cold first authorized page (login) | 2,600 ms | 1,332 ms |
| Slow first paint | 10,592 ms | 240 ms |
| Slow first contentful paint | 38,396 ms | 520 ms |
| Slow first authorized page (login) | 39,385 ms | 38,107 ms |

The orange shell improves early feedback; the full graph still takes about 38 seconds on that slow-network sample. Recorded whole-startup transfers remained about 3.4 MB during this initial comparison. Worker/cross-origin timings can hide transferred bytes; zero timing bytes are not proof of no traffic. Deterministic worker tests verify one network request for two accesses to the same cached public image and a fresh fetch following content invalidation.

Final browser-selected default Homepage public-image payload is **427,207 bytes at 390px/3×**, down from 3,878,993 bytes (89.0%); **426,737 bytes at 1440px/2×**, down from 4,296,573 bytes (90.1%). This includes 19 unique public images including the CSS background; it excludes splash assets, app code, private photos and dynamic promotions. It is an uncached image-payload comparison, not a whole-page timing guarantee. [Exact selected-file measurements](release/homepage-payloads.csv).

Focused regression outcomes, unchanged-main Chat History comparison, 981 image geometry comparisons, all 86 replacement decodes and all 37 legacy worker aliases are documented in [COMMIT_REVIEW.md](COMMIT_REVIEW.md). Synthetic account/portal fixtures and lifecycle tests do not reproduce physical iOS launch, real OS sleep/cellular changes or authenticated production multi-device subscriptions. The owner has approved final acceptance; no hosted customer data was accessed to extend local test coverage.
