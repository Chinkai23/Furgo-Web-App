# WP06A.6R local Storage listing probe

The existing local `furgo-b143-storage` v1.103.0 service is attached to the disposable `furgo-wp01-db-b1430001` database. On an empty dedicated `furgo-ai-images` bucket:

- `POST /object/list-v2/furgo-ai-images` with a service-role token, `limit: 2`, and `with_delimiter: false` returned HTTP 400 with `DatabaseSchemaMismatch` (embedded status 503).
- Storage's local log reported PostgreSQL 42703 while selecting `last_accessed_at` from `storage.objects`; that column is absent in the local database. The bundled Storage image's `0002-storage-schema.sql` defines it.
- `POST /object/list/furgo-ai-images` returned HTTP 200 with an empty list. This older endpoint uses offset pagination, which alone does not prove a complete scan when objects change between pages.

No schema change, object mutation, reconciliation operation, or customer-facing endpoint was performed. The local bucket and entire Storage object catalog were empty at the probe. A safe implementation still needs a compatible local listing schema and a reviewed snapshot/concurrency protocol, server-only database provenance classification, an independently resumable inventory of reservations without objects, stable opaque anomaly identifiers, incomplete-scan accounting, and connected tests. A cursor or missing-object observation alone must not certify writer termination or available capacity.
