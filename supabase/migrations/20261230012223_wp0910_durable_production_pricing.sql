-- WP09.10 Migration202. Durable production text pricing;bounded acceptance remains unchanged.
-- Owner-approved scope. Installation never enables production,rollouts,acceptance orimages.
begin;
set transaction isolation level repeatable read;
set local timezone='UTC';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$begin
 if furgo_ai.is_director()is not true then raise exception 'Registered owner Director required';end if;
 if exists(select from furgo_ai.text_admission_control where production_enabled)
 or exists(select from furgo_ai.acceptance_round where enabled)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout='disabled')<>2
 or md5(pg_get_functiondef('furgo_ai.qualified_text_certificate(uuid,text)'::regprocedure))<>'5e732db898f68b74a5d851de60f2019d'
 or md5(pg_get_functiondef('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)'::regprocedure))<>'91995279bcfb2c05f29bf20aab01a7a1'
 then raise exception 'Approved disabled201 prerequisites changed;STOP';end if;
 perform 1 from furgo_ai.services order by service_id for update;
end$$;
create temporary table wp202_preservation(snapshot jsonb)on commit drop;
insert into wp202_preservation select jsonb_build_object('certificates',(select coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text),'[]')from furgo_ai.acceptance_certificates t),'round',(select to_jsonb(t)from furgo_ai.acceptance_round t),'wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.execution_entries t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'configuration',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.services t));

create table furgo_ai.production_pricing_qualifications(
 service_id text not null,pricing_version bigint not null,model_id text not null,reasoning text not null,
 profile text not null check(profile='furgo-text-standard-no-cache-no-tools-v2'),
 evidence jsonb not null check(jsonb_typeof(evidence)='object'),qualified_by uuid not null,qualified_at timestamptz not null default clock_timestamp(),
 primary key(service_id,pricing_version,model_id,reasoning),
 foreign key(service_id,pricing_version,model_id,reasoning)references furgo_ai.pricing_models(service_id,version,model_id,reasoning)
);
create table furgo_ai.production_pricing_revocations(
 id bigint generated always as identity primary key,scope text not null check(scope in('pricing','profile')),
 service_id text,pricing_version bigint,model_id text not null references furgo_ai.models,reasoning text not null,
 profile text not null check(profile='furgo-text-standard-no-cache-no-tools-v2'),evidence jsonb not null check(jsonb_typeof(evidence)='object'),
 actor uuid not null,occurred_at timestamptz not null default clock_timestamp(),
 check((scope='pricing'and service_id is not null and pricing_version is not null)or(scope='profile'and service_id is null and pricing_version is null)),
 unique nulls not distinct(scope,service_id,pricing_version,model_id,reasoning,profile),
 foreign key(service_id,pricing_version,model_id,reasoning)references furgo_ai.production_pricing_qualifications(service_id,pricing_version,model_id,reasoning)
);
alter table furgo_ai.production_pricing_qualifications enable row level security;
alter table furgo_ai.production_pricing_revocations enable row level security;
create trigger immutable_production_pricing before update or delete on furgo_ai.production_pricing_qualifications for each row execute function furgo_ai.immutable_record();
create trigger immutable_pricing_revocation before update or delete on furgo_ai.production_pricing_revocations for each row execute function furgo_ai.immutable_record();
revoke all on furgo_ai.production_pricing_qualifications,furgo_ai.production_pricing_revocations from public,anon,authenticated,service_role;
revoke all on sequence furgo_ai.production_pricing_revocations_id_seq from public,anon,authenticated,service_role;

create function furgo_ai.require_official_pricing_evidence(e jsonb)returns void language plpgsql security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 if jsonb_typeof(e)is distinct from 'object'or not(e?&array['source_url','checked_on','note','confirmed'])
 or(select count(*)from jsonb_object_keys(e))<>4 or e->'confirmed'is distinct from 'true'::jsonb
 or jsonb_typeof(e->'source_url')is distinct from 'string'
 or(e->>'source_url')!~'^https://developers[.]openai[.]com/api/docs/(pricing|models/(gpt-6-luna|gpt-6[.]1-terra))/?$'
 or jsonb_typeof(e->'checked_on')is distinct from 'string'or(e->>'checked_on')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 or jsonb_typeof(e->'note')is distinct from 'string'or char_length(btrim(e->>'note'))not between 10 and 2000
 then raise exception 'Confirmed official pricing evidence required'using errcode='22023';end if;
 if(e->>'checked_on')::date<>furgo_ai.local_day(clock_timestamp())then raise exception 'Check official pricing today before applying this update'using errcode='22023';end if;
end$$;

-- Separate production authority. No read of acceptance certificates and no calendar expiry.
create function furgo_ai.qualified_production_text_pricing(p_request uuid,p_provenance text)
returns table(model text,input_usd numeric,cached_usd numeric,output_usd numeric,max_input integer,max_output integer,maximum_usd numeric,evidence text)
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;m furgo_ai.mode_versions%rowtype;q furgo_ai.production_pricing_qualifications%rowtype;snap jsonb;bound numeric;active_price bigint;begin
 select *into strict r from furgo_ai.requests where id=p_request;
 select *into strict m from furgo_ai.mode_versions where(service_id,config_version,mode)=(r.service_id,r.config_version,r.mode);
 if r.admission_channel is distinct from 'production'or p_provenance is distinct from 'real'or cardinality(r.image_binding)>0
 or m.model_id is distinct from(case r.mode when 'instant'then 'gpt-6-luna'else 'gpt-6.1-terra'end)
 or m.reasoning is distinct from(case r.mode when 'instant'then 'none'else 'low'end)
 or m.max_input<>4000 or m.max_output<>(case r.mode when 'instant'then 400 else 800 end)
 or m.min_output<>(case r.mode when 'instant'then 128 else 256 end)
 then raise exception 'Qualified Standard text production profile required'using errcode='42501';end if;
 select c.pricing_version into active_price from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where s.service_id=r.service_id for share of s;
 if active_price is distinct from r.pricing_version then raise exception 'Production pricing superseded;new paid dispatch denied;existing settlement remains locked'using errcode='42501';end if;
 perform pg_advisory_xact_lock_shared(hashtextextended('production_profile|'||m.model_id||'|'||m.reasoning,0));
 select *into q from furgo_ai.production_pricing_qualifications x
 where(x.service_id,x.pricing_version,x.model_id,x.reasoning)=(r.service_id,r.pricing_version,m.model_id,m.reasoning)for share;
 if q.model_id is null or exists(select from furgo_ai.production_pricing_revocations v where(v.model_id,v.reasoning,v.profile)=(q.model_id,q.reasoning,q.profile)
 and(v.scope='profile'or(v.service_id=r.service_id and v.pricing_version=r.pricing_version)))
 then raise exception 'Production pricing qualification unavailable or revoked'using errcode='42501';end if;
 snap:=public.furgo_ai_calculate_cost(p_request,m.max_input,0,m.max_output);
 bound:=(m.max_input*greatest((snap->>'input_usd')::numeric,(snap->>'cached_usd')::numeric)+m.max_output*(snap->>'output_usd')::numeric)/1000000;
 if bound is null or bound<=0 or bound::text in('NaN','Infinity','-Infinity')then raise exception 'Reliable production cost bound unavailable';end if;
 return query select m.model_id,(snap->>'input_usd')::numeric,(snap->>'cached_usd')::numeric,(snap->>'output_usd')::numeric,m.max_input,m.max_output,bound,
 jsonb_build_object('profile',q.profile,'pricing_version',q.pricing_version,'qualification',to_jsonb(q))::text;
end$$;
create or replace function public.furgo_ai_text_count_claim(p_user uuid,p_request uuid,p_mode text,p_identity text,p_provenance text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;begin
 -- Same global-round -> request order, but production never consumes that allowance.
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.admission_channel is distinct from 'production'then return furgo_ai.text_count_claim_acceptance(p_user,p_request,p_mode,p_identity,p_provenance);end if;
 if p_identity is null or p_identity!~'^[0-9a-f]{64}$'or p_mode is distinct from r.mode or p_provenance is distinct from 'real'
 or public.furgo_ai_execution_authorized(p_request)is not true then raise exception 'Request unavailable'using errcode='42501';end if;
 perform *from furgo_ai.qualified_production_text_pricing(p_request,p_provenance);
 perform 1 from public.pet_profiles where user_id=p_user order by id limit 1 for share;
 if not found then raise exception 'Add a pet profile'using errcode='42501';end if;
 select *into c from furgo_ai.text_count_attempts where request_id=p_request;
 if found then
 if row(c.identity,c.mode,c.provenance)is distinct from row(p_identity,p_mode,p_provenance)then raise exception 'Count identity conflict';end if;
 return jsonb_build_object('dispatch',false,'state',coalesce((select state from furgo_ai.executions where request_id=p_request),'recovery_pending'));end if;
 if exists(select from furgo_ai.executions where request_id=p_request)then return jsonb_build_object('dispatch',false,'state','execution_exists');end if;
 if(select count(*)from furgo_ai.text_count_attempts where user_id=p_user and service_id=r.service_id and claimed_at>clock_timestamp()-interval '1 minute')>=10
 or(select count(*)from furgo_ai.text_count_attempts where user_id=p_user and service_id=r.service_id and claimed_at>clock_timestamp()-interval '1 hour')>=100 then raise exception 'Rate limited';end if;
 insert into furgo_ai.text_count_attempts(request_id,user_id,service_id,mode,identity,provenance)values(p_request,p_user,r.service_id,r.mode,p_identity,p_provenance);
 return jsonb_build_object('dispatch',true,'cost_usd','0');end$$;


create or replace function public.furgo_ai_acceptance_reserve_counted(p_user uuid,p_request uuid,p_identity text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;cert record;g jsonb;available numeric;begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.admission_channel is distinct from 'production'then
 -- Protect legitimate carryover/rewards if acceptance is run after transition.
 perform 1 from furgo_ai.energy_wallets where user_id=p_user and service_id=r.service_id for update;
 available:=(furgo_ai.acceptance_funding_state(r.service_id)->>'balance')::numeric;
 g:=furgo_ai.reserve_counted_acceptance(p_user,p_request,p_identity);
 if(g->>'dispatch')::boolean and(select reserved from furgo_ai.executions where request_id=p_request)>available then raise exception 'Synthetic funding insufficient;legitimate balances protected';end if;
 return g;end if;
 if public.furgo_ai_execution_authorized(p_request)is not true then raise exception 'Request unavailable'using errcode='42501';end if;
 select *into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity or c.state<>'counted'or c.stop_requested_at is not null or c.expires_at<=clock_timestamp()then raise exception 'Qualified count unavailable';end if;
 if exists(select from furgo_ai.production_text_permits where request_id=p_request)then return jsonb_build_object('dispatch',false,'state','already_admitted');end if;
 select *into strict cert from furgo_ai.qualified_production_text_pricing(p_request,c.provenance);
 g:=public.furgo_ai_reserve_execution(p_user,p_request,c.input_tokens);
 if(g->>'dispatch')::boolean then
 insert into furgo_ai.production_text_permits(request_id,identity,reserved_usd,rates)values(p_request,p_identity,cert.maximum_usd,
 jsonb_build_object('input',cert.input_usd,'cached',cert.cached_usd,'output',cert.output_usd,'max_input',cert.max_input,'max_output',cert.max_output,'evidence',cert.evidence));end if;
 return g;end$$;


create or replace function public.furgo_ai_acceptance_claim_counted(p_user uuid,p_request uuid,p_identity text)returns boolean
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;cert record;p furgo_ai.production_text_permits%rowtype;begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.admission_channel is distinct from 'production'then return furgo_ai.claim_counted_acceptance(p_user,p_request,p_identity);end if;
 if public.furgo_ai_execution_authorized(p_request)is not true then return false;end if;
 select *into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity or c.state<>'counted'or c.stop_requested_at is not null or c.expires_at<=clock_timestamp()then return false;end if;
 select *into p from furgo_ai.production_text_permits where request_id=p_request for update;
 if not found or p.claimed or p.identity is distinct from p_identity or not exists(select from furgo_ai.executions where request_id=p_request and state='dispatched')then return false;end if;
 select *into strict cert from furgo_ai.qualified_production_text_pricing(p_request,c.provenance);
 if p.reserved_usd<cert.maximum_usd or p.rates is distinct from jsonb_build_object('input',cert.input_usd,'cached',cert.cached_usd,'output',cert.output_usd,'max_input',cert.max_input,'max_output',cert.max_output,'evidence',cert.evidence)then return false;end if;
 update furgo_ai.production_text_permits set claimed=true where request_id=p_request and not claimed;return found;
end$$;



alter function public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric)set schema furgo_ai;
alter function furgo_ai.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric)rename to publish_pricing_before202;
revoke all on function furgo_ai.publish_pricing_before202(text,jsonb,numeric,numeric,numeric)from public,anon,authenticated,service_role;
create function public.furgo_ai_publish_pricing(p_service text,p_models jsonb,p_multiplier numeric,p_energy_per_myr numeric default 10000,p_buffer numeric default 1.05)
returns bigint language plpgsql security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 raise exception 'Use Manage AI with confirmed official pricing evidence'using errcode='22023';end$$;
create or replace function public.furgo_ai_save_model_settings(p_service text,p_expected bigint,p_modes jsonb,p_prices jsonb,p_multiplier numeric)
returns bigint language plpgsql security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 raise exception 'Refresh Manage AI and provide confirmed official pricing evidence'using errcode='22023';end$$;
create or replace function public.furgo_ai_activate_pricing(p_service text,p_expected bigint,p_pricing bigint)
returns bigint language plpgsql security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 raise exception 'Use the evidence-backed Manage AI pricing save'using errcode='22023';end$$;
create function public.furgo_ai_save_model_settings(p_service text,p_expected bigint,p_modes jsonb,p_prices jsonb,p_multiplier numeric,p_evidence jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare old bigint; price bigint; v bigint; m jsonb; previous jsonb; rollout_value text;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 perform furgo_ai.require_official_pricing_evidence(p_evidence);
 select active_version into old from furgo_ai.services where service_id=p_service for update;
 if not found or old is distinct from p_expected then raise exception 'Configuration changed' using errcode='40001';end if;
 if jsonb_typeof(p_modes) is distinct from 'array' or jsonb_array_length(p_modes)<>2
 or (select count(distinct x->>'mode') from jsonb_array_elements(p_modes) x)<>2 then raise exception 'Exactly Instant and Think required' using errcode='22023';end if;
 for m in select value from jsonb_array_elements(p_modes) loop
 if (select count(*) from jsonb_object_keys(m))<>5 or not (m ?& array['mode','model_id','reasoning','display_name','enabled'])
 or m->>'mode' not in ('instant','think') or jsonb_typeof(m->'enabled') is distinct from 'boolean'
 or jsonb_typeof(m->'display_name') is distinct from 'string' or char_length(btrim(m->>'display_name')) not between 1 and 60
 or not exists(select from furgo_ai.models x where x.model_id=m->>'model_id' and m->>'reasoning'=any(x.reasoning_settings)) then raise exception 'Invalid capability' using errcode='22023';end if;
 -- The existing backend is deliberately pinned to these exact model/reasoning pairs.
 -- Mock validation can register and select disabled replacements, never open execution.
 if (m->>'enabled')::boolean and ((m->>'mode'='instant' and (m->>'model_id'<>'gpt-6-luna' or m->>'reasoning'<>'none'))
 or (m->>'mode'='think' and (m->>'model_id'<>'gpt-6.1-terra' or m->>'reasoning'<>'low'))) then raise exception 'Actual provider validation required; replacement must remain disabled' using errcode='42501';end if;
 if not exists(select from jsonb_array_elements(p_prices) p where p->>'model_id'=m->>'model_id' and p->>'reasoning'=m->>'reasoning') then raise exception 'Matching price required' using errcode='22023';end if;
 end loop;
 for m in select value from jsonb_array_elements(p_modes)loop
 perform pg_advisory_xact_lock_shared(hashtextextended('production_profile|'||(m->>'model_id')||'|'||(m->>'reasoning'),0));
 if(m->>'enabled')::boolean and exists(select from furgo_ai.production_pricing_revocations r where r.scope='profile'and(r.model_id,r.reasoning)=(m->>'model_id',m->>'reasoning'))
 then raise exception 'Provider profile revoked;qualified resolution required'using errcode='42501';end if;end loop;
 previous:=furgo_ai.configuration(p_service,old);
 price:=furgo_ai.publish_pricing_before202(p_service,p_prices,p_multiplier,10000,1.05);
 select rollout into rollout_value from furgo_ai.config_versions where service_id=p_service and version=old;
 v:=old+1;
 insert into furgo_ai.config_versions(service_id,version,rollout,pricing_version,created_by) values(p_service,v,rollout_value,price,auth.uid());
 for m in select value from jsonb_array_elements(p_modes) loop
 insert into furgo_ai.mode_versions(service_id,config_version,mode,model_id,reasoning,display_name,enabled,max_output,min_output)
 values(p_service,v,m->>'mode',m->>'model_id',m->>'reasoning',btrim(m->>'display_name'),(m->>'enabled')::boolean,
 case m->>'mode' when 'instant' then 400 else 800 end,case m->>'mode' when 'instant' then 128 else 256 end);
 end loop;
 update furgo_ai.services set active_version=v where service_id=p_service;
 insert into furgo_ai.config_audit(actor,service_id,action,previous_config,new_config,config_version)
 values(auth.uid(),p_service,'configure',previous,furgo_ai.configuration(p_service,v),v);
 insert into furgo_ai.production_pricing_qualifications(service_id,pricing_version,model_id,reasoning,profile,evidence,qualified_by)
 select p_service,price,p.model_id,p.reasoning,'furgo-text-standard-no-cache-no-tools-v2',p_evidence,auth.uid()
 from furgo_ai.pricing_models p where p.service_id=p_service and p.version=price
 and((p.model_id='gpt-6-luna'and p.reasoning='none')or(p.model_id='gpt-6.1-terra'and p.reasoning='low'));
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(auth.uid(),'production_text_pricing_qualified',p_service,null,jsonb_build_object('pricing_version',price,'configuration_version',v,'evidence',p_evidence,'expiry',null,'verification','Director attestation;not an automatic backend price verifier'),price);
 return v;
end $$;

create function public.furgo_ai_revoke_text_pricing(p_service text,p_expected bigint,p_mode text,p_scope text,p_evidence jsonb)
returns boolean language plpgsql security definer set search_path=''as $$
declare c furgo_ai.config_versions%rowtype;m furgo_ai.mode_versions%rowtype;n integer;begin
 perform furgo_ai.require_official_pricing_evidence(p_evidence);
 perform 1 from furgo_ai.services where service_id=p_service and active_version=p_expected for update;
 if not found then raise exception 'Configuration changed'using errcode='40001';end if;
 if p_mode is null or p_mode not in('instant','think')or p_scope is null or p_scope not in('pricing','profile')then raise exception 'Invalid revocation scope'using errcode='22023';end if;
 select *into strict c from furgo_ai.config_versions where(service_id,version)=(p_service,p_expected);
 select *into strict m from furgo_ai.mode_versions where(service_id,config_version,mode)=(p_service,p_expected,p_mode);
 perform pg_advisory_xact_lock(hashtextextended('production_profile|'||m.model_id||'|'||m.reasoning,0));
 if not exists(select from furgo_ai.production_pricing_qualifications q where(q.service_id,q.pricing_version,q.model_id,q.reasoning)=(p_service,c.pricing_version,m.model_id,m.reasoning))then raise exception 'No qualified pricing record';end if;
 insert into furgo_ai.production_pricing_revocations(scope,service_id,pricing_version,model_id,reasoning,profile,evidence,actor)
 values(p_scope,case when p_scope='pricing'then p_service end,case when p_scope='pricing'then c.pricing_version end,m.model_id,m.reasoning,'furgo-text-standard-no-cache-no-tools-v2',p_evidence,auth.uid())on conflict do nothing;
 get diagnostics n=row_count;
 if n>0 then insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(auth.uid(),'production_text_pricing_revoked',p_service,null,jsonb_build_object('scope',p_scope,'model',m.model_id,'reasoning',m.reasoning,'pricing_version',c.pricing_version,'evidence',p_evidence),c.pricing_version);end if;
 return n>0;
end$$;

alter function public.furgo_ai_settings_state()set schema furgo_ai;
alter function furgo_ai.furgo_ai_settings_state()rename to settings_state_before202;
revoke all on function furgo_ai.settings_state_before202()from public,anon,authenticated,service_role;
create function public.furgo_ai_settings_state()returns jsonb language plpgsql stable security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 return furgo_ai.settings_state_before202()||jsonb_build_object('pricing_lifecycle','production-durable-v1','production_pricing',
 (select coalesce(jsonb_agg(jsonb_build_object('service',s.service_id,'mode',m.mode,'pricing_version',c.pricing_version,'model',m.model_id,'reasoning',m.reasoning,
 'status',case when exists(select from furgo_ai.production_pricing_revocations r where r.scope='profile'and(r.model_id,r.reasoning)=(m.model_id,m.reasoning))then 'profile_revoked'
 when exists(select from furgo_ai.production_pricing_revocations r where(r.service_id,r.pricing_version,r.model_id,r.reasoning)=(s.service_id,c.pricing_version,m.model_id,m.reasoning))then 'pricing_revoked'
 when q.model_id is not null then 'qualified'else 'unqualified'end,'profile',q.profile,'evidence',q.evidence,'qualified_at',q.qualified_at,'expiry',null)order by s.service_id,m.mode),'[]')
 from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 join furgo_ai.mode_versions m on(m.service_id,m.config_version)=(s.service_id,s.active_version)
 left join furgo_ai.production_pricing_qualifications q on(q.service_id,q.pricing_version,q.model_id,q.reasoning)=(s.service_id,c.pricing_version,m.model_id,m.reasoning)));
end$$;
-- Seed only the already-qualified unchanged Stage1 prices/profile. No activation or price change.
do $$begin
 if(select count(*)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 join furgo_ai.mode_versions m on(m.service_id,m.config_version)=(s.service_id,s.active_version)
 join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(s.service_id,c.pricing_version,m.model_id,m.reasoning)
 join furgo_ai.acceptance_certificates a on a.model=m.model_id where m.max_input=4000 and m.max_output=case m.mode when 'instant'then 400 else 800 end and m.min_output=case m.mode when 'instant'then 128 else 256 end and a.provenance='real'and position('furgo-text-standard-no-cache-no-tools-v2'in a.evidence)>0
 and(a.input_usd,a.cached_usd,a.output_usd)=(p.input_usd,p.cached_usd,p.output_usd)
 and((m.mode='instant'and m.model_id='gpt-6-luna'and m.reasoning='none'and p.input_usd=.1 and p.cached_usd=.01 and p.output_usd=.5)
 or(m.mode='think'and m.model_id='gpt-6.1-terra'and m.reasoning='low'and p.input_usd=1 and p.cached_usd=.05 and p.output_usd=5)))<>4
 then raise exception 'Existing qualified Stage1 pricing/profile changed;STOP for review';end if;
end$$;
insert into furgo_ai.production_pricing_qualifications(service_id,pricing_version,model_id,reasoning,profile,evidence,qualified_by)
select s.service_id,c.pricing_version,m.model_id,m.reasoning,'furgo-text-standard-no-cache-no-tools-v2',
 jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on','2026-12-30','note','Owner-approved existing four real text cases and unchanged official Stage1 prices/profile;initial durable qualification;not automatic verification','confirmed',true,'accepted_evidence',a.evidence),auth.uid()
from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
join furgo_ai.mode_versions m on(m.service_id,m.config_version)=(s.service_id,s.active_version)
join furgo_ai.acceptance_certificates a on a.model=m.model_id;
insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)
values(auth.uid(),'production_text_pricing_lifecycle_installation',null,jsonb_build_object('qualification_rows',4,'calendar_expiry',false,'acceptance_certificates_changed',false,'production_enabled',false),1);

revoke all on function furgo_ai.require_official_pricing_evidence(jsonb),furgo_ai.qualified_production_text_pricing(uuid,text)from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb),public.furgo_ai_revoke_text_pricing(text,bigint,text,text,jsonb),public.furgo_ai_settings_state()from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb),public.furgo_ai_revoke_text_pricing(text,bigint,text,text,jsonb),public.furgo_ai_settings_state()to authenticated;
-- Retain legacy privileges but the legacy bodies reject evidence-less writes.
revoke all on function public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric),public.furgo_ai_activate_pricing(text,bigint,bigint),public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric),public.furgo_ai_activate_pricing(text,bigint,bigint),public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)to authenticated;

do $$begin
 if(select snapshot from wp202_preservation)is distinct from jsonb_build_object('certificates',(select coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text),'[]')from furgo_ai.acceptance_certificates t),'round',(select to_jsonb(t)from furgo_ai.acceptance_round t),'wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.execution_entries t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'configuration',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.services t))
 or exists(select from furgo_ai.text_admission_control where production_enabled)
 or exists(select from furgo_ai.acceptance_round where enabled)
 then raise exception 'Migration202 changed protected financial,acceptance,pricing or activation state;ROLLBACK';end if;
end$$;
do $$begin if exists(with expected(signature,fingerprint)as(values('furgo_ai.publish_pricing_before202(text,jsonb,numeric,numeric,numeric)','b26b6a0fdf5a49cd1e8849f649acdc4e'),('furgo_ai.qualified_production_text_pricing(uuid,text)','6c8e9fec644b0bd50384dc1b42ef7c9c'),('furgo_ai.require_official_pricing_evidence(jsonb)','59cca25d6bde677045f479517a5b6d75'),('furgo_ai.settings_state_before202()','0d6af5f4904ce2c42ae10e8e0de2b8e8'),('public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)','8d9e564638e4a131e6fa9063b5c5b562'),('public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','fea5ffaa15ccaf27b3195bcba75c7efa'),('public.furgo_ai_activate_pricing(text,bigint,bigint)','fa2daa07c0da2c16e7c96da8a9c1b76f'),('public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric)','948342e36f3ac59b94443759ef786242'),('public.furgo_ai_revoke_text_pricing(text,bigint,text,text,jsonb)','004123188376be282a10eddb67fcc2ef'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)','f37c2c987813ec1060c1942a89cd0d5b'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','7c6b1af537a191f5dd55403d358a3f84'),('public.furgo_ai_settings_state()','a0f73347341c12d67a02d9031704ae15'),('public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','f7692ad11b5269827ac059d0c62bfc7a')),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual from expected)
select from contracts where actual is distinct from fingerprint)then raise exception 'Migration202 contract postflight differs;ROLLBACK';end if;end$$;
with expected(signature,fingerprint)as(values('furgo_ai.publish_pricing_before202(text,jsonb,numeric,numeric,numeric)','b26b6a0fdf5a49cd1e8849f649acdc4e'),('furgo_ai.qualified_production_text_pricing(uuid,text)','6c8e9fec644b0bd50384dc1b42ef7c9c'),('furgo_ai.require_official_pricing_evidence(jsonb)','59cca25d6bde677045f479517a5b6d75'),('furgo_ai.settings_state_before202()','0d6af5f4904ce2c42ae10e8e0de2b8e8'),('public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)','8d9e564638e4a131e6fa9063b5c5b562'),('public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','fea5ffaa15ccaf27b3195bcba75c7efa'),('public.furgo_ai_activate_pricing(text,bigint,bigint)','fa2daa07c0da2c16e7c96da8a9c1b76f'),('public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric)','948342e36f3ac59b94443759ef786242'),('public.furgo_ai_revoke_text_pricing(text,bigint,text,text,jsonb)','004123188376be282a10eddb67fcc2ef'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric)','f37c2c987813ec1060c1942a89cd0d5b'),('public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','7c6b1af537a191f5dd55403d358a3f84'),('public.furgo_ai_settings_state()','a0f73347341c12d67a02d9031704ae15'),('public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','f7692ad11b5269827ac059d0c62bfc7a')),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual from expected)
select jsonb_build_object(
 'all_contracts_match',(select bool_and(actual is not distinct from fingerprint)from contracts),
 'new_tables_rls',(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.production_pricing_qualifications'::regclass,'furgo_ai.production_pricing_revocations'::regclass)),
 'role_boundaries_match',has_function_privilege('authenticated','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('anon','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('service_role','public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric,jsonb)','EXECUTE')
 and not has_function_privilege('authenticated','furgo_ai.qualified_production_text_pricing(uuid,text)','EXECUTE')
 and not has_table_privilege('authenticated','furgo_ai.production_pricing_qualifications','INSERT,UPDATE,DELETE'),
 'qualification_count',(select count(*)from furgo_ai.production_pricing_qualifications),
 'revocation_count',(select count(*)from furgo_ai.production_pricing_revocations),
 'production_has_calendar_expiry',false,
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control where id),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'acceptance_certificates',(select jsonb_agg(jsonb_build_object('model',model,'valid_until',valid_until,'maximum_usd',maximum_usd)order by model)from furgo_ai.acceptance_certificates),
 'public_rollouts_disabled',(select count(*)=2 from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout='disabled'),
 'images_disabled',not furgo_ai.image_accounting_eligible('gpt-6-luna')and(select limit_bytes=0 from furgo_ai.image_capacity where singleton),
 'execution_secret','unchanged;must remain false;not read or altered here',
 'expected_owner_round_14_usd_002',(select requests=14 and authorized_usd=.02 and not enabled from furgo_ai.acceptance_round where id),
 'hosted_financial_preservation','migration transaction aborts on any protected snapshot change')as pricing_lifecycle_installation;
commit;
