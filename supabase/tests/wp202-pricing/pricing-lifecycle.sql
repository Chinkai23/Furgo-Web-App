begin;
set local timezone='UTC';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
create temporary table checks(name text primary key,passed boolean not null check(passed));
create function pg_temp.ok(n text,b boolean)returns void language plpgsql as $$begin insert into checks values(n,coalesce(b,false));end$$;
create function pg_temp.denied(n text,s text)returns void language plpgsql as $$begin begin execute s;exception when others then perform pg_temp.ok(n,true);return;end;raise exception 'Expected rejection: %',n;end$$;
create function pg_temp.save(s text,expected bigint,e jsonb default null)returns bigint language sql as $$select public.furgo_ai_save_model_settings(s,expected,
 (select jsonb_agg(jsonb_build_object('mode',mode,'model_id',model_id,'reasoning',reasoning,'display_name',display_name,'enabled',enabled))from furgo_ai.mode_versions where service_id=s and config_version=expected),
 '[{"model_id":"gpt-6-luna","reasoning":"none","input_usd":0.2,"cached_usd":0.02,"output_usd":1},{"model_id":"gpt-6.1-terra","reasoning":"low","input_usd":2,"cached_usd":0.1,"output_usd":10}]',1.25,
 coalesce(e,jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Synthetic focused test official evidence attestation','confirmed',true)))$$;
create temporary table protected as select jsonb_build_object('round',(select to_jsonb(a)from furgo_ai.acceptance_round a),'certs',(select jsonb_agg(to_jsonb(a)order by model)from furgo_ai.acceptance_certificates a))v;
select pg_temp.ok('initial four durable qualifications',(select count(*)=4 from furgo_ai.production_pricing_qualifications));
select pg_temp.ok('acceptance certificates remain expired in local fixture',(select bool_and(valid_until<now())from furgo_ai.acceptance_certificates));
select pg_temp.ok('no production expiry column',not exists(select from information_schema.columns where table_schema='furgo_ai'and table_name='production_pricing_qualifications'and column_name like '%expir%'));
select pg_temp.ok('private RLS',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.production_pricing_qualifications'::regclass,'furgo_ai.production_pricing_revocations'::regclass)));
select pg_temp.ok('no direct client writes',not has_table_privilege('authenticated','furgo_ai.production_pricing_qualifications','INSERT')and not has_table_privilege('service_role','furgo_ai.production_pricing_revocations','INSERT'));
select pg_temp.ok('Director RPC ACL',has_function_privilege('authenticated','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')and not has_function_privilege('anon','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE'));
select pg_temp.denied('missing evidence','select pg_temp.save(''pet_assistant'',2,''{}'')');
select pg_temp.denied('unconfirmed evidence',$q$select pg_temp.save('pet_assistant',2,jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Sufficient evidence note','confirmed',false))$q$);
select pg_temp.denied('unofficial evidence URL',$q$select pg_temp.save('pet_assistant',2,jsonb_build_object('source_url','https://example.test/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Sufficient evidence note','confirmed',true))$q$);
select pg_temp.denied('stale evidence date',$q$select pg_temp.save('pet_assistant',2,jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',(furgo_ai.local_day(now())-1)::text,'note','Sufficient evidence note','confirmed',true))$q$);
select pg_temp.denied('malformed evidence',$q$select pg_temp.save('pet_assistant',2,'[]')$q$);
select pg_temp.denied('legacy save denied',$q$select public.furgo_ai_save_model_settings('pet_assistant',2,'[]','[]',1.25)$q$);
select pg_temp.denied('legacy publish denied',$q$select public.furgo_ai_publish_pricing('pet_assistant','[]',1.25,10000,1.05)$q$);
select pg_temp.denied('legacy activate denied',$q$select public.furgo_ai_activate_pricing('pet_assistant',2,1)$q$);
select set_config('request.jwt.claim.sub','20200000-0000-4000-8000-000000000001',true);
select pg_temp.denied('non-Director save denied',$q$select pg_temp.save('pet_assistant',2)$q$);
select pg_temp.denied('non-Director revoke denied',$q$select public.furgo_ai_revoke_text_pricing('pet_assistant',2,'instant','pricing','{}')$q$);
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
-- Valid synthetic request rows use the unchanged owned-pet, channel and FX triggers.
select wp094r_qa.enroll('20200000-0000-4000-8000-000000000001');
insert into public.pet_profiles(id,user_id,name)values('20200000-0000-4000-8000-000000000002','20200000-0000-4000-8000-000000000001','Synthetic pricing fixture');
select public.furgo_ai_record_fx(4.5,now(),null);
update furgo_ai.text_admission_control set production_enabled=true;
insert into furgo_ai.conversations(id,user_id,service_id)select gen_random_uuid(),'20200000-0000-4000-8000-000000000001',service_id from furgo_ai.services;
insert into furgo_ai.requests(id,user_id,service_id,client_request_id,conversation_id,mode,config_version,pricing_version,fingerprint)
select gen_random_uuid(),c.user_id,c.service_id,gen_random_uuid(),c.id,m.mode,2,1,repeat('a',64)from furgo_ai.conversations c cross join(values('instant'),('think'))m(mode);
create temporary table oldquotes as select r.id,r.service_id,r.mode,to_jsonb(q)quote,public.furgo_ai_calculate_cost(r.id,362,0,60)cost from furgo_ai.requests r cross join lateral furgo_ai.qualified_production_text_pricing(r.id,'real')q;
select pg_temp.ok('both services and modes qualify despite expired acceptance certificates',(select count(*)=4 from oldquotes));
select pg_temp.ok('bounded production all-cost rates',(select bool_and((quote->>'maximum_usd')::numeric=case mode when 'instant'then .0006 else .008 end)from oldquotes));
select pg_temp.denied('mock provenance denied',$q$select *from furgo_ai.qualified_production_text_pricing((select id from oldquotes limit 1),'mock')$q$);
select pg_temp.ok('save creates configuration 3',pg_temp.save('pet_assistant',2)=3);
select pg_temp.ok('other service save creates configuration 3',pg_temp.save('nutritionist',2)=3);
select pg_temp.ok('historical prices and costs locked',(select bool_and(o.cost=public.furgo_ai_calculate_cost(o.id,362,0,60))from oldquotes o));
select pg_temp.ok('new immutable qualifications',(select count(*)=8 from furgo_ai.production_pricing_qualifications));
select pg_temp.ok('evidence audited',(select count(*)=2 from furgo_ai.settings_audit where setting='production_text_pricing_qualified'));
select pg_temp.denied('stale version conflict',$q$select pg_temp.save('pet_assistant',2)$q$);
select pg_temp.denied('qualification immutable',$q$update furgo_ai.production_pricing_qualifications set evidence='{}'$q$);
select pg_temp.denied('pricing immutable',$q$update furgo_ai.pricing_models set input_usd=9 where service_id='pet_assistant'and version=1$q$);
select pg_temp.denied('historical request pricing immutable',$q$update furgo_ai.requests set pricing_version=2$q$);
insert into furgo_ai.requests(id,user_id,service_id,client_request_id,conversation_id,mode,config_version,pricing_version,fingerprint)
select gen_random_uuid(),c.user_id,c.service_id,gen_random_uuid(),c.id,m.mode,3,2,repeat('b',64)from furgo_ai.conversations c cross join(values('instant'),('think'))m(mode);
select pg_temp.ok('new pricing updates all-cost bound',(select bool_and(q.maximum_usd=case r.mode when 'instant'then .0012 else .016 end)from furgo_ai.requests r cross join lateral furgo_ai.qualified_production_text_pricing(r.id,'real')q where r.pricing_version=2));
select pg_temp.ok('new input/output Energy calculation',(select (public.furgo_ai_calculate_cost(id,362,0,60)->>'cost_usd')::numeric=.0001324 from furgo_ai.requests where service_id='pet_assistant'and mode='instant'and pricing_version=2));
select pg_temp.ok('settings exposes durable status',(public.furgo_ai_settings_state()->>'pricing_lifecycle')='production-durable-v1'and jsonb_array_length(public.furgo_ai_settings_state()->'production_pricing')=4);
select pg_temp.ok('pricing revocation recorded',public.furgo_ai_revoke_text_pricing('pet_assistant',3,'instant','pricing',jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Synthetic pricing correction needed','confirmed',true)));
select pg_temp.denied('revoked new pricing denied',$q$select *from furgo_ai.qualified_production_text_pricing((select id from furgo_ai.requests where service_id='pet_assistant'and mode='instant'and pricing_version=2),'real')$q$);
select pg_temp.denied('superseded pricing blocks new dispatch but retains settlement snapshot',$q$select *from furgo_ai.qualified_production_text_pricing((select id from oldquotes where service_id='pet_assistant'and mode='instant'),'real')$q$);
select pg_temp.ok('pricing correction new version allowed',pg_temp.save('pet_assistant',3)=4);
select pg_temp.ok('global profile revocation recorded',public.furgo_ai_revoke_text_pricing('nutritionist',3,'think','profile',jsonb_build_object('source_url','https://developers.openai.com/api/docs/models/gpt-6.1-terra','checked_on',furgo_ai.local_day(now())::text,'note','Synthetic provider profile incompatible','confirmed',true)));
select pg_temp.denied('global profile blocks historical Pet Think',$q$select *from furgo_ai.qualified_production_text_pricing((select id from oldquotes where service_id='pet_assistant'and mode='think'),'real')$q$);
select pg_temp.denied('global profile blocks Nutritionist Think',$q$select *from furgo_ai.qualified_production_text_pricing((select id from furgo_ai.requests where service_id='nutritionist'and mode='think'and pricing_version=2),'real')$q$);
select pg_temp.denied('profile revocation cannot be bypassed by save',$q$select pg_temp.save('nutritionist',3)$q$);
select pg_temp.denied('revocation immutable',$q$delete from furgo_ai.production_pricing_revocations$q$);
select pg_temp.ok('acceptance round and certificates untouched',(select v from protected)=jsonb_build_object('round',(select to_jsonb(a)from furgo_ai.acceptance_round a),'certs',(select jsonb_agg(to_jsonb(a)order by model)from furgo_ai.acceptance_certificates a)));
select pg_temp.ok('no Energy or financial charges',not exists(select from furgo_ai.execution_entries)and not exists(select from furgo_ai.financial_ledger));
select jsonb_build_object('passed',count(*),'failed',count(*)filter(where not passed),'checks',jsonb_agg(name order by name))as focused_pricing_results from checks;
rollback;
