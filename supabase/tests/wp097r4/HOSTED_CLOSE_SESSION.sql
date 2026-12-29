-- ONE OWNER ACTION: final audited cleanup in Furgo Dev/oefhrnzwyocslrtpgnia.
-- Execution has been verified false. No provider requests or new funding.
rollback;
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $preflight$
begin
 if furgo_ai.is_director()is not true then raise exception 'Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and requests=14 and authorized_usd=.02)
 or exists(select from furgo_ai.executions where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and state not in('settled','released'))
 then raise exception 'Reviewed counters/settlements changed;STOP';end if;
end $preflight$;
select furgo_ai.close_acceptance_session('b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1','owner')as cleanup;
do $verify$
begin
 if not exists(select from furgo_ai.acceptance_sessions where id='b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1'and closed_at is not null)
 or not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=14 and authorized_usd=.02)
 or(select count(*)from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id in('pet_assistant','nutritionist')and balance=100)<>2
 or(furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric<>426.51941406
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric<>506.87217619
 or(furgo_ai.acceptance_funding_state('pet_assistant')->>'held')::numeric<>0
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'held')::numeric<>0
 or(select balance from public.furgo_coin_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8')<>1
 or exists(select from furgo_ai.text_admission_control where production_enabled)
 then raise exception 'Unexpected cleanup result;ROLLBACK';end if;
end $verify$;
select jsonb_build_object(
 'session','b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1',
 'closed',exists(select from furgo_ai.acceptance_sessions where id='b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1'and closed_at is not null),
 'admission_enabled',(select enabled from furgo_ai.acceptance_round where id),
 'pending_financial_holds',exists(select from furgo_ai.executions where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and state not in('settled','released')),
 'historical_provider_costs_pending',(select count(*)from furgo_ai.executions where request_id in('efa082d6-6597-48cb-bf0a-808c705fa251','e0c8f730-70c9-4939-8a29-e0ec2da489e3')and actual_myr is null),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'pet_funding',furgo_ai.acceptance_funding_state('pet_assistant'),
 'nutritionist_funding',furgo_ai.acceptance_funding_state('nutritionist'),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'remaining_attempts',86,'remaining_authorized_usd',.48,
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'public_rollouts_disabled',(select bool_and(c.rollout='disabled')from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)),
 'images_disabled',not furgo_ai.image_accounting_eligible(null::text)and not exists(select from furgo_ai.image_capacity where limit_bytes<>0),
 'automation_disabled',not exists(select from furgo_ai.automation_jobs where enabled),
 'cohort_fingerprint',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by t.user_id),'[]'::jsonb)::text)from public.portal_access t),
 'execution','false;verified separately,not read or changed by SQL'
)as final_cleanup_verification;
commit;
