-- WP08.4. Definitions only: no hosted jobs, rollout or provider activation.
begin;
create table furgo_ai.automation_jobs(name text primary key,frequency text not null,enabled boolean not null default false,slot timestamptz,token uuid,lease_until timestamptz,state text not null default 'idle',attempts integer not null default 0,next_attempt timestamptz,last_attempt timestamptz,last_success timestamptz,success_slot timestamptz,code text not null default 'none',metrics jsonb not null default '{}');
insert into furgo_ai.automation_jobs(name,frequency)values('recovery','every_minute'),('retention','daily_0015_myt'),('storage','every_5_minutes'),('fx','daily_0800_myt'),('budget','every_5_minutes'),('financial','daily_0030_myt'),('estimates','monday_0045_myt'),('technical','daily_0100_myt');
create table furgo_ai.automation_state(name text primary key references furgo_ai.automation_jobs,state jsonb not null default '{}');
create table furgo_ai.automation_logs(id bigint generated always as identity primary key,name text not null,created_at timestamptz not null default clock_timestamp(),status text not null,code text not null,metrics jsonb not null);
create table furgo_ai.automation_alert_keys(name text not null,code text not null,day date not null,recipient uuid not null,primary key(name,code,day,recipient));
create table furgo_ai.automation_effects(name text not null,slot timestamptz not null,kind text not null,reference bigint,primary key(name,slot,kind));
create table furgo_ai.historical_provenance(request_id uuid primary key references furgo_ai.requests,source text not null check(source='verified_real_provider'),usage_verified boolean not null check(usage_verified),evidence_reference uuid not null unique,verified_at timestamptz not null,verified_by uuid not null);
-- No application writer: a future approved provider-verification pipeline must provision provenance.
create trigger immutable_historical_provenance before update or delete on furgo_ai.historical_provenance for each row execute function furgo_ai.immutable_record();
create function furgo_ai.automation_slot(n text,t timestamptz)returns timestamptz language plpgsql stable set search_path=''as $$declare local timestamp:=t at time zone 'Asia/Kuala_Lumpur';a timestamp;begin
 if n='recovery'then return date_trunc('minute',t);end if;
 if n in('storage','budget')then return date_trunc('hour',t)+floor(extract(minute from t)/5)*interval '5 minutes';end if;
 if n='estimates'then a:=date_trunc('week',local)+interval '45 minutes';if a>local then a:=a-interval '7 days';end if;
 else a:=date_trunc('day',local)+case n when 'fx'then interval '8 hours'when 'retention'then interval '15 minutes'when 'financial'then interval '30 minutes'else interval '1 hour'end;if a>local then a:=a-interval '1 day';end if;end if;return a at time zone 'Asia/Kuala_Lumpur';end$$;
create function public.furgo_ai_automation_claim(p_job text)returns jsonb language plpgsql security definer set search_path=''as $$declare j furgo_ai.automation_jobs;job_slot timestamptz;t timestamptz:=clock_timestamp();k uuid;begin
 begin select *into j from furgo_ai.automation_jobs where name=p_job for update nowait;exception when lock_not_available then return null;end;
 if not found or not j.enabled then return null;end if;job_slot:=furgo_ai.automation_slot(p_job,t);
 if j.success_slot=job_slot or(j.state='running'and j.lease_until>t)or j.next_attempt>t or(j.slot=job_slot and j.attempts>=5)then return null;end if;
 k:=gen_random_uuid();update furgo_ai.automation_jobs set token=k,slot=job_slot,lease_until=t+interval '120 seconds',state='running',attempts=case when j.slot=job_slot then j.attempts+1 else 1 end,last_attempt=t,next_attempt=null where name=p_job;
 if p_job='fx'then insert into furgo_ai.automation_state values('fx',jsonb_build_object('expected_fx',(select active_version from furgo_ai.fx_state)))on conflict(name)do update set state=excluded.state;end if;
 return jsonb_build_object('job',p_job,'token',k,'slot',job_slot,'lease_until',t+interval '120 seconds','state',coalesce((select state from furgo_ai.automation_state where name=p_job),'{}'));
end$$;
create function furgo_ai.automation_fence(n text,k uuid)returns void language plpgsql set search_path=''as $$begin
 perform 1 from furgo_ai.automation_jobs where name=n and token=k and state='running'and lease_until>clock_timestamp()for update;
 if not found then raise exception 'Stale automation lease'using errcode='40001';end if;end$$;
create function public.furgo_ai_automation_checkpoint(p_job text,p_token uuid,p_state jsonb)returns void language plpgsql security definer set search_path=''as $$begin perform furgo_ai.automation_fence(p_job,p_token);if p_state is null or jsonb_typeof(p_state)<>'object'or octet_length(p_state::text)>2000000 then raise exception 'Invalid checkpoint'using errcode='22023';end if;insert into furgo_ai.automation_state values(p_job,p_state)on conflict(name)do update set state=excluded.state;end$$;
do $$declare e text;begin select pg_get_expr(conbin,conrelid)into e from pg_constraint where conrelid='public.portal_notifications'::regclass and conname='portal_notifications_event_type_check';alter table public.portal_notifications drop constraint portal_notifications_event_type_check;execute 'alter table public.portal_notifications add constraint portal_notifications_event_type_check check (('||e||')or event_type=''ai_automation'')';end$$;
create policy automation_notification_director_only on public.portal_notifications as restrictive for all to authenticated using(event_type<>'ai_automation'or public.furgo_ai_notification_authorized())with check(event_type<>'ai_automation'or public.furgo_ai_notification_authorized());
create function public.furgo_ai_automation_complete(p_job text,p_token uuid,p_status text,p_code text,p_metrics jsonb)returns void language plpgsql security definer set search_path=''as $$declare recipient uuid;begin
 perform furgo_ai.automation_fence(p_job,p_token);
 if p_status not in('success','partial','unavailable','failed')or p_code not in('none','database_unavailable','storage_unavailable','scan_incomplete','accounting_drift','financial_mismatch','unresolved_evidence','invalid_fx','fx_network','fx_conflict','lease_conflict','methodology_pending','bounded_scan_limit','provenance_missing','insufficient_samples','technical_backlog','worker_failure')or p_metrics is null or jsonb_typeof(p_metrics)<>'object'or octet_length(p_metrics::text)>10000 or exists(select from jsonb_each(p_metrics)x where key !~ '^[a-zA-Z][a-zA-Z0-9_]{0,63}$'or (jsonb_typeof(value)not in('number','boolean','null')and not(jsonb_typeof(value)='string'and(value#>>'{}')~'^-?[0-9]{1,40}([.][0-9]{1,32})?$')))then raise exception 'Invalid sanitized run summary'using errcode='22023';end if;
 update furgo_ai.automation_jobs set state=p_status,code=p_code,metrics=p_metrics,lease_until=null,token=null,last_success=case when p_status='success'then clock_timestamp()else last_success end,success_slot=case when p_status='success'then slot else success_slot end,next_attempt=case when p_status='success'then null else clock_timestamp()+least(300,power(2,attempts)::integer*15)*interval '1 second'end where name=p_job;
 insert into furgo_ai.automation_logs(name,status,code,metrics)values(p_job,p_status,p_code,p_metrics);
 if p_code<>'none'then for recipient in select user_id from public.portal_access where level='director'and furgo_registration.access_allowed(user_id)loop
 insert into furgo_ai.automation_alert_keys values(p_job,p_code,furgo_ai.local_day(now()),recipient)on conflict do nothing;
 if found then insert into public.portal_notifications(recipient_user_id,event_type,title,message,entity_id)values(recipient,'ai_automation','AI automation: '||p_job,'Status '||p_status||'; code '||p_code||'. Review Manage AI monitoring. No automatic repair, redispatch or reservation release was performed.',p_job||':'||p_code||':'||furgo_ai.local_day(now()))on conflict do nothing;end if;end loop;end if;
end$$;
create function furgo_ai.automation_financial_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin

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

create function furgo_ai.automation_evaluate_alerts() returns integer language plpgsql security definer set search_path='' as $$
declare b record;m jsonb;pr text;t integer;used numeric;lim numeric;start_day date;aid uuid;recipient uuid;n integer:=0;fx record;
begin

 for b in select distinct on(scope) * from furgo_ai.budget_versions order by scope,version desc loop
 foreach pr in array array['day','month'] loop
 select x->'values' into m from jsonb_array_elements(furgo_ai.automation_financial_dashboard()->'metrics')x where x->>'scope'=b.scope and x->>'period'=pr;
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
create function public.furgo_ai_automation_database(p_job text,p_token uuid)returns jsonb language plpgsql security definer set search_path=''as $$declare n integer:=0;skipped integer:=0;failures integer:=0;e record;r jsonb;begin
 perform furgo_ai.automation_fence(p_job,p_token);
 if p_job='recovery'then
 for e in select request_id from furgo_ai.executions where state='captured'and updated_at<=clock_timestamp()-interval '5 minutes'order by updated_at,request_id for update skip locked limit 100 loop
 begin perform public.furgo_ai_settle_execution(e.request_id);n:=n+1;exception when others then failures:=failures+1;end;end loop;
 select count(*)into skipped from(select 1 from furgo_ai.executions where state in('unknown','dispatched')and updated_at<=clock_timestamp()-interval '5 minutes'limit 1000)x;
 return jsonb_build_object('settled',n,'capturedFailures',failures,'unresolvedStale',skipped,'staleMinutes',5);
 elsif p_job='budget'then n:=furgo_ai.automation_evaluate_alerts();return jsonb_build_object('delivered',n);
 elsif p_job='technical'then
 with rows as(select id from furgo_ai.automation_logs where created_at<statement_timestamp()-interval '30 days'order by id for update skip locked limit 1000)delete from furgo_ai.automation_logs where id in(select id from rows);get diagnostics n=row_count;
 with keys as(select ctid from furgo_ai.automation_alert_keys where day<furgo_ai.local_day(now())-30 limit 1000)delete from furgo_ai.automation_alert_keys where ctid in(select ctid from keys);return jsonb_build_object('deletedTechnicalLogs',n);
 elsif p_job='estimates'then return furgo_ai.refresh_energy_references();
 else raise exception 'Unsupported database job'using errcode='22023';end if;
end$$;
create function public.furgo_ai_automation_fx(p_token uuid,p_response jsonb)returns boolean language plpgsql security definer set search_path=''as $$declare rate numeric;observed timestamptz;expected bigint;current_fx bigint;jobslot timestamptz;begin
 perform furgo_ai.automation_fence('fx',p_token);select slot into jobslot from furgo_ai.automation_jobs where name='fx';
 if exists(select from furgo_ai.automation_effects where name='fx'and slot=jobslot and kind='success')then return true;end if;
 begin
 if jsonb_typeof(p_response)is distinct from 'object'or p_response->>'result'is distinct from 'success'or p_response->>'base_code'is distinct from 'USD'or p_response->>'provider'is distinct from 'https://www.exchangerate-api.com'or jsonb_typeof(p_response->'rates'->'MYR')is distinct from 'number'or jsonb_typeof(p_response->'time_last_update_unix')is distinct from 'number'then raise exception 'Invalid FX';end if;
 rate:=(p_response->'rates'->>'MYR')::numeric;observed:=to_timestamp((p_response->>'time_last_update_unix')::double precision);
 if not furgo_ai.valid_decimal(rate,1000)or rate<>trunc(rate,12)or observed>clock_timestamp()or observed<to_timestamp(1)or(p_response->>'time_last_update_unix')::numeric<>trunc((p_response->>'time_last_update_unix')::numeric)then raise exception 'Invalid FX';end if;
 exception when others then
 insert into furgo_ai.automation_effects values('fx',jobslot,'failure',null)on conflict do nothing;
 if found then perform public.furgo_ai_record_fx(null,clock_timestamp(),'invalid_response');perform furgo_ai.automation_evaluate_alerts();end if;return false;end;
 select(state->>'expected_fx')::bigint into expected from furgo_ai.automation_state where name='fx';
 select active_version into current_fx from furgo_ai.fx_state for update;
 if expected is distinct from current_fx then raise exception 'FX changed during retrieval'using errcode='40001';end if;
 current_fx:=public.furgo_ai_record_fx(rate,observed,null);insert into furgo_ai.automation_effects values('fx',jobslot,'success',current_fx);return true;
end$$;
create function public.furgo_ai_automation_fx_failure(p_token uuid)returns void language plpgsql security definer set search_path=''as $$declare jobslot timestamptz;begin perform furgo_ai.automation_fence('fx',p_token);select slot into jobslot from furgo_ai.automation_jobs where name='fx';insert into furgo_ai.automation_effects values('fx',jobslot,'failure',null)on conflict do nothing;if found then perform public.furgo_ai_record_fx(null,clock_timestamp(),'network');perform furgo_ai.automation_evaluate_alerts();end if;end$$;
create function public.furgo_ai_automation_financial(p_token uuid,p_after uuid default null,p_limit integer default 100)returns jsonb language plpgsql stable security definer set search_path=''as $$declare metrics jsonb;cursor uuid;finished boolean;begin
 -- Read-only report; lease checked without row locking in STABLE function.
 if not exists(select from furgo_ai.automation_jobs where name='financial'and token=p_token and state='running'and lease_until>clock_timestamp())then raise exception 'Stale automation lease'using errcode='40001';end if;
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid reconciliation bound'using errcode='22023';end if;
 with ids as(select id from furgo_ai.financial_ledger where p_after is null or id>p_after union select request_id from furgo_ai.executions where p_after is null or request_id>p_after union select user_id from public.furgo_coin_wallets where p_after is null or user_id>p_after union select user_id from furgo_ai.energy_wallets where p_after is null or user_id>p_after),batch as(select id from ids order by id limit p_limit),checks as(select b.id,
 (select count(*)from furgo_ai.energy_wallets w where w.user_id=b.id)energy_wallets,
 (select coalesce(sum(balance),0)from furgo_ai.energy_wallets w where w.user_id=b.id)energy_balance,
 (select count(*)from public.furgo_coin_wallets w where w.user_id=b.id)coin_wallets,
 (select coalesce(sum(balance),0)from public.furgo_coin_wallets w where w.user_id=b.id)coin_balance,
 (select count(*)from furgo_ai.energy_wallets w where w.user_id=b.id and not exists(select from furgo_ai.financial_ledger l where l.user_id=w.user_id and l.service_id=w.service_id))unanchored_energy_wallets,
 case when e.request_id is not null and not exists(select from furgo_ai.historical_provenance hp where hp.request_id=e.request_id)then 1 else 0 end provider_unverified,
 case when l.kind='coin_exchange'and(l.energy_amount<>l.coin_amount*100 or not exists(select from public.pet_assistant_energy_ledger c where c.id=l.shared_ledger_id and c.coin_delta=-l.coin_amount))then 1 else 0 end exchange_mismatch,
 case when l.kind='daily_reward'and not exists(select from furgo_ai.reward_claims c where c.id=l.related_claim and c.amount=l.energy_amount)then 1 else 0 end reward_mismatch,
 case when t.request_id is not null and(t.charged+t.released<>t.reserved or t.reserved<>e.reserved or t.charged<>e.charged)then 1 else 0 end settlement_mismatch,
 case when e.actual_myr is not null and e.usage is not null and p.version is not null and f.version is not null and e.actual_myr<>(((e.usage->>'input')::numeric-(e.usage->>'cached')::numeric)*p.input_usd+(e.usage->>'cached')::numeric*p.cached_usd+(e.usage->>'output')::numeric*p.output_usd)/1000000*f.usd_myr then 1 else 0 end cost_mismatch,
 case when e.request_id is not null and(p.version is null or f.version is null)then 1 else 0 end snapshot_missing,
 case when e.state in('unknown','dispatched','captured')then e.reserved else 0 end held
 from batch b left join furgo_ai.financial_ledger l on l.id=b.id left join furgo_ai.executions e on e.request_id=b.id left join furgo_ai.execution_entries t on t.request_id=e.request_id left join furgo_ai.requests q on q.id=e.request_id left join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)left join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(q.service_id,q.pricing_version,m.model_id,m.reasoning)left join furgo_ai.fx_rates f on f.version=q.fx_version)
 select jsonb_build_object('records',count(*),'energyWallets',coalesce(sum(energy_wallets),0),'energyBalanceObserved',coalesce(sum(energy_balance),0)::text,'coinWallets',coalesce(sum(coin_wallets),0),'coinBalanceObserved',coalesce(sum(coin_balance),0)::text,'unanchoredEnergyWallets',coalesce(sum(unanchored_energy_wallets),0),'providerUnverified',coalesce(sum(provider_unverified),0),'observationsShareSnapshot',false,'exchangeMismatch',coalesce(sum(exchange_mismatch),0),'rewardMismatch',coalesce(sum(reward_mismatch),0),'settlementMismatch',coalesce(sum(settlement_mismatch),0),'costMismatch',coalesce(sum(cost_mismatch),0),'snapshotMissing',coalesce(sum(snapshot_missing),0),'unresolvedEnergy',coalesce(sum(held),0)::text),max(id::text)::uuid,count(*)<p_limit into metrics,cursor,finished from checks;
 return jsonb_build_object('metrics',metrics,'cursor',cursor,'complete',finished);
end$$;
create function public.furgo_ai_automation_status()returns jsonb language plpgsql stable security definer set search_path=''as $$begin
 if furgo_ai.is_director()is not true then raise exception 'Director required'using errcode='42501';end if;
 return jsonb_build_object('jobs',(select jsonb_agg(jsonb_build_object('name',name,'frequency',frequency,'enabled',enabled,'state',state,'attempts',attempts,'last_attempt',last_attempt,'last_success',last_success,'code',code,'metrics',metrics)order by name)from furgo_ai.automation_jobs),
 'storageDatabase',public.furgo_ai_image_accounting(),'attachments',(select jsonb_build_object('active',count(*)filter(where state='ready'),'pending',count(*)filter(where state='pending'))from furgo_ai.image_attachments),
 'cleanupPendingObjects',(select count(*)from furgo_ai.image_cleanup_queue where confirmed_at is null),'uncertainWriters',(select count(*)from furgo_ai.image_upload_attempts where state='uncertain'),'productionImageEligibility',furgo_ai.image_accounting_eligible('gpt-6-luna')or furgo_ai.image_accounting_eligible('gpt-6.1-terra'),'unresolvedWriters',(select count(*)from furgo_ai.image_upload_attempts where state<>'settled'),
 'storageAdvisory',(select metrics from furgo_ai.automation_jobs where name='storage'),'lastMonitoringSuccess',(select last_success from furgo_ai.automation_jobs where name='storage'),
 'physicalSnapshotCertified',false,'physicalAvailableBytes',null,'permanentEvidenceRetention','unchanged','estimates',jsonb_build_object('available',exists(select from furgo_ai.energy_reference_cache where refreshed_at>=statement_timestamp()-interval '7 days'),'reason','insufficient_verified_samples_or_configuration_mismatch','disclaimer','Energy estimates are for reference only. Actual usage may vary depending on the conversation.'));
end$$;
do $$declare n text;begin foreach n in array array['automation_jobs','automation_state','automation_logs','automation_alert_keys','automation_effects','historical_provenance']loop execute format('alter table furgo_ai.%I enable row level security',n);end loop;end$$;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all sequences in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function furgo_ai.automation_slot(text,timestamptz),furgo_ai.automation_fence(text,uuid),furgo_ai.automation_evaluate_alerts(),furgo_ai.automation_financial_dashboard()from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_automation_claim(text),public.furgo_ai_automation_checkpoint(text,uuid,jsonb),public.furgo_ai_automation_complete(text,uuid,text,text,jsonb),public.furgo_ai_automation_database(text,uuid),public.furgo_ai_automation_fx(uuid,jsonb),public.furgo_ai_automation_fx_failure(uuid),public.furgo_ai_automation_financial(uuid,uuid,integer)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_automation_claim(text),public.furgo_ai_automation_checkpoint(text,uuid,jsonb),public.furgo_ai_automation_complete(text,uuid,text,text,jsonb),public.furgo_ai_automation_database(text,uuid),public.furgo_ai_automation_fx(uuid,jsonb),public.furgo_ai_automation_fx_failure(uuid),public.furgo_ai_automation_financial(uuid,uuid,integer)to service_role;
revoke all on function public.furgo_ai_automation_status()from public,anon,authenticated,service_role;grant execute on function public.furgo_ai_automation_status()to authenticated;
create function public.furgo_ai_automation_cleanup(p_token uuid,p_after text default null)returns jsonb language plpgsql security definer set search_path=''as $$declare rows jsonb;begin
 perform furgo_ai.automation_fence('retention',p_token);perform public.furgo_ai_image_cleanup_candidates(100);
 select coalesce(jsonb_agg(to_jsonb(x)order by path),'[]')into rows from(select q.object_path path,q.attachment_id id from furgo_ai.image_cleanup_queue q join furgo_ai.image_upload_attempts t on t.attachment_id=q.attachment_id and t.object_path=q.object_path where q.confirmed_at is null and t.state='settled'and(p_after is null or q.object_path collate "C">p_after collate "C")and not exists(select from furgo_ai.image_writers w join furgo_ai.image_writer_dispatches d on d.writer_id=w.id where w.attachment_id=t.attachment_id and not exists(select from furgo_ai.image_terminal_receipts r where r.writer_id=w.id))order by q.object_path collate "C"limit 20)x;
 return rows;
end$$;
revoke all on function public.furgo_ai_automation_cleanup(uuid,text)from public,anon,authenticated,service_role;grant execute on function public.furgo_ai_automation_cleanup(uuid,text)to service_role;

create table furgo_ai.energy_reference_cache(service_id text not null,mode text not null,model_id text not null,reasoning text not null,pricing_version bigint not null,fx_version bigint not null,image_assisted boolean not null,sample_count bigint not null check(sample_count>=100),median_energy numeric not null,display_energy numeric not null,window_start timestamptz not null,refreshed_at timestamptz not null,primary key(service_id,mode,model_id,reasoning,pricing_version,fx_version,image_assisted));
alter table furgo_ai.energy_reference_cache enable row level security;
create function furgo_ai.reference_median(samples numeric[])returns numeric language sql immutable set search_path=''as $$select case when count(*)>=100 then avg(n)filter(where rn in((cnt+1)/2,(cnt+2)/2))end from(select n,row_number()over(order by n)rn,count(*)over()cnt from unnest(samples)n where n is not null)x$$;
create view furgo_ai.eligible_reference_samples as
 select e.request_id,e.service_id,q.mode,m.model_id,m.reasoning,q.pricing_version,q.fx_version,coalesce(cardinality(q.image_binding),0)>0 image_assisted,e.charged
 from furgo_ai.executions e join furgo_ai.requests q on q.id=e.request_id and q.user_id=e.user_id and q.service_id=e.service_id join furgo_ai.execution_entries t on t.request_id=e.request_id and t.charged=e.charged and t.reserved=e.reserved and t.charged+t.released=t.reserved and t.outcome='completed'
 join furgo_ai.historical_provenance h on h.request_id=e.request_id and h.source='verified_real_provider'and h.usage_verified and h.verified_at<=statement_timestamp()and h.verified_at>=t.created_at
 join furgo_ai.mode_versions m on(m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
 join furgo_ai.pricing_models p on(p.service_id,p.version,p.model_id,p.reasoning)=(q.service_id,q.pricing_version,m.model_id,m.reasoning)join furgo_ai.fx_rates f on f.version=q.fx_version
 where q.state='completed'and e.state='settled'and e.outcome='completed'and not exists(select from furgo_ai.local_responses l where l.request_id=q.id)and t.created_at>=statement_timestamp()-interval '30 days'and t.created_at<statement_timestamp()and e.actual_myr is not null and e.actual_myr::text not in('NaN','Infinity','-Infinity')and e.charged::text~'^[0-9]+([.][0-9]+)?$'
 and jsonb_typeof(e.usage->'input')='number'and jsonb_typeof(e.usage->'cached')='number'and jsonb_typeof(e.usage->'output')='number'
 and(e.usage->>'input')::numeric>0 and(e.usage->>'cached')::numeric between 0 and(e.usage->>'input')::numeric and(e.usage->>'output')::numeric>0;
create function furgo_ai.refresh_energy_references()returns jsonb language plpgsql set search_path=''as $$declare n bigint;groups integer;begin
 select count(*)into n from(select 1 from furgo_ai.eligible_reference_samples limit 50001)bounded;
 if n>50000 then delete from furgo_ai.energy_reference_cache where true;return jsonb_build_object('available',false,'eligibleSamples',n,'minimumSamples',100,'sampleBoundExceeded',true);end if;
 delete from furgo_ai.energy_reference_cache where true;
 insert into furgo_ai.energy_reference_cache
 select service_id,mode,model_id,reasoning,pricing_version,fx_version,image_assisted,count(*),furgo_ai.reference_median(array_agg(charged)),case when furgo_ai.reference_median(array_agg(charged))>0 then greatest(1,round(furgo_ai.reference_median(array_agg(charged)),0))else 0 end,statement_timestamp()-interval '30 days',statement_timestamp()
 from furgo_ai.eligible_reference_samples group by service_id,mode,model_id,reasoning,pricing_version,fx_version,image_assisted having count(*)>=100;
 get diagnostics groups=row_count;return jsonb_build_object('available',groups>0,'eligibleSamples',n,'groupsAvailable',groups,'minimumSamples',100,'sampleBoundExceeded',false,'verifiedOnly',true);
end$$;
create function public.furgo_ai_energy_references(p_service text)returns jsonb language plpgsql stable security definer set search_path=''as $$declare u uuid:=auth.uid();items jsonb;begin
 if u is null or furgo_registration.current_access_allowed()is not true or p_service not in('pet_assistant','nutritionist')then raise exception 'Access denied'using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('mode',m.mode,'image_assisted',i.image_assisted,'available',coalesce(c.refreshed_at>=statement_timestamp()-interval '7 days'and m.enabled and furgo_ai.allowed(u,p_service)and(not i.image_assisted or furgo_ai.image_accounting_eligible(m.model_id)),false),'display_energy',case when c.refreshed_at>=statement_timestamp()-interval '7 days'and m.enabled and furgo_ai.allowed(u,p_service)and(not i.image_assisted or furgo_ai.image_accounting_eligible(m.model_id))then c.display_energy::text end,'samples',c.sample_count,'refreshed_at',c.refreshed_at)),'[]')into items
 from furgo_ai.services s join furgo_ai.config_versions v on(v.service_id,v.version)=(s.service_id,s.active_version)join furgo_ai.mode_versions m on(m.service_id,m.config_version)=(s.service_id,s.active_version)cross join(values(false),(true))i(image_assisted)
 join furgo_ai.fx_state f on f.singleton left join furgo_ai.energy_reference_cache c on(c.service_id,c.mode,c.model_id,c.reasoning,c.pricing_version,c.fx_version,c.image_assisted)=(s.service_id,m.mode,m.model_id,m.reasoning,v.pricing_version,f.active_version,i.image_assisted)where s.service_id=p_service;
 return jsonb_build_object('groups',items,'method','P50 actual settled Energy per completed response','reason','insufficient_verified_samples_or_configuration_mismatch','disclaimer','Energy estimates are for reference only. Actual usage may vary depending on the conversation.');end$$;
revoke all on furgo_ai.energy_reference_cache,furgo_ai.eligible_reference_samples from public,anon,authenticated,service_role;
revoke all on function furgo_ai.reference_median(numeric[]),furgo_ai.refresh_energy_references()from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_energy_references(text)from public,anon,authenticated,service_role;grant execute on function public.furgo_ai_energy_references(text)to authenticated;

commit;
