-- Read-only verification AFTER Migration11; retained function catalog check
-- plus the three source-created indexes, in one JSON result. No scanner/RPC call.
WITH functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('public.furgo_ai_reconciliation_read') order by 1,2
), expected_indexes(name) AS (VALUES ('ai_image_reconcile_attachment_path'), ('ai_image_reconcile_attempt_path'), ('ai_image_reconcile_cleanup_path')), indexes AS (
 SELECT e.name,to_regclass('furgo_ai.'||e.name)::text AS relation,
   i.indisvalid AS valid,i.indisready AS ready,pg_get_indexdef(c.oid) AS definition
 FROM expected_indexes e
 LEFT JOIN pg_class c ON c.oid=to_regclass('furgo_ai.'||e.name)
 LEFT JOIN pg_index i ON i.indexrelid=c.oid
)
SELECT jsonb_build_object(
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'indexes',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM indexes t)
) AS verification;
