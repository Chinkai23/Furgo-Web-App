-- Read-only verification AFTER Migration16. All original catalog checks retained
-- in one JSON result, with new-table RLS and the new pure disabled-eligibility
-- predicate. No reservation/dispatch/count-generation/provider RPC is invoked.
WITH expected(name) AS (VALUES ('furgo_ai.image_input_counts')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.claim_image_dispatch','furgo_ai.execution_authorized_base','furgo_ai.image_accounting_eligible','furgo_ai.image_execution_binding_guard','furgo_ai.image_execution_context','furgo_ai.record_image_count','furgo_ai.reserve_execution_base','furgo_ai.reserve_image_execution','public.furgo_ai_claim_image_dispatch','public.furgo_ai_execution_authorized','public.furgo_ai_image_count_context','public.furgo_ai_record_image_count','public.furgo_ai_reserve_execution','public.furgo_ai_reserve_image_execution') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'image_accounting_eligible',furgo_ai.image_accounting_eligible(NULL::text)
) AS verification;
