# Legacy service availability — owner review

Implemented on branch `codex/furgo-service-availability`, based on V2 `main` at `64a16c11039040c6f3b8ba29500e5cd9283a4b44`. Hosted migration verification passed with all three services OFF and tracked data fingerprints unchanged. The approved Edge Function updates are deployed to Supabase project `oefhrnzwyocslrtpgnia`: `pet-assistant-chat` v32 (JWT required), `ai-nutritionist-chat` v32 (JWT required), and `notification-push` v29 (JWT disabled). Readback confirmed every deployed function file matches this worktree exactly. The static frontend has not been deployed.

## Review locally

Open <http://127.0.0.1:43178/__preview>. This serves the real app with a clearly labelled **synthetic local backend**. It starts with Grooming, Pet Hotel and Pet Daycare OFF. Director view can change the independent switches; Customer view shows the resulting visibility and route protection. State is shared by local browser sessions in the preview server process. No production credentials or hosted writes are used by the fixture. Restarting the server resets its settings.

To restart:

```sh
python3 tools/service-availability/preview-server.py --port 43178
```

The server substitutes only the local preview's Supabase module. Production still uses the existing `js/supabase.js` client and real backend authorization. Do not deploy the preview server or test client as production infrastructure.

## Behavior and boundaries

- Manage Outlets has three global switches. Production settings reuse `public.service_settings`, under the reserved `legacy-availability` key. A protected Director RPC validates all booleans, requires the expected revision to prevent lost updates, and writes an audit record atomically. Existing broad Manager/Admin configuration policies cannot write this reserved key directly.
- The browser reads the authoritative getter before rendering routes. Missing configuration, malformed responses, network failure and timeout default to OFF. Availability never comes from browser storage. Realtime events invalidate the view; polling and page/focus recovery reread the getter. Ordinary unchanged refreshes preserve open form input and unrelated Pet Exercise/AI screens.
- Only `#grooming`, `#hotel` and `#daycare` are booking routes. Direct URLs, encoded hashes, stale links and history navigation pass through the same guard. Blocked routes replace the current history entry with Homepage and show the exact requested title/message. `#orders`, `#grooming-orders`, admin order pages and historical notification links remain accessible.
- Homepage shortcuts and direct promotion banners, Search service results, booking-oriented discovery/recent chips, dynamically inserted internal links, notification actions, promotion-package CTAs and saved AI booking actions are filtered by destination/service identity. Product/merchant matches, Local Finder listings and general grooming/care discussion are retained. No keyword-wide content ban is used.
- AI action resolution checks availability server-side. Generation receives availability guidance and filtered booking actions. The existing AI service-options RPC is wrapped to withhold disabled catalogs while retaining its original consent/catalog implementation and grants. General AI and emergency/Local Finder actions retain their existing paths.
- New inserts into all three canonical booking tables are guarded, including inserts from SECURITY DEFINER RPCs and service-role APIs. Existing UPSERT updates remain possible because the guard runs only after an actual insert. The transaction fails atomically before any new booking can proceed to a payment action. The single configuration-row lock serializes booking admission against a Director's change.
- Obsolete `app_data` booking aliases and daycare-pass documents reject newly appended identities while OFF. Existing identity updates/removals remain available. Optional cross-service grooming/daycare additions on new canonical bookings obey their own switch.
- Existing payment completion, refunds, cancellations, historical reads and order updates are not gated. Current payment completion RPCs require an existing owned order; there is no real service payment gateway or standalone gateway-initiation endpoint in main. Queued push booking destinations are checked at delivery; disabled/unknown destinations lead to the Homepage unavailable notice. Historical `#orders` destinations are unchanged.
- Source, records and historical tables are retained. No future marketplace dependencies were introduced. The PWA shell version is bumped so updated clients receive the guards. An already-running old client can retain old visual links until its shell updates; the database rejects its new bookings independently.

**Existing limitations retained:** main already contains a client-side service-write containment layer (`createCloudGroomingBooking`, `saveDedicatedBooking` and related writes), and daycare-pass purchase/redemption and service credit operations are already unavailable. ON restores visibility/routes and allows database admission subject to existing permissions; it intentionally does not remove these pre-existing restrictions or enable real payments. ON-state browser testing also exposed existing Daycare missing-element/empty-pet and quote-variable errors; small guards and a corrected variable keep that page from throwing during initialization.

## Validation

Run from the isolated worktree:

```sh
node --test supabase/tests/service-availability/state.test.mjs supabase/tests/service-availability/ai.test.mjs
sh supabase/tests/service-availability/run-local.sh
node supabase/tests/service-availability/browser.test.cjs
```

- 9 new state/AI tests passed, including OFF/ON, forged cached state, expiry, authority failure, malformed responses, concurrent read coalescing and AI action resolution.
- Disposable PostgreSQL fixture passed 18 named checks using the actual existing booking/configuration migrations and existing cancellation/payment RPCs. It covered Director/customer/Executive/Manager permissions, direct reserved-key writes, revision conflicts, OFF/ON canonical inserts, service-role and old RPC bypasses, obsolete JSON aliases, disabled add-ons, history, pending payments, refund/cancellation and historical UPSERT compatibility. AI consent/catalog dependencies are represented by a sentinel only in this isolated SQL fixture; the new wrapper's kind filtering is exercised there.
- 11 desktop/mobile browser scenarios passed with no page errors. They covered route bypasses/history, independent session changes, homepage/Search filtering, merchant preservation, async stale links/AI actions, retained history, Director UI restrictions, authority failure, unchanged form input and mobile overflow. All outbound browser-test traffic was blocked; requests went only to localhost.
- JavaScript syntax, TypeScript syntax stripping and `git diff --check` passed. This static app has no root package/build pipeline.
- Existing WP10/WP11 AI handler regression suite: **25/27 passed**, with the same two Nutritionist counted-path failures reproduced on untouched main (expected HTTP 200, received 403). No baseline tests were weakened. These pre-existing failures remain outside this change.

Browser screenshots are at `/private/tmp/availability-director-desktop.png`, `/private/tmp/availability-director-mobile.png` and `/private/tmp/availability-unavailable-desktop.png`. The browser test supports `PLAYWRIGHT_MODULE`, `CHROME_PATH`, `AVAILABILITY_PREVIEW_URL` and `AVAILABILITY_SCREENSHOTS` environment overrides; its defaults match this workstation. Local SQL logs are printed by the disposable-cluster runner. No hosted end-to-end verification was executed.

## Rollout state and remaining deployment

1. The owner applied `supabase/migrations/20270101090000_legacy_service_availability.sql`; the read-only postflight passed. Do not rerun it.
2. The three targeted Edge Functions listed above are deployed. Their existing JWT settings and secrets were preserved; no secret was added or changed.
3. Publish the updated static JS/CSS and `service-worker.js` together. The database and Edge Function protection are already active, so stale clients cannot create new legacy bookings while the static deployment is pending.
4. With owner-authorized hosted test accounts, verify the actual Director/Manager roles, Realtime across devices, old/new client behavior, push delivery, AI recommendations and historical orders. Hosted provider calls and push delivery were not invoked during deployment verification.

All three services remain OFF by default. The service worker cache is `furgo-pages-v14-service-availability`. No V1 files or unrelated Supabase functions were changed.
