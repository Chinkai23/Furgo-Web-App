-- Disposable isolated local database only. All fixtures and consent overrides roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(ok boolean,label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Failed: %',label; end if; end $$;
create function pg_temp.err(code text,statement text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then if sqlstate=code then return; end if; raise; end;
 raise exception 'Expected SQLSTATE %',code;
end $$;
create function pg_temp.actor(id uuid) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',id::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',id,'role','authenticated')::text,true);
end $$;
create function pg_temp.modes() returns jsonb language sql as $$
 select '[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
 {"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('41000000-0000-4000-8000-000000000001','financial-a@example.test',now()),
 ('41000000-0000-4000-8000-000000000002','financial-b@example.test',now()),
 ('41000000-0000-4000-8000-000000000003','financial-director@example.test',now()),
 ('41000000-0000-4000-8000-000000000004','financial-manager@example.test',now());
insert into furgo_registration.legacy_accounts select id from auth.users where email like 'financial-%@example.test';
insert into public.portal_access(user_id,level) values
 ('41000000-0000-4000-8000-000000000003','director'),('41000000-0000-4000-8000-000000000004','manager');
insert into public.furgo_coin_wallets(user_id,balance) values ('41000000-0000-4000-8000-000000000001',7);
insert into public.pet_assistant_energy_accounts(user_id,energy_balance)
 values ('41000000-0000-4000-8000-000000000001',42.125);
insert into public.pet_assistant_energy_reservations(id,user_id,reserved_energy)
 values ('42000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001',3);
insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta,energy_delta)
 values ('41000000-0000-4000-8000-000000000001','coin_top_up',-1,100);
insert into public.pet_profiles(id,user_id,name) values
 ('43000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','Synthetic');
insert into public.pet_health_records(pet_id,care_type,completed_on)
 values ('43000000-0000-4000-8000-000000000001','checkup',current_date);
insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values ('financial-test','customer','financial-test','41000000-0000-4000-8000-000000000001','{"synthetic":true}');

select pg_temp.expect(not (select active from furgo_ai.cutover_state),'cutover dormant');
select pg_temp.expect((select energy_balance=42.125 from public.pet_assistant_energy_accounts
 where user_id='41000000-0000-4000-8000-000000000001'),'legacy untouched on migration');
select pg_temp.expect((select count(*)=0 from furgo_ai.fx_rates),'no seeded FX');
select pg_temp.expect(not has_table_privilege('authenticated','furgo_ai.energy_wallets','update')
 and not has_function_privilege('authenticated','furgo_ai.activate_legacy_cutover(text)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_record_fx(numeric,timestamptz,text)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_calculate_cost(uuid,bigint,bigint,bigint)','execute'),
 'private financial grants');
select pg_temp.err('42501',$q$select furgo_ai.activate_legacy_cutover('wrong')$q$);
-- Inject a local failure to prove the cutover rolls back all reconciliation and balance changes.
create function pg_temp.fail_reset() returns trigger language plpgsql as $$
begin raise exception 'synthetic failure' using errcode='P0001'; end $$;
create trigger synthetic_failure before update on public.pet_assistant_energy_reservations
 for each row execute function pg_temp.fail_reset();
select pg_temp.err('P0001',$q$select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09')$q$);
select pg_temp.expect((select not active from furgo_ai.cutover_state)
 and (select count(*)=0 from furgo_ai.legacy_reset_accounts)
 and (select energy_balance=42.125 from public.pet_assistant_energy_accounts
 where user_id='41000000-0000-4000-8000-000000000001'),'cutover failure rollback');
drop trigger synthetic_failure on public.pet_assistant_energy_reservations;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
select pg_temp.expect((select count(*)=2 and bool_and(balance=0) from furgo_ai.energy_wallets
 where user_id='41000000-0000-4000-8000-000000000001'),'independent zero wallets');
select pg_temp.expect((select energy_balance=0 from public.pet_assistant_energy_accounts
 where user_id='41000000-0000-4000-8000-000000000001')
 and (select status='released' from public.pet_assistant_energy_reservations
 where id='42000000-0000-4000-8000-000000000001')
 and (select previous_energy=42.125 from furgo_ai.legacy_reset_accounts
 where user_id='41000000-0000-4000-8000-000000000001')
 and (select reserved_energy=3 from furgo_ai.legacy_reset_reservations
 where reservation_id='42000000-0000-4000-8000-000000000001'),'reconciliation');
select pg_temp.expect((furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09')->>'already_active')::boolean,
 'repeat cutover');
select public.release_pet_assistant_energy('41000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001');
select pg_temp.err('42501',$q$update public.pet_assistant_energy_accounts set energy_balance=3
 where user_id='41000000-0000-4000-8000-000000000001'$q$);
select pg_temp.err('42501',$q$update public.pet_assistant_energy_ledger set coin_delta=0$q$);
select pg_temp.expect((select balance=7 from public.furgo_coin_wallets
 where user_id='41000000-0000-4000-8000-000000000001')
 and (select count(*)=1 from public.pet_assistant_energy_ledger)
 and (select count(*)=1 from public.pet_health_records where pet_id='43000000-0000-4000-8000-000000000001')
 and (select payload='{"synthetic":true}'::jsonb from public.app_data where record_id='financial-test'),
 'historical and business data preserved');

set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000003');
select pg_temp.err('22023',$q$select public.furgo_ai_activate_pricing('pet_assistant',1,1)$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_override_fx('NaN',null)$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_override_fx(-1,null)$q$);
select pg_temp.expect(public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes())=2,'enable pet');
select pg_temp.expect(public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes())=2,'enable nutrition');
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select pg_temp.err('42501',$q$select public.furgo_ai_exchange('pet_assistant',1,gen_random_uuid())$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_claim('pet_assistant',gen_random_uuid())$q$);
select pg_temp.actor('41000000-0000-4000-8000-000000000004');
select pg_temp.err('42501',$q$select public.furgo_ai_override_fx(4,null)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_configure_reward('pet_assistant',1,true,10,0)$q$);
select pg_temp.err('42501','select * from furgo_ai.financial_ledger');
reset role;
-- Use the real published consent lifecycle; never replace authorization helpers.
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000003');
select public.furgo_ai_publish_consent('pet_assistant','b2r-financial','Synthetic consent',null);
select public.furgo_ai_publish_consent('nutritionist','b2r-financial','Synthetic consent',null);
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','b2r-financial',true,true);
select public.furgo_ai_set_consent('nutritionist','b2r-financial',true,true);
reset role;
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select pg_temp.err('22023',$q$select public.furgo_ai_exchange('pet_assistant',0.5,gen_random_uuid())$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_exchange('pet_assistant','NaN',gen_random_uuid())$q$);
select pg_temp.err('22003',$q$select public.furgo_ai_exchange('pet_assistant',8,gen_random_uuid())$q$);
select pg_temp.expect((public.furgo_ai_exchange('pet_assistant',2,'44000000-0000-4000-8000-000000000001')->>'replayed')::boolean=false,'exchange');
select pg_temp.expect((public.furgo_ai_exchange('pet_assistant',2,'44000000-0000-4000-8000-000000000001')->>'replayed')::boolean,'exchange replay');
select pg_temp.err('23505',$q$select public.furgo_ai_exchange('nutritionist',2,'44000000-0000-4000-8000-000000000001')$q$);
select pg_temp.err('23505',$q$select public.furgo_ai_exchange('pet_assistant',1,'44000000-0000-4000-8000-000000000001')$q$);
select pg_temp.expect(public.furgo_ai_wallet('pet_assistant')->>'display_floor'='200'
 and public.furgo_ai_wallet('nutritionist')->>'display_floor'='0','independent balances');
select public.furgo_ai_claim('pet_assistant','44000000-0000-4000-8000-000000000002');
select pg_temp.expect((public.furgo_ai_claim('pet_assistant','44000000-0000-4000-8000-000000000002')->>'replayed')::boolean,'claim replay');
select pg_temp.err('23505',$q$select public.furgo_ai_claim('pet_assistant',gen_random_uuid())$q$);
select public.furgo_ai_claim('nutritionist','44000000-0000-4000-8000-000000000003');
select pg_temp.expect((public.get_furgo_coin_energy_balance()->>'coin_balance')::bigint=5,'legacy read');
select public.claim_furgo_coin_checkin();
select pg_temp.expect((public.claim_furgo_coin_checkin()->>'reward_coins')::integer=0,'checkin replay');
reset role;
insert into public.furgo_coin_exchange_items(id,name,reward_type,coin_cost,max_redemptions)
 values ('45000000-0000-4000-8000-000000000001','Synthetic','other',1,2);
set local role authenticated;
select public.redeem_furgo_coin_exchange_item('45000000-0000-4000-8000-000000000001');
select pg_temp.actor('41000000-0000-4000-8000-000000000003');
select pg_temp.expect(public.furgo_ai_configure_reward('pet_assistant',1,false,100,0)=2,'future disable');
select pg_temp.err('40001',$q$select public.furgo_ai_configure_reward('pet_assistant',1,true,100,0)$q$);
select pg_temp.expect(public.furgo_ai_override_fx(4,null) is not null,'manual FX');
select pg_temp.err('40001',$q$select public.furgo_ai_override_fx(5,null)$q$);
select pg_temp.expect(public.furgo_ai_activate_pricing('pet_assistant',2,1)=3,'activate pricing');
reset role;
set local role service_role;
select pg_temp.expect(not has_function_privilege('service_role','public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid)','execute'),'obsolete request path stays revoked');
select set_config('test.request',(public.furgo_ai_begin_context_request('41000000-0000-4000-8000-000000000001',
 'pet_assistant','43000000-0000-4000-8000-000000000001','46000000-0000-4000-8000-000000000001','instant',repeat('a',64))->>'id'),true);
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.request')::uuid,1000,400,100)->>'energy')::numeric=5.7,
 'cached cost');
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.request')::uuid,1000,400,100)->>'buffered_energy')::numeric=5.985,
 'buffer cost');
select pg_temp.err('22023',$q$select public.furgo_ai_calculate_cost(current_setting('test.request')::uuid,1,2,0)$q$);
select public.furgo_ai_record_fx(null,null,'network');
select public.furgo_ai_record_fx(4.123456789012,now(),null);
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.request')::uuid,1000,400,100)->>'usd_myr')::numeric=4,
 'request FX snapshot');
reset role;
select pg_temp.expect(furgo_ai.local_day('2026-12-14 15:59:59+00')='2026-12-14'
 and furgo_ai.local_day('2026-12-14 16:00:00+00')='2026-12-15','MYT boundary');
select pg_temp.expect((select count(*)=2 from furgo_ai.first_claims)
 and (select count(*)=3 from furgo_ai.financial_ledger)
 and (select balance=300 from furgo_ai.energy_wallets where user_id='41000000-0000-4000-8000-000000000001' and service_id='pet_assistant')
 and (select balance=100 from furgo_ai.energy_wallets where user_id='41000000-0000-4000-8000-000000000001' and service_id='nutritionist')
 and (select balance=5 from public.furgo_coin_wallets where user_id='41000000-0000-4000-8000-000000000001'),
 'wallet and ledger reconciliation after checkin and redemption');
select pg_temp.err('42501','update furgo_ai.pricing_models set input_usd=1');
select pg_temp.err('42501','delete from furgo_ai.financial_ledger');
select pg_temp.err('42501','update furgo_ai.fx_rates set usd_myr=5');

-- Consent withdrawal is enforced without changing existing balances.
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','b2r-financial',false,false);
select pg_temp.err('42501',$q$select public.furgo_ai_exchange('pet_assistant',1,gen_random_uuid())$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_claim('pet_assistant',gen_random_uuid())$q$);
select pg_temp.expect(public.furgo_ai_wallet('pet_assistant')->>'display_floor'='300','withdrawal preserves balance');
reset role;
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000002');
select public.furgo_ai_set_consent('pet_assistant','b2r-financial',true,true);
reset role;
-- Test-only effective-today version exercises a disabled reward without waiting overnight.
insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,amount,reset_minute)
 values ('pet_assistant',3,furgo_ai.local_day(now()),false,100,0);
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000002');
select pg_temp.err('42501',$q$select public.furgo_ai_claim('pet_assistant',gen_random_uuid())$q$);
reset role;
set local role service_role;
select public.furgo_ai_record_fx(4.123456789012,now()-interval '3 days',null);
select pg_temp.err('42501',$q$select public.furgo_ai_begin_context_request('41000000-0000-4000-8000-000000000001','pet_assistant','43000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))$q$);
reset role;
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','b2r-financial',true,true);
reset role;
set local role service_role;
select set_config('test.stale_request',(public.furgo_ai_begin_context_request('41000000-0000-4000-8000-000000000001',
 'pet_assistant','43000000-0000-4000-8000-000000000001','46000000-0000-4000-8000-000000000002','instant',repeat('b',64))->>'id'),true);
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.stale_request')::uuid,1000,400,100)->>'energy')::numeric
 =round(0.000114::numeric*4.123456789012*10000*1.25,8),'stale FX and eight decimal rounding');
reset role;
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000003');
select pg_temp.err('22023',$q$select public.furgo_ai_configure('pet_assistant',3,'all',
 jsonb_set(pg_temp.modes(),'{0,reasoning}','"low"'))$q$);
select pg_temp.expect(public.furgo_ai_publish_pricing('pet_assistant',
 '[{"model_id":"gpt-6-luna","reasoning":"none","input_usd":0.2,"cached_usd":0.02,"output_usd":1},
 {"model_id":"gpt-6.1-terra","reasoning":"low","input_usd":2,"cached_usd":0.1,"output_usd":10}]',1.25)=2,
 'publish immutable future pricing');
select pg_temp.expect(public.furgo_ai_activate_pricing('pet_assistant',3,2)=4,'activate new pricing');
select pg_temp.expect(public.furgo_ai_financial_summary()->'estimated_potential_cost_myr_by_service' ? 'pet_assistant',
 'Director financial summary');
select pg_temp.expect((public.furgo_ai_financial_configuration()->>'cutover_active')::boolean,'Director configuration read');
reset role;
set local role service_role;
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.request')::uuid,1000,400,100)->>'energy')::numeric=5.7,
 'old pricing and FX remain locked');
select set_config('test.new_request',(public.furgo_ai_begin_context_request('41000000-0000-4000-8000-000000000001',
 'pet_assistant','43000000-0000-4000-8000-000000000001','46000000-0000-4000-8000-000000000003','instant',repeat('c',64))->>'id'),true);
select pg_temp.expect((public.furgo_ai_calculate_cost(current_setting('test.new_request')::uuid,1000,400,100)->>'energy')::numeric
 =round(0.000228::numeric*4.123456789012*10000*1.25,8),'new pricing and FX snapshot');
reset role;
select pg_temp.expect((select count(*)=1 from furgo_ai.fx_failures)
 and (select count(*)=0 from furgo_ai.reward_claims where user_id='41000000-0000-4000-8000-000000000002'),
 'failure and disabled reward records');
-- Synthetic fractional balance verifies display flooring without truncating storage.
savepoint fractional_display;
update furgo_ai.energy_wallets set balance=1.12345678
 where user_id='41000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
set local role authenticated;
select pg_temp.actor('41000000-0000-4000-8000-000000000001');
select pg_temp.expect(public.furgo_ai_wallet('pet_assistant')->>'energy'='1.12345678'
 and public.furgo_ai_wallet('pet_assistant')->>'display_floor'='1','fractional display');
select pg_temp.actor('41000000-0000-4000-8000-000000000002');
select pg_temp.expect(public.furgo_ai_wallet('pet_assistant')->>'display_floor'='0','cross-account isolation');
reset role;
rollback to savepoint fractional_display;
release savepoint fractional_display;
rollback;
