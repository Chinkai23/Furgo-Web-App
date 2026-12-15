# WP01 shared AI foundation

The private `furgo_ai` schema holds service-specific immutable configuration versions,
mode settings, pricing anchors, conversation identities, requests and configuration
audit records. Both services start disabled. Pricing anchors have no prices in
WP01 and the initial configuration has no pricing version. WP02 must supply
and lock a valid pricing definition before any billable processing.

The server-only shared module verifies the user with Auth, checks the
user-scoped access RPC, validates the envelope and fingerprints it before
calling the service-role-only request RPC. The backend must retain the receipt
and configuration privately. The access RPC enforces the current registration
and mailbox checks. Internal rollout permits eligible existing portal members
for that service. Director configuration requires an explicit Director row and
current account access. Configuration changes use version checks and append-only
audit records. The private tables have RLS enabled and no browser grants.

A new request creates a conversation identity. A continuation inherits the
completed parent's identity only within the same customer and service. Request
identities are unique per customer and service. The server-only transition RPC
records lifecycle changes without charging or settling any wallet. No message
contents are stored by this foundation.

## Dependencies and boundaries

Requires the existing Auth and portal schema, including `portal_access` from
0009 and the registration access helpers from 0169 and 0172. The migration is
additive. It leaves existing Coin and Energy tables, bookings, chat history and
wallet RPCs unchanged. No pending Phase 4–6 work is copied.

Legacy `app_data` has a pre-existing administrator read path for customer data.
It remains a privacy risk for legacy chat history. New AI records have no such
access path. WP03 must address the legacy cutover before release.

WP02 owns independent wallet and pricing definitions. WP03 owns consent,
message persistence and legacy history cutover. Provider calls, streaming,
images, safety, UI and scheduled recovery remain in later packages. A future
provider must verify the user-scoped access gate before using the privileged
RPC, reconcile uncertain outcomes and never treat a null pricing version as
billable. Hosted deployment remains subject to the accepted WP00 recovery gates.

Run the synthetic tests against a fresh disposable local database only.
