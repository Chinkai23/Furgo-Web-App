-- OWNER-MANUAL ONLY:Furgo Dev/oefhrnzwyocslrtpgnia.
-- AFTER migration199 and HOSTED_RECONCILE_FAILED_DELIVERY.sql.
-- Restores only recovery-linked original test funds;no duplicate allocation.
-- Keep executionsecretFALSE;enable ONLY the private bounded acceptance round.
begin;
do $$declare v_director uuid:=NULL;old_certificates jsonb;until_time timestamptz;n integer;begin
 if v_director is null then raise exception 'Enter actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=2 and authorized_usd=.0008)then raise exception 'Round changed;never reset';end if;
 if(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where s.service_id in('pet_assistant','nutritionist')and s.active_version=2 and c.pricing_version=1 and c.rollout='disabled')<>2
 or(select count(*)from furgo_ai.pricing_parameters where version=1 and energy_per_myr=10000 and energy_per_coin=100 and reservation_buffer=1.05 and multiplier=case service_id when 'pet_assistant'then 1.25 when 'nutritionist'then 1.50 end)<>2
 or(select count(*)from furgo_ai.pricing_models where version=1 and service_id in('pet_assistant','nutritionist')and(model_id='gpt-6-luna'and reasoning='none'and input_usd=.10 and cached_usd=.01 and output_usd=.50 or model_id='gpt-6.1-terra'and reasoning='low'and input_usd=1 and cached_usd=.05 and output_usd=5))<>4
 then raise exception 'Approved configuration/pricing changed';end if;
 if not exists(select from furgo_ai.fx_state s join furgo_ai.fx_rates f on f.version=s.active_version where s.singleton and f.version=1 and f.usd_myr=4.159219 and f.observed_at='2026-12-28 00:02:31+00')
 or clock_timestamp()>='2026-12-29 00:10:21+00'::timestamptz then raise exception 'Approved FX quote requires owner review;never substitute';end if;
 if(select md5(coalesce(jsonb_agg(to_jsonb(t)order by t.user_id),'[]'::jsonb)::text)from public.portal_access t)<>'99b101ad972271dc5458b108292ce42c'
 or exists(select from furgo_ai.consent_required where version is not null)then raise exception 'Original cohort/public consent changed';end if;
 perform furgo_ai.setup_wp097r2_continuation();
 if furgo_ai.consent_allowed('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','pet_assistant')is not true
 or furgo_ai.consent_allowed('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','nutritionist')is not true
 then raise exception 'Current explicit customer consent required;never grant through SQL';end if;
 if(select count(*)from furgo_ai.acceptance_certificates)<>2
 or(select count(*)from furgo_ai.acceptance_certificates where provenance='real'and max_input=4000 and max_output=800 and(model='gpt-6-luna'and input_usd=.1 and cached_usd=.01 and output_usd=.5 and maximum_usd=.0008 or model='gpt-6.1-terra'and input_usd=1 and cached_usd=.05 and output_usd=5 and maximum_usd=.008))<>2
 then raise exception 'Existing exact provider cost certificates differ';end if;
 select jsonb_agg(to_jsonb(c))into old_certificates from furgo_ai.acceptance_certificates c;
 select least(clock_timestamp()+interval '30 minutes',expires_at)into until_time from furgo_ai.acceptance_continuation where enabled and not closed;
 if until_time<=clock_timestamp()+interval '5 minutes'then raise exception 'Continuation window too short';end if;
 update furgo_ai.acceptance_certificates set valid_until=until_time,evidence=evidence||' WP09.7R2 v8:documented zero tool metadata accepted;unknown/nonzero counters fail;sanitized diagnostics. Standard=APIdefault unchanged;explicit30m/no breakpoints;official exactcount before generation;Global/no tools orimages. Prior Luna362/60/cache0;Terra access still controlledqualification.';
 get diagnostics n=row_count;if n<>2 then raise exception 'Certificate refresh mismatch';end if;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(v_director,'wp097r2_certificate_window',old_certificates,jsonb_build_object('valid_until',until_time,'luna_maximum_usd',.0008,'terra_maximum_usd',.008,'retained_attempts',2,'retained_authorized_usd',.0008,'original_permit_unchanged',true,'sql_operator',session_user),1);
 update furgo_ai.acceptance_round set enabled=true where id;
end$$;
select jsonb_build_object('scope',(select jsonb_build_object('enabled',enabled,'closed',closed,'expires_at',expires_at,'user',user_id,'pet',pet_id)from furgo_ai.acceptance_continuation),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'certificates',(select jsonb_agg(jsonb_build_object('model',model,'valid_until',valid_until,'maximum_usd',maximum_usd))from furgo_ai.acceptance_certificates),
 'original_scope_closed',(select closed and not enabled from furgo_ai.acceptance_test_scope))as continuation_window;
commit;
-- EXPECT:roundtrue/2/USD.0008;newscopeactive45min;funds469.47184463/563.36621355
-- linked to original recovery;certs.0008/.008 valid30min;oldscopeclosed;
-- publicrollout/images/automationoff. Keep executionfalseuntilassistantresumes.
