-- Read-only postflight; no execution/configuration changes. Expected all_contracts_match/new_tables_rls/role_boundaries_match/images_disabled/public_rollouts_disabled=true; qualification_count=4,revocation_count=0; production=false; round=false/14/.02; certificates unchanged.
begin read only;
with expected(signature,fingerprint)as(values('furgo_ai.publish_pricing_before202(text,jsonb,numeric,numeric,numeric)','b26b6a0fdf5a49cd1e8849f649acdc4e'),('furgo_ai.qualified_production_text_pricing(uuid,text)','6c8e9fec644b0bd50384dc1b42ef7c9c'),('furgo_ai.require_official_pricing_evidence(jsonb)','59cca25d6bde677045f479517a5b6d75'),('furgo_ai.settings_state_before202()','0d6af5f4904ce2c42ae10e8e0de2b8e8'),('public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)','8d9e564638e4a131e6fa9063b5c5b562'),('public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','fea5ffaa15ccaf27b3195bcba75c7efa'),('public.furgo_ai_activate_pricing(text,bigint,bigint)','fa2daa07c0da2c16e7c96da8a9c1b76f'),('public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric)','948342e36f3ac59b94443759ef786242'),('public.furgo_ai_revoke_text_pricing(text,bigint,text,text,jsonb)','004123188376be282a10eddb67fcc2ef'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)','f37c2c987813ec1060c1942a89cd0d5b'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','7c6b1af537a191f5dd55403d358a3f84'),('public.furgo_ai_settings_state()','a0f73347341c12d67a02d9031704ae15'),('public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','f7692ad11b5269827ac059d0c62bfc7a')),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual from expected)
select jsonb_build_object(
 'all_contracts_match',(select bool_and(actual is not distinct from fingerprint)from contracts),
 'new_tables_rls',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.production_pricing_qualifications'::regclass,'furgo_ai.production_pricing_revocations'::regclass)),
 'role_boundaries_match',has_function_privilege('authenticated','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('anon','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('service_role','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('authenticated','furgo_ai.qualified_production_text_pricing(uuid,text)','EXECUTE')
 and not has_table_privilege('authenticated','furgo_ai.production_pricing_qualifications','INSERT,UPDATE,DELETE'),
 'qualification_count',(select count(*)from furgo_ai.production_pricing_qualifications),
 'revocation_count',(select count(*)from furgo_ai.production_pricing_revocations),
 'production_has_calendar_expiry',false,
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control where id),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'acceptance_certificates',(select jsonb_agg(jsonb_build_object('model',model,'valid_until',valid_until,'maximum_usd',maximum_usd)order by model)from furgo_ai.acceptance_certificates),
 'public_rollouts_disabled',(select count(*)=2 from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout='disabled'),
 'images_disabled',not furgo_ai.image_accounting_eligible('gpt-6-luna')and(select limit_bytes=0 from furgo_ai.image_capacity where singleton),
 'execution_secret','unchanged;must remain false;not read or altered here',
 'expected_owner_round_14_usd_002',(select requests=14 and authorized_usd=.02 and not enabled from furgo_ai.acceptance_round where id),
 'hosted_financial_preservation','migration transaction aborts on any protected snapshot change')as pricing_lifecycle_installation;
commit;
