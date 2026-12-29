-- ONE OWNER ACTION: Furgo Dev / oefhrnzwyocslrtpgnia.
-- READ ONLY. No cutover, balance changes, reservation release or activation.
begin transaction read only;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$begin if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;end$$;
with legacy as(
 select count(*)accounts,count(*)filter(where energy_balance>0)positive_accounts,coalesce(sum(energy_balance),0)available_energy,min(energy_balance)minimum_balance,max(energy_balance)maximum_balance
 from public.pet_assistant_energy_accounts
),reservations as(
 select count(*)rows,count(*)filter(where status='pending')pending_count,
 coalesce(sum(reserved_energy)filter(where status='pending'),0)pending_energy,
 count(*)filter(where status='pending'and expires_at<=clock_timestamp())expired_pending_count,
 count(*)filter(where status='settled')settled_count,count(*)filter(where status='released')released_count
 from public.pet_assistant_energy_reservations
),new_wallets as(
 select service_id,count(*)wallets,count(*)filter(where balance<>0)nonzero_wallets,coalesce(sum(balance),0)available_energy
 from furgo_ai.energy_wallets group by service_id
),new_holds as(
 select service_id,state,count(*)executions,coalesce(sum(reserved),0)reserved_energy
 from furgo_ai.executions where state not in('settled','released')group by service_id,state
),test_wallets as(
 select service_id,balance from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'
),test_pools as(
 select s.service_id,
 coalesce((select sum(amount)from furgo_ai.acceptance_test_energy_events where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id=s.service_id and kind='synthetic_allocation'),0)original_synthetic_allocation,
 coalesce((select sum(amount)from furgo_ai.acceptance_test_energy_events where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id=s.service_id and kind='unused_recovery'),0)
 +coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.continuation_energy_events where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id=s.service_id),0)
 +coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.acceptance_session_energy_events where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id=s.service_id),0)recovered_synthetic_pool
 from furgo_ai.services s
)
select jsonb_build_object(
 'project','Furgo Dev / oefhrnzwyocslrtpgnia',
 'director','b8ef59f6-a404-4d5d-8538-b2591c295953',
 'read_only',current_setting('transaction_read_only'),
 'observed_at',clock_timestamp(),
 'cutover_state',(select to_jsonb(c)from furgo_ai.cutover_state c),
 'cutover_function_md5',md5(pg_get_functiondef('furgo_ai.activate_legacy_cutover(text)'::regprocedure)),
 'cutover_matches_reviewed_reset_contract',md5(pg_get_functiondef('furgo_ai.activate_legacy_cutover(text)'::regprocedure))='b553292066a4c87570d0440f5d8c793a',
 'legacy_accounts',(select to_jsonb(x)from legacy x),
 'legacy_reservations',(select to_jsonb(x)from reservations x),
 'legacy_ledger_rows',(select count(*)from public.pet_assistant_energy_ledger),
 'legacy_snapshot_rows',jsonb_build_object('accounts',(select count(*)from furgo_ai.legacy_reset_accounts),'reservations',(select count(*)from furgo_ai.legacy_reset_reservations)),
 'legacy_customer_access',jsonb_build_object('legacy_wallet_users_with_current_enrollment',(select count(*)from public.pet_assistant_energy_accounts a where furgo_registration.access_allowed(a.user_id)is true)),
 'new_wallets',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb)from new_wallets x),
 'new_unresolved_executions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb)from new_holds x),
 'new_financial_ledger',jsonb_build_object('rows',(select count(*)from furgo_ai.financial_ledger),'energy_amount_total',(select coalesce(sum(energy_amount),0)from furgo_ai.financial_ledger)),
 'existing_reset_guard_blocked',exists(select from furgo_ai.energy_wallets where balance<>0)or exists(select from furgo_ai.financial_ledger),
 'destructive_reset_impact_if_executed',jsonb_build_object('available_legacy_energy_zeroed',(select available_energy from legacy),'pending_legacy_reservations_released',(select pending_count from reservations),'legacy_energy_transferred_to_new_wallets',0),
 'approved_test_account',jsonb_build_object(
 'owned_approved_pet',exists(select from public.pet_profiles where id='7c496927-3618-499d-8bc3-36523a23766d'and user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'legacy_available_energy',(select energy_balance from public.pet_assistant_energy_accounts where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'new_wallets',(select jsonb_agg(to_jsonb(x))from test_wallets x),
 'synthetic_pools',(select jsonb_agg(to_jsonb(x))from test_pools x),
 'protected_execution',(select jsonb_build_object('state',state,'reserved',reserved,'charged',charged,'usage_present',usage is not null,'actual_myr',actual_myr)from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'),
 'nutritionist_conversation',(select jsonb_build_object('exists',true,'confirmed_approved_pet',confirmed_pet_id='7c496927-3618-499d-8bc3-36523a23766d')from furgo_ai.conversations where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id='nutritionist'and canonical)),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'remaining_attempts',(select 100-requests from furgo_ai.acceptance_round),
 'remaining_authorized_usd',(select .50-authorized_usd from furgo_ai.acceptance_round),
 'open_sessions',(select count(*)from furgo_ai.acceptance_sessions where closed_at is null),
 'current_fx',(select jsonb_build_object('version',f.version,'rate',f.usd_myr,'observed_at',f.observed_at)from furgo_ai.fx_state s join furgo_ai.fx_rates f on f.version=s.active_version where s.singleton),
 'public_consent_published',exists(select from furgo_ai.consent_required where version is not null),
 'public_rollouts_disabled',not exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled'),
 'images_disabled',not furgo_ai.image_accounting_eligible(null::text)and not exists(select from furgo_ai.image_capacity where limit_bytes<>0),
 'automation_disabled',not exists(select from furgo_ai.automation_jobs where enabled),
 'cutover_executed',false,
 'balances_or_reservations_changed',false
)as energy_transition_preflight;
rollback;
