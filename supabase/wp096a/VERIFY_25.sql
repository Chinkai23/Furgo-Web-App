-- Read-only verification AFTER Migration25. All original catalog checks retained
-- in one result with new-table RLS,disabled acceptance/limits and the already
-- planned final-unit disabled-control postflight. No admission/generation RPC.
WITH expected(name) AS (VALUES ('furgo_ai.acceptance_certificates'), ('furgo_ai.acceptance_permits'), ('furgo_ai.acceptance_round')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.has_owned_pet','furgo_ai.reconcile_acceptance','furgo_ai.require_owned_pet','public.furgo_ai_acceptance_claim','public.furgo_ai_acceptance_reserve','public.furgo_ai_execution_authorized','public.furgo_ai_pet_eligibility') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'acceptance_round',(SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.acceptance_round t),
 'acceptance_round_constraints',(SELECT jsonb_agg(pg_get_constraintdef(c.oid) ORDER BY c.conname)
   FROM pg_constraint c WHERE c.conrelid='furgo_ai.acceptance_round'::regclass AND c.contype='c'),
 'acceptance_certificate_count',(SELECT count(*) FROM furgo_ai.acceptance_certificates),
 'real_certificate_count',(SELECT count(*) FROM furgo_ai.acceptance_certificates WHERE provenance='real'),
 'acceptance_permit_count',(SELECT count(*) FROM furgo_ai.acceptance_permits),
 'service_rollouts',(SELECT jsonb_agg(jsonb_build_object('service',s.service_id,'rollout',c.rollout) ORDER BY s.service_id)
   FROM furgo_ai.services s JOIN furgo_ai.config_versions c
   ON (c.service_id,c.version)=(s.service_id,s.active_version)),
 'legacy_cutover',(SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.cutover_state t),
 'legacy_chat',(SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.legacy_state t),
 'image_accounting_eligible',furgo_ai.image_accounting_eligible(NULL::text),
 'image_capacity',(SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.image_capacity t),
 'receipt_verifier_count',(SELECT count(*) FROM furgo_ai.image_receipt_verifiers),
 'automation_summary',(SELECT jsonb_build_object('jobs',count(*),'enabled',count(*) FILTER(WHERE enabled),
   'non_idle',count(*) FILTER(WHERE state<>'idle'),'attempted',count(*) FILTER(WHERE attempts<>0 OR last_attempt IS NOT NULL OR last_success IS NOT NULL))
   FROM furgo_ai.automation_jobs),
 'ai_cron_schedule_count',(SELECT count(*) FROM cron.job WHERE command ~* 'furgo[_-]ai' OR jobname ~* 'furgo[_-]ai')
) AS verification;
