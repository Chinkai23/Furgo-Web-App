-- OWNER-APPROVED: execute the complete preserving transition transaction.
-- Target, balances and reservations are revalidated before any transfer.
-- Target: Furgo Dev / oefhrnzwyocslrtpgnia. Execution secret must remain false.
-- Stop on any error; never reset counters, release holds, or bypass a failed guard.
begin;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$
declare t text;before_hashes jsonb:='{}';after_hash text;result jsonb;begin
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 if md5(pg_get_functiondef('furgo_ai.activate_legacy_cutover(text,integer,bigint)'::regprocedure))<>'88624b32ce5b8d18fed6a90362c41964' then raise exception 'Approved transition contract changed;stop';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=4 and authorized_usd=.0016)
 or not exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and charged=0 and usage is null and actual_myr is null)
 then raise exception 'Approved allowance or protected hold changed;stop';end if;
 if exists(select from furgo_ai.text_admission_control where production_enabled)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or furgo_ai.image_accounting_eligible(null::text)
 or exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')
 then raise exception 'Closed sessions and disabled production/image/automation controls required';end if;
 -- Hash only relevant pre-existing records; no secret values or customer content returned.
 foreach t in array array['public.furgo_coin_wallets','public.pet_assistant_energy_accounts','public.pet_assistant_energy_ledger','public.pet_assistant_energy_reservations','furgo_ai.executions','furgo_ai.execution_entries','furgo_ai.acceptance_round','furgo_ai.acceptance_session_energy_events','furgo_ai.consent_events','public.portal_access']loop
 execute format('select md5(coalesce(jsonb_agg(to_jsonb(x)order by to_jsonb(x)::text),''[]''::jsonb)::text)from %s x',t)into after_hash;
 before_hashes:=before_hashes||jsonb_build_object(t,after_hash);end loop;
 -- Revalidates 11 enrolled legacy accounts,2 positive accounts each100,total200,
 --5 ledger rows,no old reservations,no new available balances/financial activity,
 --closed sessions,disabled controls,consistent non-reset lifetime accounting and protected financial evidence.
 -- Acquires global-round/control,legacy-table and wallet locks before transfer.
 result:=furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1',11,5);
 foreach t in array array['public.furgo_coin_wallets','public.pet_assistant_energy_accounts','public.pet_assistant_energy_ledger','public.pet_assistant_energy_reservations','furgo_ai.executions','furgo_ai.execution_entries','furgo_ai.acceptance_round','furgo_ai.acceptance_session_energy_events','furgo_ai.consent_events','public.portal_access']loop
 execute format('select md5(coalesce(jsonb_agg(to_jsonb(x)order by to_jsonb(x)::text),''[]''::jsonb)::text)from %s x',t)into after_hash;
 if after_hash is distinct from before_hashes->>t then raise exception 'Protected records changed: %;rollback',t;end if;end loop;
 if(select count(*)from furgo_ai.legacy_energy_carryover)<>2 or(select sum(amount)from furgo_ai.legacy_energy_carryover)<>200
 or not exists(select from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id='pet_assistant'and balance=100)
 or(furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric<>456.41943555
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric<>563.36621355
 then raise exception 'Transfer conservation mismatch;rollback';end if;
 perform set_config('furgo.wp098_transition_result',result::text,true);
end$$;
select jsonb_build_object('project','Furgo Dev / oefhrnzwyocslrtpgnia',
 'transfer',current_setting('furgo.wp098_transition_result')::jsonb,
 'legacy_energy_retained_frozen',(select sum(energy_balance)from public.pet_assistant_energy_accounts),
 'carryover_total',(select sum(amount)from furgo_ai.legacy_energy_carryover),
 'carryover_accounts',(select count(*)from furgo_ai.legacy_energy_carryover),
 'protected_hold',(select jsonb_build_object('state',state,'reserved',reserved,'charged',charged,'usage',usage,'actual_myr',actual_myr)from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'all_protected_snapshots_match',true,
 'execution','Must remain false;not read from secrets in SQL')as transition_verification;
commit;
