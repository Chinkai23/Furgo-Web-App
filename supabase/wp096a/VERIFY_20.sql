-- Read-only verification AFTER Migration20. Original catalog checks retained
-- in one JSON result, plus new-table RLS and its non-sensitive seed configuration.
-- No dashboard/customer/provider RPC is invoked.
WITH expected(name) AS (VALUES ('furgo_ai.dashboard_budgets')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('public.furgo_ai_management_dashboard') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'dashboard_budgets',(SELECT jsonb_agg(to_jsonb(t) ORDER BY scope) FROM furgo_ai.dashboard_budgets t)
) AS verification;
