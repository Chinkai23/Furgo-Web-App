\set ON_ERROR_STOP on
begin;
-- Dedicated new QA database only; reuse established claim/exchange/check-in contracts.
insert into furgo_ai.reward_intervals values('pet_assistant',90,furgo_ai.local_day(now()),3,null);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select public.furgo_ai_claim('pet_assistant','99500000-0000-4000-8000-000000000001');
select public.furgo_ai_claim('nutritionist','99500000-0000-4000-8000-000000000002');
select public.claim_furgo_coin_checkin();
select public.furgo_ai_exchange('pet_assistant',1,'99500000-0000-4000-8000-000000000003');
-- Explicit synthetic pre-funded ledger movements for pagination, not an application adjustment path.
insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta,created_at)select auth.uid(),'coin_top_up',1,(furgo_ai.local_day(now())::timestamp at time zone 'Asia/Kuala_Lumpur')+n*interval '1 second'from generate_series(1,30)n;
update public.furgo_coin_wallets set balance=balance+30 where user_id=auth.uid();
commit;
