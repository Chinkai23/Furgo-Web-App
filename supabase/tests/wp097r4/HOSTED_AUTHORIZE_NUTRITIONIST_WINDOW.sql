-- ONE OWNER ACTION: complete Nutritionist acceptance setup in Furgo Dev.
-- Project: oefhrnzwyocslrtpgnia. No provider call or execution activation.
-- Running this transaction explicitly approves this exact fresh provider quote:
-- USD/MYR4.16761,observed2026-12-29T00:02:31Z,nextupdate2026-12-30T00:07:41Z.
-- Restores ONLY audited recovered synthetic pools;legitimate carryover100 remains separate.
-- Both services share unchanged lifetimeUSD.50/100attempts;NutritionistInstant/Think testing only.
-- Keep FURGO_AI_EXECUTION_ENABLED=false;do not send chat messages until result review.
begin;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$
declare
 sid uuid:='e1824e6b-7fef-44aa-9a9a-74b4cc434219';u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
 pet uuid:='7c496927-3618-499d-8bc3-36523a23766d';
 v_config bigint:=2;v_previous_fx bigint:=1;
 v_cohort text:='99b101ad972271dc5458b108292ce42c';
 v_rate numeric:=4.16761;v_observed timestamptz:='2026-12-29 00:02:31+00';
 v_next timestamptz:='2026-12-30 00:07:41+00';v_fx bigint;
 s furgo_ai.acceptance_sessions%rowtype;old_certs jsonb;until_time timestamptz;
 n integer;result jsonb;
begin
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and requests=4 and authorized_usd=.0016)
 then raise exception 'Lifetime allowance changed;stop,never reset';end if;
 if not exists(select from furgo_ai.energy_transition_audit where id and total_energy=200 and transferred_accounts=2)
 or not exists(select from furgo_ai.cutover_state where singleton and active)
 or(select count(*)from furgo_ai.legacy_energy_carryover)<>2
 or(select sum(amount)from furgo_ai.legacy_energy_carryover)<>200
 then raise exception 'Verified preserving transition required';end if;
 if not exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and user_id=u and state='unknown'and reserved=13.05240908 and charged=0 and usage is null and actual_myr is null)
 then raise exception 'Protected Pet hold changed;stop';end if;
 if exists(select from furgo_ai.text_admission_control where production_enabled)
 or furgo_ai.image_accounting_eligible(null::text)or exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.consent_required where version is not null)
 or(select md5(coalesce(jsonb_agg(to_jsonb(t)order by t.user_id),'[]'::jsonb)::text)from public.portal_access t)<>v_cohort
 then raise exception 'Private/public/image/automation/cohort protections changed';end if;
 if v_observed>clock_timestamp()or clock_timestamp()>=v_next then raise exception 'Fresh FX quote expired;owner review required';end if;
 if(select count(*)from furgo_ai.services x join furgo_ai.config_versions c on(c.service_id,c.version)=(x.service_id,x.active_version)where x.service_id in('pet_assistant','nutritionist')and x.active_version=v_config and c.pricing_version=1 and c.rollout='disabled')<>2
 or(select count(*)from furgo_ai.pricing_parameters where version=1 and energy_per_myr=10000 and energy_per_coin=100 and reservation_buffer=1.05 and multiplier=case service_id when 'pet_assistant'then 1.25 when 'nutritionist'then 1.50 end)<>2
 or(select count(*)from furgo_ai.pricing_models where version=1 and service_id in('pet_assistant','nutritionist')and(model_id='gpt-6-luna'and reasoning='none'and input_usd=.10 and cached_usd=.01 and output_usd=.50 or model_id='gpt-6.1-terra'and reasoning='low'and input_usd=1 and cached_usd=.05 and output_usd=5))<>4
 then raise exception 'Approved locked pricing/configuration changed';end if;
 if(select count(*)from furgo_ai.acceptance_certificates)<>2
 or(select count(*)from furgo_ai.acceptance_certificates where provenance='real'and max_input=4000 and max_output=800 and(model='gpt-6-luna'and input_usd=.1 and cached_usd=.01 and output_usd=.5 and maximum_usd=.0008 or model='gpt-6.1-terra'and input_usd=1 and cached_usd=.05 and output_usd=5 and maximum_usd=.008))<>2
 then raise exception 'Existing exact cost certificates differ';end if;

 select *into s from furgo_ai.acceptance_sessions where id=sid for update;
 if found then
 if s.closed_at is not null or s.expires_at<=clock_timestamp()+interval '10 minutes'
 then raise exception 'Prepared session closed/expired/too short;never reopen or extend';end if;
 if not exists(select from furgo_ai.settings_audit where setting='wp098_nutritionist_window'and new_value->>'session'=sid::text)
 or not exists(select from furgo_ai.fx_state st join furgo_ai.fx_rates f on f.version=st.active_version where st.singleton and f.usd_myr=v_rate and f.observed_at=v_observed)
 or exists(select from furgo_ai.acceptance_certificates where valid_until<=clock_timestamp()+interval '5 minutes'or valid_until>s.expires_at)
 or not exists(select from furgo_ai.acceptance_round where enabled)
 then raise exception 'Prepared window changed;stop without extending or resetting';end if;
 return;
 end if;
 if exists(select from furgo_ai.acceptance_round where enabled)
 or not exists(select from furgo_ai.fx_state st join furgo_ai.fx_rates f on f.version=st.active_version where st.singleton and f.version=v_previous_fx and f.usd_myr=4.159219 and f.observed_at='2026-12-28 00:02:31+00')
 then raise exception 'Expected disabled round/previousFX changed;review before update';end if;
 if not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'and balance=100)
 or not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='nutritionist'and balance=0)
 or(furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric<>456.41943555
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric<>563.36621355
 then raise exception 'Reviewed legitimate/synthetic funding state changed';end if;
 -- Existing versioned provider-ingestion mechanism preserves the exact observation time.
 -- Old requests/executions retain their immutableFX1 snapshots.
 v_fx:=public.furgo_ai_record_fx(v_rate,v_observed,null);
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(auth.uid(),'wp098_owner_approved_fx_refresh',jsonb_build_object('version',v_previous_fx,'usd_myr',4.159219),
 jsonb_build_object('fx_version',v_fx,'provider','ExchangeRate-API Open Access','endpoint','https://open.er-api.com/v6/latest/USD','usd_myr',v_rate::text,'observed_at',v_observed,'next_update_at',v_next,'payload_sha256','637f0c11ea5d0b51de44a63af3efc56fac4f317ec3669971022fe8aeb5560b02','owner_approved_by_manual_execution',true,'sql_operator',session_user),v_fx);
 result:=furgo_ai.start_acceptance_session(sid,45);
 if(result->>'active')::boolean is not true then raise exception 'New admitting session not active';end if;
 select *into strict s from furgo_ai.acceptance_sessions where id=sid;
 if furgo_ai.consent_allowed(u,'nutritionist')is not true or furgo_ai.consent_allowed(u,'pet_assistant')is not true
 or not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='nutritionist'and balance=563.36621355)
 or not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'and balance=556.41943555)
 or furgo_ai.legitimate_wallet_energy(u,'pet_assistant')<>100
 then raise exception 'Existing explicit consent or partitioned funding verification failed';end if;
 select jsonb_agg(to_jsonb(c))into old_certs from furgo_ai.acceptance_certificates c;
 until_time:=least(clock_timestamp()+interval '30 minutes',s.expires_at,v_next);
 update furgo_ai.acceptance_certificates set valid_until=until_time,
 evidence=evidence||' WP09.8 post-transition owner-assisted Nutritionist qualification only:accepted v11 furgo-text-standard-no-cache-v1,Global/Standard=APIdefault,explicit30m/no breakpoints,no tools/images,official exactcount boundtoimmutablepayload. Input<=4000;Instant output<=400/Think<=800;conservative certificate800output,boundsUSD.0008/.008. This authorizes boundedqualification,not verified successful live all-cost reconciliation. Unknown/nonzero metadata remains failclosed with sanitized v2 shape diagnostics.';
 get diagnostics n=row_count;if n<>2 then raise exception 'Exact certificate refresh mismatch';end if;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(auth.uid(),'wp098_nutritionist_window',old_certs,jsonb_build_object('session',sid,'user',u,'pet',pet,'service','nutritionist','modes',jsonb_build_array('instant','think'),'valid_until',until_time,'fx_version',v_fx,'retained_attempts',4,'retained_authorized_usd',.0016,'maximum_lifetime_attempts',100,'maximum_lifetime_usd',.50,'production_enabled',false,'execution','mustremainfalse','sql_operator',session_user),1);
 update furgo_ai.acceptance_round set enabled=true where id;
end$$;
select jsonb_build_object(
 'session',(select jsonb_build_object('id',id,'user',user_id,'pet',pet_id,'closed',closed_at is not null,'expires_at',expires_at)from furgo_ai.acceptance_sessions where id='e1824e6b-7fef-44aa-9a9a-74b4cc434219'),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'fx',(select jsonb_build_object('version',f.version,'usd_myr',f.usd_myr,'source',f.source,'observed_at',f.observed_at)from furgo_ai.fx_state st join furgo_ai.fx_rates f on f.version=st.active_version where st.singleton),
 'certificates',(select jsonb_agg(jsonb_build_object('model',model,'maximum_usd',maximum_usd,'valid_until',valid_until))from furgo_ai.acceptance_certificates),
 'nutritionist_energy',(select balance from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id='nutritionist'),
 'pet_assistant_available',(select balance from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and service_id='pet_assistant'),
 'pet_assistant_legitimate_carryover',furgo_ai.legitimate_wallet_energy('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','pet_assistant'),
 'pet_assistant_held',(select reserved from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'),
 'remaining_attempts',(select 100-requests from furgo_ai.acceptance_round),
 'remaining_authorized_usd',(select .50-authorized_usd from furgo_ai.acceptance_round),
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'execution','Keep false;wait for review;do not send chat messages yet'
)as nutritionist_window;
commit;
