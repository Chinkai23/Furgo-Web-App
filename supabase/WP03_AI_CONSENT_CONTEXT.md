# WP03 architecture and release gates

The migration follows WP02. Both services remain disabled and no consent document is required or published initially. Directors can publish immutable service-specific documents with an expected-version check. Customers explicitly grant the current version or withdraw independently. The consent event history is append-only during the account lifetime. Account deletion cascades consent events.

Protected operations serialize against withdrawal using a customer/service advisory lock and a shared required-version row lock. WP02 financial operations use the same boundary. Re-consent does not alter reward claims or balances. The WP01 privileged request entry point is revoked in favor of the pet-aware entry point. The server must verify the customer JWT before supplying the user ID.

Pet Assistant has one canonical conversation per owned pet. Nutritionist has one per customer and may associate an explicitly selected pet with a request. Conversation discovery, history and clearing remain available after withdrawal. Trusted message writes require server privileges, current consent, ownership and the original conversation generation. Clear deletes active messages and advances the generation. Pet deletion or transfer retires associated content and invalidates affected requests. Financial records remain separate.

History pages use descending sequence cursors, returning each page in chronological order. The cursor is a decimal string. New inserts cannot move an older page boundary. The server history selector excludes legacy roles and ranks same-conversation messages by supplied terms and optional date. The budget helper keeps complete records, prefers 1,000 tokens and rejects essential input exceeding 4,000 according to the supplied counter. WP04 must count the actual serialized provider input, including instructions, tools and future image tokens, before execution. JSON-based counting alone is insufficient.

Pet context requires the verified request and its selected pet. Only requested topics are read. Health uses unified records capped at 30. Daily records default to seven days. Medicine and pending reminders use a seven-day horizon. Upcoming hotel and daycare bookings require explicit pet identifiers in the customer-owned booking. Knowledge uses bounded matching against Help FAQ topics. Date-specific ranges are bounded to 366 days. Data is projected to structured fields and marked untrusted. Free text may itself contain personal information or instructions, so WP04 must treat it as untrusted and review minimization before provider disclosure. Grooming booking context and legacy medicine variants need further mapping.

Legacy app_data direct reads and deletes are restricted to the owner for the exact history key. Existing privileged routines inspected for this key do not provide a generic chat export; the marketplace legacy RPC is constrained to marketplace operation rows. Database operators and service-role processes retain infrastructure access. The private legacy activation flag remains off. WP09 must first deploy compatible clients and verify backup/recovery, then explicitly activate legacy write retirement. Owners may then import their server-side source atomically. Import validates pet ownership and structure, preserves array order and valid timestamps, labels legacy roles untrusted, and removes only the successfully processed source. Cleared or transferred pets cannot be restored. Conflicting active conversations require manual reconciliation. Browser-only copies are not automatically imported. Do not re-enable legacy writes or hydrate the new adapter from old localStorage. Verify remaining source counts and malformed records before declaring retirement complete.

The existing Pet Assistant page now reads server history and routes exchanges through WP02. Its send action remains unavailable until WP04. The new adapter never reads localStorage. The Nutritionist UI and consent controls remain for WP07. WP04 must recheck consent and request generation immediately before any disclosure, cancel further disclosure on withdrawal, and reconcile already incurred provider costs without persisting private text. A database lock cannot cancel an external request already sent. WP06 owns attachment cleanup. Existing secured backups may retain deleted content according to the approved backup retention policy.

WP02 financial deletion guards remain unchanged. After financial cutover they can block account cascades and pet ledger reference nulling. New tombstones and financial records retain UUIDs. WP09 must resolve retention, anonymization, deletion and restore behavior before hosted deployment.

## Coordinated deployment

The legacy Pet Assistant Edge Function is explicitly disabled locally and the migration revokes the legacy Coin purchase RPC from authenticated customers. These changes close paths that bypass WP03 consent and WP02 wallets. Deploy only in the approved coordinated release with replacement callers and WP04 execution available. Otherwise the old chat and top-up controls will be unavailable. The migration and Edge Function have not been deployed.

## Legacy source validation and WP09 reconciliation

Import accepts exactly one customer row with record ID
`customer:furgo-pet-assistant-preview-history:<authenticated-user-uuid>`,
matching owner, scope and storage key. The importer locks all candidate rows
and rejects ambiguous, noncanonical or conflicting identities. The active
legacy-write guard prevents concurrent replacement or insertion of legacy
sources. The import, completion marker and deletion of the single verified
record share one transaction. A failed deletion or import rolls back all three.
Cleared conversation generations and pet tombstones remain authoritative.

Before WP09 activation, inventory legacy rows by owner, key and record ID
in a secured environment. Reconcile duplicates and malformed or noncanonical
records through an explicitly reviewed recovery procedure. Preserve secured
backups and compare message counts, provenance and ordering before approving
retirement. Do not bulk-delete ambiguous rows or import browser-only copies
without a separately verified ownership and consent workflow. Track remaining
unimported sources and investigate failures before declaring retirement complete.

WP04 still needs explicit Grooming booking mapping from
`grooming_bookings.appointment_date`, status and owned pet identifiers in
`details` (`petId`, `petIds`, `pets[].id`). Legacy Medicine uses
`furgo-demo-pet-reminders` per-pet `medicine` as well as `medicines[]`.
Validate both against ownership and date windows before WP04 acceptance.
