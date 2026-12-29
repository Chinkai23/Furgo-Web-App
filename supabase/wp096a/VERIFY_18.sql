-- Read-only verification AFTER Migration18. Original table/function catalog
-- checks retained in one JSON result, with new-table RLS flags. No exchange RPC.
WITH expected(name) AS (VALUES ('furgo_ai.customer_exchange_intents'), ('furgo_ai.customer_mode_preferences')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.customer_exchange_state','furgo_ai.customer_owner','public.furgo_ai_ack_exchange','public.furgo_ai_customer_status','public.furgo_ai_exchange_status','public.furgo_ai_prepare_exchange','public.furgo_ai_set_mode_preference','public.furgo_ai_submit_exchange') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t)
) AS verification;
