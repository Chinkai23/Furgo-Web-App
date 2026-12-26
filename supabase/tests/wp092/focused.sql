\set ON_ERROR_STOP on
drop schema if exists wp092_qa cascade;
create schema wp092_qa;
grant usage on schema wp092_qa to authenticated;
create function wp092_qa.ok(b boolean,l text) returns void language plpgsql as $$begin if b is not true then raise exception 'FAIL %',l; end if; raise notice 'PASS %',l; end$$;
create function wp092_qa.reject(q text) returns void language plpgsql as $$begin begin execute q; exception when others then return; end; raise exception 'Expected rejection: %',q; end$$;
create function wp092_qa.request(s text,with_pet boolean default true) returns uuid language plpgsql as $$
declare u uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); q uuid;
begin
 insert into auth.users(id,email,email_confirmed_at)values(u,u||'@wp092.test',now());
 insert into furgo_registration.legacy_accounts values(u);
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.furgo_ai_set_consent(s,'v1',true,true);
 if with_pet then insert into public.pet_profiles(id,user_id,name)values(p,u,'WP092 synthetic');end if;
 insert into furgo_ai.energy_wallets(user_id,service_id,balance)values(u,s,1000)on conflict(user_id,service_id)do update set balance=1000;
 q:=(public.furgo_ai_begin_context_request(u,s,case when s='pet_assistant' then p else null end,gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
 return q;
end$$;
begin;
do $$declare s text; q uuid; u uuid; b numeric; begin
 foreach s in array array['pet_assistant','nutritionist'] loop
 q:=wp092_qa.request(s);select user_id into u from furgo_ai.requests where id=q;
 perform wp092_qa.ok(public.furgo_ai_execution_authorized(q),'one pet eligible '||s);
 insert into public.pet_profiles(user_id,name)values(u,'second');
 delete from public.pet_profiles where user_id=u and name='second';
 perform wp092_qa.ok(furgo_ai.has_owned_pet(u),'one remaining pet '||s);
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s;
 delete from public.pet_profiles where user_id=u;
 perform wp092_qa.ok(not public.furgo_ai_execution_authorized(q),'last deletion blocks dispatch '||s);
 perform wp092_qa.reject(format('select public.furgo_ai_begin_context_request(%L,%L,null,gen_random_uuid(),%L,repeat(%L,64))',u,s,'instant','b'));
 perform wp092_qa.reject(format('select public.furgo_ai_reserve_execution(%L,%L,1000)',u,q));
 perform wp092_qa.ok((select balance=b from furgo_ai.energy_wallets where user_id=u and service_id=s),'rejections preserve Energy '||s);
 perform wp092_qa.ok(not exists(select from furgo_ai.executions where request_id=q),'no execution created '||s);
 insert into public.pet_profiles(user_id,name)values(u,'new');
 perform wp092_qa.ok(furgo_ai.has_owned_pet(u),'add restores pet eligibility '||s);
 end loop;
end$$;
rollback;
begin;
update furgo_ai.acceptance_round set enabled=true,requests=100;
select wp092_qa.reject($q$select public.furgo_ai_acceptance_reserve(null,null,1000,'mock')$q$);
rollback;
begin;
select wp092_qa.reject($q$select public.furgo_ai_acceptance_reserve(null,null,1000,'real')$q$);
update furgo_ai.acceptance_round set enabled=true;
select wp092_qa.reject($q$select public.furgo_ai_acceptance_reserve(null,null,1000,'real')$q$);
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','Synthetic test only: max 4000 input/800 output; no extras',now()+interval '1 day',4000,800,0.1,0.01,0.5,0.005);
do $$declare q uuid;u uuid;g jsonb;b numeric;begin
 q:=wp092_qa.request('nutritionist');select user_id into u from furgo_ai.requests where id=q;
 g:=public.furgo_ai_acceptance_reserve(u,q,1000,'mock');perform wp092_qa.ok((g->>'dispatch')::boolean,'mock permit');
 perform wp092_qa.ok(not(public.furgo_ai_acceptance_reserve(u,q,1000,'mock')->>'dispatch')::boolean,'duplicate admission denied');
 perform wp092_qa.ok(public.furgo_ai_acceptance_claim(q),'first claim');perform wp092_qa.ok(not public.furgo_ai_acceptance_claim(q),'duplicate dispatch denied');
 perform public.furgo_ai_capture_response(q,'synthetic','{"input":20,"cached":5,"output":10}','completed');
 perform public.furgo_ai_settle_execution(q);perform public.furgo_ai_settle_execution(q);
 perform wp092_qa.ok((select actual_usd=0.00000655 from furgo_ai.acceptance_permits where request_id=q),'actual USD reconciles');
 perform wp092_qa.ok((select requests=1 and authorized_usd=0.005 from furgo_ai.acceptance_round),'no exposure recycled');
 perform wp092_qa.ok((select count(*)=1 from furgo_ai.execution_entries where request_id=q),'Energy settlement once');
end$$;
set local role authenticated;
select wp092_qa.reject($q$select * from furgo_ai.acceptance_round$q$);
reset role;
rollback;
-- Persistent synthetic setup for concurrent sessions, in this new QA database only.
update furgo_ai.acceptance_round set enabled=true;
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','Synthetic mock concurrency qualification',now()+interval '1 day',4000,800,0.1,0.01,0.5,0.005);
