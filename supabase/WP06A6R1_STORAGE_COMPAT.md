# WP06A.6R.1 local Storage compatibility

The isolated QA service is `public.ecr.aws/supabase/storage-api:v1.103.0`, image and repo digest `sha256:d41d83a851da27a16ad6e6910a96a4d448171e5db84070eb1edb721d3ae4921a`. It shares the named QA database network namespace, which is on the internal `furgo-b143-internal` network. No hosted system was used.

The QA setup `tests/wp043b/setup.py` precreates a simplified `storage.objects`. The running image's bundled `/app/migrations/tenant/0002-storage-schema.sql` uses `CREATE TABLE IF NOT EXISTS` and defines `"last_accessed_at" timestamptz DEFAULT now()`. Because the simplified table already existed, 0002 did not add that column, although Storage migration history contains ids 0–81 (82 entries), including id 2 `storage-schema`. The list-v2 implementation selected that missing column and returned PostgreSQL 42703 / `DatabaseSchemaMismatch`. The other fields required by its observed listing query were present: id, name, metadata, updated_at, created_at, version, archived_at, is_delete_marker and is_versioned. The local catalog had `storage.search`, `storage.search_by_timestamp`, and `storage.search_v2`; object indexes included bucket/name C-collation, current-version, version and delete-marker indexes. This is a scoped list-v2 compatibility finding, not a complete Storage schema audit.

For this isolated test environment only, the new `storage-list-v2-compat` QA runner operation verifies DB readiness, internal network isolation, named Storage container namespace, exact image digest, the bundled 0002 definition and presence of the id-2 migration record. It adds only `storage.objects.last_accessed_at timestamptz DEFAULT now()` if missing and rejects a conflicting existing definition. It does not update migration history, grants or RLS. There were zero Storage object rows before correction. Afterward the migration history still had 82 entries, RLS remained enabled, and rerunning the operation passed idempotently.

Reproduce after the disposable QA DB and named Storage container are running, from the integration worktree:

```
python3 supabase/tests/furgo_local_qa.py storage-start
python3 supabase/tests/furgo_local_qa.py storage-list-v2-compat
docker exec -i furgo-b143-storage node < supabase/tests/furgo_wp06a6r1_storage_cursor.cjs
```

The actual stable fixture used five synthetic JPEG-labeled objects under unique nested paths in the private AI image bucket. Five uploads returned HTTP 200; list-v2 returned three pages at limit 2, resumed using `nextCursor`, and enumerated all five once. A separate empty prefix returned an empty terminal result, and the last fixture page had `hasNext: false`. An unauthenticated request returned HTTP 400. A signed anonymous-role request returned HTTP 200 with an empty object and folder list, so no fixture names were disclosed; it was not an HTTP denial. Signed URL creation and byte-for-byte retrieval returned 200, and actual deletion removed all five objects. The detailed sanitized local test responses are in `WP06A6R1_CURSOR_EVIDENCE.txt`; signed tokens are withheld.

The final local catalog had zero objects; capacity and reservations were zero, and both AI service rollouts were disabled. The test does not claim cursor pagination is a transactionally consistent snapshot under concurrent writes. No orphan scanner, provenance classification, recovery, or production migration was introduced.
