-- OWNER-MANUAL, NON-ACTIVATING INITIAL FX/PRICING CONFIGURATION.
-- Target only Furgo Dev: oefhrnzwyocslrtpgnia.
-- Replace v_director=NULL with YOUR actual registered Furgo Director UUID.
-- No passwords, tokens or API keys. This is NOT a migration or test fixture.
-- Does NOT publish consent, fund wallets, change cohort, install certificates,
-- enable admission/execution/rollouts/images/automation, or reset counters.
begin;
do $$
declare
 v_director uuid := NULL; -- Required owner input; no fabricated audit actor.
 v_rate numeric := 4.159219;
 v_observed timestamptz := '2026-12-28 00:02:31+00';
 v_next_update timestamptz := to_timestamp(1798503021);
 v_fx bigint; v_service text; v_old bigint; v_pricing bigint; v_rollout text;
begin
 if v_director is null then raise exception 'Enter your actual Furgo Director UUID before running';end if;
 if not exists(select from public.portal_access where user_id=v_director and level='director')
 or furgo_registration.access_allowed(v_director) is not true then raise exception 'Registered Director required';end if;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version where c.rollout<>'disabled')
 then raise exception 'Stop: acceptance and both rollouts must remain disabled';end if;
 if v_observed>clock_timestamp() or clock_timestamp()>=v_next_update then
  raise exception 'Approved FX quote requires fresh owner review;do not substitute a rate';end if;
 perform 1 from furgo_ai.fx_state where singleton for update;
 if exists(select from furgo_ai.fx_state where singleton and active_version is not null) then raise exception 'FX is already initialized;stop rather than overwrite';end if;
 if (select count(*) from furgo_ai.pricing_models where version=1 and service_id in('pet_assistant','nutritionist'))<>4
 or exists(select from furgo_ai.pricing_models where version=1 and service_id in('pet_assistant','nutritionist') and not(
 (model_id='gpt-6-luna' and reasoning='none' and input_usd=0.10 and cached_usd=0.01 and output_usd=0.50)
 or(model_id='gpt-6.1-terra' and reasoning='low' and input_usd=1 and cached_usd=0.05 and output_usd=5)))
 or(select count(*)from furgo_ai.pricing_parameters where version=1 and service_id in('pet_assistant','nutritionist') and energy_per_myr=10000 and reservation_buffer=1.05 and energy_per_coin=100
 and multiplier=case service_id when 'pet_assistant' then 1.25 else 1.50 end)<>2
 then raise exception 'Approved pricing contract mismatch;stop without changing prices';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 -- Existing trusted provider-ingestion RPC preserves the approved observation
 -- timestamp;the human manual-override RPC would replace it with now().
 v_fx:=public.furgo_ai_record_fx(v_rate,v_observed,NULL);
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(v_director,'wp097_initial_fx_provider_evidence',NULL,jsonb_build_object(
  'fx_version',v_fx,'provider','ExchangeRate-API Open Access',
  'endpoint','https://open.er-api.com/v6/latest/USD','approved_usd_myr','4.159219',
  'provider_observed_at',v_observed,'provider_next_update_at',v_next_update,
  'fx_source_enum','automatic','sql_operator',session_user,
  'provider_payload_sha256','11099ae541e98d5a2c4a2eda7a1eee6ca970b940ef18cdad9352269a300a1cc7'),v_fx);
 foreach v_service in array array['pet_assistant','nutritionist'] loop
  select s.active_version,c.pricing_version,c.rollout into v_old,v_pricing,v_rollout
   from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version
   where s.service_id=v_service for update of s;
  if v_old<>1 or v_pricing is not null or v_rollout<>'disabled' then raise exception 'Service configuration changed;stop rather than overwrite';end if;
  perform public.furgo_ai_activate_pricing(v_service,v_old,1);
 end loop;
end$$;
-- One read-only result in the same transaction. Expect source automatic,
-- observed_at=approved provider timestamp,USD/MYR=4.159219000000;
-- both services version2/pricing1/rolloutdisabled;rounddisabled,countersunchanged.
select jsonb_build_object(
 'fx',(select jsonb_build_object('version',f.version,'usd_myr',f.usd_myr,'source',f.source,'observed_at',f.observed_at)from furgo_ai.fx_state s join furgo_ai.fx_rates f on f.version=s.active_version where s.singleton),
 'services',(select jsonb_agg(jsonb_build_object('service',s.service_id,'active_version',s.active_version,'pricing_version',c.pricing_version,'rollout',c.rollout)order by s.service_id)from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a where id),
 'legacy_cutover_active',(select active from furgo_ai.cutover_state where singleton),
 'test_energy_wallets',(select coalesce(jsonb_agg(jsonb_build_object('service',service_id,'balance',balance)),'[]'::jsonb)from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid)
)as initial_configuration_verification;
commit;
