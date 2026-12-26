\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(v boolean,l text)returns void language plpgsql as $$begin if v is not true then raise exception 'FAIL %',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.err(c text,q text)returns void language plpgsql as $$begin begin execute q;exception when others then if sqlstate=c then return;end if;raise;end;raise exception 'Expected %',c;end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select set_config('qa.reserve',(public.furgo_ai_begin_context_request(auth.uid(),'nutritionist','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('e',64))->>'id'),true);
select pg_temp.ok((public.furgo_ai_reserve_execution(auth.uid(),current_setting('qa.reserve')::uuid,1000)->>'dispatch')::boolean,'actual reserve gate remains available above budget');
-- Interval fixtures: a prior successful 3-day claim cannot become eligible sooner.
insert into auth.users(id,email,email_confirmed_at)values('99300000-0000-4000-8000-000000000001','cycle-boundary@example.test',now());
insert into furgo_registration.legacy_accounts values('99300000-0000-4000-8000-000000000001');
insert into furgo_ai.reward_intervals values('nutritionist',90,furgo_ai.local_day(now())-3,3,null);
insert into furgo_ai.reward_claims(user_id,service_id,claim_day,reward_version,amount)values('99300000-0000-4000-8000-000000000001','nutritionist',furgo_ai.local_day(now())-2,1,100);
insert into furgo_ai.reward_intervals values('nutritionist',91,furgo_ai.local_day(now())-1,1,null);
select set_config('request.jwt.claim.sub','99300000-0000-4000-8000-000000000001',true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);
select pg_temp.ok((public.furgo_ai_customer_status('nutritionist')->'reward'->>'next_eligible_day')::date=furgo_ai.local_day(now())+1,'old cycle boundary preserved after interval reduction');
select pg_temp.ok(not(public.furgo_ai_customer_status('nutritionist')->'reward'->>'claim_eligible')::boolean,'not eligible before frozen midnight');
select pg_temp.err('23505',$q$select public.furgo_ai_claim('nutritionist','99300000-0000-4000-8000-000000000002')$q$);
select pg_temp.ok((select count(*)=0 from furgo_ai.financial_ledger where user_id=auth.uid()),'no retroactive or accumulated reward issued');
-- Staff status confers no private customer history access.
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select pg_temp.err('42501',$q$select public.furgo_ai_history((select conversation_id from furgo_ai.requests limit 1),null)$q$);
set local role authenticated;
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('91000000-0000-4000-8000-000000000001','99300000-0000-4000-8000-000000000003','view')$q$);
select pg_temp.err('42501',$q$select * from furgo_ai.messages$q$);
reset role;
-- Revoking Director authority hides existing own AI inbox rows through RLS.
select pg_temp.ok((select count(*)>0 from public.portal_notifications where recipient_user_id=auth.uid() and event_type='ai_budget'),'Director inbox positive fixture');
update public.portal_access set level='manager' where user_id=auth.uid();
set local role authenticated;
select pg_temp.ok((select count(*)=0 from public.portal_notifications where event_type='ai_budget'),'demoted Director cannot read own historical AI alerts');
reset role;
rollback;
