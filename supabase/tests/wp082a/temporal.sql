\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(v boolean,l text) returns void language plpgsql as $$begin if v is not true then raise exception 'FAIL %',l;end if;raise notice 'PASS %',l;end$$;
-- Synthetic effective-day fixtures; not an application configuration bypass.
insert into auth.users(id,email,email_confirmed_at) values('99100000-0000-4000-8000-000000000001','temporal-qa@example.test',now());
insert into furgo_registration.legacy_accounts values('99100000-0000-4000-8000-000000000001');
insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,amount,reset_minute) values('nutritionist',99,furgo_ai.local_day(now()),true,125,0);
insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,reset_minute,coin_schedule) values('coin_checkin',99,furgo_ai.local_day(now()),true,0,array[2,2,2,2,6,6,21]);
select set_config('request.jwt.claim.sub','99100000-0000-4000-8000-000000000001',true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);
select pg_temp.ok((public.furgo_ai_customer_status('nutritionist')->'reward'->>'amount')::numeric=125,'current effective reward reaches customer contract');
select public.furgo_ai_claim('nutritionist','99100000-0000-4000-8000-000000000002');
select pg_temp.ok((select balance=125 from furgo_ai.energy_wallets where user_id=auth.uid() and service_id='nutritionist'),'current 125 reward reconciled');
select pg_temp.ok((public.claim_furgo_coin_checkin()->>'reward_coins')::integer=2,'current configured Coin schedule reaches existing claim');
select pg_temp.ok((public.claim_furgo_coin_checkin()->>'reward_coins')::integer=0,'changed schedule does not duplicate check-in');
select pg_temp.ok((select balance=2 from public.furgo_coin_wallets where user_id=auth.uid()),'configured Coins +2 reconciled');
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select public.furgo_ai_register_model('gpt-mock-max',array['max'],0);
select pg_temp.ok((select reasoning_settings=array['max'] from furgo_ai.model_candidates where model_id='gpt-mock-max'),'existing max reasoning declaration supported');
rollback;
