-- WP09.7R read-only hosted postflight. Run AFTER only the new migration.
-- Expected all_contracts_match/role_boundaries_match/ledger_rls =true;
-- all_activation_controls_disabled=true;ledger_rows=0;round/certificates/permits
-- remain at the previously accepted zero baseline. STOP on any unexpected result.
with expected(signature,definition_md5)as(values ('furgo_ai.guard_text_count()','42dc8ab039941de5bf6c7aad3feba8c1'),('public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','a8eff055633117b4ccc51b310e94670b'),('public.furgo_ai_text_count_record(uuid,uuid,text,integer,text)','835e7376a81d498e2265816073f51633'),('furgo_ai.counted_generation_base(uuid,uuid,integer,text)','34d7cb73c885d93b9e19af68ae178e8d'),('public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text)','44b5f77f42e860b0c8f476cdb496b6a9'),('public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','84e39086f86d00ad84791dc903c358aa'),('public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)','4acae520aecbd460f2534111f3656984'),('furgo_ai.stop_request_generation_base(uuid,text,uuid,uuid)','c2db3c29b1a0ed23ea1587a4bfa4d2c1'),('public.furgo_ai_stop_request(uuid,text,uuid,uuid)','216b668c21b47dcebed7e1df75066b91'),('public.furgo_ai_calculate_cost(uuid,bigint,bigint,bigint)','83dd68eb0c4c26e6b8616b996a119393'),('public.furgo_ai_settle_execution(uuid)','ea33480745ab89396e5fe7e7852051c8'),('public.furgo_ai_capture_response(uuid,text,jsonb,text)','72662124e993d666baac5ded66c6d46e')),
contracts as(select e.signature,e.definition_md5 as expected_md5,md5(pg_get_functiondef(p.oid))as actual_md5,
 coalesce(md5(pg_get_functiondef(p.oid))=e.definition_md5,false)as matches
 from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)),
service_rpcs(signature)as(values('public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)'),
 ('public.furgo_ai_text_count_record(uuid,uuid,text,integer,text)'),('public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)'),
 ('public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)')),
role_checks as(select
 (select bool_and(has_function_privilege('service_role',signature,'EXECUTE')
 and not has_function_privilege('anon',signature,'EXECUTE') and not has_function_privilege('authenticated',signature,'EXECUTE'))from service_rpcs)
 and not has_table_privilege('anon','furgo_ai.text_count_attempts','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','furgo_ai.text_count_attempts','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('service_role','furgo_ai.text_count_attempts','SELECT,INSERT,UPDATE,DELETE')
 and not has_function_privilege('service_role','furgo_ai.counted_generation_base(uuid,uuid,integer,text)','EXECUTE')
 and not has_function_privilege('service_role','public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text)','EXECUTE')
 and not has_function_privilege('service_role','furgo_ai.stop_request_generation_base(uuid,text,uuid,uuid)','EXECUTE')
 and has_function_privilege('authenticated','public.furgo_ai_stop_request(uuid,text,uuid,uuid)','EXECUTE')
 and not has_function_privilege('anon','public.furgo_ai_stop_request(uuid,text,uuid,uuid)','EXECUTE')as matches),
rollouts as(select s.service_id,c.rollout from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version)
select jsonb_build_object(
 'all_contracts_match',(select bool_and(matches)from contracts),
 'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),
 'role_boundaries_match',(select matches from role_checks),
 'ledger_rls',(select relrowsecurity from pg_class where oid='furgo_ai.text_count_attempts'::regclass),
 'ledger_rows',(select count(*)from furgo_ai.text_count_attempts),
 'ledger_trigger',(select count(*)from pg_trigger where tgrelid='furgo_ai.text_count_attempts'::regclass and tgname='text_count_immutable' and not tgisinternal and tgenabled='O'),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a where id),
 'acceptance_constraints',(select jsonb_agg(pg_get_constraintdef(oid))from pg_constraint where conrelid='furgo_ai.acceptance_round'::regclass and contype='c'),
 'certificate_count',(select count(*)from furgo_ai.acceptance_certificates),
 'permit_count',(select count(*)from furgo_ai.acceptance_permits),
 'service_rollouts',(select jsonb_agg(to_jsonb(t)order by service_id)from rollouts t),
 'all_activation_controls_disabled',
 (select not enabled from furgo_ai.acceptance_round where id)
 and(select bool_and(rollout='disabled')from rollouts)
 and not furgo_ai.image_accounting_eligible(null::text)
 and not exists(select from furgo_ai.automation_jobs where enabled)
 )as verification;
