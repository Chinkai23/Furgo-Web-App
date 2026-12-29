-- NEVER HOSTED: fixture-only cloning/admission, not new acceptance suites.
-- NEVER HOSTED:synthetic fixture reproduces original confirmed count/failed-delivery settlement.
\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp097r4'then raise exception 'LOCAL SYNTHETIC ONLY';end if;end$$;
update furgo_ai.cutover_state set active=false,activated_at=null;
insert into auth.users(id,email,email_confirmed_at)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','wp097r2-synthetic@example.test',now());
insert into furgo_registration.legacy_accounts values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8');
insert into public.user_roles(user_id,role)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','customer')on conflict do nothing;
insert into public.pet_profiles(id,user_id,name)values('7c496927-3618-499d-8bc3-36523a23766d','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','Synthetic continuation');
insert into public.furgo_coin_wallets(user_id,balance)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',1);
insert into public.pet_assistant_energy_accounts(user_id,energy_balance)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',100);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select public.furgo_ai_set_rollout(service_id,active_version,'disabled')from furgo_ai.services;
select public.furgo_ai_record_fx(4.159219,'2026-12-28 00:02:31+00',null);
delete from furgo_ai.acceptance_permits;delete from furgo_ai.acceptance_certificates;update furgo_ai.acceptance_round set enabled=false,requests=0,authorized_usd=0;
select furgo_ai.setup_wp097_test();
select set_config('request.jwt.claim.sub','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',true);
select public.furgo_ai_set_consent('pet_assistant','wp097-synthetic-v1',true,true);select public.furgo_ai_set_consent('nutritionist','wp097-synthetic-v1',true,true);
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','LOCAL fixture original failed delivery',now()+interval '1 day',4000,800,.1,.01,.5,.0008);
update furgo_ai.acceptance_round set enabled=true;
do $$declare q uuid;u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';h text:=repeat('a',64);begin
 q:=(public.furgo_ai_begin_context_request(u,'pet_assistant','7c496927-3618-499d-8bc3-36523a23766d',gen_random_uuid(),'instant',repeat('b',64))->>'id')::uuid;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,362,'counted');perform public.furgo_ai_acceptance_reserve_counted(u,q,h);perform public.furgo_ai_acceptance_claim_counted(u,q,h);
 perform public.furgo_ai_capture_response(q,'','{"input":362,"cached":0,"output":60}','failed');perform public.furgo_ai_settle_execution(q);
end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);select furgo_ai.close_wp097_test();
commit;

-- LOCAL SYNTHETIC ONLY; reproduce accepted current 4-attempt/unknown-hold baseline.
begin;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select furgo_ai.setup_wp097r2_continuation();
update furgo_ai.acceptance_round set enabled=true;
select set_config('request.jwt.claim.sub','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',true);
do $$declare q uuid;u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';h text:=repeat('c',64);begin
q:=(public.furgo_ai_begin_context_request(u,'pet_assistant','7c496927-3618-499d-8bc3-36523a23766d',gen_random_uuid(),'instant',repeat('d',64))->>'id')::uuid;
perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,391,'counted');perform public.furgo_ai_acceptance_reserve_counted(u,q,h);perform public.furgo_ai_acceptance_claim_counted(u,q,h);perform public.furgo_ai_mark_unknown(q);
end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);select furgo_ai.close_wp097r2_continuation();
commit;
