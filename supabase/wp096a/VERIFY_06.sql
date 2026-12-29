-- Read-only verification AFTER Migration06. Both original catalog checks
-- retained in one JSON result, with new-table RLS flag. No RPC invocation.
WITH expected(name) AS (VALUES ('furgo_ai.local_responses')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('public.furgo_ai_begin_context_request','public.furgo_ai_confirm_nutrition_pet','public.furgo_ai_local_response','public.furgo_ai_my_pets','public.furgo_ai_nutrition_context') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t)
) AS verification;
