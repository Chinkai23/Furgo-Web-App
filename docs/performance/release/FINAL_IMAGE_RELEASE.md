# Final image implementation — owner acceptance

Implemented in `codex/furgo-performance`, isolated worktree `/private/tmp/Furgo-Web-App-performance`, baseline `4445dc8`. [Updated local app](http://127.0.0.1:43175/) · [Owner report hub](http://127.0.0.1:43175/docs/performance/release/). Final owner acceptance is approved. See [Git review and verification](../COMMIT_REVIEW.md). No merge, push, deployment or hosted SQL is authorized. V1 was not accessed or modified. No additional image backups were created.

## Final counts and storage

| Measure | Baseline | Final |
|---|---:|---:|
| Runtime image files in Image/ | 109 | 158 |
| PNG / WebP | 102 / 7 | 65 / 93 |
| Runtime image storage | 58,068,061 B (55.38 MiB) | 15,812,048 B (15.08 MiB) |
| Standalone baseline-repository image count including unchanged evidence/templates | 921 | 970 |
| Image storage including unchanged baseline evidence/templates | 230,024,913 B (219.37 MiB) | 187,768,900 B (179.07 MiB) |

**Combined applied runtime savings: 42,256,013 B (40.30 MiB) (72.77%).** The final integration saves a further 31,852,330 B (30.38 MiB) relative to the approved Round 1 state. These are actual file sizes, not the old heuristic estimates.

86 distinct approved WebP variants replace 37 PNG paths, including the byte-identical default-avatar duplicate. The count rises because responsive images have distinct, reachable density variants; exact runtime duplicate hashes remaining: **0**. 183 temporary preview/screenshot/gallery files (36,911,885 B (35.20 MiB)) were removed separately and are not double-counted as production-image savings. All 132 review WebP copies and unused Q96 candidate variants are gone from the release tree.

[Final inventory](final-image-inventory.csv) · [All selected approved variants](../../../tools/performance/image-release-plan.json) · [Removed originals](removed-images.csv) · [Removed temporary artifacts](../COMMIT_REVIEW.md).

## Selected versions and runtime behavior

- Pet Assistant mascots: approved Q92 1024 / 1536 / 2048 variants. For the actual 450-CSS-pixel desktop slot, 1024 covers 2×, 1536 covers 3× and 2048 covers 4×. The 320-CSS-pixel mobile slot fits 1024 at 3×. Avatar-choice thumbnails use 96px sizes hints, not the large Homepage hint. Srcset and actual rendered-box observation choose density variants without changing layout. Native 2048 files are purposeful 4×/large-display fallbacks, not unused review duplicates.
- Homepage backgrounds: approved Q92 1170 / 1440 / 2250 widths on mobile, 1440 / 1920 on desktop. The actual viewport × device density selects the smallest adequate approved version before Home renders, and adapts on resize/density change. No upscaled image is generated.
- AI Nutritionist: approved Q92 384px plus native 1024px for the 112px desktop slot at 4×. Food/water art uses approved Q92 384px, covering the actual contained 90px-high art at 4×.
- Homepage shortcut icons: one approved native 256px Q92 file per icon. Identical native/Homepage review outputs are deduplicated. Their larger Local Finder usage keeps the same native resolution as before; no smaller global icon substitution was made.
- All promoted files match their approved preview SHA-256 exactly; no new encodes or artwork were generated. Transparency, proportions and color-managed appearance are those of the owner-approved candidates. Protected logos, PWA icons, Google attribution and Google sign-in branding remain byte-identical. Unrelated images retain their previous formats/paths and approved Round 1 bytes.
- HTML, CSS, page modules, generated avatar arrays, direct image setters, banner/shortcut read adapters and public metadata now resolve the WebPs. Private/signed/remote/data/blob URLs remain unchanged; switching from a responsive builtin to a private photo clears the builtin srcset.

## Homepage payload reduction

Actual selected URLs were recorded in clean browsers. This table includes all 18 unique img URLs from the default Homepage fixture (19 img elements, with one Coming Soon icon repeated) plus the selected CSS background: **19 unique public images**. It includes the default dog, background, seven shortcut icons, Pet Token-2, default profile image and small navigation/control icons. It excludes startup splash assets, CSS/JS, private photos and dynamic promotion content. It describes an **uncached default public-image payload**, not whole-page bytes or a timing guarantee. The earlier dominant-subset figures remain separately named in the JSON/CSV. Warm public-cache hits continue avoiding repeat downloads.

| Viewport / DPR | Original subset bytes | After Round 1 | Final selected bytes | Saved | Reduction |
|---|---:|---:|---:|---:|---:|
| 390px / 1× | 3,878,993 | 3,422,800 | 427,207 | 3,451,786 | 89.0% |
| 390px / 3× | 3,878,993 | 3,422,800 | 427,207 | 3,451,786 | 89.0% |
| 480px / 3× | 3,878,993 | 3,422,800 | 446,809 | 3,432,184 | 88.5% |
| 679px / 3× | 3,878,993 | 3,422,800 | 532,773 | 3,346,220 | 86.3% |
| 1440px / 1× | 4,296,573 | 3,835,488 | 412,343 | 3,884,230 | 90.4% |
| 1440px / 2× | 4,296,573 | 3,835,488 | 426,737 | 3,869,836 | 90.1% |
| 1440px / 3× | 4,296,573 | 3,835,488 | 528,519 | 3,768,054 | 87.7% |
| 1440px / 4× | 4,296,573 | 3,835,488 | 627,955 | 3,668,618 | 85.4% |
| 1920px / 2× | 4,296,573 | 3,835,488 | 426,737 | 3,869,836 | 90.1% |

[Payload details and exact selected files](homepage-payloads.csv).

## Saved paths and compatibility

- All 37 removed paths have exact allowlisted aliases. Relative, percent-encoded, unencoded-space, `builtin:Image/...png` and same-origin absolute forms resolve in the browser before initial image insertion, including first startup without a worker.
- Existing `pet_profiles.avatar_path` reads continue stripping the builtin prefix, then normalize the display URL. Stored avatarPath/version/owner fields are preserved. Browser caches and radio selections normalize in memory; no cloud migration or automatic browser-record rewrite occurs. An explicit future user save can naturally store the new canonical builtin path through the unchanged transaction/version controls.
- Existing shared announcement/banner and Coming Soon public image references resolve on read. Protected Promotion Package import/permissions/publish logic is unchanged.
- The new service worker resolves old public file requests to the same fingerprinted replacement cache entries. All 37 aliases were decoded successfully online; cached legacy resolution and startup were tested offline. The shell cache is `furgo-pages-v12-approved-images`; image content and alias changes participate in the generated revision. Existing idle registration, waiting updates and no-forced-reload behavior remain.
- Queries/fragments, private customer paths, signed URLs, other origins and V1 paths are intentionally not rewritten or publicly cached. Live cloud rows were not enumerated; the actual repository schema/read/write formats and all removed builtin paths were validated locally without hosted SQL.

### Remaining compatibility risks

1. Plain external hotlinks to removed PNGs do not have a server-level redirect on this static host. In-app saved builtin paths work without a worker; raw old image URLs work only under the new controlling worker. Cross-origin old public URLs and manually stored query/fragment variants remain outside the alias resolver.
2. A tab still running an older deployed app/worker must finish edits/Exercise and close/reopen to activate the update. No reload is forced. An older worker that has never cached a newly requested removed PNG may receive 404 until that safe transition; server redirects would be required for seamless raw-link compatibility across old clients. No hosted redirect/deployment change was made.
3. Twelve distinct legacy PNGs remain because a safe approved replacement for those exact inputs was not established. The active avatar-generation reference is explicitly depended on; the other legacy art may exist in historical builtin selections. Their downsampled native-source comparison is not pixel/alpha identical, so they were not treated as exact duplicates.

## Retained dependencies

| Retained path | Current bytes | Dependency / reason |
|---|---:|---|
| `Image/Pet Assistant Library/optimized/Pomeranian.png` | 175,316 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Maltese.png` | 166,894 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Furgo Assistant.png` | 162,369 | Active exact PNG reference for avatar generation in js/app.js; replacement is outside approved 36-source preview set. |
| `Image/Pet Assistant Library/optimized/Corgi.png` | 155,268 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Poodle.png` | 162,184 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Mixed Breed.png` | 154,780 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Labrador.png` | 138,873 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Golden Retriever.png` | 138,998 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Schnauzer.png` | 145,898 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Shih Tzu.png` | 130,505 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Husky.png` | 138,978 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |
| `Image/Pet Assistant Library/optimized/Bulldog.png` | 141,227 | Distinct legacy PNG avatar art; possible persisted builtin selections. Not a byte-identical duplicate or an approved replacement source; retained pending dependency equivalence review. |

These files remain public allowlisted assets, so historical selections continue loading them. No V1 files or additional original copies were used.

## Removed original files

| Removed path | Replacement canonical path |
|---|---|
| `Image/Pet Assistant Library/Maine Coon.png` | `Image/Pet Assistant Library/Maine Coon.webp` |
| `Image/Pet Assistant Library/Furgo Assistant Dog.png` | `Image/Pet Assistant Library/Furgo Assistant Dog.webp` |
| `Image/Pet Assistant Library/Furgo Assistant Cat.png` | `Image/Pet Assistant Library/Furgo Assistant Cat.webp` |
| `Image/Pet Assistant Library/Domestic Longhair.png` | `Image/Pet Assistant Library/Domestic Longhair.webp` |
| `Image/Pet Assistant Library/Pomeranian.png` | `Image/Pet Assistant Library/Pomeranian.webp` |
| `Image/Pet Assistant Library/Bengal.png` | `Image/Pet Assistant Library/Bengal.webp` |
| `Image/Pet Assistant Library/Persian.png` | `Image/Pet Assistant Library/Persian.webp` |
| `Image/Pet Assistant Library/Maltese.png` | `Image/Pet Assistant Library/Maltese.webp` |
| `Image/Pet Assistant Library/Munchkin.png` | `Image/Pet Assistant Library/Munchkin.webp` |
| `Image/Pet Assistant Library/Mixed Breed.png` | `Image/Pet Assistant Library/Mixed Breed.webp` |
| `Image/Pet Assistant Library/Poodle.png` | `Image/Pet Assistant Library/Poodle.webp` |
| `Image/Pet Assistant Library/Domestic Shorthair.png` | `Image/Pet Assistant Library/Domestic Shorthair.webp` |
| `Image/Pet Assistant Library/Corgi.png` | `Image/Pet Assistant Library/Corgi.webp` |
| `Image/Pet Assistant Library/British Shorthair.png` | `Image/Pet Assistant Library/British Shorthair.webp` |
| `Image/Pet Assistant Library/Ragdoll.png` | `Image/Pet Assistant Library/Ragdoll.webp` |
| `Image/Pet Assistant Library/Siamese.png` | `Image/Pet Assistant Library/Siamese.webp` |
| `Image/Pet Assistant Library/Labrador.png` | `Image/Pet Assistant Library/Labrador.webp` |
| `Image/Pet Assistant Library/Schnauzer.png` | `Image/Pet Assistant Library/Schnauzer.webp` |
| `Image/Pet Assistant Library/Bulldog.png` | `Image/Pet Assistant Library/Bulldog.webp` |
| `Image/Pet Assistant Library/Golden Retriever.png` | `Image/Pet Assistant Library/Golden Retriever.webp` |
| `Image/Pet Assistant Library/Husky.png` | `Image/Pet Assistant Library/Husky.webp` |
| `Image/Pet Assistant Library/Shih Tzu.png` | `Image/Pet Assistant Library/Shih Tzu.webp` |
| `Image/Pet Assistant Library/Sphynx.png` | `Image/Pet Assistant Library/Sphynx.webp` |
| `Image/Other Image/Furgo_Desktop_1920x1080.png` | `Image/Other Image/Furgo_Desktop_1920x1080-1440.webp` |
| `Image/Other Image/AI Nutritionist.png` | `Image/Other Image/AI Nutritionist.webp` |
| `Image/Other Image/Food and Water Intake-02.png` | `Image/Other Image/Food and Water Intake-02.webp` |
| `Image/Other Image/Food and Water Intake-01.png` | `Image/Other Image/Food and Water Intake-01.webp` |
| `Image/Other Image/Furgo_Mobile_1080x1920.png` | `Image/Other Image/Furgo_Mobile_1080x1920-1170.webp` |
| `Image/Icon/MVP Icon-05.png` | `Image/Icon/MVP Icon-05.webp` |
| `Image/Icon/MVP Icon-03.png` | `Image/Icon/MVP Icon-03.webp` |
| `Image/Icon/MVP Icon-01.png` | `Image/Icon/MVP Icon-01.webp` |
| `Image/Icon/MVP Icon-04.png` | `Image/Icon/MVP Icon-04.webp` |
| `Image/Icon/MVP Icon-06.png` | `Image/Icon/MVP Icon-06.webp` |
| `Image/Icon/MVP Icon-02.png` | `Image/Icon/MVP Icon-02.webp` |
| `Image/Icon/MVP Icon-08.png` | `Image/Icon/MVP Icon-08.webp` |
| `Image/Icon/MVP Icon-07.png` | `Image/Icon/MVP Icon-07.webp` |
| `Image/Icon/Furgo-Pet-Assistant-Default-Avatar.png` | `Image/Pet Assistant Library/Furgo Assistant Dog.webp` |

## Verification

- All 86 promoted WebPs are hash-identical to approved candidates; every file was fetched and decoded in Chrome with expected dimensions, MIME and byte size. [Asset checks](asset-decode-verification.json).
- After physical removal of PNGs/previews: 81 renderer/viewport/density cases and 981 image geometry comparisons passed across Homepage, mascot chooser, Pet Profile overview/edit, Pet Chat, Nutritionist, Food/Water, Local Finder and Admin. Viewports 390/480/679/1440/1920 and densities 1×/2×/3×/4× were covered. No new-runtime request used a removed PNG path. [Browser checks](browser-verification.json).
- Legacy account-scoped avatar records selected the correct free avatar, loaded after resolution and retained raw storage/version/path values. Dynamic builtin→private switching cleared responsive attributes. A cloud-row adapter test covers every removed builtin path without changing ownership/version data.
- Dynamic builtin/private switching and detached-image observer cleanup also passed. [Runtime cleanup check](runtime-cleanup-verification.json).
- Cold, warm, cached offline startup and legacy aliases offline passed with no page errors. Protected splash HTML/logo and reconnection/Exercise/install code hashes match the approved implementation. [Preservation checks](preserved-implementation.json).
- 19 cache/recovery/resolution tests and 60 supported account/transaction sync tests passed. Existing Exercise lifecycle, lost-acknowledgement/retry/history, offline module graph and push/navigation checks passed. Chat History failures were excluded and unchanged. [Unit tests](../COMMIT_REVIEW.md), [Sync tests](../COMMIT_REVIEW.md), [Exercise checks](../COMMIT_REVIEW.md).
- Manifest freshness, JavaScript syntax, image-scope integrity, protected branding and diff checks passed. Native old image files no longer exist at any of the 37 removed paths. V1 and other worktrees were not modified.

Authenticated production-account behavior, physical iOS installed-PWA startup and real cellular/sleep transitions remain final owner acceptance checks; no hosted SQL or live data write was used to test them. This implementation is approved for a local branch commit only; no merge, push or deployment is authorized.
