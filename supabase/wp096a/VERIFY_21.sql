-- Read-only verification AFTER Migration21. Original catalog checks retained
-- in one JSON result, with new-table RLS flags. No model,FX,reward/check-in RPC.
WITH expected(name) AS (VALUES ('furgo_ai.model_candidates'), ('furgo_ai.settings_audit')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.audit_management_insert','furgo_ai.guard_model_activation','public.claim_furgo_coin_checkin','public.furgo_ai_manual_fx','public.furgo_ai_register_model','public.furgo_ai_save_model_settings','public.furgo_ai_settings_state','public.get_furgo_coin_checkin_state') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t)
) AS verification;
