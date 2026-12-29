-- Read-only verification AFTER Migration09. Original catalog checks retained
-- in one JSON result, with new-table RLS flag. No application RPC invocation.
WITH expected(name) AS (VALUES ('furgo_ai.image_retirement_context')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.capture_image_pet_provenance','furgo_ai.queue_invalidated_images','furgo_ai.retire_pet_context','public.furgo_ai_image_authorize') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t)
) AS verification;
