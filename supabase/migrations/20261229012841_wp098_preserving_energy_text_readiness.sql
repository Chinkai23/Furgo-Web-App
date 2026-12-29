-- WP09.8 Migration201. INERT: no hosted transfer, consent, funding or activation.
-- Owner: b8ef59f6-a404-4d5d-8538-b2591c295953. Existing200 migrations unchanged.
begin;
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$begin
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required';end if;
 if md5(pg_get_functiondef('furgo_ai.activate_legacy_cutover(text)'::regprocedure))<>'b553292066a4c87570d0440f5d8c793a'
 or not exists(select from furgo_ai.acceptance_round where not enabled and requests=4 and authorized_usd=.0016)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or exists(select from furgo_ai.cutover_state where active)
 or not exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and charged=0 and usage is null and actual_myr is null)
 then raise exception 'Approved inert installation baseline changed;stop for review';end if;
end$$;
create table furgo_ai.text_admission_control(id boolean primary key default true check(id), production_enabled boolean not null default false);
insert into furgo_ai.text_admission_control default values;
create table furgo_ai.legacy_energy_carryover (
 user_id uuid primary key references auth.users(id), amount numeric(38,8) not null check(amount>0),
 legacy_snapshot jsonb not null, before_balance numeric(38,8) not null check(before_balance>=0),
 after_balance numeric(38,8) not null, actor uuid not null, occurred_at timestamptz not null default clock_timestamp(),
 check(after_balance=before_balance+amount)
);
create table furgo_ai.energy_transition_audit (
 id boolean primary key check(id), account_count integer not null, transferred_accounts integer not null,
 total_energy numeric(38,8) not null check(total_energy=200), legacy_ledger_rows bigint not null,
 actor uuid not null, sql_operator text not null, occurred_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.requests add column admission_channel text not null default 'acceptance' check(admission_channel in('acceptance','production'));
create function furgo_ai.bind_text_channel()returns trigger language plpgsql security definer set search_path=''as $$begin
 if tg_op='INSERT'then
 new.admission_channel:=case when(select production_enabled from furgo_ai.text_admission_control where id)then 'production'else 'acceptance'end;
 elsif new.admission_channel is distinct from old.admission_channel then raise exception 'Immutable admission channel'using errcode='42501';end if;
 return new;end$$;
create trigger bind_text_channel before insert or update on furgo_ai.requests for each row execute function furgo_ai.bind_text_channel();
create table furgo_ai.production_text_permits (
 request_id uuid primary key references furgo_ai.executions(request_id), identity text not null check(identity~'^[0-9a-f]{64}$'),
 reserved_usd numeric not null check(reserved_usd>0), rates jsonb not null,
 claimed boolean not null default false, actual_usd numeric check(actual_usd>=0), created_at timestamptz not null default clock_timestamp()
);
create function furgo_ai.guard_production_permit()returns trigger language plpgsql set search_path=''as $$begin
 if tg_op='DELETE'then raise exception 'Production evidence retained';end if;
 if row(new.request_id,new.identity,new.reserved_usd,new.rates,new.created_at)is distinct from row(old.request_id,old.identity,old.reserved_usd,old.rates,old.created_at)
 or(old.claimed and not new.claimed)or(old.actual_usd is not null and new.actual_usd is distinct from old.actual_usd)
 then raise exception 'Immutable production permit';end if;return new;end$$;
create trigger production_permit_immutable before update or delete on furgo_ai.production_text_permits for each row execute function furgo_ai.guard_production_permit();
create trigger legacy_carryover_immutable before update or delete on furgo_ai.legacy_energy_carryover for each row execute function furgo_ai.immutable_record();
create trigger energy_transition_immutable before update or delete on furgo_ai.energy_transition_audit for each row execute function furgo_ai.immutable_record();

-- Keep accepted session authorization intact; remove its permanent monopoly on normal customers.
alter function furgo_ai.allowed(uuid,text)rename to allowed_acceptance_sessions;
create function furgo_ai.allowed(p_user uuid,p_service text)returns boolean language sql stable security definer set search_path=''as $$
 select case when(select production_enabled from furgo_ai.text_admission_control where id)then furgo_ai.allowed_before_wp097_scope(p_user,p_service)
 else furgo_ai.allowed_acceptance_sessions(p_user,p_service)end;
$$;
alter function furgo_ai.consent_allowed(uuid,text)rename to consent_allowed_acceptance_sessions;
create function furgo_ai.consent_allowed(p_user uuid,p_service text)returns boolean language sql stable security definer set search_path=''as $$
 select case when(select production_enabled from furgo_ai.text_admission_control where id)then furgo_ai.consent_allowed_before_wp097_scope(p_user,p_service)
 else furgo_ai.consent_allowed_acceptance_sessions(p_user,p_service)end;
$$;
alter function public.furgo_ai_execution_authorized(uuid)set schema furgo_ai;
alter function furgo_ai.furgo_ai_execution_authorized(uuid)rename to execution_authorized_acceptance_sessions;
create function public.furgo_ai_execution_authorized(p_request uuid)returns boolean language sql security definer set search_path=''as $$
 select case when r.admission_channel='production'then
 (select production_enabled from furgo_ai.text_admission_control where id)and furgo_ai.execution_authorized_before_sessions(r.id)
 else not(select production_enabled from furgo_ai.text_admission_control where id)and furgo_ai.execution_authorized_acceptance_sessions(r.id)end
 from furgo_ai.requests r where r.id=p_request;
$$;

-- Legitimacy partition: carryover/rewards/exchange and production charges never
-- become synthetic funding. No existing execution/snapshot/financial record changes.
create function furgo_ai.legitimate_wallet_energy(p_user uuid,p_service text)returns numeric
language sql stable security definer set search_path=''as $$
 select coalesce((select sum(amount)from furgo_ai.legacy_energy_carryover where user_id=p_user and p_service='pet_assistant'),0)
 +coalesce((select sum(energy_amount)from furgo_ai.financial_ledger where user_id=p_user and service_id=p_service),0)
 -coalesce((select sum(e.reserved)from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where e.user_id=p_user and e.service_id=p_service and r.admission_channel='production'and e.state not in('settled','released')),0)
 -coalesce((select sum(j.charged)from furgo_ai.execution_entries j join furgo_ai.requests r on r.id=j.request_id where j.user_id=p_user and j.service_id=p_service and r.admission_channel='production'),0);
$$;
create or replace function furgo_ai.acceptance_funding_state(p_service text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';root furgo_ai.acceptance_test_energy_events%rowtype;b numeric;h numeric;c numeric;pool numeric;n numeric;begin
 if p_service is null or p_service not in('pet_assistant','nutritionist')then raise exception 'Unknown service'using errcode='22023';end if;
 select *into strict root from furgo_ai.acceptance_test_energy_events where user_id=u and service_id=p_service and kind='synthetic_allocation';
 n:=case p_service when 'pet_assistant'then 469.47184463 else 563.36621355 end;
 if root.amount<>n or root.before_balance<>0 or root.after_balance<>n then raise exception 'Synthetic allocation provenance mismatch'using errcode='23514';end if;
 select balance-furgo_ai.legitimate_wallet_energy(u,p_service) into strict b from furgo_ai.energy_wallets where user_id=u and service_id=p_service;
 select coalesce(sum(reserved),0)into h from furgo_ai.executions where user_id=u and service_id=p_service and request_id in(select id from furgo_ai.requests where admission_channel='acceptance')and state not in('settled','released');
 select coalesce(sum(charged),0)into c from furgo_ai.execution_entries where user_id=u and service_id=p_service and request_id in(select id from furgo_ai.requests where admission_channel='acceptance');
 if exists(select from furgo_ai.executions e left join furgo_ai.execution_entries j using(request_id)
 where e.user_id=u and e.service_id=p_service and((e.state in('settled','released')and(j.request_id is null or j.user_id<>e.user_id or j.service_id<>e.service_id or j.reserved<>e.reserved or j.charged<>e.charged))or(e.state not in('settled','released')and j.request_id is not null)))then raise exception 'Execution reconciliation mismatch'using errcode='23514';end if;
 select coalesce(sum(amount),0)into pool from furgo_ai.acceptance_test_energy_events where user_id=u and service_id=p_service and kind='unused_recovery';
 pool:=pool+coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.continuation_energy_events where user_id=u and service_id=p_service),0)
 +coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.acceptance_session_energy_events where user_id=u and service_id=p_service),0);
 if b<0 or h<0 or c<0 or pool<0 or b+h+c+pool<>n then raise exception 'Synthetic conservation not proven;legitimate balances preserved'using errcode='23514';end if;
 return jsonb_build_object('root',root.id,'allocation',n,'balance',b,'held',h,'charged',c,'recovered_pool',pool,'previous_event',(select max(id)from furgo_ai.acceptance_session_energy_events where service_id=p_service));
end$$;
create or replace function furgo_ai.close_acceptance_session(p_session uuid,p_reason text default 'owner')returns jsonb
language plpgsql security definer set search_path=''as $$
declare t furgo_ai.acceptance_sessions%rowtype;s text;v jsonb;b numeric;pool numeric;pending boolean:=false;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 if p_reason is null or p_reason not in('owner','expired')then raise exception 'Invalid closure reason'using errcode='22023';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into strict t from furgo_ai.acceptance_sessions where id=p_session for update;
 if t.closed_at is not null then return jsonb_build_object('session',t.id,'closed',true,'idempotent',true,'admission_enabled',(select enabled from furgo_ai.acceptance_round where id),'pending_financial_reconciliation',exists(select from furgo_ai.executions where user_id=t.user_id and state not in('settled','released')));end if;
 if p_reason='expired'and t.expires_at>clock_timestamp()then raise exception 'Session not expired';end if;
 update furgo_ai.acceptance_round set enabled=false where id;
 update furgo_ai.acceptance_sessions set closed_at=clock_timestamp(),closed_by=auth.uid(),close_reason=p_reason where id=t.id;
 foreach s in array array['nutritionist','pet_assistant']loop
 begin
 perform 1 from furgo_ai.energy_wallets where user_id=t.user_id and service_id=s for update;
 v:=furgo_ai.acceptance_funding_state(s);b:=(v->>'balance')::numeric;pool:=(v->>'recovered_pool')::numeric;
 if b>0 then
 insert into furgo_ai.acceptance_session_energy_events(session_id,user_id,service_id,kind,root_allocation_event,previous_event,amount,before_balance,after_balance,pool_before,pool_after,held_snapshot,charged_snapshot,actor,sql_operator)
 values(t.id,t.user_id,s,'unused_recovery',(v->>'root')::bigint,(v->>'previous_event')::bigint,b,b,0,pool,pool+b,(v->>'held')::numeric,(v->>'charged')::numeric,auth.uid(),session_user);
 update furgo_ai.energy_wallets set balance=balance-b where user_id=t.user_id and service_id=s;
 end if;
 if(v->>'held')::numeric>0 then pending:=true;end if;
 exception when check_violation or no_data_found or too_many_rows then pending:=true;-- Close access even if financial eligibility cannot be proved;never alter those funds.
 end;
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097r4_session_close',jsonb_build_object('session',t.id,'expires_at',t.expires_at),jsonb_build_object('session',t.id,'reason',p_reason,'admission_enabled',false,'pending_financial_reconciliation',pending,'sql_operator',session_user),1);
 return jsonb_build_object('session',t.id,'closed',true,'idempotent',false,'admission_enabled',false,'pending_financial_reconciliation',pending);
end$$;

create or replace function furgo_ai.start_acceptance_session(p_session uuid,p_minutes integer default 45)returns jsonb
language plpgsql security definer set search_path=''as $$
declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';pet uuid:='7c496927-3618-499d-8bc3-36523a23766d';a furgo_ai.acceptance_round%rowtype;t furgo_ai.acceptance_sessions%rowtype;s text;v jsonb;states jsonb:='{}';b numeric;pool numeric;started timestamptz;begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 if p_session is null or p_minutes is null or p_minutes not between 1 and 60 then raise exception 'Invalid session identity/duration'using errcode='22023';end if;
 select *into strict a from furgo_ai.acceptance_round where id for update;
 select *into t from furgo_ai.acceptance_sessions where id=p_session for update;
 if found then
 if t.closed_at is null and t.expires_at<=clock_timestamp()then perform furgo_ai.close_acceptance_session(t.id,'expired');end if;
 return jsonb_build_object('session',p_session,'idempotent',true,'active',exists(select from furgo_ai.acceptance_sessions where id=p_session and closed_at is null and expires_at>clock_timestamp()),'admission_enabled',(select enabled from furgo_ai.acceptance_round where id));end if;
 select *into t from furgo_ai.acceptance_sessions where closed_at is null for update;
 if found then
 if t.expires_at>clock_timestamp()then raise exception 'Another acceptance session is active'using errcode='55000';end if;
 perform furgo_ai.close_acceptance_session(t.id,'expired');a.enabled:=false;
 end if;
 if a.enabled or a.requests>=100 or a.authorized_usd>=.50
 or a.requests<>(select count(*)from furgo_ai.text_count_attempts c join furgo_ai.requests r on r.id=c.request_id where r.admission_channel='acceptance')+(select count(*)from furgo_ai.acceptance_permits)
 or a.authorized_usd<>coalesce((select sum(reserved_usd)from furgo_ai.acceptance_permits),0)
 then raise exception 'Disabled consistent lifetime allowance required;never reset counters';end if;
 if not exists(select from furgo_ai.acceptance_test_scope where id and closed and not enabled and user_id=u and pet_id=pet)
 or not exists(select from furgo_ai.acceptance_continuation where id and closed and not enabled and user_id=u and pet_id=pet)
 or furgo_registration.access_allowed(u)is not true or not furgo_ai.pet_owned(u,pet)
 or not exists(select from public.user_roles where user_id=u and role='customer')or exists(select from public.portal_access where user_id=u)
 then raise exception 'Approved identity/closed-history prerequisites failed'using errcode='42501';end if;
 if(select count(*)from furgo_ai.consent_documents d join lateral(select version,status from furgo_ai.consent_events e where e.user_id=u and e.service_id=d.service_id order by id desc limit 1)e on e.version=d.version and e.status='granted'
 where d.service_id in('pet_assistant','nutritionist')and d.version='wp097-synthetic-v1')<>2 then raise exception 'Existing explicit test consent required'using errcode='42501';end if;
 if exists(select from furgo_ai.text_admission_control where production_enabled)or furgo_ai.image_accounting_eligible(null::text)
 or exists(select from furgo_ai.image_capacity where limit_bytes<>0)or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')
 then raise exception 'Production/image/automation controls must remain disabled';end if;
 foreach s in array array['nutritionist','pet_assistant']loop
 perform 1 from furgo_ai.energy_wallets where user_id=u and service_id=s for update;
 v:=furgo_ai.acceptance_funding_state(s);states:=states||jsonb_build_object(s,v);
 end loop;
 started:=clock_timestamp();
 insert into furgo_ai.acceptance_sessions(id,user_id,pet_id,consent_version,created_by,created_at,expires_at,start_requests,start_authorized_usd,funding_snapshot)
 values(p_session,u,pet,'wp097-synthetic-v1',auth.uid(),started,started+make_interval(mins=>p_minutes),a.requests,a.authorized_usd,states);
 foreach s in array array['nutritionist','pet_assistant']loop
 v:=states->s;b:=(v->>'balance')::numeric;pool:=(v->>'recovered_pool')::numeric;
 if pool>0 then
 insert into furgo_ai.acceptance_session_energy_events(session_id,user_id,service_id,kind,root_allocation_event,previous_event,amount,before_balance,after_balance,pool_before,pool_after,held_snapshot,charged_snapshot,actor,sql_operator)
 values(p_session,u,s,'restore',(v->>'root')::bigint,(v->>'previous_event')::bigint,pool,b,b+pool,pool,0,(v->>'held')::numeric,(v->>'charged')::numeric,auth.uid(),session_user);
 update furgo_ai.energy_wallets set balance=balance+pool where user_id=u and service_id=s;
 end if;
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097r4_session_start',states,jsonb_build_object('session',p_session,'minutes',p_minutes,'requests',a.requests,'authorized_usd',a.authorized_usd,'admission_enabled',false,'sql_operator',session_user),1);
 return jsonb_build_object('session',p_session,'idempotent',false,'active',true,'admission_enabled',false,'expires_at',(select expires_at from furgo_ai.acceptance_sessions where id=p_session));
end$$;
create or replace function public.furgo_ai_customer_status(p_service text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; t timestamptz:=clock_timestamp(); d date; local_time timestamp;
 c furgo_ai.config_versions%rowtype; rw furgo_ai.reward_versions%rowtype;
 allowed boolean; financial boolean; generation boolean; claimed boolean; first_claim boolean; withdrawn boolean;
 reward_open boolean; cs jsonb; eb numeric; cb bigint; modes jsonb; pref text;
begin
 u:=furgo_ai.customer_owner(p_service); d:=furgo_ai.local_day(t);
 local_time:=t at time zone 'Asia/Kuala_Lumpur';
 select v.* into strict c from furgo_ai.services s join furgo_ai.config_versions v
 on (v.service_id,v.version)=(s.service_id,s.active_version) where s.service_id=p_service;
 allowed:=furgo_ai.allowed(u,p_service);
 financial:=allowed and exists(select from furgo_ai.cutover_state where singleton and active);
 cs:=public.furgo_ai_consent_status(p_service);
 select coalesce((select status='withdrawn' from furgo_ai.consent_events
 where user_id=u and service_id=p_service order by id desc limit 1),false) into withdrawn;
 select * into rw from furgo_ai.reward_versions where kind=p_service and effective_day<=d order by effective_day desc limit 1;
 claimed:=exists(select from furgo_ai.reward_claims where user_id=u and service_id=p_service and claim_day=d);
 first_claim:=exists(select from furgo_ai.first_claims where user_id=u and service_id=p_service);
 reward_open:=financial and coalesce(rw.enabled,false) and not claimed and not exists(select from furgo_ai.reward_cycles rc where rc.user_id=u and rc.service_id=p_service and rc.next_day>d)
  and extract(hour from local_time)*60+extract(minute from local_time)>=rw.reset_minute;
 select balance into eb from furgo_ai.energy_wallets where user_id=u and service_id=p_service;
 select balance into cb from public.furgo_coin_wallets where user_id=u;
 generation:=allowed and (cs->>'valid')::boolean and furgo_ai.has_owned_pet(u) and coalesce(eb,0)>0 and not exists(select from furgo_ai.executions where user_id=u and service_id=p_service and state in('dispatched','captured','unknown'));
 select mode into pref from furgo_ai.customer_mode_preferences where user_id=u and service_id=p_service;
 select coalesce(jsonb_agg(jsonb_build_object('mode',m.mode,'display_name',m.display_name,
  'available',m.enabled and allowed and c.pricing_version is not null
    and exists(select from furgo_ai.fx_state where singleton and active_version is not null)
    and exists(select from furgo_ai.pricing_models p where (p.service_id,p.version,p.model_id,p.reasoning)=
      (m.service_id,c.pricing_version,m.model_id,m.reasoning))) order by m.mode),'[]'::jsonb)
 into modes from furgo_ai.mode_versions m where m.service_id=p_service and m.config_version=c.version and allowed;
 return jsonb_build_object('service',p_service,'energy',coalesce(eb,0)::text,'coins',coalesce(cb,0)::text,
  'consent',cs,'config_version',c.version::text,'modes',modes,'default_mode',pref,
  'can_generate',generation,
  'can_exchange',financial and (cs->>'valid')::boolean,
  'reward',jsonb_build_object('day',d,'amount',rw.amount::text,'claimed',claimed,'first_claim',first_claim,
    'claim_interval',(select claim_interval from furgo_ai.reward_intervals where service_id=p_service and effective_day<=d order by effective_day desc,version desc limit 1),'next_eligible_day',(select max(next_day)from furgo_ai.reward_cycles where user_id=u and service_id=p_service),'claim_eligible',reward_open and (cs->>'valid')::boolean,
    'welcome_eligible',reward_open and not first_claim and not withdrawn and cs->>'version' is not null),
  'estimates',jsonb_build_object('available',false,'reason','wp08_historical_reference_required'));
end $$;

-- Existing reset name is retained, but the destructive confirmation is rejected.
create function furgo_ai.activate_legacy_cutover(p_confirmation text,p_expected_accounts integer,p_expected_ledger_rows bigint)returns jsonb
language plpgsql security definer set search_path=''as $$
declare n integer; positives integer; total numeric; ledgers bigint; x record;b numeric;begin
 if furgo_ai.is_director()is not true or p_confirmation is distinct from 'PRESERVE 200 LEGACY ENERGY AT 1:1' or p_expected_accounts is null or p_expected_accounts<2 or p_expected_ledger_rows is null or p_expected_ledger_rows<0 then raise exception 'Director preserving transition confirmation required'using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.text_admission_control where id for update;
 lock table public.pet_assistant_energy_accounts,public.pet_assistant_energy_reservations,public.pet_assistant_energy_ledger in access exclusive mode;
 perform 1 from furgo_ai.cutover_state where singleton for update;
 if exists(select from furgo_ai.energy_transition_audit where id)then
 if not exists(select from furgo_ai.cutover_state where singleton and active)then raise exception 'Transition state conflict';end if;
 return jsonb_build_object('already_active',true,'transferred_energy',(select total_energy from furgo_ai.energy_transition_audit where id));end if;
 if exists(select from furgo_ai.cutover_state where active)or exists(select from furgo_ai.legacy_reset_accounts)or exists(select from furgo_ai.legacy_reset_reservations)
 then raise exception 'Unexpected previous reset;stop';end if;
 if exists(select from furgo_ai.acceptance_round where enabled or requests<4 or authorized_usd<.0016 or requests<>(select count(*)from furgo_ai.text_count_attempts c join furgo_ai.requests r on r.id=c.request_id where r.admission_channel='acceptance')+(select count(*)from furgo_ai.acceptance_permits)or authorized_usd<>coalesce((select sum(reserved_usd)from furgo_ai.acceptance_permits),0))
 or exists(select from furgo_ai.text_admission_control where production_enabled)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or exists(select from furgo_ai.acceptance_test_scope where enabled or not closed)
 or exists(select from furgo_ai.acceptance_continuation where enabled or not closed)
 then raise exception 'Disabled quiescent controls and consistent non-reset lifetime allowance required';end if;
 if furgo_ai.image_accounting_eligible(null::text)or exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')then raise exception 'Public/image/automation controls must remain disabled';end if;
 select count(*),count(*)filter(where energy_balance>0),sum(energy_balance)into n,positives,total from public.pet_assistant_energy_accounts;
 select count(*)into ledgers from public.pet_assistant_energy_ledger;
 if n<>p_expected_accounts or positives<>2 or total<>200 or ledgers<>p_expected_ledger_rows
 or exists(select from public.pet_assistant_energy_accounts where energy_balance not in(0,100)or furgo_registration.access_allowed(user_id)is not true)
 or not exists(select from public.pet_assistant_energy_accounts where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and energy_balance=100)
 or exists(select from public.pet_assistant_energy_reservations)
 or exists(select from furgo_ai.financial_ledger)
 or exists(select from furgo_ai.energy_wallets where balance<>0)
 or exists(select from furgo_ai.production_text_permits)
 then raise exception 'Hosted preflight assumptions changed;no transfer;review fresh inventory';end if;
 -- Revalidate synthetic conservation under wallet locks; recoverable pools stay isolated.
 perform 1 from furgo_ai.energy_wallets order by user_id,service_id for update;
 if(furgo_ai.acceptance_funding_state('pet_assistant')->>'balance')::numeric<>0
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'balance')::numeric<>0
 or not exists(select from furgo_ai.executions e where e.request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and e.reserved=13.05240908 and
 ((e.state='unknown'and e.charged=0 and e.usage is null and e.actual_myr is null)or(e.state='settled'and e.usage is not null and e.actual_myr is not null and exists(select from furgo_ai.execution_entries j where j.request_id=e.request_id and j.reserved=e.reserved and j.charged=e.charged and j.actual_myr=e.actual_myr))))
 then raise exception 'Protected synthetic funding/unknown hold changed;review required';end if;
 for x in select *from public.pet_assistant_energy_accounts where energy_balance>0 order by user_id loop
 insert into furgo_ai.energy_wallets(user_id,service_id)values(x.user_id,'pet_assistant')on conflict do nothing;
 select balance into strict b from furgo_ai.energy_wallets where user_id=x.user_id and service_id='pet_assistant'for update;
 insert into furgo_ai.legacy_energy_carryover(user_id,amount,legacy_snapshot,before_balance,after_balance,actor)values(x.user_id,x.energy_balance,to_jsonb(x),b,b+x.energy_balance,auth.uid());
 update furgo_ai.energy_wallets set balance=balance+x.energy_balance where user_id=x.user_id and service_id='pet_assistant';
 end loop;
 -- Original balances and ledger are retained frozen by the existing legacy guard.
 -- Compatibility getter selects the new Pet wallet once active; no double-spend.
 insert into furgo_ai.energy_transition_audit(id,account_count,transferred_accounts,total_energy,legacy_ledger_rows,actor,sql_operator)values(true,n,positives,total,ledgers,auth.uid(),session_user);
 update furgo_ai.cutover_state set active=true,activated_at=clock_timestamp()where singleton;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp098_preserving_energy_transition',jsonb_build_object('cutover',false),jsonb_build_object('carryover',total,'accounts',positives,'protected_reserved_energy',13.05240908,'legacy_history_retained',true),1);
 return jsonb_build_object('already_active',false,'transferred_accounts',positives,'transferred_energy',total,'held_energy_preserved',(select case when state='unknown'then reserved else 0 end from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'),'protected_execution_state',(select state from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'));
end$$;

-- Safe existing name: reviewed baseline by default. After a changed read-only
-- inventory the Director may approve fresh account/ledger counts explicitly via
-- the three-argument overload; no new migration is needed solely for new rows.
create or replace function furgo_ai.activate_legacy_cutover(p_confirmation text)returns jsonb
language plpgsql security definer set search_path=''as $$begin
 return furgo_ai.activate_legacy_cutover(p_confirmation,11,5);end$$;

-- Explicit owner-only production switch. Never opens public rollout or supplies consent.
create function furgo_ai.set_text_production(p_enabled boolean)returns void language plpgsql security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true or p_enabled is null then raise exception 'Director required'using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.text_admission_control where id for update;
 if p_enabled and(exists(select from furgo_ai.acceptance_round where enabled)
 or exists(select from furgo_ai.acceptance_sessions where closed_at is null)
 or exists(select from furgo_ai.acceptance_test_scope where enabled or not closed)
 or exists(select from furgo_ai.acceptance_continuation where enabled or not closed)
 or exists(select from furgo_ai.services s where not exists(select from furgo_ai.consent_required c where c.service_id=s.service_id and c.version is not null and c.version<>'wp097-synthetic-v1'))
 or(furgo_ai.acceptance_funding_state('pet_assistant')->>'balance')::numeric<>0
 or(furgo_ai.acceptance_funding_state('nutritionist')->>'balance')::numeric<>0)
 then raise exception 'Close private sessions/recover synthetic available funding and publish approved public consent first';end if;
 update furgo_ai.text_admission_control set production_enabled=p_enabled where id;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp098_text_production',null,jsonb_build_object('enabled',p_enabled),1);
end$$;
-- Keep deployed v11 RPC names compatible. Channel selection is database-owned,
-- never a client parameter; old requests remain acceptance forever.
alter function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)set schema furgo_ai;
alter function furgo_ai.furgo_ai_text_count_claim(uuid,uuid,text,text,text)rename to text_count_claim_acceptance;
alter function public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)set schema furgo_ai;
alter function furgo_ai.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)rename to reserve_counted_acceptance;
alter function public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)set schema furgo_ai;
alter function furgo_ai.furgo_ai_acceptance_claim_counted(uuid,uuid,text)rename to claim_counted_acceptance;

create function furgo_ai.qualified_text_certificate(p_request uuid,p_provenance text)returns furgo_ai.acceptance_certificates
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype; m furgo_ai.mode_versions%rowtype;c furgo_ai.acceptance_certificates%rowtype;snap jsonb;begin
 select *into strict r from furgo_ai.requests where id=p_request;
 select *into strict m from furgo_ai.mode_versions where(service_id,config_version,mode)=(r.service_id,r.config_version,r.mode);
 if cardinality(r.image_binding)>0 or m.model_id is distinct from(case r.mode when 'instant'then 'gpt-6-luna'else 'gpt-6.1-terra'end)
 or m.reasoning is distinct from(case r.mode when 'instant'then 'none'else 'low'end)or p_provenance is distinct from 'real'
 then raise exception 'Qualified Standard no-cache text profile required';end if;
 select *into c from furgo_ai.acceptance_certificates where model=m.model_id and provenance=p_provenance and valid_until>clock_timestamp();
 snap:=public.furgo_ai_calculate_cost(p_request,4000,0,case r.mode when 'instant'then 400 else 800 end);
 if c.model is null or c.max_input<4000 or c.max_output<800
 or c.maximum_usd<(c.max_input*greatest(c.input_usd,c.cached_usd)+c.max_output*c.output_usd)/1000000
 or c.input_usd is distinct from(snap->>'input_usd')::numeric or c.cached_usd is distinct from(snap->>'cached_usd')::numeric or c.output_usd is distinct from(snap->>'output_usd')::numeric
 then raise exception 'Reliable cost authorization unavailable';end if;
 return c;end$$;

create function public.furgo_ai_text_count_claim(p_user uuid,p_request uuid,p_mode text,p_identity text,p_provenance text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;begin
 -- Same global-round -> request order, but production never consumes that allowance.
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.admission_channel is distinct from 'production'then return furgo_ai.text_count_claim_acceptance(p_user,p_request,p_mode,p_identity,p_provenance);end if;
 if p_identity is null or p_identity!~'^[0-9a-f]{64}$'or p_mode is distinct from r.mode or p_provenance is distinct from 'real'
 or public.furgo_ai_execution_authorized(p_request)is not true then raise exception 'Request unavailable'using errcode='42501';end if;
 perform furgo_ai.qualified_text_certificate(p_request,p_provenance);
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

create function public.furgo_ai_acceptance_reserve_counted(p_user uuid,p_request uuid,p_identity text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;cert furgo_ai.acceptance_certificates%rowtype;g jsonb;available numeric;begin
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
 cert:=furgo_ai.qualified_text_certificate(p_request,c.provenance);
 g:=public.furgo_ai_reserve_execution(p_user,p_request,c.input_tokens);
 if(g->>'dispatch')::boolean then
 insert into furgo_ai.production_text_permits(request_id,identity,reserved_usd,rates)values(p_request,p_identity,cert.maximum_usd,
 jsonb_build_object('input',cert.input_usd,'cached',cert.cached_usd,'output',cert.output_usd,'max_input',cert.max_input,'max_output',cert.max_output,'evidence',cert.evidence));end if;
 return g;end$$;

create function public.furgo_ai_acceptance_claim_counted(p_user uuid,p_request uuid,p_identity text)returns boolean
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;cert furgo_ai.acceptance_certificates%rowtype;p furgo_ai.production_text_permits%rowtype;begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.admission_channel is distinct from 'production'then return furgo_ai.claim_counted_acceptance(p_user,p_request,p_identity);end if;
 if public.furgo_ai_execution_authorized(p_request)is not true then return false;end if;
 select *into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity or c.state<>'counted'or c.stop_requested_at is not null or c.expires_at<=clock_timestamp()then return false;end if;
 select *into p from furgo_ai.production_text_permits where request_id=p_request for update;
 if not found or p.claimed or p.identity is distinct from p_identity or not exists(select from furgo_ai.executions where request_id=p_request and state='dispatched')then return false;end if;
 cert:=furgo_ai.qualified_text_certificate(p_request,c.provenance);
 if p.reserved_usd<cert.maximum_usd or p.rates is distinct from jsonb_build_object('input',cert.input_usd,'cached',cert.cached_usd,'output',cert.output_usd,'max_input',cert.max_input,'max_output',cert.max_output,'evidence',cert.evidence)then return false;end if;
 update furgo_ai.production_text_permits set claimed=true where request_id=p_request and not claimed;return found;
end$$;

create function furgo_ai.reconcile_production_text()returns trigger language plpgsql security definer set search_path=''as $$
declare p furgo_ai.production_text_permits%rowtype;actual numeric;begin
 select *into p from furgo_ai.production_text_permits where request_id=new.request_id for update;
 if not found then return new;end if;
 if new.usage is null then raise exception 'Verified terminal usage required;retain uncertain hold';end if;
 if not p.claimed then raise exception 'Production dispatch claim required';end if;
 if(new.usage->>'input')::numeric<>new.input_bound or(new.usage->>'output')::numeric>new.max_output or(new.usage->>'cached')::numeric<>0 then raise exception 'Counted Standard no-cache usage mismatch';end if;
 actual:=(((new.usage->>'input')::numeric-(new.usage->>'cached')::numeric)*(p.rates->>'input')::numeric+(new.usage->>'cached')::numeric*(p.rates->>'cached')::numeric+(new.usage->>'output')::numeric*(p.rates->>'output')::numeric)/1000000;
 if p.actual_usd is not null and p.actual_usd<>actual then raise exception 'Conflicting production usage';end if;
 update furgo_ai.production_text_permits set actual_usd=actual where request_id=new.request_id;
 if actual>p.reserved_usd or(new.usage->>'input')::numeric>(p.rates->>'max_input')::numeric or(new.usage->>'output')::numeric>(p.rates->>'max_output')::numeric or(new.usage->>'cached')::numeric<>0 then
 update furgo_ai.text_admission_control set production_enabled=false where id;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(new.user_id,'wp098_production_cost_stop',null,jsonb_build_object('request',new.request_id,'actual_usd',actual,'bound',p.reserved_usd),1);end if;
 return new;end$$;
create trigger production_text_usage after update of usage on furgo_ai.executions for each row execute function furgo_ai.reconcile_production_text();

-- No new table is accessible through anon/authenticated/service_role; trusted
-- RPCs enforce identity and immutable channel; all helper functions stay private.
do $$declare t text;f regprocedure;begin
 foreach t in array array['text_admission_control','legacy_energy_carryover','energy_transition_audit','production_text_permits']loop
 execute format('alter table furgo_ai.%I enable row level security',t);
 execute format('revoke all on furgo_ai.%I from public,anon,authenticated,service_role',t);end loop;
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='furgo_ai'and p.proname in(
 'allowed','consent_allowed','bind_text_channel','guard_production_permit','allowed_acceptance_sessions','consent_allowed_acceptance_sessions','execution_authorized_acceptance_sessions',
 'activate_legacy_cutover','legitimate_wallet_energy','set_text_production','text_count_claim_acceptance','reserve_counted_acceptance','claim_counted_acceptance','qualified_text_certificate','reconcile_production_text')loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f);end loop;
end$$;
revoke all on function public.furgo_ai_execution_authorized(uuid),public.furgo_ai_text_count_claim(uuid,uuid,text,text,text),public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text),public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_execution_authorized(uuid),public.furgo_ai_text_count_claim(uuid,uuid,text,text,text),public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text),public.furgo_ai_acceptance_claim_counted(uuid,uuid,text)to service_role;

-- Include real carryover in existing Director statements; never invent a reward, Coin debit or API cost.
create or replace view furgo_ai.statement_rows as
select 'coins'::text statement,'coin/'||l.id id,l.created_at at,coalesce(f.service_id,'other') service,null::text model,
 case when f.id is not null then 'coin_exchange' else l.entry_type end category,'recorded'::text status,
 l.coin_delta::numeric delta,l.coin_delta::numeric coins,0::numeric energy,0::numeric reserved,0::numeric charged,0::numeric released,
 null::numeric cost_myr,null::numeric usd,null::numeric input,null::numeric cached,null::numeric output,
 jsonb_build_object('reference',l.id,'operation',f.operation_id,'AI_related',f.id is not null,'source',case when f.id is null then 'other Furgo Coin ledger' else 'AI Coin-to-Energy exchange' end) details
 from public.pet_assistant_energy_ledger l left join furgo_ai.financial_ledger f on f.shared_ledger_id=l.id where l.coin_delta<>0
union all
select 'energy','credit/'||l.id,l.created_at,l.service_id,null,l.kind,'credited',l.energy_amount,0,l.energy_amount,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',l.id,'operation',l.operation_id,'claim',l.related_claim,'reward_version',rc.reward_version,'interval_days',cy.claim_interval,'locked_next_day',cy.next_day)
 from furgo_ai.financial_ledger l left join furgo_ai.reward_claims rc on rc.id=l.related_claim left join furgo_ai.reward_cycles cy on cy.claim_id=rc.id
union all
select 'energy','reserve/'||e.request_id,coalesce(e.dispatched_at,e.created_at),e.service_id,m.model_id,'reservation',e.state,-e.reserved,0,-e.reserved,e.reserved,0,0,null,null,null,null,null,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'time_source',case when e.dispatched_at is null then 'created_at fallback' else 'dispatched_at' end)
 from furgo_ai.executions e join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode) where e.reserved>0
union all
select 'energy','settlement/'||e.request_id,t.created_at,e.service_id,m.model_id,'settlement',e.state,t.released,0,t.released,0,t.charged,t.released,null,null,null,null,null,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'outcome',t.outcome,'charge_is_informational',true)
 from furgo_ai.execution_entries t join furgo_ai.executions e using(request_id) join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
union all
select 'api','request/'||e.request_id,e.created_at,e.service_id,m.model_id,
 case when e.actual_myr is not null then 'recorded_unverified' when e.state in ('dispatched','captured','unknown')then 'unresolved'else 'estimate_or_unavailable' end,e.state,0,0,0,e.reserved,e.charged,coalesce(t.released,0),e.actual_myr,
 case when f.usd_myr>0 then round(e.actual_myr/f.usd_myr,16)end,
 (e.usage->>'input')::numeric,(e.usage->>'cached')::numeric,(e.usage->>'output')::numeric,
 jsonb_build_object('request',e.request_id,'reference',e.request_id,'config_version',q.config_version,'pricing_version',q.pricing_version,'fx_version',q.fx_version,'historical_usd_myr',f.usd_myr::text,
 'usd_basis','Derived from recorded MYR / locked FX; not invoice verified','provider_verification','Unavailable: provider/mock provenance not persisted',
 'input_usd_per_million',p.input_usd::text,'cached_usd_per_million',p.cached_usd::text,'output_usd_per_million',p.output_usd::text,
 'snapshot_priced_usd',((((e.usage->>'input')::numeric-(e.usage->>'cached')::numeric)*p.input_usd+(e.usage->>'cached')::numeric*p.cached_usd+(e.usage->>'output')::numeric*p.output_usd)/1000000)::text,
 'reservation_estimate_usd',e.snapshot->>'cost_usd','image_count',cardinality(q.image_binding),'image_tokens',null,'reasoning_tokens',null,
 'token_note','Input includes images/cache if present; output includes reasoning. No separate authoritative image/reasoning counts. Never add them again.')
 from furgo_ai.executions e join furgo_ai.requests q on q.id=e.request_id join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
 left join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(q.service_id,q.pricing_version,m.model_id,m.reasoning)
 left join furgo_ai.fx_rates f on f.version=q.fx_version left join furgo_ai.execution_entries t on t.request_id=e.request_id
union all
select 'rewards','energy_reward/'||c.id,c.created_at,c.service_id,null,'free_energy','claimed',c.amount,0,c.amount,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',c.id,'claim_date',c.claim_day,'reward_version',c.reward_version,'interval_days',cy.claim_interval,'locked_next_day',cy.next_day,'quantity_unit','Energy','ledger_reference',l.id)
 from furgo_ai.reward_claims c left join furgo_ai.reward_cycles cy on cy.claim_id=c.id left join furgo_ai.financial_ledger l on l.related_claim=c.id
union all
select 'rewards','coin_reward/'||coalesce(l.reference,md5(c.user_id::text||c.checkin_date::text)),c.checked_at,'other',null,'coin_checkin','claimed',coalesce(l.amount,0),l.amount,0,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference',l.reference,'claim_date',c.checkin_date,'reward_version',null,'configuration_status','Historical Coin reward version is not stored; not inferred','interval_days',1,'quantity_unit','Coins','ledger_matches',l.matches)
 from public.furgo_coin_checkins c left join lateral(select count(*)matches,case when count(*)=1 then sum(coin_delta)end amount,case when count(*)=1 then min(id::text)end reference from public.pet_assistant_energy_ledger l where l.user_id=c.user_id and l.entry_type='coin_checkin' and furgo_ai.local_day(l.created_at)=c.checkin_date)l on true
union all
select 'energy','legacy_carryover/'||c.user_id,c.occurred_at,'pet_assistant',null,'legacy_carryover','credited',c.amount,0,c.amount,0,0,0,null,null,null,null,null,
 jsonb_build_object('reference','legacy_carryover/'||c.user_id,'user',c.user_id,'source','Audited legacy Energy carryover at 1:1','legacy_energy',c.amount::text,'new_energy',c.amount::text,'before_balance',c.before_balance::text,'after_balance',c.after_balance::text)
 from furgo_ai.legacy_energy_carryover c;
revoke all on furgo_ai.statement_rows from public,anon,authenticated,service_role;

create or replace function public.furgo_ai_statement(p_statement text,p_start date,p_end date,p_service text default null,p_model text default null,p_category text default null,p_status text default null,p_offset integer default 0,p_limit integer default 25,p_export boolean default false,p_expected text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a timestamptz;b timestamptz;rows_json jsonb;page_json jsonb;total bigint;summary jsonb;balances jsonb;token text;asof timestamptz:=statement_timestamp();
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if p_statement is null or p_statement not in ('coins','energy','api','rewards')or p_start is null or p_end is null or p_end<p_start or p_end-p_start>365 or p_end>furgo_ai.local_day(asof)or p_offset is null or p_offset not between 0 and 10000 or p_limit is null or p_limit not between 1 and 100 or p_export is null or p_service is not null and p_service not in ('pet_assistant','nutritionist','other')or char_length(coalesce(p_model,''))>80 or char_length(coalesce(p_category,''))>60 or char_length(coalesce(p_status,''))>60 then raise exception 'Invalid statement filter or pagination; maximum 366 days / 100 rows per page'using errcode='22023';end if;
 a:=p_start::timestamp at time zone 'Asia/Kuala_Lumpur';b:=(p_end+1)::timestamp at time zone 'Asia/Kuala_Lumpur';
 if p_model is not null and p_model !~ '^[a-z0-9][a-z0-9.-]{0,79}$' or p_category is not null and p_category !~ '^[a-z_]{1,60}$' or p_status is not null and p_status !~ '^[a-z_]{1,60}$'then raise exception 'Invalid filter format'using errcode='22023';end if;
 select count(*)into total from furgo_ai.statement_rows r where r.statement=p_statement and r.at>=a and r.at<b and r.at<=asof and(p_service is null or service=p_service)and(p_model is null or model=p_model)and(p_category is null or category=p_category)and(p_status is null or status=p_status);
 if total>10000 then raise exception 'Statement query exceeds 10000 records; narrow filters. No truncated results returned.'using errcode='54000';end if;
 if p_export and total>1000 then raise exception 'Export exceeds 1000 records; narrow filters. No truncated export produced.'using errcode='54000';end if;
 with filtered as(select *from furgo_ai.statement_rows r where r.statement=p_statement and r.at>=a and r.at<b and r.at<=asof and(p_service is null or service=p_service)and(p_model is null or model=p_model)and(p_category is null or category=p_category)and(p_status is null or status=p_status))
 select count(*),coalesce(jsonb_agg((to_jsonb(f)-'statement')||jsonb_build_object('at_myt',to_char(at at time zone 'Asia/Kuala_Lumpur','YYYY-MM-DD HH24:MI:SS.US'),'delta',delta::text,'coins',coins::text,'energy',energy::text,'reserved',reserved::text,'charged',charged::text,'released',released::text,'cost_myr',cost_myr::text,'usd',usd::text,'input',input::text,'cached',cached::text,'output',output::text)order by at,id),'[]'),
 jsonb_build_object('row_count',count(*)::text,'net_movement',coalesce(sum(delta),0)::text,'coin_credits',coalesce(sum(coins)filter(where coins>0),0)::text,'coin_deductions',coalesce(sum(-coins)filter(where coins<0),0)::text,'energy_credits',coalesce(sum(energy)filter(where category in('daily_reward','coin_exchange','free_energy','legacy_carryover')),0)::text,'reserved',coalesce(sum(reserved),0)::text,'charged',coalesce(sum(charged),0)::text,'released',coalesce(sum(released),0)::text,'recorded_myr_unverified',coalesce(sum(cost_myr),0)::text,'derived_usd_unverified',coalesce(sum(usd),0)::text,'missing_cost_rows',count(*)filter(where p_statement='api'and cost_myr is null)::text,'input_tokens',coalesce(sum(input),0)::text,'cached_input_tokens',coalesce(sum(cached),0)::text,'output_tokens',coalesce(sum(output),0)::text,'reward_energy_pet_assistant',coalesce(sum(energy)filter(where service='pet_assistant'),0)::text,'reward_energy_nutritionist',coalesce(sum(energy)filter(where service='nutritionist'),0)::text,'reward_coins',coalesce(sum(coins)filter(where category='coin_checkin'),0)::text)
 into total,rows_json,summary from filtered f;
 select jsonb_object_agg(key,value)into summary from jsonb_each(summary)where key=any(case p_statement when 'coins'then array['row_count','net_movement','coin_credits','coin_deductions']when 'energy'then array['row_count','net_movement','energy_credits','reserved','charged','released']when 'api'then array['row_count','recorded_myr_unverified','derived_usd_unverified','missing_cost_rows','input_tokens','cached_input_tokens','output_tokens']else array['row_count','reward_coins','reward_energy_pet_assistant','reward_energy_nutritionist']end);
 if p_statement='api'then summary:=summary||jsonb_build_object('provider_verified_myr',null,'token_split_note','Input and output aggregate usage only; unavailable image/reasoning splits are not added.');end if;
 if p_statement in('coins','energy')then
 with scopes as(select 'overall_coins' scope where p_statement='coins' union all select service_id from furgo_ai.services where p_statement='energy'and(p_service is null or service_id=p_service)),x as(select s.scope,
 case when p_statement='coins'then(select coalesce(sum(balance),0)from public.furgo_coin_wallets)else(select coalesce(sum(balance),0)from furgo_ai.energy_wallets where service_id=s.scope)end current_balance,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=a and r.at<=asof),0) since_open,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=b and r.at<=asof),0)since_close,
 coalesce((select sum(delta)from furgo_ai.statement_rows r where r.statement=p_statement and(p_statement='coins'or r.service=s.scope)and r.at>=a and r.at<b and r.at<=asof),0)all_net,
 coalesce((select sum((j->>'delta')::numeric)from jsonb_array_elements(rows_json)j where p_statement='coins'or j->>'service'=s.scope),0)filtered_net,
 coalesce((select sum(e.reserved)from furgo_ai.executions e left join furgo_ai.execution_entries z using(request_id)where p_statement='energy'and e.service_id=s.scope and coalesce(e.dispatched_at,e.created_at)<a and(z.created_at is null or z.created_at>=a)),0)held_open,
 coalesce((select sum(e.reserved)from furgo_ai.executions e left join furgo_ai.execution_entries z using(request_id)where p_statement='energy'and e.service_id=s.scope and coalesce(e.dispatched_at,e.created_at)<least(b,asof)and(z.created_at is null or z.created_at>=least(b,asof))),0)held_close from scopes s)
 select jsonb_agg(jsonb_build_object('scope',scope,'opening_available',(current_balance-since_open)::text,'closing_available',(current_balance-since_close)::text,'filtered_net',filtered_net::text,'excluded_net',(all_net-filtered_net)::text,'held_open',held_open::text,'held_close',held_close::text,'balance_basis','Current authoritative wallet minus recorded subsequent movements; historical completeness must be reconciled. Category/status/model filters do not redefine wallet balances.')) into balances from x;
 end if;
 token:=md5(rows_json::text||summary::text||coalesce(balances::text,''));
 if p_expected is not null and p_expected<>token then raise exception 'Statement changed; refresh before paging/exporting'using errcode='40001';end if;
 if p_export and total>1000 then raise exception 'Export exceeds 1000 records; narrow filters. No truncated export produced.'using errcode='54000';end if;
 if p_export then page_json:=rows_json;else select coalesce(jsonb_agg(value order by ordinality),'[]')into page_json from jsonb_array_elements(rows_json)with ordinality where ordinality>p_offset and ordinality<=p_offset+p_limit;end if;
 return jsonb_build_object('statement',p_statement,'start',p_start,'end',p_end,'timezone','Asia/Kuala_Lumpur','as_of',asof,'filters',jsonb_build_object('service',p_service,'model',p_model,'category',p_category,'status',p_status),'total',total,'offset',p_offset,'limit',p_limit,'revision',token,'rows',page_json,'summary',summary,'balances',coalesce(balances,'[]'),'limitations','No provider/mock provenance or invoice verification. Image/reasoning token splits and historical Coin reward config references unavailable. USD is derived with locked FX, never verified provider spend. Wallet reconstruction assumes completeness of recorded movements; no adjustment ledger is invented.');
end$$;
commit;

-- Installation verification (generated from final locally verified contracts).
-- Returns one verification object; transfers no balances and enables nothing.
-- READ ONLY verification. Expected installation_pass=true; no transferred balances.
with expected(signature,expected_md5)as(values
('furgo_ai.acceptance_funding_state(text)','5e389a17a95f8cc9c6ca9a4eb71bf513'),
('furgo_ai.activate_legacy_cutover(text)','37ebb466affdaaa2525a76f4b02f31a8'),
('furgo_ai.activate_legacy_cutover(text, integer, bigint)','88624b32ce5b8d18fed6a90362c41964'),
('furgo_ai.allowed(uuid, text)','1b22337c891cd5a031195920e91798fc'),
('furgo_ai.allowed_acceptance_sessions(uuid, text)','500116b0306932b86a9815d69af985f2'),
('furgo_ai.bind_text_channel()','7739eedd90954c52a2093fa4d5a0a2cc'),
('furgo_ai.claim_counted_acceptance(uuid, uuid, text)','2c5ed5674d68326b2cf60ea2065132bc'),
('furgo_ai.close_acceptance_session(uuid, text)','dbf8025072a914adca82435ad9967195'),
('furgo_ai.consent_allowed(uuid, text)','613ea1c6bb86b2f7fff5f0e3cb7620b1'),
('furgo_ai.consent_allowed_acceptance_sessions(uuid, text)','cdd8d7927ec8e9e9199f5c4140f08932'),
('furgo_ai.execution_authorized_acceptance_sessions(uuid)','db7e95ce074b43adfff889728d16d68a'),
('furgo_ai.guard_production_permit()','1073f3957fd375fae5ee0b2263615d84'),
('furgo_ai.legitimate_wallet_energy(uuid, text)','f91b3b88e727a0149798336d127c653d'),
('furgo_ai.qualified_text_certificate(uuid, text)','5e732db898f68b74a5d851de60f2019d'),
('furgo_ai.reconcile_production_text()','21e4191ea38be85a30b174e24c42a513'),
('furgo_ai.reserve_counted_acceptance(uuid, uuid, text)','ba80f2eebc8485c2f86d2cc4da1a59fa'),
('furgo_ai.set_text_production(boolean)','f936f6f257732d072c75ddeae955f146'),
('furgo_ai.start_acceptance_session(uuid, integer)','45393075bfcc87b9ac33c8ad74c5c754'),
('furgo_ai.text_count_claim_acceptance(uuid, uuid, text, text, text)','d46663128bed2670e2b7b280a4586f55'),
('public.furgo_ai_acceptance_claim_counted(uuid, uuid, text)','5a6da767d44d173ff1a4dc072a4c5817'),
('public.furgo_ai_acceptance_reserve_counted(uuid, uuid, text)','2788748262d0e1bc084308ca50888b28'),
('public.furgo_ai_customer_status(text)','c11fd955e8d83d552b22caae862214bb'),
('public.furgo_ai_execution_authorized(uuid)','29cb9e63e3f1b42b76d272b28dcc0f74'),
('public.furgo_ai_statement(text, date, date, text, text, text, text, integer, integer, boolean, text)','030232c53518cc42c7edae1669b039c5'),
('public.furgo_ai_text_count_claim(uuid, uuid, text, text, text)','b3bff49a560973e935731b4883383c2b')),contracts as(
 select signature,expected_md5,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,
 coalesce(md5(pg_get_functiondef(to_regprocedure(signature)))=expected_md5,false)matches from expected
),flags as(select
 (select bool_and(matches)from contracts)all_contracts_match,
 (select bool_and(c.relrowsecurity)from pg_class c where c.oid in('furgo_ai.text_admission_control'::regclass,'furgo_ai.legacy_energy_carryover'::regclass,'furgo_ai.energy_transition_audit'::regclass,'furgo_ai.production_text_permits'::regclass))new_tables_rls,
 not exists(select from expected where signature like 'furgo_ai.%'and(has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')or has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')or has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')))
 and not has_table_privilege('service_role','furgo_ai.legacy_energy_carryover','SELECT,INSERT,UPDATE,DELETE')
 and has_function_privilege('service_role','public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','EXECUTE')
 and not has_function_privilege('authenticated','public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text)','EXECUTE')role_boundaries_match,
 not exists(select from furgo_ai.legacy_energy_carryover)and not exists(select from furgo_ai.energy_transition_audit)and not exists(select from furgo_ai.production_text_permits)
 and not exists(select from furgo_ai.text_admission_control where production_enabled)and not exists(select from furgo_ai.cutover_state where active)installation_inert,
 exists(select from furgo_ai.acceptance_round where not enabled and requests=4 and authorized_usd=.0016)lifetime_preserved,
 exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and charged=0 and usage is null and actual_myr is null)unknown_hold_preserved,
 (furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric=456.41943555 and(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric=563.36621355
 and not exists(select from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and balance<>0)synthetic_funds_preserved,
 not furgo_ai.image_accounting_eligible(null::text)and not exists(select from furgo_ai.image_capacity where limit_bytes<>0)
 and not exists(select from furgo_ai.automation_jobs where enabled)
 and not exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')public_controls_disabled,
 not exists(select from furgo_ai.acceptance_sessions where closed_at is null)and not exists(select from furgo_ai.requests where admission_channel<>'acceptance')history_not_promoted,
 md5(pg_get_viewdef('furgo_ai.statement_rows'::regclass,true))='446e2740557a032094d0f061e4eccb23'and not has_table_privilege('authenticated','furgo_ai.statement_rows','SELECT')carryover_statement_matches
)
select jsonb_build_object('project','Furgo Dev / oefhrnzwyocslrtpgnia','director','b8ef59f6-a404-4d5d-8538-b2591c295953',
 'installation_pass',(select all_contracts_match and new_tables_rls and role_boundaries_match and installation_inert and lifetime_preserved and unknown_hold_preserved and synthetic_funds_preserved and public_controls_disabled and history_not_promoted and carryover_statement_matches from flags),
 'flags',(select to_jsonb(f)from flags f),'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),
 'round',(select to_jsonb(a)from furgo_ai.acceptance_round a),'remaining_attempts',96,'remaining_authorized_usd',.4984,
 'carryover_rows',(select count(*)from furgo_ai.legacy_energy_carryover),'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'execution_secret','Must remain false; separate accepted secret evidence, not exposed or asserted by SQL')as verification;
