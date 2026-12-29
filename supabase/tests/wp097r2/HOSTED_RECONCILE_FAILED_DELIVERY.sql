-- OWNER-MANUAL ONLY:Furgo Dev/oefhrnzwyocslrtpgnia.
-- Supported failed-delivery settlement and cleanup;NO scope reopening/funding.
-- Evidence:owner-confirmed single-project generation362input/60output/cache0,
-- CSV SHA256 437ae98500c0fcafe88d04971afef94874c90fc389445e014984ed720a2157ee. No original response text/status is invented.
-- Existing financial policy charges0 for applicationfailed delivery.
-- Keep execution/admission disabled. Never run release_stale for this evidence.
begin;
do $$declare
 v_director uuid:=NULL; -- Privately substitute actual registered Director UUID.
 q uuid:='eea9a389-26af-44e4-8d89-5d8123ca0155';
 u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
 e furgo_ai.executions%rowtype;v jsonb;actual numeric;
begin
 if v_director is null then raise exception 'Enter actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=2 and authorized_usd=.0008)
 or not exists(select from furgo_ai.acceptance_test_scope where id and closed and not enabled and user_id=u)
 then raise exception 'Stopped zero-reset-preserving round/closed-scope preconditions changed';end if;
 select * into strict e from furgo_ai.executions where request_id=q and user_id=u and service_id='pet_assistant'for update;
 if exists(select from furgo_ai.execution_entries where request_id=q)then
 if e.state<>'settled'or e.outcome<>'failed'or e.charged<>0 or e.usage is distinct from '{"input":362,"cached":0,"output":60}'::jsonb
 or not exists(select from furgo_ai.execution_entries where request_id=q and charged=0 and released=12.89409881 and actual_myr=.0002753402978 and outcome='failed')
 then raise exception 'Existing settlement differs;stop';end if;
 return; -- Idempotent;do not create another capture/refund/audit allocation.
 end if;
 if e.state<>'unknown'or e.usage is not null or e.charged<>0 or e.reserved<>12.89409881 or e.input_bound<>362
 or e.snapshot->>'model_id'<>'gpt-6-luna' or e.snapshot->>'reasoning'<>'none'
 or(e.snapshot->>'input_usd')::numeric<>.10 or(e.snapshot->>'cached_usd')::numeric<>.01 or(e.snapshot->>'output_usd')::numeric<>.50
 or(e.snapshot->>'usd_myr')::numeric<>4.159219 or(e.snapshot->>'multiplier')::numeric<>1.25
 or(e.snapshot->>'energy_per_myr')::numeric<>10000 or(e.snapshot->>'reservation_buffer')::numeric<>1.05
 then raise exception 'Specific execution/snapshot differs;do not infer new usage or overwrite';end if;
 if not exists(select from furgo_ai.requests where id=q and user_id=u and mode='instant'and selected_pet_id='7c496927-3618-499d-8bc3-36523a23766d'and config_version=2 and pricing_version=1 and fx_version=1)
 or exists(select from furgo_ai.messages where request_id=q and role='assistant')
 then raise exception 'Request identity or undelivered-text evidence changed';end if;
 if not exists(select from furgo_ai.text_count_attempts where request_id=q and state='counted'and input_tokens=362 and identity='555b2546fd112bd237ce771257e807023dbf2b5a2ab431423d621ae3cd8165ad')
 or not exists(select from furgo_ai.acceptance_permits where request_id=q and claimed and reserved_usd=.0008 and actual_usd is null)
 then raise exception 'Original count/permit proof differs';end if;
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(v_director,'wp097r2_failed_delivery_reconciliation','pet_assistant',jsonb_build_object('request',q,'state',e.state,'reserved',e.reserved),
 jsonb_build_object('request',q,'owner_confirmed_provider_usage',jsonb_build_object('input',362,'cached',0,'output',60),'provider_project','proj_ptHRhvxho6nDv6C2vEQmZ7YB','evidence_csv_sha256','437ae98500c0fcafe88d04971afef94874c90fc389445e014984ed720a2157ee','evidence_basis','Owner-confirmed controlled single request and provider usage export;not raw response recovery','application_outcome','failed','text_delivered',false,'customer_charge',0,'provider_cost_usd',.0000662,'provider_cost_myr',.0002753402978,'original_live_validation_trigger','not proven','sql_operator',session_user),1);
 -- Existing RPC never writes an assistant message for failed/empty text.
 perform public.furgo_ai_capture_response(q,'','{"input":362,"cached":0,"output":60}','failed');
 v:=public.furgo_ai_settle_execution(q);
 if not exists(select from furgo_ai.execution_entries where request_id=q and charged=0 and released=12.89409881 and actual_myr=.0002753402978 and outcome='failed')
 or not exists(select from furgo_ai.acceptance_permits where request_id=q and reserved_usd=.0008 and actual_usd=.0000662)
 or exists(select from furgo_ai.messages where request_id=q and role='assistant')
 then raise exception 'Unexpected reconciliation;rollback';end if;
end$$;
-- Existing audited cleanup now recovers the fully reconciled unused Pet funds;
-- Nutritionist recovery is already recorded and is not repeated.
select furgo_ai.close_wp097_test()as cleanup;
select jsonb_build_object(
 'execution',(select jsonb_build_object('state',state,'outcome',outcome,'usage',usage,'reserved',reserved,'charged',charged,'actual_myr',actual_myr)from furgo_ai.executions where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155'),
 'entry',(select jsonb_build_object('charged',charged,'released',released,'outcome',outcome,'actual_myr',actual_myr)from furgo_ai.execution_entries where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155'),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'scope',(select jsonb_build_object('enabled',enabled,'closed',closed)from furgo_ai.acceptance_test_scope),
 'coin',(select balance from public.furgo_coin_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'legacy_energy',(select energy_balance from public.pet_assistant_energy_accounts where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8')
)as reconciliation;
commit;
-- EXPECT:cleanup.pending_financial_reconciliation=false;execution settled/failed,
-- charged0,release12.89409881;provider MYR.0002753402978;both testwallets0 after
-- audited unused recovery;scopeclosed/admissionfalse;round2/.0008 untouched;
-- Coin1/legacyEnergy100 untouched. No output text/delivery record invented.
-- This does NOT reopen acceptance or restore any test funding.
