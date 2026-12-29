-- OWNER READ-ONLY, Furgo Dev oefhrnzwyocslrtpgnia.
-- Run after migration with phase=installed;after initial FX/pricing+setup use
-- phase=setup;after private explicit consent use phase=consented.
-- Never auto-enable execution/admission. Stop on unexpected result.
with inputs as(select 'installed'::text phase),
expected(signature,definition_md5)as(values ('furgo_ai.acceptance_claim_counted_before_scope(uuid, uuid, text)','ced10ff12fb46d209145f14a960fbc58'),('furgo_ai.acceptance_reserve_counted_before_scope(uuid, uuid, text)','1397c25019c2dd68c0cd7c40fa5c6616'),('furgo_ai.allowed(uuid, text)','1255aa8c3749eee0659ed84b3041d0e7'),('furgo_ai.allowed_before_wp097_scope(uuid, text)','f0f3d60507c3c3ffee799d9caccdb19c'),('furgo_ai.close_wp097_test()','3e5d79b03ba43e439e2976b09516677c'),('furgo_ai.consent_allowed(uuid, text)','49bb150dae81fe1c989593f5c57f557e'),('furgo_ai.consent_allowed_before_wp097_scope(uuid, text)','f5d24ccf4e16c3b45b86f67a3fc72073'),('furgo_ai.consent_status_before_scope(text)','0a5e98ab9b8b05d8599486704b9829d0'),('furgo_ai.guard_acceptance_test_scope()','f8102ef6d48f1c18dcc1b73ff63a0a31'),('furgo_ai.guard_test_consent_publication()','cdb64161ebe7f0b59fd3047ffcda9ea9'),('furgo_ai.require_test_scope(uuid, uuid)','49e8849fadfadd461cfd5f7d7fad7381'),('furgo_ai.set_consent_before_scope(text, text, boolean, boolean)','cbe2e0f97d84d9921dddbf242291fb88'),('furgo_ai.setup_wp097_test()','0d1e36b673c2b2e25d38902f94aca9ba'),('furgo_ai.text_count_claim_before_scope(uuid, uuid, text, text, text)','91097e50a94b93822a0983184c9e3f58'),('public.furgo_ai_acceptance_claim_counted(uuid, uuid, text)','bab298d8e76e0099f3d2e075bc1d2cf4'),('public.furgo_ai_acceptance_reserve_counted(uuid, uuid, text)','a28a69857914fc852a9eb74477efd582'),('public.furgo_ai_consent_status(text)','51bc91a7271e85f05c1ecdfd5a2bd500'),('public.furgo_ai_set_consent(text, text, boolean, boolean)','0aec33ba7801f12dd3a1f12e42d6d7da'),('public.furgo_ai_text_count_claim(uuid, uuid, text, text, text)','04b9511241bd47b33514d4a8069fd935')),
contracts as(select signature,definition_md5 expected_md5,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,
 coalesce(md5(pg_get_functiondef(to_regprocedure(signature)))=definition_md5,false)matches from expected),
private_contracts as(select signature from expected where signature like 'furgo_ai.%'),
roles as(select
 (select bool_and(not has_function_privilege('anon',signature,'EXECUTE')and not has_function_privilege('authenticated',signature,'EXECUTE')and not has_function_privilege('service_role',signature,'EXECUTE'))from private_contracts)
 and has_function_privilege('authenticated','public.furgo_ai_consent_status(text)','EXECUTE')
 and has_function_privilege('authenticated','public.furgo_ai_set_consent(text,text,boolean,boolean)','EXECUTE')
 and not has_function_privilege('anon','public.furgo_ai_set_consent(text,text,boolean,boolean)','EXECUTE')
 and(select bool_and(has_function_privilege('service_role',signature,'EXECUTE')and not has_function_privilege('anon',signature,'EXECUTE')and not has_function_privilege('authenticated',signature,'EXECUTE'))from expected where signature in('public.furgo_ai_text_count_claim(uuid, uuid, text, text, text)','public.furgo_ai_acceptance_reserve_counted(uuid, uuid, text)','public.furgo_ai_acceptance_claim_counted(uuid, uuid, text)'))
 and not has_table_privilege('authenticated','furgo_ai.acceptance_test_scope','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('service_role','furgo_ai.acceptance_test_energy_events','SELECT,INSERT,UPDATE,DELETE')matches),
rollouts as(select s.service_id,s.active_version,c.pricing_version,c.rollout from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)),
account as(select 'e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid u),
phase_check as(select case when phase='installed' then
 not exists(select from furgo_ai.acceptance_test_scope)and not exists(select from furgo_ai.acceptance_test_energy_events)
 when phase in('setup','consented')then
 exists(select from furgo_ai.acceptance_test_scope where enabled and not closed and user_id=(select u from account)and pet_id='7c496927-3618-499d-8bc3-36523a23766d')
 and(select count(*)=2 and sum(amount)=1032.83805818 from furgo_ai.acceptance_test_energy_events where kind='synthetic_allocation')
 and(select count(*)=2 from furgo_ai.energy_wallets where user_id=(select u from account)and balance=case service_id when 'pet_assistant' then 469.47184463 else 563.36621355 end)
 and(select bool_and(active_version=2 and pricing_version=1 and rollout='disabled')from rollouts)
 and exists(select from furgo_ai.fx_state s join furgo_ai.fx_rates f on f.version=s.active_version where s.singleton and f.usd_myr=4.159219 and f.observed_at='2026-12-28 00:02:31+00')
 and case when phase='setup'then not exists(select from furgo_ai.consent_events where user_id=(select u from account)and version='wp097-synthetic-v1')
 else furgo_ai.consent_allowed((select u from account),'pet_assistant')and furgo_ai.consent_allowed((select u from account),'nutritionist')end
 else false end matches from inputs)
select jsonb_build_object(
 'phase',(select phase from inputs),'phase_expectations_match',(select matches from phase_check),
 'all_contracts_match',(select bool_and(matches)from contracts),'contracts',(select jsonb_agg(to_jsonb(c))from contracts c),
 'role_boundaries_match',(select matches from roles),
 'new_tables_rls',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.acceptance_test_scope'::regclass,'furgo_ai.acceptance_test_energy_events'::regclass)),
 'scope',(select to_jsonb(t)-'actor' from furgo_ai.acceptance_test_scope t where id),
 'funding_events',(select coalesce(jsonb_agg(jsonb_build_object('service',service_id,'kind',kind,'amount',amount,'before',before_balance,'after',after_balance)),'[]'::jsonb)from furgo_ai.acceptance_test_energy_events),
 'test_wallets',(select coalesce(jsonb_agg(jsonb_build_object('service',service_id,'balance',balance)),'[]'::jsonb)from furgo_ai.energy_wallets where user_id=(select u from account)),
 'coin_preserved',(select balance=1 from public.furgo_coin_wallets where user_id=(select u from account)),
 'legacy_energy_preserved',(select energy_balance=100 from public.pet_assistant_energy_accounts where user_id=(select u from account)),
 'internal_cohort_count',(select count(*)from public.portal_access p where furgo_registration.access_allowed(p.user_id)),
 'cohort_fingerprint',(select md5(coalesce(jsonb_agg(to_jsonb(p)order by p.user_id),'[]'::jsonb)::text)from public.portal_access p),
 'public_consent_unpublished',(select bool_and(version is null)from furgo_ai.consent_required),
 'public_policy_is_not_test',(select not exists(select from furgo_ai.consent_required where version='wp097-synthetic-v1')),
 'test_consent',(select jsonb_object_agg(s,furgo_ai.consent_allowed((select u from account),s))from unnest(array['pet_assistant','nutritionist'])s),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'round_zero_baseline',(select not enabled and requests=0 and authorized_usd=0 from furgo_ai.acceptance_round),
 'acceptance_constraints',(select jsonb_agg(pg_get_constraintdef(oid))from pg_constraint where conrelid='furgo_ai.acceptance_round'::regclass and contype='c'),
 'count_attempts',(select count(*)from furgo_ai.text_count_attempts),'permit_count',(select count(*)from furgo_ai.acceptance_permits),'certificate_count',(select count(*)from furgo_ai.acceptance_certificates),
 'service_rollouts',(select jsonb_agg(to_jsonb(s))from rollouts s),
 'legacy_cutover_disabled',(select not active from furgo_ai.cutover_state where singleton),
 'database_activation_controls_disabled',(select not enabled from furgo_ai.acceptance_round)and(select bool_and(rollout='disabled')from rollouts)
 and not furgo_ai.image_accounting_eligible(null::text)and(select limit_bytes=0 from furgo_ai.image_capacity)and not exists(select from furgo_ai.automation_jobs where enabled),
 'execution_secret','Not readable through SQL;existing v4 false-control evidence retained;do not change'
)as verification;
