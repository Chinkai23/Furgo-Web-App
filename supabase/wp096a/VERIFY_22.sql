-- Read-only verification AFTER Migration22. Original catalog checks retained,
-- with RLS,new notification security/config contracts,and affected rollout state.
-- No alert,legal,rollout,reward or financial RPC is invoked.
WITH expected(name) AS (VALUES ('furgo_ai.alert_deliveries'), ('furgo_ai.alert_events'), ('furgo_ai.budget_versions'), ('furgo_ai.consent_corrections'), ('furgo_ai.consent_reviews'), ('furgo_ai.legal_approvals'), ('furgo_ai.privacy_drafts'), ('furgo_ai.reward_cycles'), ('furgo_ai.reward_intervals')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.audit_consent_requirement','furgo_ai.claim_cycle','furgo_ai.guard_approved_legal','public.furgo_ai_apply_privacy','public.furgo_ai_claim','public.furgo_ai_configure_reward','public.furgo_ai_consent_status','public.furgo_ai_controls_state','public.furgo_ai_customer_status','public.furgo_ai_evaluate_alerts','public.furgo_ai_management_dashboard','public.furgo_ai_notification_authorized','public.furgo_ai_privacy_draft','public.furgo_ai_review_consent','public.furgo_ai_save_budget','public.furgo_ai_set_rollout','public.furgo_ai_settings_state') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'notification_policy',(SELECT jsonb_agg(to_jsonb(t)) FROM pg_policies t
   WHERE schemaname='public' AND tablename='portal_notifications'
     AND policyname='ai_notification_director_only'),
 'notification_event_constraint',(SELECT jsonb_agg(pg_get_constraintdef(c.oid)) FROM pg_constraint c
   WHERE c.conrelid='public.portal_notifications'::regclass
     AND c.conname='portal_notifications_event_type_check'),
 'budget_versions',(SELECT jsonb_agg(jsonb_build_object('scope',scope,'version',version,
   'daily_myr',daily_myr,'monthly_myr',monthly_myr) ORDER BY scope,version) FROM furgo_ai.budget_versions),
 'service_rollouts',(SELECT jsonb_agg(jsonb_build_object('service',s.service_id,'rollout',c.rollout) ORDER BY s.service_id)
   FROM furgo_ai.services s JOIN furgo_ai.config_versions c
   ON (c.service_id,c.version)=(s.service_id,s.active_version))
) AS verification;
