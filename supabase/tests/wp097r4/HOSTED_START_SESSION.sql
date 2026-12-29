-- ONE OWNER ACTION: Furgo Dev / oefhrnzwyocslrtpgnia.
-- Restores audited recovered synthetic funds; keeps execution false.
-- Same nonce is idempotent; closed/expired sessions are never reopened.
rollback;
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $window$
declare
 sid constant uuid:='b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1';
 u constant uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
 old_certs jsonb; until_time timestamptz; result jsonb;
begin
 if furgo_ai.is_director()is not true then raise exception 'Director required';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 if not exists(select from furgo_ai.acceptance_round where id and requests=6 and authorized_usd=.0024)
 then raise exception 'Lifetime state changed;STOP,never reset';end if;
 if exists(select from furgo_ai.settings_audit where setting='wp098_v19_four_case_window'and new_value->>'session'=sid::text)then
  if not exists(select from furgo_ai.acceptance_sessions where id=sid and closed_at is null and expires_at>clock_timestamp()+interval '5 minutes')
   or not exists(select from furgo_ai.acceptance_round where id and enabled)
   or(select count(*)from furgo_ai.acceptance_certificates where valid_until>clock_timestamp()+interval '5 minutes'and position('furgo-text-standard-no-cache-no-tools-v2'in evidence)>0)<>2
  then raise exception 'Prior window expired/changed;never reopen or extend';end if;
  return;
 end if;
 if exists(select from furgo_ai.acceptance_sessions where id=sid)
 or exists(select from furgo_ai.acceptance_round where enabled)
 then raise exception 'Expected disabled new session;STOP';end if;
 if(select count(*)from furgo_ai.executions where request_id in('efa082d6-6597-48cb-bf0a-808c705fa251','e0c8f730-70c9-4939-8a29-e0ec2da489e3')and user_id=u and state='settled'and outcome='failed'and charged=0 and usage is null and actual_myr is null)<>2
 or exists(select from furgo_ai.executions where user_id=u and state in('dispatched','captured','unknown'))
 then raise exception 'Failed-test customer recovery must be complete';end if;
 if not exists(select from furgo_ai.fx_state st join furgo_ai.fx_rates f on f.version=st.active_version where st.singleton and f.version=2 and f.usd_myr=4.16761 and f.observed_at='2026-12-29T00:02:31Z'and clock_timestamp()<f.observed_at+interval '24 hours')
 then raise exception 'Approved FX unavailable/stale;STOP';end if;
 if(select count(*)from furgo_ai.acceptance_certificates)<>2
 or(select count(*)from furgo_ai.acceptance_certificates where provenance='real'and max_input=4000 and max_output=800 and(model='gpt-6-luna'and input_usd=.1 and cached_usd=.01 and output_usd=.5 and maximum_usd=.0008 or model='gpt-6.1-terra'and input_usd=1 and cached_usd=.05 and output_usd=5 and maximum_usd=.008))<>2
 then raise exception 'Existing approved certificate bounds changed';end if;
 result:=furgo_ai.start_acceptance_session(sid,45);
 if(result->>'active')::boolean is not true then raise exception 'Session is not active';end if;
 if not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'and balance=569.47184463)
 or not exists(select from furgo_ai.energy_wallets where user_id=u and service_id='nutritionist'and balance=663.36621355)
 or furgo_ai.legitimate_wallet_energy(u,'pet_assistant')<>100
 or furgo_ai.legitimate_wallet_energy(u,'nutritionist')<>100
 then raise exception 'Audited synthetic restoration/legitimate balance mismatch';end if;
 select jsonb_agg(to_jsonb(c))into old_certs from furgo_ai.acceptance_certificates c;
 select least(clock_timestamp()+interval '30 minutes',expires_at)into until_time from furgo_ai.acceptance_sessions where id=sid;
 update furgo_ai.acceptance_certificates set valid_until=until_time,evidence=
 'WP09.8 owner-authorized four-case bounded real qualification. Exact deployed v19 furgo-text-standard-no-cache-no-tools-v2. Global/Standard service_tier default;explicit30m,no breakpoints;tools empty and tool_choice none in identical counted/generation payloads;no images/background/premium processing. Exact official input_tokens1..4000 before generation;output400Instant/800Think includes reasoning. Conservative certificate max_output800;Luna USD.0008/Terra USD.008. Approved input/cached/output USD per million .10/.01/.50 and1/.05/5 unchanged. Only message/reasoning output;response must confirm tools empty/tool_choice none;present tool/cache counters must be valid zero;unprovable profile/usage fails closed. New-profile live echo/account support remains qualification,not a previous PASS. Historical missing costs remain NULL/pending;not reclassified by this certificate. Every free counting and generation attempt consumes shared lifetime100;USD.50 exposure never recycled.';
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(auth.uid(),'wp098_v19_four_case_window',old_certs,jsonb_build_object('session',sid,'user',u,'pet','7c496927-3618-499d-8bc3-36523a23766d','profile','furgo-text-standard-no-cache-no-tools-v2','services',jsonb_build_array('pet_assistant','nutritionist'),'modes',jsonb_build_array('instant','think'),'valid_until',until_time,'retained_attempts',6,'retained_authorized_usd',.0024,'execution','must remain false until reviewed','sql_operator',session_user),1);
 update furgo_ai.acceptance_round set enabled=true where id;
end $window$;
select jsonb_build_object(
 'session',(select jsonb_build_object('id',id,'user',user_id,'pet',pet_id,'closed',closed_at is not null,'expires_at',expires_at)from furgo_ai.acceptance_sessions where id='b0b51fe4-bcc8-415f-afbc-ce9bb502a5d1'),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'certificates',(select jsonb_agg(jsonb_build_object('model',model,'maximum_usd',maximum_usd,'valid_until',valid_until))from furgo_ai.acceptance_certificates),
 'wallets',(select jsonb_agg(jsonb_build_object('service',service_id,'balance',balance))from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),
 'remaining_attempts',94,'remaining_authorized_usd',.4976,
 'execution','Keep false;do not send chat messages until review'
)as four_case_window;
commit;
