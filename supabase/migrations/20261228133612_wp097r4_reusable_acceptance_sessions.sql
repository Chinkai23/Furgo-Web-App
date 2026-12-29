-- WP09.7R4: reusable audited sessions; inert installation, no funding/activation.
-- Owner/operator: b8ef59f6-a404-4d5d-8538-b2591c295953.
-- Existing financial algorithms, lifetime counters and closed history unchanged.
begin;
create table furgo_ai.acceptance_sessions (
 id uuid primary key,
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 pet_id uuid not null check(pet_id='7c496927-3618-499d-8bc3-36523a23766d'::uuid),
 consent_version text not null check(consent_version='wp097-synthetic-v1'),
 created_by uuid not null, created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 start_requests integer not null check(start_requests between 0 and 100),
 start_authorized_usd numeric not null check(start_authorized_usd between 0 and .50),
 funding_snapshot jsonb not null,
 closed_at timestamptz, closed_by uuid, close_reason text check(close_reason in('owner','expired')),
 check(expires_at>created_at and expires_at<=created_at+interval '1 hour'),
 check((closed_at is null and closed_by is null and close_reason is null)or(closed_at>=created_at and closed_by is not null and close_reason is not null))
);
create unique index acceptance_one_open_session on furgo_ai.acceptance_sessions((true))where closed_at is null;
create table furgo_ai.acceptance_session_requests (
 request_id uuid primary key references furgo_ai.requests(id),
 session_id uuid not null references furgo_ai.acceptance_sessions(id),
 bound_at timestamptz not null default clock_timestamp()
);
create index acceptance_session_request_session on furgo_ai.acceptance_session_requests(session_id);
create table furgo_ai.acceptance_session_energy_events (
 id bigint generated always as identity primary key,
 session_id uuid not null references furgo_ai.acceptance_sessions(id),
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 service_id text not null check(service_id in('pet_assistant','nutritionist')),
 kind text not null check(kind in('restore','unused_recovery')),
 root_allocation_event bigint not null references furgo_ai.acceptance_test_energy_events(id),
 previous_event bigint references furgo_ai.acceptance_session_energy_events(id),
 amount numeric(38,8)not null check(amount>0),
 before_balance numeric(38,8)not null check(before_balance>=0),
 after_balance numeric(38,8)not null check(after_balance>=0),
 pool_before numeric(38,8)not null check(pool_before>=0), pool_after numeric(38,8)not null check(pool_after>=0),
 held_snapshot numeric(38,8)not null check(held_snapshot>=0),charged_snapshot numeric(38,8)not null check(charged_snapshot>=0),
 actor uuid not null,sql_operator text not null,occurred_at timestamptz not null default clock_timestamp(),
 unique(session_id,service_id,kind),
 check((kind='restore'and after_balance=before_balance+amount and pool_after=pool_before-amount)
 or(kind='unused_recovery'and after_balance=before_balance-amount and pool_after=pool_before+amount))
);
create index acceptance_session_energy_service on furgo_ai.acceptance_session_energy_events(service_id,id);
alter table furgo_ai.acceptance_sessions enable row level security;
alter table furgo_ai.acceptance_session_requests enable row level security;
alter table furgo_ai.acceptance_session_energy_events enable row level security;
create trigger acceptance_session_request_immutable before update or delete on furgo_ai.acceptance_session_requests for each row execute function furgo_ai.immutable_record();
create trigger acceptance_session_energy_immutable before update or delete on furgo_ai.acceptance_session_energy_events for each row execute function furgo_ai.immutable_record();
create function furgo_ai.guard_acceptance_session()returns trigger language plpgsql set search_path=''as $$begin
 if tg_op='DELETE'then raise exception 'Acceptance session history retained';end if;
 if row(new.id,new.user_id,new.pet_id,new.consent_version,new.created_by,new.created_at,new.expires_at,new.start_requests,new.start_authorized_usd,new.funding_snapshot)
 is distinct from row(old.id,old.user_id,old.pet_id,old.consent_version,old.created_by,old.created_at,old.expires_at,old.start_requests,old.start_authorized_usd,old.funding_snapshot)
 or(old.closed_at is not null and new is distinct from old)or new.closed_at is null then raise exception 'Session immutable;closed sessions cannot reopen or extend';end if;
 return new;end$$;
create trigger acceptance_session_immutable before update or delete on furgo_ai.acceptance_sessions for each row execute function furgo_ai.guard_acceptance_session();

-- Callers serialize global-round -> session -> wallet. This function never
-- locks execution rows (settlement owns those before taking the wallet lock).
-- Recovered pool is derived from immutable old/new journals, not fresh credit.
create function furgo_ai.acceptance_funding_state(p_service text)returns jsonb
language plpgsql security definer set search_path=''as $$
declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';root furgo_ai.acceptance_test_energy_events%rowtype;b numeric;h numeric;c numeric;pool numeric;n numeric;begin
 if p_service is null or p_service not in('pet_assistant','nutritionist')then raise exception 'Unknown service'using errcode='22023';end if;
 select *into strict root from furgo_ai.acceptance_test_energy_events where user_id=u and service_id=p_service and kind='synthetic_allocation';
 n:=case p_service when 'pet_assistant'then 469.47184463 else 563.36621355 end;
 if root.amount<>n or root.before_balance<>0 or root.after_balance<>n then raise exception 'Synthetic allocation provenance mismatch'using errcode='23514';end if;
 select balance into strict b from furgo_ai.energy_wallets where user_id=u and service_id=p_service;
 select coalesce(sum(reserved),0)into h from furgo_ai.executions where user_id=u and service_id=p_service and state not in('settled','released');
 select coalesce(sum(charged),0)into c from furgo_ai.execution_entries where user_id=u and service_id=p_service;
 if exists(select from furgo_ai.executions e left join furgo_ai.execution_entries j using(request_id)
 where e.user_id=u and e.service_id=p_service and((e.state in('settled','released')and(j.request_id is null or j.user_id<>e.user_id or j.service_id<>e.service_id or j.reserved<>e.reserved or j.charged<>e.charged))or(e.state not in('settled','released')and j.request_id is not null)))then raise exception 'Execution reconciliation mismatch'using errcode='23514';end if;
 select coalesce(sum(amount),0)into pool from furgo_ai.acceptance_test_energy_events where user_id=u and service_id=p_service and kind='unused_recovery';
 pool:=pool+coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.continuation_energy_events where user_id=u and service_id=p_service),0)
 +coalesce((select sum(case kind when 'unused_recovery'then amount else -amount end)from furgo_ai.acceptance_session_energy_events where user_id=u and service_id=p_service),0);
 if b<0 or h<0 or c<0 or pool<0 or b+h+c+pool<>n then raise exception 'Synthetic conservation not proven;legitimate balances preserved'using errcode='23514';end if;
 return jsonb_build_object('root',root.id,'allocation',n,'balance',b,'held',h,'charged',c,'recovered_pool',pool,'previous_event',(select max(id)from furgo_ai.acceptance_session_energy_events where service_id=p_service));
end$$;

create function furgo_ai.close_acceptance_session(p_session uuid,p_reason text default 'owner')returns jsonb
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
 update furgo_ai.energy_wallets set balance=0 where user_id=t.user_id and service_id=s;
 end if;
 if(v->>'held')::numeric>0 then pending:=true;end if;
 exception when check_violation or no_data_found or too_many_rows then pending:=true;-- Close access even if financial eligibility cannot be proved;never alter those funds.
 end;
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097r4_session_close',jsonb_build_object('session',t.id,'expires_at',t.expires_at),jsonb_build_object('session',t.id,'reason',p_reason,'admission_enabled',false,'pending_financial_reconciliation',pending,'sql_operator',session_user),1);
 return jsonb_build_object('session',t.id,'closed',true,'idempotent',false,'admission_enabled',false,'pending_financial_reconciliation',pending);
end$$;

create function furgo_ai.start_acceptance_session(p_session uuid,p_minutes integer default 45)returns jsonb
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
 or a.requests<>(select count(*)from furgo_ai.text_count_attempts)+(select count(*)from furgo_ai.acceptance_permits)
 or a.authorized_usd<>coalesce((select sum(reserved_usd)from furgo_ai.acceptance_permits),0)
 then raise exception 'Disabled consistent lifetime allowance required;never reset counters';end if;
 if not exists(select from furgo_ai.acceptance_test_scope where id and closed and not enabled and user_id=u and pet_id=pet)
 or not exists(select from furgo_ai.acceptance_continuation where id and closed and not enabled and user_id=u and pet_id=pet)
 or furgo_registration.access_allowed(u)is not true or not furgo_ai.pet_owned(u,pet)
 or not exists(select from public.user_roles where user_id=u and role='customer')or exists(select from public.portal_access where user_id=u)
 then raise exception 'Approved identity/closed-history prerequisites failed'using errcode='42501';end if;
 if(select count(*)from furgo_ai.consent_documents d join lateral(select version,status from furgo_ai.consent_events e where e.user_id=u and e.service_id=d.service_id order by id desc limit 1)e on e.version=d.version and e.status='granted'
 where d.service_id in('pet_assistant','nutritionist')and d.version='wp097-synthetic-v1')<>2 then raise exception 'Existing explicit test consent required'using errcode='42501';end if;
 if exists(select from furgo_ai.cutover_state where active)or furgo_ai.image_accounting_eligible(null::text)
 or exists(select from furgo_ai.image_capacity where limit_bytes<>0)or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')
 then raise exception 'Public/image/automation/cutover controls must remain disabled';end if;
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
 update furgo_ai.energy_wallets set balance=b+pool where user_id=u and service_id=s;
 end if;
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097r4_session_start',states,jsonb_build_object('session',p_session,'minutes',p_minutes,'requests',a.requests,'authorized_usd',a.authorized_usd,'admission_enabled',false,'sql_operator',session_user),1);
 return jsonb_build_object('session',p_session,'idempotent',false,'active',true,'admission_enabled',false,'expires_at',(select expires_at from furgo_ai.acceptance_sessions where id=p_session));
end$$;

create or replace function furgo_ai.current_acceptance_scope(p_user uuid)returns table(user_id uuid,pet_id uuid,consent_version text)
language sql stable security definer set search_path=''as $$
 select t.user_id,t.pet_id,t.consent_version from furgo_ai.acceptance_sessions t where t.user_id=p_user and t.closed_at is null and t.expires_at>clock_timestamp()
 union all
 select t.user_id,t.pet_id,t.consent_version from furgo_ai.acceptance_test_scope t where not exists(select from furgo_ai.acceptance_sessions)and t.user_id=p_user and t.enabled and not t.closed
 union all
 select t.user_id,t.pet_id,t.consent_version from furgo_ai.acceptance_continuation t where not exists(select from furgo_ai.acceptance_sessions)and t.user_id=p_user and t.enabled and not t.closed and t.expires_at>clock_timestamp();
$$;
create or replace function furgo_ai.allowed(p_user uuid,p_service text)returns boolean language sql stable security definer set search_path=''as $$
 select case when exists(select from furgo_ai.acceptance_sessions)or exists(select from furgo_ai.acceptance_test_scope where enabled)or exists(select from furgo_ai.acceptance_continuation where enabled and not closed)then
 exists(select from furgo_ai.current_acceptance_scope(p_user)t join furgo_ai.services s on s.service_id=p_service join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 where c.rollout='disabled'and furgo_registration.access_allowed(p_user)is true and furgo_ai.pet_owned(p_user,t.pet_id))
 else furgo_ai.allowed_before_wp097_scope(p_user,p_service)end;
$$;
create function furgo_ai.bind_acceptance_session_request()returns trigger language plpgsql security definer set search_path=''as $$
declare s uuid;begin
 select id into s from furgo_ai.acceptance_sessions where user_id=new.user_id and pet_id=new.selected_pet_id and closed_at is null and expires_at>clock_timestamp();
 if found then insert into furgo_ai.acceptance_session_requests(request_id,session_id)values(new.id,s);end if;return new;
end$$;
create trigger request_acceptance_session after insert on furgo_ai.requests for each row execute function furgo_ai.bind_acceptance_session_request();
create or replace function furgo_ai.require_test_scope(p_user uuid,p_request uuid)returns void language plpgsql security definer set search_path=''as $$
begin
 if exists(select from furgo_ai.acceptance_sessions)then
 if not exists(select from furgo_ai.acceptance_session_requests b join furgo_ai.acceptance_sessions s on s.id=b.session_id join furgo_ai.requests r on r.id=b.request_id
 where b.request_id=p_request and r.user_id=p_user and s.user_id=p_user and r.selected_pet_id=s.pet_id and s.closed_at is null and s.expires_at>clock_timestamp()
 and furgo_registration.access_allowed(p_user)is true and furgo_ai.pet_owned(p_user,s.pet_id))then raise exception 'Active admitting session required'using errcode='42501';end if;
 elsif not exists(select from furgo_ai.current_acceptance_scope(p_user)t join furgo_ai.requests r on r.id=p_request where r.user_id=p_user and r.selected_pet_id=t.pet_id and furgo_registration.access_allowed(p_user)is true and furgo_ai.pet_owned(p_user,t.pet_id))then
 if exists(select from furgo_ai.acceptance_test_scope)or exists(select from furgo_ai.acceptance_continuation)then raise exception 'Single-account acceptance scope denied'using errcode='42501';end if;
 end if;
end$$;
-- Retain the original pet/image/consent/Stop authorization unchanged beneath
-- a request-to-session fence. Settlement is deliberately not wrapped or reset.
alter function public.furgo_ai_execution_authorized(uuid)set schema furgo_ai;
alter function furgo_ai.furgo_ai_execution_authorized(uuid)rename to execution_authorized_before_sessions;
create function public.furgo_ai_execution_authorized(p_request uuid)returns boolean language sql security definer set search_path=''as $$
 select furgo_ai.execution_authorized_before_sessions(p_request)is true and(not exists(select from furgo_ai.acceptance_sessions)or
 exists(select from furgo_ai.acceptance_session_requests b join furgo_ai.acceptance_sessions s on s.id=b.session_id where b.request_id=p_request and s.closed_at is null and s.expires_at>clock_timestamp())and exists(select from furgo_ai.acceptance_round where id and enabled));
$$;
revoke all on furgo_ai.acceptance_sessions,furgo_ai.acceptance_session_requests,furgo_ai.acceptance_session_energy_events from public,anon,authenticated,service_role;
revoke all on sequence furgo_ai.acceptance_session_energy_events_id_seq from public,anon,authenticated,service_role;
revoke all on function furgo_ai.guard_acceptance_session(),furgo_ai.acceptance_funding_state(text),furgo_ai.start_acceptance_session(uuid,integer),furgo_ai.close_acceptance_session(uuid,text),furgo_ai.bind_acceptance_session_request(),furgo_ai.current_acceptance_scope(uuid),furgo_ai.allowed(uuid,text),furgo_ai.require_test_scope(uuid,uuid),furgo_ai.execution_authorized_before_sessions(uuid)from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_execution_authorized(uuid)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_execution_authorized(uuid)to service_role;
commit;
