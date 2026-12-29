-- OWNER MANUAL ONLY: Furgo Dev / oefhrnzwyocslrtpgnia.
-- Owner-authorized failed synthetic deliveries, not verified provider-cost settlement.
-- Execution MUST remain false. No dispatch, migration, new funding or counter reset.
rollback; -- Clear any still-aborted transaction from the earlier failed run.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $recovery$
declare
 u constant uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
 d constant uuid:='b8ef59f6-a404-4d5d-8538-b2591c295953';
 t record; e furgo_ai.executions%rowtype; p furgo_ai.acceptance_permits%rowtype;
 wallet_before numeric; coin_before numeric; legitimate_before numeric;
 ledger_before bigint; before_funding jsonb; after_funding jsonb; result jsonb;
begin
 if auth.uid()is distinct from d or furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=6 and authorized_usd=.0024)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or exists(select from furgo_ai.text_admission_control where production_enabled)
 or(select count(*)from furgo_ai.services s join furgo_ai.config_versions c
   on c.service_id=s.service_id and c.version=s.active_version where c.rollout='disabled')<>2
 then raise exception 'Stopped private acceptance prerequisites changed;STOP';end if;
 select balance into strict coin_before from public.furgo_coin_wallets where user_id=u;
 select count(*)into ledger_before from furgo_ai.financial_ledger;
 for t in select *from(values
 ('efa082d6-6597-48cb-bf0a-808c705fa251'::uuid,'pet_assistant'::text,13.05240908::numeric,'req_570ae6f45cad449aa18ace7da9cf5340'::text),
 ('e0c8f730-70c9-4939-8a29-e0ec2da489e3'::uuid,'nutritionist'::text,15.49100637::numeric,'req_85d01c587b604da5868323bf77a69d42'::text)
 )v(request_id,service,held,provider_request)
 loop
  select *into strict e from furgo_ai.executions where request_id=t.request_id for update;
  select *into strict p from furgo_ai.acceptance_permits where request_id=t.request_id for update;
  if e.user_id<>u or e.service_id<>t.service or e.reserved<>t.held or e.charged<>0
   or e.usage is not null or e.actual_myr is not null or not p.claimed or p.reserved_usd<>.0008 or p.actual_usd is not null
   or not exists(select from furgo_ai.requests where id=t.request_id and user_id=u and service_id=t.service and admission_channel='acceptance')
   or exists(select from furgo_ai.messages where request_id=t.request_id and role='assistant')
  then raise exception 'Approved failed execution/permit differs: %;STOP',t.request_id;end if;
  if e.state='settled' then
   if e.outcome is distinct from 'failed'
    or not exists(select from furgo_ai.execution_entries where request_id=t.request_id and user_id=u and service_id=t.service and reserved=t.held and charged=0 and released=t.held and actual_myr is null and outcome='failed')
    or not exists(select from furgo_ai.settings_audit where actor=d and setting='wp098_owner_absorbed_failed_test' and new_value->>'request'=t.request_id::text and new_value->>'provider_cost_status'='unverified_pending_reconciliation')
   then raise exception 'Idempotent recovery proof differs;STOP';end if;
   continue;
  end if;
  if e.state<>'unknown' or e.outcome is not null
   or exists(select from furgo_ai.execution_entries where request_id=t.request_id)
  then raise exception 'Expected original unknown hold: %;STOP',t.request_id;end if;
  select balance into strict wallet_before from furgo_ai.energy_wallets where user_id=u and service_id=t.service for update;
  legitimate_before:=furgo_ai.legitimate_wallet_energy(u,t.service);
  before_funding:=furgo_ai.acceptance_funding_state(t.service);
  insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
  values(d,'wp098_owner_absorbed_failed_test',t.service,
   jsonb_build_object('request',t.request_id,'state',e.state,'reserved',e.reserved,'wallet',wallet_before),
   jsonb_build_object('request',t.request_id,'provider_request',t.provider_request,'designated_synthetic_account',u,
    'owner_approved',true,'failed_delivery',true,'customer_charge',0,'furgo_absorbs_provider_cost',true,
    'provider_cost_status','unverified_pending_reconciliation','actual_usd',null,'actual_myr',null,'verified_usage',null,
    'reason','Owner approves zero-charge failed-test recovery without fabricating missing all-cost evidence',
    'authorized_exposure_retained',true,'sql_operator',session_user),1);
  -- Existing supported NULL-usage failed settlement: no text, no fake zero usage/cost.
  perform public.furgo_ai_capture_usage(t.request_id,NULL,'failed');
  result:=public.furgo_ai_settle_execution(t.request_id);
  if not exists(select from furgo_ai.executions where request_id=t.request_id and state='settled'and outcome='failed'and usage is null and charged=0 and actual_myr is null)
   or not exists(select from furgo_ai.execution_entries where request_id=t.request_id and charged=0 and released=t.held and actual_myr is null and outcome='failed')
   or not exists(select from furgo_ai.energy_wallets where user_id=u and service_id=t.service and balance=wallet_before+t.held)
   or furgo_ai.legitimate_wallet_energy(u,t.service)<>legitimate_before
   or not exists(select from furgo_ai.acceptance_permits where request_id=t.request_id and claimed and reserved_usd=.0008 and actual_usd is null)
  then raise exception 'Unexpected recovery result;ROLLBACK';end if;
  after_funding:=furgo_ai.acceptance_funding_state(t.service);
  if(after_funding->>'held')::numeric<>(before_funding->>'held')::numeric-t.held
   or(after_funding->>'balance')::numeric<>(before_funding->>'balance')::numeric+t.held
   or after_funding->'recovered_pool' is distinct from before_funding->'recovered_pool'
  then raise exception 'Synthetic conservation changed;ROLLBACK';end if;
 end loop;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=6 and authorized_usd=.0024)
 or (select balance from public.furgo_coin_wallets where user_id=u)is distinct from coin_before
 or(select count(*)from furgo_ai.financial_ledger)<>ledger_before
 then raise exception 'Protected counters/Coin/reward-exchange ledger changed;ROLLBACK';end if;
end $recovery$;
select jsonb_build_object(
 'customer_charge',0,'provider_cost_status','unverified_pending_reconciliation',
 'executions',(select jsonb_agg(jsonb_build_object('request',e.request_id,'service',e.service_id,'state',e.state,'outcome',e.outcome,'usage',e.usage,'actual_myr',e.actual_myr,'charged',e.charged,'released',j.released,'permit_actual_usd',p.actual_usd))from furgo_ai.executions e join furgo_ai.execution_entries j using(request_id)join furgo_ai.acceptance_permits p using(request_id)where e.request_id in('efa082d6-6597-48cb-bf0a-808c705fa251','e0c8f730-70c9-4939-8a29-e0ec2da489e3')),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'pet_funding',furgo_ai.acceptance_funding_state('pet_assistant'),
 'nutritionist_funding',furgo_ai.acceptance_funding_state('nutritionist'),
 'remaining_attempts',94,'remaining_authorized_usd',.4976,
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'execution','remains false;separate secret,not read or changed here'
)as failed_test_recovery;
commit;
-- EXPECT both settled/failed;charged0;usage/actual_myr/permit_actual_usd NULL.
-- Released13.05240908Pet/15.49100637Nutritionist;wallets113.05240908/115.49100637.
-- Round disabled6/.0024;remaining94/.4976;no new funding/provider requests.
-- Legitimate100 each unchanged;released test funds remain isolated for next session.
