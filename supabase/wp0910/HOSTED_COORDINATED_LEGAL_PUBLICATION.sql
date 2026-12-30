-- PREPARED ONLY: NOT AUTHORIZED TO EXECUTE by release-preparation approval.
-- Target Furgo Dev / oefhrnzwyocslrtpgnia. No migration or AI activation.
-- Execute ONLY after separate owner approval AND verified actual frontend publication on 2026-12-30 MYT.
-- If publication slips to another date,STOP and obtain a revised date;never backdate.
-- Frontend must serve the approved V1.1 metadata/modules/cache before this transaction.
-- This SQL cannot verify the website or execution secret. It never grants customer consent.
begin;
set local statement_timeout='15s';
set local timezone='Asia/Kuala_Lumpur';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $publish$
declare r_before jsonb;r_after jsonb;events_before text;documents_before text;financial_before text;financial_after text;draft_row record;legal_before jsonb;
begin
 if auth.uid()is distinct from 'b8ef59f6-a404-4d5d-8538-b2591c295953'::uuid or furgo_ai.is_director()is not true then raise exception 'Registered owner Director required;STOP';end if;
 if furgo_ai.local_day(clock_timestamp())<>date '2026-12-30'then raise exception 'Approved actual publication date has passed/not arrived;STOP;no backdating';end if;
 perform pg_advisory_xact_lock(hashtextextended('wp0910_public_ai_legal',0));
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.text_admission_control where id for update;
 perform 1 from furgo_ai.consent_required order by service_id for update;
 select to_jsonb(s)into strict r_before from furgo_registration.settings s where singleton for update;
 if exists(select from furgo_ai.text_admission_control where production_enabled)
 or not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=14 and authorized_usd=.02)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout='disabled')<>2
 or (select count(*)from furgo_ai.consent_required where version is null)<>2
 or exists(select from furgo_ai.consent_documents where version='ai-text-v1')
 or r_before->>'terms_version'<>'1.0'or r_before->>'privacy_policy_version'<>'1.0'
 or r_before->>'policy_version'<>'1.0'or r_before->'required_terms_version'is distinct from 'null'::jsonb
 or md5(pg_get_functiondef('public.furgo_ai_apply_privacy(uuid,text)'::regprocedure))<>'10932e5ee725d705dcbc77c08446657c'
 then raise exception 'Approved stopped/unpublished baseline differs;STOP';end if;
 select md5(coalesce(jsonb_agg(to_jsonb(e)order by id)::text,'[]'))into events_before from furgo_ai.consent_events e;
 select md5(coalesce(jsonb_agg(to_jsonb(d)order by service_id,version)::text,'[]'))into documents_before from furgo_ai.consent_documents d;
 select md5(jsonb_build_object('wallets',(select jsonb_agg(to_jsonb(w)order by user_id,service_id)from furgo_ai.energy_wallets w),'ledger',(select jsonb_agg(to_jsonb(l)order by to_jsonb(l)::text)from furgo_ai.financial_ledger l),'executions',(select jsonb_agg(to_jsonb(e)order by request_id)from furgo_ai.executions e),'coins',(select jsonb_agg(to_jsonb(c)order by user_id)from public.furgo_coin_wallets c),'round',(select to_jsonb(a)from furgo_ai.acceptance_round a))::text)into financial_before;
 legal_before:=jsonb_build_object('terms_version',r_before->'terms_version','privacy_policy_version',r_before->'privacy_policy_version','policy_version',r_before->'policy_version','required_terms_version',r_before->'required_terms_version');
 for draft_row in select *from(values('94084c26-6ff3-4c0d-b89d-92e4deeb2138'::uuid,'pet_assistant'::text),('10d5141c-609c-4d3f-b604-18c1a18f2d4a'::uuid,'nutritionist'::text))v(id,service)loop
 if not exists(select from furgo_ai.privacy_drafts p where p.id=draft_row.id and p.service_id=draft_row.service and p.version='ai-text-v1'and p.kind='major'and md5(p.disclosure)='9402f78d76215e06469b93bbf926fb7e'and exists(select from furgo_ai.legal_approvals a where(a.service_id,a.version,a.disclosure,a.kind)=(p.service_id,p.version,p.disclosure,p.kind)))then raise exception 'Approved bilingual legal draft differs;STOP';end if;
 perform public.furgo_ai_apply_privacy(draft_row.id,null);
 end loop;
 -- Registration metadata is synchronized last. Existing customer access requirement is not advanced.
 update furgo_registration.settings set policy_version='1.1',terms_version='1.1',privacy_policy_version='1.1',policy_published=true,
 terms_url='https://furgo.app/#terms?version=1.1',privacy_url='https://furgo.app/#privacy?version=1.1',
 terms_effective_date=date '2026-12-30',terms_updated_date=date '2026-12-30',privacy_effective_date=date '2026-12-30',privacy_updated_date=date '2026-12-30'
 where singleton;
 select to_jsonb(s)into strict r_after from furgo_registration.settings s where singleton;
 if r_after-array['policy_version','terms_version','privacy_policy_version','policy_published','terms_url','privacy_url','terms_effective_date','terms_updated_date','privacy_effective_date','privacy_updated_date']
 is distinct from r_before-array['policy_version','terms_version','privacy_policy_version','policy_published','terms_url','privacy_url','terms_effective_date','terms_updated_date','privacy_effective_date','privacy_updated_date']
 or(select count(*)from furgo_ai.consent_required where version='ai-text-v1')<>2
 or(select count(*)from furgo_ai.consent_documents where version='ai-text-v1'and md5(disclosure)='9402f78d76215e06469b93bbf926fb7e')<>2
 or(select md5(coalesce(jsonb_agg(to_jsonb(e)order by id)::text,'[]'))from furgo_ai.consent_events e)is distinct from events_before
 or(select md5(coalesce(jsonb_agg(to_jsonb(d)order by service_id,version)::text,'[]'))from furgo_ai.consent_documents d where version<>'ai-text-v1')is distinct from documents_before
 then raise exception 'Legal/registration/history preservation failed;ROLLBACK';end if;
 select md5(jsonb_build_object('wallets',(select jsonb_agg(to_jsonb(w)order by user_id,service_id)from furgo_ai.energy_wallets w),'ledger',(select jsonb_agg(to_jsonb(l)order by to_jsonb(l)::text)from furgo_ai.financial_ledger l),'executions',(select jsonb_agg(to_jsonb(e)order by request_id)from furgo_ai.executions e),'coins',(select jsonb_agg(to_jsonb(c)order by user_id)from public.furgo_coin_wallets c),'round',(select to_jsonb(a)from furgo_ai.acceptance_round a))::text)into financial_after;
 if financial_after is distinct from financial_before then raise exception 'Financial state changed;ROLLBACK';end if;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'coordinated_frontend_legal_publication',legal_before,jsonb_build_object('terms_version','1.1','privacy_policy_version','1.1','ai_consent_version','ai-text-v1','effective_date','2026-12-30','required_terms_version',r_after->'required_terms_version','customer_consent_granted',false,'production_enabled',false),1);
end
$publish$;
select jsonb_build_object('privacy_version',(select privacy_policy_version from furgo_registration.settings where singleton),'terms_version',(select terms_version from furgo_registration.settings where singleton),'effective_date','2026-12-30','published_ai_documents',(select count(*)from furgo_ai.consent_documents where version='ai-text-v1'),'required_ai_versions',(select jsonb_agg(jsonb_build_object('service',service_id,'version',version))from furgo_ai.consent_required),'production_enabled',(select production_enabled from furgo_ai.text_admission_control where id),'acceptance_enabled',(select enabled from furgo_ai.acceptance_round where id),'customer_consent_not_granted_by_this_transaction',true)as coordinated_legal_publication;
commit;
