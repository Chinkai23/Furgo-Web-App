-- WP09.7R2 approved continuation. Inert installation: no rows, credits or activation.
begin;
create table furgo_ai.acceptance_continuation (
 id boolean primary key default true check(id),
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 pet_id uuid not null check(pet_id='7c496927-3618-499d-8bc3-36523a23766d'::uuid),
 consent_version text not null default 'wp097-synthetic-v1'check(consent_version='wp097-synthetic-v1'),
 enabled boolean not null default false,closed boolean not null default false,
 actor uuid not null,created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 check(expires_at>created_at and expires_at<=created_at+interval '1 hour'),check(not(closed and enabled))
);
create table furgo_ai.continuation_energy_events (
 id bigint generated always as identity primary key,
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 service_id text not null check(service_id in('pet_assistant','nutritionist')),
 source_recovery_event bigint not null references furgo_ai.acceptance_test_energy_events(id),
 kind text not null check(kind in('restore','unused_recovery')),
 amount numeric(38,8)not null check(amount>=0),before_balance numeric(38,8)not null check(before_balance>=0),after_balance numeric(38,8)not null check(after_balance>=0),
 actor uuid not null,sql_operator text not null,occurred_at timestamptz not null default clock_timestamp(),
 unique(source_recovery_event,kind),unique(service_id,kind),
 check((kind='restore'and before_balance=0 and after_balance=amount and amount=case service_id when 'pet_assistant'then 469.47184463 else 563.36621355 end)
 or(kind='unused_recovery'and before_balance-after_balance=amount and after_balance=0))
);
alter table furgo_ai.acceptance_continuation enable row level security;
alter table furgo_ai.continuation_energy_events enable row level security;
create trigger continuation_energy_immutable before update or delete on furgo_ai.continuation_energy_events for each row execute function furgo_ai.immutable_record();
create function furgo_ai.guard_continuation()returns trigger language plpgsql set search_path=''as $$begin
 if tg_op='DELETE'then raise exception 'Continuation history retained';end if;
 if row(new.id,new.user_id,new.pet_id,new.consent_version,new.actor,new.created_at,new.expires_at)is distinct from row(old.id,old.user_id,old.pet_id,old.consent_version,old.actor,old.created_at,old.expires_at)
 or(old.closed and not new.closed)or(not old.enabled and new.enabled)then raise exception 'Continuation identity/expiry immutable;cannot reopen';end if;return new;end$$;
create trigger continuation_immutable before update or delete on furgo_ai.acceptance_continuation for each row execute function furgo_ai.guard_continuation();
create function furgo_ai.current_acceptance_scope(p_user uuid)returns table(user_id uuid,pet_id uuid,consent_version text)
language sql stable security definer set search_path=''as $$
 select t.user_id,t.pet_id,t.consent_version from furgo_ai.acceptance_test_scope t where t.user_id=p_user and t.enabled and not t.closed
 union all
 select t.user_id,t.pet_id,t.consent_version from furgo_ai.acceptance_continuation t where t.user_id=p_user and t.enabled and not t.closed and t.expires_at>clock_timestamp();
$$;
create or replace function furgo_ai.allowed(p_user uuid,p_service text)returns boolean language sql stable security definer set search_path=''as $$
 select case when exists(select from furgo_ai.acceptance_test_scope where enabled)or exists(select from furgo_ai.acceptance_continuation where enabled and not closed)then
 exists(select from furgo_ai.current_acceptance_scope(p_user)t join furgo_ai.services s on s.service_id=p_service
 join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 where c.rollout='disabled'and furgo_registration.access_allowed(p_user)is true and furgo_ai.pet_owned(p_user,t.pet_id))
 else furgo_ai.allowed_before_wp097_scope(p_user,p_service)end;
$$;
create or replace function furgo_ai.require_test_scope(p_user uuid,p_request uuid)returns void language plpgsql security definer set search_path=''as $$
declare t record;begin
 perform 1 from furgo_ai.acceptance_test_scope where id for share;
 perform 1 from furgo_ai.acceptance_continuation where id for share;
 select *into t from furgo_ai.current_acceptance_scope(p_user);
 if not found then
 if exists(select from furgo_ai.acceptance_test_scope)or exists(select from furgo_ai.acceptance_continuation)then raise exception 'Single-account acceptance scope denied'using errcode='42501';end if;return;end if;
 if furgo_registration.access_allowed(p_user)is not true or not furgo_ai.pet_owned(p_user,t.pet_id)
 or not exists(select from furgo_ai.requests r where r.id=p_request and r.user_id=p_user and r.selected_pet_id=t.pet_id)
 then raise exception 'Single-account acceptance scope denied'using errcode='42501';end if;
end$$;
create or replace function furgo_ai.consent_allowed(p_user uuid,p_service text) returns boolean language sql stable security definer set search_path='' as $$
 select case when exists(select from furgo_ai.current_acceptance_scope(p_user)) then
 exists(select from furgo_ai.current_acceptance_scope(p_user)t join lateral(
 select version,status from furgo_ai.consent_events e where e.user_id=p_user and e.service_id=p_service order by id desc limit 1)e on true
 where t.user_id=p_user and e.version=t.consent_version and e.status='granted')
 else furgo_ai.consent_allowed_before_wp097_scope(p_user,p_service) end;
$$;

create or replace function public.furgo_ai_consent_status(p_service text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();v text;d text;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then raise exception 'Access denied' using errcode='42501';end if;
 select t.consent_version into v from furgo_ai.current_acceptance_scope(u)t;
 if not found then return furgo_ai.consent_status_before_scope(p_service);end if;
 select disclosure into d from furgo_ai.consent_documents where service_id=p_service and version=v;
 if not found then raise exception 'Unknown service' using errcode='22023';end if;
 return jsonb_build_object('version',v,'disclosure',d,'valid',furgo_ai.consent_allowed(u,p_service));
end$$;

create or replace function public.furgo_ai_set_consent(p_service text,p_version text,p_grant boolean,p_explicit boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();v text;last_event furgo_ai.consent_events%rowtype;state text;
begin
 if u is null or p_service is null or p_grant is null or furgo_registration.current_access_allowed() is not true then raise exception 'Access denied' using errcode='42501';end if;
 perform furgo_ai.consent_lock(u,p_service,true);
 perform 1 from furgo_ai.acceptance_test_scope where id for share;
 perform 1 from furgo_ai.acceptance_continuation where id for share;
 select t.consent_version into v from furgo_ai.current_acceptance_scope(u)t;
 if not found then return furgo_ai.set_consent_before_scope(p_service,p_version,p_grant,p_explicit);end if;
 if not exists(select from furgo_ai.consent_documents where service_id=p_service and version=v) then raise exception 'Unknown service' using errcode='22023';end if;
 select * into last_event from furgo_ai.consent_events where user_id=u and service_id=p_service order by id desc limit 1;
 if p_grant then
 if p_explicit is not true or p_version is distinct from v then raise exception 'Explicit current consent required' using errcode='42501';end if;state:='granted';
 else
 if last_event.id is null then return jsonb_build_object('valid',false);end if;
 v:=last_event.version;state:='withdrawn';end if;
 if last_event.status is distinct from state or last_event.version is distinct from v then
 insert into furgo_ai.consent_events(user_id,service_id,version,status)values(u,p_service,v,state);end if;
 return jsonb_build_object('valid',furgo_ai.consent_allowed(u,p_service));
end$$;


create function furgo_ai.setup_wp097r2_continuation()returns void language plpgsql security definer set search_path=''as $$
declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';p uuid:='7c496927-3618-499d-8bc3-36523a23766d';s text;b numeric;n numeric;source bigint;t furgo_ai.acceptance_continuation%rowtype;begin
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required'using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into t from furgo_ai.acceptance_continuation where id for update;
 if found then if t.closed or t.expires_at<=clock_timestamp()then raise exception 'Continuation closed or expired';end if;return;end if;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=2 and authorized_usd=.0008)
 or not exists(select from furgo_ai.acceptance_test_scope where id and closed and not enabled and user_id=u and pet_id=p)
 or furgo_registration.access_allowed(u)is not true or not furgo_ai.pet_owned(u,p)
 or not exists(select from public.user_roles where user_id=u and role='customer')or exists(select from public.portal_access where user_id=u)
 then raise exception 'Approved continuation identity/round/closed-scope preconditions failed';end if;
 if exists(select from furgo_ai.executions where user_id=u and state not in('settled','released'))
 or(select coalesce(sum(charged),0)from furgo_ai.execution_entries where user_id=u)<>0
 or exists(select from furgo_ai.energy_wallets where user_id=u and balance<>0)
 then raise exception 'Original financial recovery required';end if;
 if exists(select from furgo_ai.cutover_state where active)or furgo_ai.image_accounting_eligible(null::text)
 or exists(select from furgo_ai.image_capacity where limit_bytes<>0)or exists(select from furgo_ai.automation_jobs where enabled)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled')
 then raise exception 'Public/financial/image/automation controls must remain disabled';end if;
 insert into furgo_ai.acceptance_continuation(user_id,pet_id,enabled,actor,expires_at)values(u,p,true,auth.uid(),clock_timestamp()+interval '45 minutes');
 foreach s in array array['pet_assistant','nutritionist']loop
 n:=case s when 'pet_assistant'then 469.47184463 else 563.36621355 end;
 select id into source from furgo_ai.acceptance_test_energy_events where user_id=u and service_id=s and kind='unused_recovery'and amount=n and before_balance=n and after_balance=0;
 if not found then raise exception 'Exact original audited recovery required';end if;
 insert into furgo_ai.energy_wallets(user_id,service_id)values(u,s)on conflict do nothing;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s for update;
 if b<>0 then raise exception 'Wallet changed';end if;
 insert into furgo_ai.continuation_energy_events(user_id,service_id,source_recovery_event,kind,amount,before_balance,after_balance,actor,sql_operator)values(u,s,source,'restore',n,b,n,auth.uid(),session_user);
 update furgo_ai.energy_wallets set balance=n where user_id=u and service_id=s;
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)values(auth.uid(),'wp097r2_restore_recovered_energy',s,jsonb_build_object('balance',b),jsonb_build_object('user',u,'source_recovery_event',source,'restored',n,'balance',n,'reason','Owner-approved one-time continuation;no duplicate original allocation','sql_operator',session_user),1);
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097r2_continuation',null,jsonb_build_object('user',u,'pet',p,'expires_at',(select expires_at from furgo_ai.acceptance_continuation),'original_scope_unchanged',true,'sql_operator',session_user),1);
end$$;
create function furgo_ai.close_wp097r2_continuation()returns jsonb language plpgsql security definer set search_path=''as $$
declare t furgo_ai.acceptance_continuation%rowtype;s text;b numeric;c numeric;charged numeric;source bigint;pending boolean:=false;begin
 if furgo_ai.is_director()is not true then raise exception 'Registered Director required'using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 select *into strict t from furgo_ai.acceptance_continuation where id for update;
 update furgo_ai.acceptance_round set enabled=false where id;
 update furgo_ai.acceptance_continuation set enabled=false,closed=true where id;
 foreach s in array array['pet_assistant','nutritionist']loop
 perform 1 from furgo_ai.energy_wallets where user_id=t.user_id and service_id=s for update;
 if exists(select from furgo_ai.continuation_energy_events where service_id=s and kind='unused_recovery')then continue;end if;
 if exists(select from furgo_ai.executions where user_id=t.user_id and service_id=s and state not in('settled','released'))then pending:=true;continue;end if;
 select balance into strict b from furgo_ai.energy_wallets where user_id=t.user_id and service_id=s;
 select amount,source_recovery_event into strict c,source from furgo_ai.continuation_energy_events where service_id=s and kind='restore';
 select coalesce(sum(e.charged),0)into charged from furgo_ai.execution_entries e where e.user_id=t.user_id and e.service_id=s;
 if b+charged<>c then pending:=true;continue;end if;
 update furgo_ai.energy_wallets set balance=0 where user_id=t.user_id and service_id=s;
 insert into furgo_ai.continuation_energy_events(user_id,service_id,source_recovery_event,kind,amount,before_balance,after_balance,actor,sql_operator)values(t.user_id,s,source,'unused_recovery',b,b,0,auth.uid(),session_user);
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)values(auth.uid(),'wp097r2_unused_recovery',s,jsonb_build_object('balance',b),jsonb_build_object('user',t.user_id,'recovered',b,'charged',charged,'source_recovery_event',source,'balance',0,'sql_operator',session_user),2);
 end loop;
 return jsonb_build_object('scope_enabled',false,'admission_enabled',false,'pending_financial_reconciliation',pending);
end$$;
revoke all on furgo_ai.acceptance_continuation,furgo_ai.continuation_energy_events from public,anon,authenticated,service_role;
revoke all on sequence furgo_ai.continuation_energy_events_id_seq from public,anon,authenticated,service_role;
revoke all on function furgo_ai.guard_continuation(),furgo_ai.current_acceptance_scope(uuid),furgo_ai.setup_wp097r2_continuation(),furgo_ai.close_wp097r2_continuation(),furgo_ai.allowed(uuid,text),furgo_ai.require_test_scope(uuid,uuid),furgo_ai.consent_allowed(uuid,text)from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean)to authenticated;
commit;
