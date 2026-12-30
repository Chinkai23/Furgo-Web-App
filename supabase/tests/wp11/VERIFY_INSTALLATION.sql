-- SQL Editor read-only postflight;no mutation or identity changes.
with expected(signature,fingerprint,client_role)as(values
('furgo_ai.personalization_document(jsonb)','fbb88f5093286b9c933a3ff3467a7e7b',null::text),
('public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid)','7d5bb3f34910f86397fa3274daa4a6c2','service_role'::text),
('public.furgo_ai_find_places(text,text,text,double precision,double precision,uuid)','f3c999f48bb1556fe02127dd5af7f3b4','authenticated'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text)','2c29cac45d84384e291b7c60838a0b93','service_role'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text,text,jsonb)','8588546ab1f447503756ffe26bc67fdb','service_role'::text),
('public.furgo_ai_pet_preferences(uuid)','7bb88569926a9cd8c7a0bff05eca0553','authenticated'::text),
('public.furgo_ai_select_history(uuid,uuid,text[],date)','ef3c053db11bc6a61b63fcb14e83ea3c','service_role'::text),
('public.furgo_ai_service_options(text,text[])','dd1b1703278e473da2cb0d3b9c781b72','authenticated'::text),
('public.furgo_ai_set_pet_preferences(uuid,bigint,text,jsonb,boolean)','4db8b54830153d5cb490c9da6bb9f668','authenticated'::text)
),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,not has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')and has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='authenticated',false)and has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='service_role',false)roles_match from expected)
select jsonb_build_object('installed',true,
 'all_contracts_match',(select count(*)=9 and bool_and(actual_md5=fingerprint)from contracts),
 'role_boundaries_match',(select bool_and(roles_match)from contracts),
 'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),
 'private_preferences_rls',(select relrowsecurity from pg_class where oid='furgo_ai.pet_personalization'::regclass),
 'direct_client_table_access_denied',not has_table_privilege('authenticated','furgo_ai.pet_personalization','SELECT,INSERT,UPDATE,DELETE')and not has_table_privilege('anon','furgo_ai.pet_personalization','SELECT,INSERT,UPDATE,DELETE'),
 'pet_deletion_cascade',(select count(*)=1 from pg_constraint where conrelid='furgo_ai.pet_personalization'::regclass and confrelid='public.pet_profiles'::regclass and confdeltype='c'),
 'preference_rows',(select count(*)from furgo_ai.pet_personalization),
 'wp10_context_preserved',md5(pg_get_functiondef('public.furgo_ai_instruction_context(uuid,text,uuid,text)'::regprocedure))='2c29cac45d84384e291b7c60838a0b93',
 'instruction_version_binding_preserved',md5(pg_get_functiondef('furgo_ai.bind_instruction_versions()'::regprocedure))='830f553f2229ae2df8cd8e8feba1b3d9',
 'financial_preservation','Checked by the migration transaction;this query is read-only',
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'service_rollouts',(select jsonb_agg(jsonb_build_object('service',s.service_id,'rollout',c.rollout,'configuration_version',s.active_version)order by s.service_id)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'images_disabled',(select limit_bytes=0 from furgo_ai.image_capacity)and not furgo_ai.image_accounting_eligible('gpt-6-luna')and not furgo_ai.image_accounting_eligible('gpt-6.1-terra'),
 'execution_secret','Not read or changed;existing production control preserved',
 'installation_inert',not exists(select from furgo_ai.pet_personalization)
)as wp11_installation;
