-- Read-only verification AFTER Migration12. Original catalog checks retained
-- in one result, plus new-table RLS and a count-only no-verifier-provisioning check.
-- No secret values are selected; no writer or receipt RPC is invoked.
WITH expected(name) AS (VALUES ('furgo_ai.image_receipt_verifiers'), ('furgo_ai.image_terminal_receipts'), ('furgo_ai.image_writer_dispatches'), ('furgo_ai.image_writers')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.image_writer_live','public.furgo_ai_image_terminal_receipt','public.furgo_ai_image_upload_outcome','public.furgo_ai_image_writer_dispatch','public.furgo_ai_image_writer_prepare') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'receipt_verifier_count',(SELECT count(*) FROM furgo_ai.image_receipt_verifiers)
) AS verification;
