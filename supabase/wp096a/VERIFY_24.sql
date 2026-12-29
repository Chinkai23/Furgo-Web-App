-- Read-only verification AFTER Migration24. All original catalog checks retained
-- in one JSON with new RLS,disabled job seeds,and notification security contracts.
-- No scheduler,worker,FX,cleanup,alert or provider RPC invoked; no secrets selected.
WITH expected(name) AS (VALUES ('furgo_ai.automation_alert_keys'), ('furgo_ai.automation_effects'), ('furgo_ai.automation_jobs'), ('furgo_ai.automation_logs'), ('furgo_ai.automation_state'), ('furgo_ai.energy_reference_cache'), ('furgo_ai.historical_provenance')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.automation_evaluate_alerts','furgo_ai.automation_fence','furgo_ai.automation_financial_dashboard','furgo_ai.automation_slot','furgo_ai.reference_median','furgo_ai.refresh_energy_references','public.furgo_ai_automation_checkpoint','public.furgo_ai_automation_claim','public.furgo_ai_automation_cleanup','public.furgo_ai_automation_complete','public.furgo_ai_automation_database','public.furgo_ai_automation_financial','public.furgo_ai_automation_fx','public.furgo_ai_automation_fx_failure','public.furgo_ai_automation_status','public.furgo_ai_energy_references') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'automation_jobs',(SELECT jsonb_agg(jsonb_build_object('name',name,'frequency',frequency,
   'enabled',enabled,'state',state,'attempts',attempts,'last_attempt',last_attempt,'last_success',last_success) ORDER BY name)
   FROM furgo_ai.automation_jobs),
 'ai_cron_schedule_count',(SELECT count(*) FROM cron.job
   WHERE command ~* 'furgo[_-]ai' OR jobname ~* 'furgo[_-]ai'),
 'notification_policies',(SELECT jsonb_agg(to_jsonb(t) ORDER BY policyname) FROM pg_policies t
   WHERE schemaname='public' AND tablename='portal_notifications'
   AND policyname IN ('ai_notification_director_only','automation_notification_director_only')),
 'notification_event_constraint',(SELECT jsonb_agg(pg_get_constraintdef(c.oid)) FROM pg_constraint c
   WHERE c.conrelid='public.portal_notifications'::regclass
   AND c.conname='portal_notifications_event_type_check')
) AS verification;
