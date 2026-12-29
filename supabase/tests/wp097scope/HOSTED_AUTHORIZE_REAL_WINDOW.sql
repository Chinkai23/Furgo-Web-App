-- OWNER-MANUAL ONLY:Furgo Dev/oefhrnzwyocslrtpgnia.
-- Run only when the assistant is ready to begin the already-approved four cases.
-- Execution secret stays FALSE until this transaction is verified.
-- Not a migration:no counters/balances/prices/roles/consent/rollouts changed.
begin;
do $$
declare v_director uuid:=NULL; -- Privately substitute YOUR actual registered Director UUID.
 u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
 p uuid:='7c496927-3618-499d-8bc3-36523a23766d';
 a furgo_ai.acceptance_round%rowtype;v_until timestamptz:=clock_timestamp()+interval '30 minutes';
 v_evidence text:='WP09.7 documented pre-dispatch bound,not a prior live PASS. Approved project proj_ptHRhvxho6nDv6C2vEQmZ7YB Global/Standard. Exact deployed v4 profile furgo-text-standard-no-cache-v1:service_tier=default;prompt_cache_options explicit/30m;no breakpoints/tools/images/background/regional routing;storefalse. Each request MUST first obtain official input_tokens count1..4000 bound to immutable input. Output caps400 Instant/800 Think include reasoning;certificate max_output800 preserves existing conservative SQL contract. https://developers.openai.com/api/docs/models/gpt-6-luna https://developers.openai.com/api/docs/models/gpt-6.1-terra https://developers.openai.com/api/docs/guides/prompt-caching https://developers.openai.com/api/docs/guides/token-counting . Account/model/count endpoint access and actual zero-cache/profile/usage remain live tests;failclosed and retain uncertain exposure. No model/rate substitutions.';
begin
 if v_director is null then raise exception 'Enter your actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 if furgo_ai.is_director() is not true then raise exception 'Registered Director required';end if;
 select * into strict a from furgo_ai.acceptance_round where id for update;
 if a.enabled or a.requests<>0 or a.authorized_usd<>0 then raise exception 'Stop:expected original disabled zero round;never reset or recycle';end if;
 perform 1 from furgo_ai.acceptance_test_scope where id for share;
 if not exists(select from furgo_ai.acceptance_test_scope where id and enabled and not closed and user_id=u and pet_id=p and consent_version='wp097-synthetic-v1')
 or furgo_registration.access_allowed(u)is not true or not furgo_ai.pet_owned(u,p)
 or furgo_ai.consent_allowed(u,'pet_assistant')is not true or furgo_ai.consent_allowed(u,'nutritionist')is not true
 then raise exception 'Approved single-account/pet/current explicit consent required';end if;
 if exists(select from furgo_ai.acceptance_certificates)or exists(select from furgo_ai.acceptance_permits)or exists(select from furgo_ai.text_count_attempts)
 then raise exception 'Stop:unexpected prior attempt/certificate/permit;do not overwrite';end if;
 if(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 where s.service_id in('pet_assistant','nutritionist')and s.active_version=2 and c.pricing_version=1 and c.rollout='disabled')<>2
 or(select count(*)from furgo_ai.pricing_models where version=1 and service_id in('pet_assistant','nutritionist')and(
 model_id='gpt-6-luna'and reasoning='none'and input_usd=.10 and cached_usd=.01 and output_usd=.50
 or model_id='gpt-6.1-terra'and reasoning='low'and input_usd=1 and cached_usd=.05 and output_usd=5))<>4
 or not exists(select from furgo_ai.fx_state st join furgo_ai.fx_rates f on f.version=st.active_version where st.singleton and f.version=1 and f.usd_myr=4.159219 and f.observed_at='2026-12-28 00:02:31+00')
 then raise exception 'Approved locked configuration/pricing/FX mismatch';end if;
 if(select count(*)from furgo_ai.energy_wallets where user_id=u and balance=case service_id when 'pet_assistant'then 469.47184463 when 'nutritionist'then 563.36621355 end)<>2
 then raise exception 'Approved test Energy mismatch';end if;
 if exists(select from furgo_ai.cutover_state where active)or furgo_ai.image_accounting_eligible(null::text)
 or exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.consent_required where version is not null)
 or(select count(*)from public.portal_access t where furgo_registration.access_allowed(t.user_id))<>3
 or(select md5(coalesce(jsonb_agg(to_jsonb(t)order by t.user_id),'[]'::jsonb)::text)from public.portal_access t)<>'99b101ad972271dc5458b108292ce42c'
 then raise exception 'Preservation/control/cohort mismatch';end if;
 -- Documented no-cache cost bound4000 input/800 output:
 -- Luna=.0008USD;Terra=.008USD. Actual Instant output capped400 by v4.
 -- Counting always0USD and consumes its own durable slot before any provider call.
 insert into furgo_ai.acceptance_certificates(model,provenance,evidence,valid_until,max_input,max_output,input_usd,cached_usd,output_usd,maximum_usd)
 values('gpt-6-luna','real',v_evidence,v_until,4000,800,.10,.01,.50,.0008),
 ('gpt-6.1-terra','real',v_evidence,v_until,4000,800,1,.05,5,.008);
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(v_director,'wp097_bounded_real_text_window',to_jsonb(a),jsonb_build_object('user',u,'pet',p,'expires_at',v_until,'certificate_usd',jsonb_build_object('gpt-6-luna',.0008,'gpt-6.1-terra',.008),'maximum_aggregate_usd',.50,'maximum_total_attempts',100,'planned_cases',4,'planned_attempts',8,'planned_exposure_usd',.0176,'basis',v_evidence,'sql_operator',session_user),1);
 update furgo_ai.acceptance_round set enabled=true where id;
end$$;
select jsonb_build_object(
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'certificates',(select jsonb_agg(jsonb_build_object('model',model,'provenance',provenance,'valid_until',valid_until,'maximum_usd',maximum_usd,'max_input',max_input,'max_output',max_output))from furgo_ai.acceptance_certificates),
 'single_account_scope',(select jsonb_build_object('user',user_id,'pet',pet_id,'enabled',enabled,'closed',closed)from furgo_ai.acceptance_test_scope),
 'public_rollouts_disabled',not exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled'),
 'legacy_cutover_disabled',(select not active from furgo_ai.cutover_state where singleton)
)as acceptance_window;
commit;
-- EXPECT:enabledtrue/requests0/USD0;two real-destination certificates valid30min
-- at .0008/.008;exact one selected account/pet;public rollouts/cutover disabled.
-- This is NOT evidence of actual model/profile success. Never manually grant
-- consent,reset counters,refund/release uncertain holds or relax role boundaries.
