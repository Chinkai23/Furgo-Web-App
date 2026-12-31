# Furgo Promotion Package v1

A package is a ZIP with `manifest.json`, `landing.json`, and image files. Codex can prepare a campaign by copying the template folder, replacing the text and PNG/JPG/WebP art, then zipping the folder contents. No Furgo source edits are needed.

## Limits and safety

- ZIP upload: 10 MB maximum.
- Expanded package: 5 MB maximum, at most 64 files, and at most 100:1 compression per entry.
- Images only: PNG, JPG/JPEG, or WebP, checked from file contents. Video, HTML, JavaScript, SVG, scripts, and executable files are rejected.
- Accepted images are decoded server side, oriented, stripped of metadata, flattened on white when transparent, resized to a 1600 px maximum edge, and re-encoded as JPEG before storage. Total compressed image output is limited to 5 MB.
- ZIP paths must be relative and cannot contain `..`, absolute paths, drive letters, or backslashes.
- Images are stored under `campaigns/<slug>/<import-id>/` in the private `promotion-packages` bucket. The source ZIP is processed in memory and is not stored.
- Draft/unpublished page data is only returned to a signed in Manager or Director. Live pages are served from `#promotion?slug=<slug>` and request each image through the same live-state check. The response and images use no-store.
- Live promotions have no count limit. Local Finder announcements are a separate content type and retain their existing limit.
- Use Replace Package with the same slug. A successful import replaces its metadata and isolated asset set, and resets it to Draft. Cleanup failures are recorded for retry. Only paths recorded for that package are cleaned.

## `manifest.json`

```json
{
  "schemaVersion": 1,
  "slug": "spring-wellness",
  "title": "Spring Wellness for Pets",
  "landingPage": "landing.json",
  "banners": {
    "website": "assets/banner.webp",
    "mobile": "assets/banner-mobile.webp"
  },
  "assets": ["assets/grooming.webp", "assets/wellness-kit.webp"]
}
```

`slug` is lowercase letters, digits, and single hyphens (2–64 characters). The website banner is required; mobile banner is optional. `assets` is a list of additional image paths.

## `landing.json`

The root object contains a `sections` array (maximum 50). Supported section types are `heading`, `text`, `hero`, `gallery`, `layout`, `productCard`, `voucher`, `countdown`, `faq`, `cta`, and `terms`. Every block has a `type`; strings are plain text and rendered with DOM text nodes. There is no HTML field.

Example blocks:

```json
{
  "sections": [
    {"type":"heading","level":1,"text":"A happier spring starts here"},
    {"type":"hero","title":"Seasonal care","image":"assets/grooming.webp","mobileImage":"assets/banner-mobile.webp","alt":"A dog after grooming"},
    {"type":"layout","items":[{"title":"Gentle grooming","text":"Book a seasonal refresh."},{"title":"Wellness kit","image":"assets/wellness-kit.webp","price":"RM 39.00"}]},
    {"type":"voucher","code":"SPRING10","text":"Save RM 10 on eligible grooming."},
    {"type":"countdown","title":"Offer ends","endsAt":"2027-04-30T23:59:00+08:00"},
    {"type":"faq","items":[{"question":"Who can use this offer?","answer":"See the terms shown below."}]},
    {"type":"cta","label":"Explore grooming","destination":"#grooming"},
    {"type":"terms","text":"One use per customer. Terms apply."}
  ]
}
```

CTA destinations can be the Furgo routes `#home`, `#marketplace`, `#grooming`, `#hotel`, `#daycare`, `#local-finder`, or `#profile`, or a credential-free HTTPS URL. External links open with `noopener noreferrer`. The renderer never evaluates markup or scripts.

## Reusable template and example

- `template/` is a starter package folder.
- `examples/spring-wellness.zip` is a complete example ZIP that imports as a Draft.

To create a ZIP, archive the *contents* of the campaign folder so `manifest.json` and `landing.json` are at the ZIP root.

## Local QA prerequisites and Supabase setup

Use a disposable, unlinked local Supabase project with Docker Desktop running
and an accessible Docker socket. The CLI reads the repository config and
serves the Edge Runtime in Docker. The standalone Deno checks use Deno 2
(tested with 2.5.6), the pinned npm dependency `fflate@0.8.2`, and read
access to the function source and static WASM. Run from the worktree root.

```sh
node supabase/scripts/verify-image-wasm.mjs
deno check --node-modules-dir=none supabase/functions/furgo-promotion-package/index.ts
```

For a full local run, restore a disposable, sanitized schema at the V2 release
baseline including Auth, Storage, portal roles, shared settings with UUID sync
versions, and the versioned shared writer. The migration directory contains
repeated historic prefixes 0027 and 0035. Use the known local baseline and
apply both promotion migrations in filename order: first the package schema migration, then the unified display-order migration. Use psql against the local socket or loopback database. Keep the existing migration history intact. Use a distinct
local project ID and free API, database, Studio, mail and Edge inspector ports.
Use `supabase functions serve furgo-promotion-package` with the repository
configuration, which permits anonymous live GETs. The runtime supplies
`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
Keep the last key only in the server environment. Test with local customer,
staff, Manager and Director sessions. Manager and Director can manage ZIPs.
The legacy shared writer requires Director access and the admin grant.

The CLI must package the static WASM listed in `supabase/config.toml` and
resolve the sibling function's pinned loader. Exercise an actual ZIP import in
the local Edge Runtime to check packaging, CPU and memory limits. The CLI
needs Docker access and local images, or network access to pull those images.
Use the local API URL and local project key in the test client. The browser
package API follows the configured Supabase client.

## Object lifecycle and retries

Before any upload, the importer reserves every expected object name for one
hour. Each import gets a fresh UUID. A database trigger consumes reservations
and records retired names in the same transaction as a replacement or
permanent deletion. An aborted transaction preserves the previous asset set.
A failed upload or unconfirmed save leaves unconsumed reservations eligible
for reclamation after one hour. The worker checks references before claiming
objects. A claimed reservation cannot become active. Storage removal uses
exact keys in the dedicated private bucket. Each failed batch can be retried
with exponential backoff, up to 64 minutes between attempts.

For unattended cleanup configure a recurring POST every five minutes to
`/functions/v1/furgo-promotion-package` with `x-package-action: cleanup`
and a bearer token equal to the dedicated server secret
`FURGO_PROMOTION_CLEANUP_SECRET`. Store the secret in the worker environment
and the scheduler's secret store. An authenticated Manager or Director can
also POST the same action using their session. Successful writes run one
cleanup batch. Without a recurring caller, queued assets can persist indefinitely
on an idle system. Check due rows and attempts in `promotion_package_cleanup`.
A successful response reports claimed rows. Storage failures return an error
and leave entries due for another attempt. Confirm the queue drains and the
private bucket contains only current imports or pending reservations.

Public requests check live state for the manifest and every image. Preview uses
the manager session and browser object URLs, revoked on dialog close. After
unpublishing, fresh public metadata and image requests return 404. Copies
already received by a browser can remain visible until the page reloads.
Replacement returns the campaign to draft. Reload after an interrupted save
to confirm the metadata before retrying. Template packages use only ordinary
files, without directory entries, hidden files, encryption or data descriptors.


## Repeatable local checks

Run the handler test at the repository root. It uses real ZIP decoding and the
pinned ImageMagick WASM. Supabase HTTP responses are fixtures. Deno needs
read access for the archives and WASM and permission for the three local
Supabase environment variables and the cleanup secret. The script sets local
test values before handling requests.

```sh
deno run --node-modules-dir=none --allow-read --allow-env=SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,FURGO_PROMOTION_CLEANUP_SECRET supabase/tests/promotion-packages/handler.ts
```

For the SQL fixture, use PostgreSQL 16 in a disposable local cluster and run as a local superuser. The fixture creates missing anon, authenticated and service_role (BYPASSRLS) roles. Create an empty database and run `supabase/tests/promotion-packages/postgres.sql` via psql
using a Unix socket and a local superuser. The script creates fixture schemas,
applies both migrations, then exercises publication, unified ordering, uncapped live counts, RLS and the cleanup queue. Use a
fresh database for each run. Auth identity, admin fallback and Storage schemas
are fixtures. PostgreSQL evaluates the actual policies, triggers and functions.
