-- WP08.2B: local management only. No scheduler, provider dispatch or production activation.
begin;
alter table furgo_ai.dashboard_budgets rename to dashboard_budget_initial;
create table furgo_ai.budget_versions(scope text not null,version bigint not null,daily_myr numeric(18,8) not null check(daily_myr>0),monthly_myr numeric(18,8) not null check(monthly_myr>0),actor uuid,created_at timestamptz not null default now(),primary key(scope,version),check(scope in ('overall','pet_assistant','nutritionist')));
insert into furgo_ai.budget_versions select scope,1,daily_myr,monthly_myr,null,now() from furgo_ai.dashboard_budget_initial;
create view furgo_ai.dashboard_budgets as select distinct on(scope) scope,daily_myr,monthly_myr from furgo_ai.budget_versions order by scope,version desc;
create function public.furgo_ai_save_budget(p_scope text,p_expected bigint,p_daily numeric,p_monthly numeric) returns bigint language plpgsql security definer set search_path='' as $$
declare old furgo_ai.budget_versions;v bigint;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if furgo_ai.valid_decimal(p_daily,9999999999) is not true or furgo_ai.valid_decimal(p_monthly,9999999999) is not true or p_daily<>trunc(p_daily,8) or p_monthly<>trunc(p_monthly,8) then raise exception 'Invalid budget' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('ai_budget_'||p_scope,0));
 select * into old from furgo_ai.budget_versions where scope=p_scope order by version desc limit 1;
 if not found or old.version is distinct from p_expected then raise exception 'Budget changed' using errcode='40001';end if;
 v:=old.version+1;insert into furgo_ai.budget_versions values(p_scope,v,p_daily,p_monthly,auth.uid(),now());
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version) values(auth.uid(),'alert_only_budget',p_scope,to_jsonb(old),jsonb_build_object('daily',p_daily::text,'monthly',p_monthly::text,'protection','Alert Only'),v);
 return v;
end $$;
create table furgo_ai.alert_events(id uuid primary key default gen_random_uuid(),category text not null,scope text not null,period text not null,period_start date not null,threshold integer not null,key text not null,usage_myr numeric,budget_myr numeric,budget_version bigint,created_at timestamptz not null default now(),unique(category,scope,period,period_start,threshold,key));
create table furgo_ai.alert_deliveries(alert_id uuid references furgo_ai.alert_events,recipient uuid not null,primary key(alert_id,recipient));
do $$declare expr text;begin
 select pg_get_expr(conbin,conrelid) into expr from pg_constraint where conrelid='public.portal_notifications'::regclass and conname='portal_notifications_event_type_check';
 alter table public.portal_notifications drop constraint portal_notifications_event_type_check;
 execute 'alter table public.portal_notifications add constraint portal_notifications_event_type_check check (('||expr||') or event_type in (''ai_budget'',''ai_fx_failure'',''ai_provider_availability''))';
end$$;
create function public.furgo_ai_notification_authorized() returns boolean language sql stable security definer set search_path='' as $$select furgo_ai.is_director()$$;
revoke all on function public.furgo_ai_notification_authorized() from public,anon,service_role;grant execute on function public.furgo_ai_notification_authorized() to authenticated;
create policy ai_notification_director_only on public.portal_notifications as restrictive for all to authenticated using(event_type not in ('ai_budget','ai_fx_failure','ai_provider_availability') or public.furgo_ai_notification_authorized()) with check(event_type not in ('ai_budget','ai_fx_failure','ai_provider_availability') or public.furgo_ai_notification_authorized());
create function public.furgo_ai_evaluate_alerts() returns integer language plpgsql security definer set search_path='' as $$
declare b record;m jsonb;pr text;t integer;used numeric;lim numeric;start_day date;aid uuid;recipient uuid;n integer:=0;fx record;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 for b in select distinct on(scope) * from furgo_ai.budget_versions order by scope,version desc loop
 foreach pr in array array['day','month'] loop
 select x->'values' into m from jsonb_array_elements(public.furgo_ai_management_dashboard()->'metrics')x where x->>'scope'=b.scope and x->>'period'=pr;
 used:=(m->>'recorded_api_cost_myr')::numeric;lim:=case pr when 'day' then b.daily_myr else b.monthly_myr end;
 start_day:=case pr when 'day' then furgo_ai.local_day(now()) else date_trunc('month',now() at time zone 'Asia/Kuala_Lumpur')::date end;
 foreach t in array array[80,90,100] loop
 if used*100>=lim*t then
 insert into furgo_ai.alert_events(category,scope,period,period_start,threshold,key,usage_myr,budget_myr,budget_version) values('ai_budget',b.scope,pr,start_day,t,'period',used,lim,b.version) on conflict do nothing;
 end if;end loop;end loop;end loop;
 select * into fx from furgo_ai.fx_failures order by created_at desc limit 1;
 if found and not exists(select from furgo_ai.fx_rates f join furgo_ai.fx_state st on st.active_version=f.version where f.created_at>=fx.created_at) then
 insert into furgo_ai.alert_events(category,scope,period,period_start,threshold,key) values('ai_fx_failure','overall','event',furgo_ai.local_day(fx.created_at),0,fx.id::text) on conflict do nothing;
 end if;
 insert into furgo_ai.alert_events(category,scope,period,period_start,threshold,key)
 select 'ai_provider_availability',s.service_id,'configuration',furgo_ai.local_day(c.created_at),0,c.version::text from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version) where c.rollout='disabled' or not exists(select from furgo_ai.mode_versions m where m.service_id=s.service_id and m.config_version=s.active_version and m.enabled) on conflict do nothing;
 for b in select * from furgo_ai.alert_events loop
 for recipient in select p.user_id from public.portal_access p where p.level='director' and furgo_registration.access_allowed(p.user_id) loop
 insert into furgo_ai.alert_deliveries values(b.id,recipient) on conflict do nothing returning alert_id into aid;
 if found then
 insert into public.portal_notifications(recipient_user_id,event_type,title,message,entity_id) values(recipient,b.category,
 case b.category when 'ai_budget' then 'AI budget threshold '||b.threshold||'%' when 'ai_fx_failure' then 'AI FX update failed' else 'AI configured unavailable' end,
 case b.category when 'ai_budget' then b.scope||' '||b.period||' starting '||b.period_start||': recorded usage RM'||b.usage_myr||' / RM'||b.budget_myr||' (budget v'||b.budget_version||'). Alert Only; unresolved costs excluded.' when 'ai_fx_failure' then 'FX automatic update failed. Last valid rate retained; no automatic suspension.' else b.scope||' configuration '||b.key||' is unavailable. This is configuration status, not a provider health probe.' end,b.id::text) on conflict do nothing;n:=n+1;
 end if;end loop;end loop;
 return n;
end $$;
create table furgo_ai.legal_approvals(service_id text not null,version text not null,disclosure text not null,kind text not null check(kind in ('major','correction')));
insert into furgo_ai.legal_approvals select service_id,version,disclosure,'major' from furgo_ai.consent_documents;
create table furgo_ai.privacy_drafts(id uuid primary key default gen_random_uuid(),service_id text not null references furgo_ai.services,version text not null,kind text not null check(kind in ('major','correction')),disclosure text not null check(char_length(disclosure) between 1 and 20000),actor uuid not null,created_at timestamptz not null default now());
create table furgo_ai.consent_corrections(service_id text not null,version text not null,revision bigint generated always as identity,disclosure text not null,primary key(service_id,revision));
create table furgo_ai.consent_reviews(event_id bigint primary key references furgo_ai.consent_events,actor uuid not null,created_at timestamptz not null default now());
create function furgo_ai.guard_approved_legal() returns trigger language plpgsql security definer set search_path='' as $$begin
 if not exists(select from furgo_ai.legal_approvals a where a.service_id=new.service_id and a.version=new.version and a.disclosure=new.disclosure) then raise exception 'Owner-approved legal text required; draft cannot be published' using errcode='42501';end if;return new;end$$;
create trigger approved_legal_only before insert on furgo_ai.consent_documents for each row execute function furgo_ai.guard_approved_legal();
create trigger approved_correction_only before insert on furgo_ai.consent_corrections for each row execute function furgo_ai.guard_approved_legal();
create function public.furgo_ai_privacy_draft(p_service text,p_version text,p_kind text,p_text text) returns uuid language plpgsql security definer set search_path='' as $$declare k uuid;begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if p_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$' or p_text is null or char_length(btrim(p_text)) not between 1 and 20000 then raise exception 'Invalid draft' using errcode='22023';end if;
 insert into furgo_ai.privacy_drafts(service_id,version,kind,disclosure,actor) values(p_service,p_version,p_kind,btrim(p_text),auth.uid()) returning id into k;
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version) values(auth.uid(),'unpublished_privacy_draft',p_service,null,jsonb_build_object('draft',k,'version',p_version,'kind',p_kind,'text',btrim(p_text)),1);return k;
end$$;
create function public.furgo_ai_apply_privacy(p_draft uuid,p_expected text) returns void language plpgsql security definer set search_path='' as $$declare d furgo_ai.privacy_drafts;v text;begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 select * into strict d from furgo_ai.privacy_drafts where id=p_draft;
 select version into v from furgo_ai.consent_required where service_id=d.service_id for update;
 if v is distinct from p_expected then raise exception 'Consent changed' using errcode='40001';end if;
 if not exists(select from furgo_ai.legal_approvals a where a.service_id=d.service_id and a.version=d.version and a.disclosure=d.disclosure and a.kind=d.kind) then raise exception 'Owner-approved legal text required' using errcode='42501';end if;
 if d.kind='major' then
 if d.version=v then raise exception 'Major revision requires a new version' using errcode='22023';end if;
 perform public.furgo_ai_publish_consent(d.service_id,d.version,d.disclosure,v);
 else
 if d.version is distinct from v then raise exception 'Correction must retain current major version' using errcode='22023';end if;
 insert into furgo_ai.consent_corrections(service_id,version,disclosure) values(d.service_id,d.version,d.disclosure);
 end if;
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version) values(auth.uid(),'approved_consent_'||d.kind,d.service_id,jsonb_build_object('required_version',v),jsonb_build_object('version',d.version,'draft',d.id,'text',d.disclosure),coalesce((select max(revision) from furgo_ai.consent_corrections where service_id=d.service_id),1));
end$$;
create function public.furgo_ai_review_consent(p_event bigint) returns void language plpgsql security definer set search_path='' as $$begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 insert into furgo_ai.consent_reviews values(p_event,auth.uid(),now()) on conflict do nothing;
 if found then insert into furgo_ai.settings_audit(actor,setting,previous_value,new_value,version) values(auth.uid(),'consent_record_review',null,jsonb_build_object('event',p_event,'reviewed',true),p_event);end if;end$$;
create function public.furgo_ai_set_rollout(p_service text,p_expected bigint,p_rollout text) returns bigint language plpgsql security definer set search_path='' as $$declare modes jsonb;begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 select jsonb_agg(jsonb_build_object('mode',m.mode,'model_id',m.model_id,'reasoning',m.reasoning,'display_name',m.display_name,'enabled',m.enabled)) into modes from furgo_ai.mode_versions m where service_id=p_service and config_version=p_expected;
 return public.furgo_ai_configure(p_service,p_expected,p_rollout,modes);
end$$;
create function public.furgo_ai_controls_state() returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 return jsonb_build_object('budgets',(select jsonb_agg(to_jsonb(x)) from(select distinct on(scope)*from furgo_ai.budget_versions order by scope,version desc)x),
 'alerts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from(select *from furgo_ai.alert_events order by created_at desc limit 100)x),
 'services',public.furgo_ai_management()->'services',
 'privacy',(select jsonb_agg(jsonb_build_object('service',r.service_id,'version',r.version,'disclosure',coalesce((select disclosure from furgo_ai.consent_corrections c where c.service_id=r.service_id and c.version=r.version order by revision desc limit 1),d.disclosure),'granted',(select count(*)from(select distinct on(user_id)*from furgo_ai.consent_events e where e.service_id=r.service_id order by user_id,id desc)x where x.status='granted' and x.version=r.version),'withdrawals',(select count(*)from furgo_ai.consent_events e where e.service_id=r.service_id and status='withdrawn'))) from furgo_ai.consent_required r left join furgo_ai.consent_documents d on(d.service_id,d.version)=(r.service_id,r.version)),
 'drafts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]')from(select *from furgo_ai.privacy_drafts order by created_at desc limit 30)x),
 'records',(select coalesce(jsonb_agg(to_jsonb(x)),'[]')from(select e.id,e.service_id,e.version,e.status,e.occurred_at as created_at,exists(select from furgo_ai.consent_reviews r where r.event_id=e.id) reviewed from furgo_ai.consent_events e order by id desc limit 50)x),
 'audit',(select coalesce(jsonb_agg(to_jsonb(x)),'[]')from(select *from furgo_ai.settings_audit order by id desc limit 100)x));end$$;
create or replace function public.furgo_ai_consent_status(p_service text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); v text; d text;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
   raise exception 'Access denied' using errcode='42501'; end if;
 select r.version,c.disclosure into v,d from furgo_ai.consent_required r
 left join furgo_ai.consent_documents c on (c.service_id,c.version)=(r.service_id,r.version)
 where r.service_id=p_service;
 if not found then raise exception 'Unknown service' using errcode='22023'; end if;
 select coalesce((select disclosure from furgo_ai.consent_corrections where service_id=p_service and version=v order by revision desc limit 1),d) into d;
 return jsonb_build_object('version',v,'disclosure',d,'valid',furgo_ai.consent_allowed(u,p_service));
end;
$$;
alter table furgo_ai.reward_versions add column claim_interval integer not null default 1 check(claim_interval between 1 and 7);
create table furgo_ai.reward_intervals(service_id text not null references furgo_ai.services,version bigint not null,effective_day date not null,claim_interval integer not null check(claim_interval between 1 and 7),actor uuid,primary key(service_id,version));
insert into furgo_ai.reward_intervals select service_id,1,'1900-01-01',1,null from furgo_ai.services;
create table furgo_ai.reward_cycles(claim_id uuid primary key references furgo_ai.reward_claims, user_id uuid not null,service_id text not null,claim_day date not null,next_day date not null,claim_interval integer not null check(claim_interval between 1 and 7));
insert into furgo_ai.reward_cycles select id,user_id,service_id,claim_day,claim_day+1,1 from furgo_ai.reward_claims;
create function furgo_ai.claim_cycle() returns trigger language plpgsql security definer set search_path='' as $$declare days integer;begin select claim_interval into strict days from furgo_ai.reward_intervals where service_id=new.service_id and effective_day<=new.claim_day order by effective_day desc,version desc limit 1;insert into furgo_ai.reward_cycles values(new.id,new.user_id,new.service_id,new.claim_day,new.claim_day+days,days);return new;end$$;
create trigger freeze_reward_cycle after insert on furgo_ai.reward_claims for each row execute function furgo_ai.claim_cycle();
create or replace function public.furgo_ai_claim(p_service text,p_operation uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid; eb numeric; ea numeric; d date; local_time timestamp; cfg furgo_ai.reward_versions%rowtype;
 t furgo_ai.financial_ledger%rowtype; claim uuid;
begin
 u := furgo_ai.require_financial_access(p_service);
 if p_operation is null then raise exception 'Operation required' using errcode='22023'; end if;
 insert into furgo_ai.energy_wallets(user_id,service_id) values(u,p_service) on conflict do nothing;
 select balance into strict eb from furgo_ai.energy_wallets where user_id=u and service_id=p_service for update;
 select * into t from furgo_ai.financial_ledger where user_id=u and operation_id=p_operation;
 if found then
   if t.kind<>'daily_reward' or t.service_id<>p_service then
     raise exception 'Operation identity conflict' using errcode='23505'; end if;
   return jsonb_build_object('transaction',t.id,'claim',t.related_claim,'energy',t.energy_after::text,'replayed',true);
 end if;
 local_time := clock_timestamp() at time zone 'Asia/Kuala_Lumpur'; d := local_time::date;
 select * into strict cfg from furgo_ai.reward_versions where kind=p_service and effective_day<=d
 order by effective_day desc limit 1;
 if not cfg.enabled or extract(hour from local_time)*60+extract(minute from local_time)<cfg.reset_minute then
   raise exception 'Reward unavailable' using errcode='42501'; end if;
 if exists(select from furgo_ai.reward_cycles where user_id=u and service_id=p_service and next_day>d) then
   raise exception 'Daily reward already claimed' using errcode='23505'; end if;
 ea := eb+cfg.amount;
 if ea >= 1e30::numeric then raise exception 'Energy storage limit exceeded' using errcode='22003'; end if;
 insert into furgo_ai.reward_claims(user_id,service_id,claim_day,reward_version,amount)
 values(u,p_service,d,cfg.version,cfg.amount) returning id into claim;
 insert into furgo_ai.first_claims values(u,p_service,claim,d) on conflict do nothing;
 update furgo_ai.energy_wallets set balance=ea where user_id=u and service_id=p_service;
 insert into furgo_ai.financial_ledger(user_id,service_id,operation_id,kind,source,energy_before,energy_after,energy_amount,related_claim)
 values(u,p_service,p_operation,'daily_reward','daily_free_energy',eb,ea,cfg.amount,claim) returning * into t;
 return jsonb_build_object('transaction',t.id,'claim',claim,'energy',ea::text,'replayed',false);
end;
$$;
create function public.furgo_ai_configure_reward(p_kind text,p_expected bigint,p_enabled boolean,
 p_amount numeric,p_reset_minute integer,p_schedule bigint[],p_interval integer)
returns bigint language plpgsql security definer set search_path = '' as $$
declare old bigint; v bigint; d date := furgo_ai.local_day(now())+1;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('coin_checkin','pet_assistant','nutritionist') or p_enabled is null
   or p_reset_minute is null or p_reset_minute not between 0 and 1439 then
   raise exception 'Invalid reward configuration' using errcode='22023'; end if;
 if p_interval is null or p_interval not between 1 and 7 or (p_kind='coin_checkin' and p_interval<>1) or (p_kind<>'coin_checkin' and p_reset_minute<>0) then raise exception 'Invalid calendar interval; Energy opens at midnight MYT' using errcode='22023';end if;
 if p_kind='coin_checkin' then
   if p_amount is not null or cardinality(p_schedule) is distinct from 7
     or array_position(p_schedule,null) is not null or exists(select from unnest(p_schedule) x where x<=0) then
     raise exception 'Invalid Coin schedule' using errcode='22023'; end if;
 else
   if furgo_ai.valid_decimal(p_amount,999999999999::numeric) is not true or p_amount<>trunc(p_amount,8)
     or p_schedule is not null then raise exception 'Invalid reward amount' using errcode='22023'; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('furgo_ai_reward_'||p_kind,0));
 select max(version) into old from furgo_ai.reward_versions where kind=p_kind;
 if old is distinct from p_expected then raise exception 'Reward version changed' using errcode='40001'; end if;
 -- A pending future version is never overwritten. Schedule subsequent changes on the following day.
 select greatest(d,coalesce(max(effective_day)+1,d)) into d from furgo_ai.reward_versions where kind=p_kind;
 v := old+1;
 insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,amount,reset_minute,coin_schedule,actor,claim_interval)
 values(p_kind,v,d,p_enabled,p_amount,p_reset_minute,p_schedule,auth.uid(),p_interval);
 if p_kind<>'coin_checkin' then
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version) values(auth.uid(),'calendar_reward_interval',p_kind,(select to_jsonb(i)from furgo_ai.reward_intervals i where service_id=p_kind order by version desc limit 1),jsonb_build_object('days',p_interval,'effective_day',furgo_ai.local_day(now())+1),v);
 insert into furgo_ai.reward_intervals values(p_kind,v,furgo_ai.local_day(now())+1,p_interval,auth.uid());
 end if;
 return v;
end;
$$;

create or replace function public.furgo_ai_configure_reward(p_kind text,p_expected bigint,p_enabled boolean,p_amount numeric,p_reset_minute integer,p_schedule bigint[] default null) returns bigint language plpgsql security definer set search_path='' as $$declare days integer;begin if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;select claim_interval into days from furgo_ai.reward_versions where kind=p_kind order by version desc limit 1;return public.furgo_ai_configure_reward(p_kind,p_expected,p_enabled,p_amount,p_reset_minute,p_schedule,coalesce(days,1));end$$;
create or replace function public.furgo_ai_customer_status(p_service text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; t timestamptz:=clock_timestamp(); d date; local_time timestamp;
 c furgo_ai.config_versions%rowtype; rw furgo_ai.reward_versions%rowtype;
 allowed boolean; financial boolean; claimed boolean; first_claim boolean; withdrawn boolean;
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
 select mode into pref from furgo_ai.customer_mode_preferences where user_id=u and service_id=p_service;
 select coalesce(jsonb_agg(jsonb_build_object('mode',m.mode,'display_name',m.display_name,
  'available',m.enabled and financial and c.pricing_version is not null
    and exists(select from furgo_ai.fx_state where singleton and active_version is not null)
    and exists(select from furgo_ai.pricing_models p where (p.service_id,p.version,p.model_id,p.reasoning)=
      (m.service_id,c.pricing_version,m.model_id,m.reasoning))) order by m.mode),'[]'::jsonb)
 into modes from furgo_ai.mode_versions m where m.service_id=p_service and m.config_version=c.version and allowed;
 return jsonb_build_object('service',p_service,'energy',coalesce(eb,0)::text,'coins',coalesce(cb,0)::text,
  'consent',cs,'config_version',c.version::text,'modes',modes,'default_mode',pref,
  'can_generate',financial and (cs->>'valid')::boolean,
  'can_exchange',financial and (cs->>'valid')::boolean,
  'reward',jsonb_build_object('day',d,'amount',rw.amount::text,'claimed',claimed,'first_claim',first_claim,
    'claim_interval',(select claim_interval from furgo_ai.reward_intervals where service_id=p_service and effective_day<=d order by effective_day desc,version desc limit 1),'next_eligible_day',(select max(next_day)from furgo_ai.reward_cycles where user_id=u and service_id=p_service),'claim_eligible',reward_open and (cs->>'valid')::boolean,
    'welcome_eligible',reward_open and not first_claim and not withdrawn and cs->>'version' is not null),
  'estimates',jsonb_build_object('available',false,'reason','wp08_historical_reference_required'));
end $$;

do $$declare t text;begin foreach t in array array['budget_versions','alert_events','alert_deliveries','legal_approvals','privacy_drafts','consent_corrections','consent_reviews','reward_cycles','reward_intervals']loop execute format('alter table furgo_ai.%I enable row level security',t);execute format('create trigger immutable_%I before update or delete on furgo_ai.%I for each row execute function furgo_ai.immutable_record()',t,t);end loop;end$$;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all sequences in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function furgo_ai.guard_approved_legal(),furgo_ai.claim_cycle() from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_save_budget(text,bigint,numeric,numeric),public.furgo_ai_evaluate_alerts(),public.furgo_ai_privacy_draft(text,text,text,text),public.furgo_ai_apply_privacy(uuid,text),public.furgo_ai_review_consent(bigint),public.furgo_ai_set_rollout(text,bigint,text),public.furgo_ai_controls_state(),public.furgo_ai_configure_reward(text,bigint,boolean,numeric,integer,bigint[],integer) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_save_budget(text,bigint,numeric,numeric),public.furgo_ai_evaluate_alerts(),public.furgo_ai_privacy_draft(text,text,text,text),public.furgo_ai_apply_privacy(uuid,text),public.furgo_ai_review_consent(bigint),public.furgo_ai_set_rollout(text,bigint,text),public.furgo_ai_controls_state(),public.furgo_ai_configure_reward(text,bigint,boolean,numeric,integer,bigint[],integer) to authenticated;
create or replace function public.furgo_ai_management_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 with scopes as (select scope from furgo_ai.dashboard_budgets),
 periods as (select 'all' period, '-infinity'::timestamptz since union all
 select 'day', date_trunc('day',now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur' union all
 select 'month',date_trunc('month',now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur'),
 totals as (select s.scope,p.period,jsonb_build_object(
 'requests',(select count(*)::text from furgo_ai.requests q where (s.scope='overall' or q.service_id=s.scope) and q.created_at>=p.since),
 'recorded_api_cost_myr',coalesce(sum(e.actual_myr),0)::text,
 'unknown_cost_count',count(*) filter(where e.reserved>0 and e.actual_myr is null)::text,
 'input_tokens',coalesce(sum((e.usage->>'input')::numeric),0)::text,
 'cached_input_tokens',coalesce(sum((e.usage->>'cached')::numeric),0)::text,
 'output_tokens',coalesce(sum((e.usage->>'output')::numeric),0)::text,
 'settled_energy',coalesce(sum(e.charged) filter(where e.state='settled'),0)::text,
 'held_energy',coalesce(sum(e.reserved) filter(where e.state in ('dispatched','captured','unknown')),0)::text,
 'unresolved_requests',count(*) filter(where e.state in ('dispatched','captured','unknown'))::text,
 'coins_converted',(select coalesce(sum(l.coin_amount),0)::text from furgo_ai.financial_ledger l where (s.scope='overall' or l.service_id=s.scope) and l.created_at>=p.since),
 'exchange_energy',(select coalesce(sum(l.energy_amount) filter(where l.kind='coin_exchange'),0)::text from furgo_ai.financial_ledger l where (s.scope='overall' or l.service_id=s.scope) and l.created_at>=p.since),
 'free_welcome_energy',(select coalesce(sum(l.energy_amount) filter(where l.kind='daily_reward'),0)::text from furgo_ai.financial_ledger l where (s.scope='overall' or l.service_id=s.scope) and l.created_at>=p.since)
 ) metrics from scopes s cross join periods p left join furgo_ai.executions e on (s.scope='overall' or e.service_id=s.scope) and e.created_at>=p.since group by s.scope,p.period,p.since),
 prices as (select s.service_id,p.multiplier,p.energy_per_myr,p.energy_per_coin from furgo_ai.services s join furgo_ai.config_versions c on (c.service_id,c.version)=(s.service_id,s.active_version)
 left join furgo_ai.pricing_parameters p on (p.service_id,p.version)=(s.service_id,c.pricing_version)),
 rewards as (select p.service_id,p.multiplier,p.energy_per_myr,p.energy_per_coin,
 coalesce((select sum(balance) from furgo_ai.energy_wallets w where w.service_id=p.service_id),0) available,
 coalesce((select sum(reserved) from furgo_ai.executions e where e.service_id=p.service_id and e.state in ('dispatched','captured','unknown')),0) held from prices p),
 coins as (select coalesce(sum(balance),0) amount from public.furgo_coin_wallets)
 select jsonb_build_object('as_of',now(),'timezone','Asia/Kuala_Lumpur',
 'metrics',(select jsonb_agg(jsonb_build_object('scope',scope,'period',period,'values',metrics) order by scope,period) from totals),
 'budgets',(select jsonb_agg(jsonb_build_object('scope',scope,'daily_myr',daily_myr::text,'monthly_myr',monthly_myr::text)) from furgo_ai.dashboard_budgets),
 'outstanding_coins',(select amount::text from coins),
 'rewards',(select jsonb_agg(jsonb_build_object('service',service_id,'available_energy',available::text,'held_energy',held::text,
 'multiplier',multiplier::text,'energy_per_myr',energy_per_myr::text,
 'potential_available_myr',(available/energy_per_myr/multiplier)::text,
 'potential_held_myr',(held/energy_per_myr/multiplier)::text)) from rewards),
 'coin_potential_min_myr',(select case when count(multiplier)=2 then min(coins.amount*energy_per_coin/energy_per_myr/multiplier)::text end from rewards cross join coins),
 'coin_potential_max_myr',(select case when count(multiplier)=2 then max(coins.amount*energy_per_coin/energy_per_myr/multiplier)::text end from rewards cross join coins)) into result;
 return result;
end; $$;

create or replace function public.furgo_ai_settings_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 return jsonb_build_object('management',public.furgo_ai_management(),'financial',public.furgo_ai_financial_configuration(),
 'provider','ExchangeRate-API Open Access','automatic_schedule','Unavailable until WP08.4',
 'fx_history',(select coalesce(jsonb_agg(to_jsonb(x) order by version desc),'[]'::jsonb) from (select * from furgo_ai.fx_rates order by version desc limit 50)x),
 'reward_intervals',(select jsonb_agg(to_jsonb(i) order by service_id,version) from furgo_ai.reward_intervals i),'model_candidates',(select coalesce(jsonb_agg(to_jsonb(x) order by model_id,version desc),'[]'::jsonb) from furgo_ai.model_candidates x),
 'audit',(select coalesce(jsonb_agg(to_jsonb(x) order by id desc),'[]'::jsonb) from (select * from furgo_ai.settings_audit order by id desc limit 100)x));
end $$;

create function furgo_ai.audit_consent_requirement() returns trigger language plpgsql security definer set search_path='' as $$begin
 if new.version is distinct from old.version then
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version) values(auth.uid(),'consent_major_version',new.service_id,to_jsonb(old),to_jsonb(new),(select coalesce(max(version),0)+1 from furgo_ai.settings_audit where setting='consent_major_version' and service_id=new.service_id));end if;return new;end$$;
create trigger audit_consent_requirement after update on furgo_ai.consent_required for each row execute function furgo_ai.audit_consent_requirement();
revoke all on function furgo_ai.audit_consent_requirement() from public,anon,authenticated,service_role;

commit;
