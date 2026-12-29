-- Read-only verification AFTER Migration05; original catalog checks combined
-- into one JSON output, with new-table RLS flags. No application RPC calls.
WITH expected(name) AS (VALUES ('furgo_ai.execution_entries'), ('furgo_ai.executions'), ('furgo_ai.quick_replies'), ('furgo_ai.stream_checkpoints')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.clear_stream_checkpoints','public.furgo_ai_begin_paused','public.furgo_ai_capture_response','public.furgo_ai_capture_usage','public.furgo_ai_checkpoint','public.furgo_ai_execution_authorized','public.furgo_ai_link_paused','public.furgo_ai_mark_unknown','public.furgo_ai_pending_requests','public.furgo_ai_quick_reply','public.furgo_ai_recovery_candidates','public.furgo_ai_release_stale','public.furgo_ai_request_status','public.furgo_ai_reserve_execution','public.furgo_ai_settle_execution','public.furgo_ai_stop_request','public.furgo_ai_worker_active') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t)
) AS verification;
