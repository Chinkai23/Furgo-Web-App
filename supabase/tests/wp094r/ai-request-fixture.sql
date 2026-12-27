\set ON_ERROR_STOP on
drop schema if exists wp092_qa cascade;
create schema wp092_qa;
grant usage on schema wp092_qa to authenticated;
create function wp092_qa.ok(b boolean,l text) returns void language plpgsql as $$begin if b is not true then raise exception 'FAIL %',l; end if; raise notice 'PASS %',l; end$$;
create function wp092_qa.reject(q text) returns void language plpgsql as $$begin begin execute q; exception when others then return; end; raise exception 'Expected rejection: %',q; end$$;
create function wp092_qa.request(s text,with_pet boolean default true) returns uuid language plpgsql as $$
declare u uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); q uuid;
begin
 perform wp094r_qa.enroll(u);
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.furgo_ai_set_consent(s,'v1',true,true);
 if with_pet then insert into public.pet_profiles(id,user_id,name)values(p,u,'WP092 synthetic');end if;
 insert into furgo_ai.energy_wallets(user_id,service_id,balance)values(u,s,1000)on conflict(user_id,service_id)do update set balance=1000;
 q:=(public.furgo_ai_begin_context_request(u,s,case when s='pet_assistant' then p else null end,gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
 return q;
end$$;

update furgo_ai.acceptance_round set enabled=true; insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','Synthetic mock integration test',now()+interval '1 day',4000,800,0.1,0.01,0.5,0.005);