-- LOCAL SYNTHETIC ONLY;NEVER HOSTED.
begin;
create schema wp097r_qa;
create function wp097r_qa.ok(b boolean,l text) returns void language plpgsql as $$begin if b is not true then raise exception 'WP097R FAIL: %',l;end if;raise notice 'PASS %',l;end$$;
create function wp097r_qa.request(s text,m text) returns uuid language plpgsql as $$
declare u uuid:=gen_random_uuid();p uuid:=gen_random_uuid();q uuid;begin
 perform wp094r_qa.enroll(u);perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.furgo_ai_set_consent(s,'v1',true,true);
 insert into public.pet_profiles(id,user_id,name)values(p,u,'WP097R synthetic');
 insert into furgo_ai.energy_wallets(user_id,service_id,balance)values(u,s,1000)on conflict(user_id,service_id)do update set balance=1000;
 q:=(public.furgo_ai_begin_context_request(u,s,p,gen_random_uuid(),m,repeat('e',64))->>'id')::uuid;return q;
end$$;
-- Restore only synthetic test prerequisites through existing Director RPCs.
select active_version as pa_version from furgo_ai.services where service_id='pet_assistant' \gset
select active_version as nu_version from furgo_ai.services where service_id='nutritionist' \gset
select active_version as fx_version from furgo_ai.fx_state where singleton \gset
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.furgo_registration_pre_request();
select public.furgo_ai_configure('pet_assistant',:pa_version,'all','[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]');
select public.furgo_ai_configure('nutritionist',:nu_version,'all','[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]');
select public.furgo_ai_override_fx(4.159219,:fx_version);
reset role;

update furgo_ai.acceptance_round set enabled=true,requests=0,authorized_usd=0;delete from furgo_ai.acceptance_permits;delete from furgo_ai.acceptance_certificates;
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','WP097R synthetic',now()+interval '1 day',4000,800,0.1,0.01,0.5,0.0008),('gpt-6.1-terra','mock','WP097R synthetic',now()+interval '1 day',4000,800,1,0.05,5,0.008);
commit;