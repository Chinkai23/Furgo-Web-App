begin;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
select wp094r_qa.enroll('20200000-0000-4000-8000-000000000001');
insert into public.user_roles(user_id,role)values('20200000-0000-4000-8000-000000000001','customer')on conflict do nothing;
insert into public.pet_profiles(id,user_id,name)values('20200000-0000-4000-8000-000000000002','20200000-0000-4000-8000-000000000001','Synthetic pricing fixture');
select public.furgo_ai_record_fx(4.5,now(),null);
insert into furgo_ai.legal_approvals(service_id,version,disclosure,kind)select service_id,'wp202-local','Synthetic local consent only','major'from furgo_ai.services;
insert into furgo_ai.consent_documents(service_id,version,disclosure,published_by)select service_id,'wp202-local','Synthetic local consent only','b8ef59f6-a404-4d5d-8538-b2591c295953'from furgo_ai.services;
update furgo_ai.consent_required set version='wp202-local';
insert into furgo_ai.consent_events(user_id,service_id,version,status)select '20200000-0000-4000-8000-000000000001',service_id,'wp202-local','granted'from furgo_ai.services;
select public.furgo_ai_set_rollout(service_id,active_version,'all')from furgo_ai.services;
update furgo_ai.text_admission_control set production_enabled=true;
insert into furgo_ai.energy_wallets(user_id,service_id,balance)select '20200000-0000-4000-8000-000000000001',service_id,1000 from furgo_ai.services;
-- Save a different, evidenced price through the changed public RPC; no fixed Edge price ceiling is used as financial authority.
select public.furgo_ai_save_model_settings(s.service_id,s.active_version,
 (select jsonb_agg(jsonb_build_object('mode',mode,'model_id',model_id,'reasoning',reasoning,'display_name',display_name,'enabled',enabled))from furgo_ai.mode_versions where service_id=s.service_id and config_version=s.active_version),
 '[{"model_id":"gpt-6-luna","reasoning":"none","input_usd":0.2,"cached_usd":0.02,"output_usd":1},{"model_id":"gpt-6.1-terra","reasoning":"low","input_usd":2,"cached_usd":0.1,"output_usd":10}]',1.25,
 jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Synthetic focused test evidence only','confirmed',true))from furgo_ai.services s;
select set_config('request.jwt.claim.sub','20200000-0000-4000-8000-000000000001',true);
create temporary table results(service text,mode text,reserved numeric,charged numeric,refunded numeric,usd numeric,passed boolean check(passed));
do $$declare s text;m text;q uuid;g jsonb;b numeric;calc jsonb;e furgo_ai.executions%rowtype;begin
foreach s in array array['pet_assistant','nutritionist']loop foreach m in array array['instant','think']loop
select balance into strict b from furgo_ai.energy_wallets where user_id='20200000-0000-4000-8000-000000000001'and service_id=s;
q:=(public.furgo_ai_begin_context_request('20200000-0000-4000-8000-000000000001',s,'20200000-0000-4000-8000-000000000002',gen_random_uuid(),m,repeat('f',64))->>'id')::uuid;
g:=public.furgo_ai_text_count_claim('20200000-0000-4000-8000-000000000001',q,m,repeat('e',64),'real');if(g->>'dispatch')::boolean is not true then raise exception 'Count not admitted';end if;
if(public.furgo_ai_text_count_claim('20200000-0000-4000-8000-000000000001',q,m,repeat('e',64),'real')->>'dispatch')::boolean then raise exception 'Duplicate count';end if;
perform public.furgo_ai_text_count_record('20200000-0000-4000-8000-000000000001',q,repeat('e',64),362,'counted');
g:=public.furgo_ai_acceptance_reserve_counted('20200000-0000-4000-8000-000000000001',q,repeat('e',64));if(g->>'dispatch')::boolean is not true then raise exception 'Generation not reserved';end if;
if public.furgo_ai_acceptance_claim_counted('20200000-0000-4000-8000-000000000001',q,repeat('e',64))is not true then raise exception 'Generation not admitted';end if;
if public.furgo_ai_acceptance_claim_counted('20200000-0000-4000-8000-000000000001',q,repeat('e',64))then raise exception 'Duplicate generation';end if;
perform public.furgo_ai_capture_response(q,'Synthetic local response;no network','{"input":362,"cached":0,"output":60}','completed');
perform public.furgo_ai_settle_execution(q);perform public.furgo_ai_settle_execution(q);
select *into strict e from furgo_ai.executions where request_id=q;calc:=public.furgo_ai_calculate_cost(q,362,0,60);
insert into results select s,m,e.reserved,e.charged,e.reserved-e.charged,(calc->>'cost_usd')::numeric,e.state='settled'and e.charged=(calc->>'energy')::numeric and e.actual_myr=(calc->>'cost_myr')::numeric
and(select balance=b-e.charged from furgo_ai.energy_wallets where user_id=e.user_id and service_id=e.service_id)
and(select actual_usd=(calc->>'cost_usd')::numeric and reserved_usd=case m when 'instant'then .0012 else .016 end from furgo_ai.production_text_permits where request_id=q)
and(select count(*)=1 from furgo_ai.execution_entries where request_id=q);
end loop;end loop;end$$;
select jsonb_build_object('four_local_changed_price_flows',jsonb_agg(to_jsonb(r)),'passed',count(*),'provider_calls',0)from results r;
select case when requests=0 and authorized_usd=0 then 'PASS:acceptance allowance untouched'else 'FAIL'end from furgo_ai.acceptance_round;
rollback;
