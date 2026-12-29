-- WP09.7: owner-approved, single synthetic account only. Installation is inert.
-- No existing data/balances/consent/cohort/control/counter changes on installation.
begin;
create table furgo_ai.acceptance_test_scope (
 id boolean primary key default true check(id),
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 pet_id uuid not null check(pet_id='7c496927-3618-499d-8bc3-36523a23766d'::uuid),
 consent_version text not null default 'wp097-synthetic-v1' check(consent_version='wp097-synthetic-v1'),
 enabled boolean not null default false, closed boolean not null default false,
 actor uuid not null, created_at timestamptz not null default clock_timestamp(),
 check(not(closed and enabled))
);
create table furgo_ai.acceptance_test_energy_events (
 id bigint generated always as identity primary key,
 user_id uuid not null check(user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'::uuid),
 service_id text not null check(service_id in('pet_assistant','nutritionist')),
 kind text not null check(kind in('synthetic_allocation','unused_recovery')),
 amount numeric(38,8) not null check(amount>=0),
 before_balance numeric(38,8) not null check(before_balance>=0),
 after_balance numeric(38,8) not null check(after_balance>=0),
 actor uuid not null, sql_operator text not null, occurred_at timestamptz not null default clock_timestamp(),
 unique(service_id,kind),
 check((kind='synthetic_allocation' and before_balance=0 and after_balance=amount and
   amount=case service_id when 'pet_assistant' then 469.47184463 else 563.36621355 end)
 or(kind='unused_recovery' and before_balance-after_balance=amount and after_balance=0))
);
alter table furgo_ai.acceptance_test_scope enable row level security;
alter table furgo_ai.acceptance_test_energy_events enable row level security;
create trigger immutable_acceptance_test_energy before update or delete on furgo_ai.acceptance_test_energy_events
 for each row execute function furgo_ai.immutable_record();
create function furgo_ai.guard_acceptance_test_scope() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Test scope history retained';end if;
 if row(new.id,new.user_id,new.pet_id,new.consent_version,new.actor,new.created_at)
 is distinct from row(old.id,old.user_id,old.pet_id,old.consent_version,old.actor,old.created_at)
 or(old.closed and not new.closed) or(not old.enabled and new.enabled)
 then raise exception 'Test scope identity immutable;closed scope cannot reopen';end if;
 return new;
end$$;
create trigger immutable_acceptance_test_scope before update or delete on furgo_ai.acceptance_test_scope
 for each row execute function furgo_ai.guard_acceptance_test_scope();
-- Reserved synthetic document must NEVER become the public consent policy.
create function furgo_ai.guard_test_consent_publication() returns trigger language plpgsql set search_path='' as $$
begin if new.version='wp097-synthetic-v1' then raise exception 'Synthetic consent cannot be public policy';end if;return new;end$$;
create trigger no_public_synthetic_consent before insert or update on furgo_ai.consent_required
 for each row execute function furgo_ai.guard_test_consent_publication();

alter function furgo_ai.allowed(uuid,text) rename to allowed_before_wp097_scope;
create function furgo_ai.allowed(p_user uuid,p_service text) returns boolean language sql stable security definer set search_path='' as $$
 select case when exists(select from furgo_ai.acceptance_test_scope where enabled) then
 exists(select from furgo_ai.acceptance_test_scope t
 join furgo_ai.services s on s.service_id=p_service
 join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)
 where t.enabled and t.user_id=p_user and c.rollout='disabled'
 and furgo_registration.access_allowed(p_user) is true and furgo_ai.pet_owned(p_user,t.pet_id))
 else furgo_ai.allowed_before_wp097_scope(p_user,p_service) end;
$$;
-- This helper is checked under the lifetime round lock in each trusted admission.
create function furgo_ai.require_test_scope(p_user uuid,p_request uuid) returns void language plpgsql security definer set search_path='' as $$
declare t furgo_ai.acceptance_test_scope%rowtype;
begin
 select * into t from furgo_ai.acceptance_test_scope where id for share;
 if found and(not t.enabled or t.closed or p_user is distinct from t.user_id
 or furgo_registration.access_allowed(p_user) is not true or not furgo_ai.pet_owned(p_user,t.pet_id)
 or not exists(select from furgo_ai.requests r where r.id=p_request and r.user_id=p_user and r.selected_pet_id=t.pet_id))
 then raise exception 'Single-account acceptance scope denied' using errcode='42501';end if;
end$$;

alter function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text) set schema furgo_ai;
alter function furgo_ai.furgo_ai_text_count_claim(uuid,uuid,text,text,text) rename to text_count_claim_before_scope;
revoke all on function furgo_ai.text_count_claim_before_scope(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
create function public.furgo_ai_text_count_claim(p_user uuid,p_request uuid,p_mode text,p_identity text,p_provenance text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform furgo_ai.require_test_scope(p_user,p_request);
 return furgo_ai.text_count_claim_before_scope(p_user,p_request,p_mode,p_identity,p_provenance);
end$$;
revoke all on function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text) to service_role;

alter function public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text) set schema furgo_ai;
alter function furgo_ai.furgo_ai_acceptance_reserve_counted(uuid,uuid,text) rename to acceptance_reserve_counted_before_scope;
revoke all on function furgo_ai.acceptance_reserve_counted_before_scope(uuid,uuid,text) from public,anon,authenticated,service_role;
create function public.furgo_ai_acceptance_reserve_counted(p_user uuid,p_request uuid,p_identity text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform furgo_ai.require_test_scope(p_user,p_request);
 return furgo_ai.acceptance_reserve_counted_before_scope(p_user,p_request,p_identity);
end$$;
revoke all on function public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text) to service_role;

alter function public.furgo_ai_acceptance_claim_counted(uuid,uuid,text) set schema furgo_ai;
alter function furgo_ai.furgo_ai_acceptance_claim_counted(uuid,uuid,text) rename to acceptance_claim_counted_before_scope;
revoke all on function furgo_ai.acceptance_claim_counted_before_scope(uuid,uuid,text) from public,anon,authenticated,service_role;
create function public.furgo_ai_acceptance_claim_counted(p_user uuid,p_request uuid,p_identity text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform furgo_ai.require_test_scope(p_user,p_request);
 return furgo_ai.acceptance_claim_counted_before_scope(p_user,p_request,p_identity);
end$$;
revoke all on function public.furgo_ai_acceptance_claim_counted(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_acceptance_claim_counted(uuid,uuid,text) to service_role;

alter function furgo_ai.consent_allowed(uuid,text) rename to consent_allowed_before_wp097_scope;
create function furgo_ai.consent_allowed(p_user uuid,p_service text) returns boolean language sql stable security definer set search_path='' as $$
 select case when exists(select from furgo_ai.acceptance_test_scope where enabled and user_id=p_user) then
 exists(select from furgo_ai.acceptance_test_scope t join lateral(
 select version,status from furgo_ai.consent_events e where e.user_id=p_user and e.service_id=p_service order by id desc limit 1)e on true
 where t.enabled and t.user_id=p_user and e.version=t.consent_version and e.status='granted')
 else furgo_ai.consent_allowed_before_wp097_scope(p_user,p_service) end;
$$;
alter function public.furgo_ai_consent_status(text) set schema furgo_ai;
alter function furgo_ai.furgo_ai_consent_status(text) rename to consent_status_before_scope;
revoke all on function furgo_ai.consent_status_before_scope(text) from public,anon,authenticated,service_role;
create function public.furgo_ai_consent_status(p_service text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();v text;d text;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then raise exception 'Access denied' using errcode='42501';end if;
 select t.consent_version into v from furgo_ai.acceptance_test_scope t where t.enabled and t.user_id=u;
 if not found then return furgo_ai.consent_status_before_scope(p_service);end if;
 select disclosure into d from furgo_ai.consent_documents where service_id=p_service and version=v;
 if not found then raise exception 'Unknown service' using errcode='22023';end if;
 return jsonb_build_object('version',v,'disclosure',d,'valid',furgo_ai.consent_allowed(u,p_service));
end$$;
alter function public.furgo_ai_set_consent(text,text,boolean,boolean) set schema furgo_ai;
alter function furgo_ai.furgo_ai_set_consent(text,text,boolean,boolean) rename to set_consent_before_scope;
revoke all on function furgo_ai.set_consent_before_scope(text,text,boolean,boolean) from public,anon,authenticated,service_role;
create function public.furgo_ai_set_consent(p_service text,p_version text,p_grant boolean,p_explicit boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();v text;last_event furgo_ai.consent_events%rowtype;state text;
begin
 if u is null or p_service is null or p_grant is null or furgo_registration.current_access_allowed() is not true then raise exception 'Access denied' using errcode='42501';end if;
 perform furgo_ai.consent_lock(u,p_service,true);
 select consent_version into v from furgo_ai.acceptance_test_scope where enabled and user_id=u for share;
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
revoke all on function public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean) to authenticated;

-- Owner-operated only; fixed identity, amount and text, NOT a Director credit API.
create function furgo_ai.setup_wp097_test() returns void language plpgsql security definer set search_path='' as $$
declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';p uuid:='7c496927-3618-499d-8bc3-36523a23766d';
 s text;b numeric;n numeric;d text:='Controlled Furgo AI acceptance testing only. I am authorized to use this synthetic account and Pet Profile. I consent to sending my test prompts, selected synthetic pet context and conversation history to OpenAI for input-token counting and text responses. I will not enter real customer, personal or confidential health data. Responses are general pet information, not veterinary diagnosis or treatment. Counting has no Energy charge; generation reserves and settles Energy using the configured pricing. I may withdraw AI consent and stop the test. This consent does not authorize public AI release.';
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform pg_advisory_xact_lock(hashtextextended('wp097-single-account-setup',0));
 if exists(select from furgo_ai.acceptance_test_scope) then
 if exists(select from furgo_ai.acceptance_test_scope where closed) then raise exception 'Acceptance test is closed';end if;
 return;end if;
 if not exists(select from furgo_ai.acceptance_round where id and not enabled and requests=0 and authorized_usd=0)
 or exists(select from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)where c.rollout<>'disabled' or c.pricing_version is null)
 or not exists(select from furgo_ai.fx_state where singleton and active_version is not null)
 or exists(select from furgo_ai.cutover_state where singleton and active)
 then raise exception 'Initial disabled pricing/FX/round/cutover preconditions failed';end if;
 if furgo_registration.access_allowed(u) is not true or not furgo_ai.pet_owned(u,p)
 or not exists(select from public.user_roles where user_id=u and role='customer')
 or exists(select from public.portal_access where user_id=u)
 then raise exception 'Designated synthetic customer/owned pet required';end if;
 if exists(select from furgo_ai.executions where user_id=u)
 or exists(select from furgo_ai.energy_wallets where user_id=u and balance<>0) then raise exception 'Unexpected pre-existing synthetic financial state';end if;
 insert into furgo_ai.acceptance_test_scope(user_id,pet_id,enabled,actor)values(u,p,true,auth.uid());
 foreach s in array array['pet_assistant','nutritionist'] loop
 insert into furgo_ai.legal_approvals(service_id,version,disclosure,kind)values(s,'wp097-synthetic-v1',d,'major');
 insert into furgo_ai.consent_documents(service_id,version,disclosure,published_by)values(s,'wp097-synthetic-v1',d,auth.uid());
 -- Public consent_required remains untouched; no consent_event is inserted.
 insert into furgo_ai.energy_wallets(user_id,service_id)values(u,s)on conflict do nothing;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s for update;
 if b<>0 then raise exception 'Synthetic wallet changed';end if;
 n:=case s when 'pet_assistant' then 469.47184463 else 563.36621355 end;
 update furgo_ai.energy_wallets set balance=b+n where user_id=u and service_id=s;
 insert into furgo_ai.acceptance_test_energy_events(user_id,service_id,kind,amount,before_balance,after_balance,actor,sql_operator)
 values(u,s,'synthetic_allocation',n,b,b+n,auth.uid(),session_user);
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(auth.uid(),'wp097_synthetic_allocation',s,jsonb_build_object('balance',b),jsonb_build_object('user',u,'pet',p,'balance',b+n,'amount',n,'reason','Owner-approved WP09.7 synthetic-only non-monetary allocation','sql_operator',session_user),1);
 end loop;
 insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version)values(auth.uid(),'wp097_single_account_scope',null,jsonb_build_object('user',u,'pet',p,'enabled',true,'consent_version','wp097-synthetic-v1','public_policy_unchanged',true,'sql_operator',session_user),1);
end$$;
-- Disable first; recovery never releases reservations or fabricates refunds.
-- If any execution is unresolved, unused Energy stays isolated; repeat after
-- supported settlement/recovery. No double credit/reclaim and no counter reset.
create function furgo_ai.close_wp097_test() returns jsonb language plpgsql security definer set search_path='' as $$
declare t furgo_ai.acceptance_test_scope%rowtype;s text;b numeric;c numeric;charged numeric;pending boolean:=false;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 perform 1 from furgo_ai.acceptance_round where id for update;
 select * into strict t from furgo_ai.acceptance_test_scope where id for update;
 update furgo_ai.acceptance_round set enabled=false where id;
 update furgo_ai.acceptance_test_scope set enabled=false,closed=true where id;
 foreach s in array array['pet_assistant','nutritionist'] loop
 perform 1 from furgo_ai.energy_wallets where user_id=t.user_id and service_id=s for update;
 if exists(select from furgo_ai.acceptance_test_energy_events where service_id=s and kind='unused_recovery') then continue;end if;
 if exists(select from furgo_ai.executions where user_id=t.user_id and service_id=s and state not in('settled','released')) then pending:=true;continue;end if;
 select balance into strict b from furgo_ai.energy_wallets where user_id=t.user_id and service_id=s;
 select amount into strict c from furgo_ai.acceptance_test_energy_events where service_id=s and kind='synthetic_allocation';
 select coalesce(sum(e.charged),0)into charged from furgo_ai.execution_entries e where e.user_id=t.user_id and e.service_id=s;
 if b+charged<>c then pending:=true;continue;end if;
 update furgo_ai.energy_wallets set balance=0 where user_id=t.user_id and service_id=s;
 insert into furgo_ai.acceptance_test_energy_events(user_id,service_id,kind,amount,before_balance,after_balance,actor,sql_operator)
 values(t.user_id,s,'unused_recovery',b,b,0,auth.uid(),session_user);
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(auth.uid(),'wp097_unused_synthetic_recovery',s,jsonb_build_object('balance',b),jsonb_build_object('user',t.user_id,'balance',0,'recovered',b,'charged',charged,'sql_operator',session_user),2);
 end loop;
 return jsonb_build_object('scope_enabled',false,'admission_enabled',false,'pending_financial_reconciliation',pending);
end$$;
revoke all on furgo_ai.acceptance_test_scope,furgo_ai.acceptance_test_energy_events from public,anon,authenticated,service_role;
revoke all on sequence furgo_ai.acceptance_test_energy_events_id_seq from public,anon,authenticated,service_role;
revoke all on function furgo_ai.allowed_before_wp097_scope(uuid,text),furgo_ai.allowed(uuid,text),furgo_ai.consent_allowed_before_wp097_scope(uuid,text),furgo_ai.consent_allowed(uuid,text),
 furgo_ai.require_test_scope(uuid,uuid),furgo_ai.guard_acceptance_test_scope(),furgo_ai.guard_test_consent_publication(),furgo_ai.setup_wp097_test(),furgo_ai.close_wp097_test() from public,anon,authenticated,service_role;
commit;
