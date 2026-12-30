-- OWNER-OPERATED ONLY. Target:Furgo Dev/oefhrnzwyocslrtpgnia.
-- Run the ENTIRE transaction;never selected fragments. Director UUID prefilled.
-- Current official rates/profile verified 2026-12-30T00:22:14Z. If execution is delayed or a source/profile changes,revalidate before running;never renew blindly.
-- Renews only existing2 certificate expiry/evidence,creates immutable audit and Director notice.
-- No rates/bounds/financial balances/acceptance counters/consent/rollout/activation changes.
-- Financial wallet/ledger/execution/Coin preservation assertions are retained IN FULL.
-- Stop on any exception and return the error;do not bypass guards or replay migrations.
begin;
set local statement_timeout='15s';
set local timezone='UTC';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $renew$
declare before_certs jsonb; immutable_certs jsonb; after_immutable jsonb; before_round jsonb;
 wallet_hash text; execution_hash text; entry_hash text; ledger_hash text; coin_hash text;
 verified_at timestamptz:=clock_timestamp(); renewed_until timestamptz; v bigint; n integer; notification_id uuid;
begin
 if auth.uid()is distinct from 'b8ef59f6-a404-4d5d-8538-b2591c295953'::uuid or furgo_ai.is_director()is not true
 then raise exception 'Registered owner Director required';end if;
 perform pg_advisory_xact_lock(hashtextextended('furgo_ai_qualified_text_certificate_renewal',0));
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.services order by service_id for share;
 perform 1 from furgo_ai.acceptance_certificates order by model for update;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=14 and authorized_usd=.02)
 or exists(select from furgo_ai.text_admission_control where production_enabled)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 where s.active_version=2 and c.pricing_version=1 and c.rollout='disabled')<>2
 or md5(pg_get_functiondef('furgo_ai.qualified_text_certificate(uuid,text)'::regprocedure))<>'5e732db898f68b74a5d851de60f2019d'
 then raise exception 'Approved disabled configuration or cost gate changed;STOP';end if;
 if(select count(*)from furgo_ai.mode_versions m join furgo_ai.services s on(s.service_id,s.active_version)=(m.service_id,m.config_version)where m.enabled)<>4
 or(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 join furgo_ai.mode_versions m on(m.service_id,m.config_version)=(s.service_id,s.active_version)
 join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(s.service_id,c.pricing_version,m.model_id,m.reasoning)
 where m.enabled and m.max_input=4000 and
 (m.mode='instant'and m.model_id='gpt-6-luna'and m.reasoning='none'and m.max_output=400 and p.input_usd=.1 and p.cached_usd=.01 and p.output_usd=.5
 or m.mode='think'and m.model_id='gpt-6.1-terra'and m.reasoning='low'and m.max_output=800 and p.input_usd=1 and p.cached_usd=.05 and p.output_usd=5))<>4
 then raise exception 'Model/reasoning/token/pricing profile changed;do not renew';end if;
 if(select count(*)from furgo_ai.acceptance_certificates)<>2
 or(select count(*)from furgo_ai.acceptance_certificates where provenance='real'and max_input=4000 and max_output=800
 and valid_until='2026-12-29T07:42:43.036868Z' and position('furgo-text-standard-no-cache-no-tools-v2'in evidence)>0 and
 (model='gpt-6-luna'and input_usd=.1 and cached_usd=.01 and output_usd=.5 and maximum_usd=.0008
 or model='gpt-6.1-terra'and input_usd=1 and cached_usd=.05 and output_usd=5 and maximum_usd=.008))<>2
 then raise exception 'Certificate baseline changed;STOP instead of blindly extending';end if;
 select jsonb_agg(to_jsonb(c)order by model),jsonb_agg(to_jsonb(c)-'evidence'-'valid_until'order by model)
 into before_certs,immutable_certs from furgo_ai.acceptance_certificates c;
 select to_jsonb(r)into before_round from furgo_ai.acceptance_round r where id;
 select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))into wallet_hash from furgo_ai.energy_wallets t;
 select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))into execution_hash from furgo_ai.executions t;
 select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))into entry_hash from furgo_ai.execution_entries t;
 select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))into ledger_hash from furgo_ai.financial_ledger t;
 select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))into coin_hash from public.furgo_coin_wallets t;
 renewed_until:=verified_at+interval '7 days';
 update furgo_ai.acceptance_certificates set valid_until=renewed_until,
 evidence=evidence||E'\nWP09.10 verified renewal '||verified_at::text||
 ': owner-approved seven-day window. Current official OpenAI model/pricing/caching documentation confirms unchanged Standard short-context rates and explicit mode without breakpoints (no cache writes);Global project/no regional premium;deployed approved bundles and immutable counted text profile unchanged. Reuse all four successful real service/mode cases. Luna none USD0.0008/Terra low USD0.008;4000 input/800 certificate output;actual Instant cap400. Only expiry/evidence renewed. Automatic renewal unsupported: no authoritative machine-verifier in existing maintenance;Director notified,manual revalidation required. Expiry stays fail-closed. No provider call,customer charge,acceptance/public activation or historical-cost reclassification.'
 where model in('gpt-6-luna','gpt-6.1-terra');
 get diagnostics n=row_count;if n<>2 then raise exception 'Expected exactly two certificates';end if;
 select jsonb_agg(to_jsonb(c)-'evidence'-'valid_until'order by model)into after_immutable from furgo_ai.acceptance_certificates c;
 if after_immutable is distinct from immutable_certs
 or (select to_jsonb(r)from furgo_ai.acceptance_round r where id)is distinct from before_round
 or (select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t)is distinct from wallet_hash
 or (select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.executions t)is distinct from execution_hash
 or (select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.execution_entries t)is distinct from entry_hash
 or (select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t)is distinct from ledger_hash
 or (select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from public.furgo_coin_wallets t)is distinct from coin_hash
 then raise exception 'Protected financial/certificate state changed;ROLLBACK';end if;
 select coalesce(max(version),0)+1 into v from furgo_ai.settings_audit where setting='qualified_text_cost_certificate_renewal';
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
 values(auth.uid(),'qualified_text_cost_certificate_renewal',before_certs,
 jsonb_build_object('certificates',(select jsonb_agg(to_jsonb(c)order by model)from furgo_ai.acceptance_certificates c),
 'official_docs_checked_at','2026-12-30T00:22:14Z','verified_at',verified_at,'valid_until',renewed_until,'validity_days',7,'profile','furgo-text-standard-no-cache-no-tools-v2','automatic_renewal',false,
 'verification_sources',jsonb_build_array('https://developers.openai.com/api/docs/models/gpt-6-luna','https://developers.openai.com/api/docs/models/gpt-6.1-terra','https://developers.openai.com/api/docs/pricing','https://developers.openai.com/api/docs/guides/prompt-caching'),
 'financial_snapshots_preserved',true,'acceptance_round_unchanged',true,'generation_enabled',false),v);
 insert into public.portal_notifications(recipient_user_id,event_type,title,message,entity_id)
 values(auth.uid(),'ai_automation','AI cost certificates: manual revalidation required',
 'Both text-model cost certificates are renewed until '||to_char(renewed_until at time zone 'UTC','YYYY-MM-DD HH24:MI:SS')||
 ' UTC. Automatic renewal is OFF: existing maintenance cannot authoritatively verify unchanged OpenAI rates and processing profiles. Revalidate before expiry. A change or unavailable verification must block renewal; expired certificates fail closed. Public AI remains disabled.',
 'ai-text-certificate-renewal-'||v::text) returning id into notification_id;
end $renew$;
commit;
select jsonb_build_object('certificates',(select jsonb_agg(jsonb_build_object('model',model,'valid_until',valid_until,'maximum_usd',maximum_usd,'max_input',max_input,'max_output',max_output,'valid_now',valid_until>clock_timestamp()))from furgo_ai.acceptance_certificates),
 'audit',(select jsonb_build_object('version',version,'verified_at',new_value->'verified_at','valid_until',new_value->'valid_until','days',new_value->'validity_days','financial_preserved',new_value->'financial_snapshots_preserved','automatic_renewal',new_value->'automatic_renewal')from furgo_ai.settings_audit where setting='qualified_text_cost_certificate_renewal'order by version desc limit 1),
 'director_notification_count',(select count(*)from public.portal_notifications where recipient_user_id='b8ef59f6-a404-4d5d-8538-b2591c295953'and entity_id like 'ai-text-certificate-renewal-%'),
 'round',(select to_jsonb(r)from furgo_ai.acceptance_round r),'production_disabled',not exists(select from furgo_ai.text_admission_control where production_enabled),
 'rollouts_disabled',(select count(*)=2 from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout='disabled'),
 'image_jobs_disabled',not exists(select from furgo_ai.automation_jobs where name in('retention','storage')and enabled))as certificate_renewal;
