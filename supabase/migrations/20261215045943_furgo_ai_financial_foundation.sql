-- WP02. Additive only. Cutover is an explicit, private WP09 operation.
begin;

create table furgo_ai.pricing_parameters (
  service_id text not null, version bigint not null,
  multiplier numeric(18,8) not null check (multiplier > 0 and multiplier <= 1000),
  energy_per_myr numeric(18,8) not null check (energy_per_myr > 0 and energy_per_myr <= 1000000),
  reservation_buffer numeric(18,8) not null check (reservation_buffer between 1 and 10),
  energy_per_coin bigint not null check (energy_per_coin = 100),
  primary key(service_id,version),
  foreign key(service_id,version) references furgo_ai.pricing_versions
);
create table furgo_ai.pricing_models (
  service_id text not null, version bigint not null,
  model_id text not null references furgo_ai.models, reasoning text not null,
  input_usd numeric(18,8) not null check (input_usd between 0 and 1000000),
  cached_usd numeric(18,8) not null check (cached_usd between 0 and input_usd),
  output_usd numeric(18,8) not null check (output_usd between 0 and 1000000),
  primary key(service_id,version,model_id,reasoning),
  foreign key(service_id,version) references furgo_ai.pricing_parameters
);
insert into furgo_ai.pricing_versions(service_id,version) select service_id,1 from furgo_ai.services;
insert into furgo_ai.pricing_parameters
  select service_id,1,case service_id when 'pet_assistant' then 1.25 else 1.50 end,10000,1.05,100
  from furgo_ai.services;
insert into furgo_ai.pricing_models
  select s.service_id,1,m.* from furgo_ai.services s cross join (values
    ('gpt-6-luna','none',0.10::numeric,0.01::numeric,0.50::numeric),
    ('gpt-6.1-terra','low',1::numeric,0.05::numeric,5::numeric)
  ) m(model_id,reasoning,input_usd,cached_usd,output_usd);

create table furgo_ai.fx_rates (
  version bigint generated always as identity primary key,
  usd_myr numeric(24,12) not null check (usd_myr > 0 and usd_myr <= 1000),
  source text not null check (source in ('manual','automatic')),
  observed_at timestamptz not null, created_at timestamptz not null default now(),
  actor uuid
);
create table furgo_ai.fx_state (
  singleton boolean primary key default true check (singleton),
  active_version bigint references furgo_ai.fx_rates
);
insert into furgo_ai.fx_state values (true,null);
create table furgo_ai.fx_failures (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  code text not null check (code in ('network','invalid_response','provider'))
);
alter table furgo_ai.requests add column fx_version bigint references furgo_ai.fx_rates;

create function furgo_ai.valid_decimal(n numeric, maximum numeric) returns boolean
language sql immutable set search_path = '' as $$
 select n is not null and n::text not in ('NaN','Infinity','-Infinity')
   and n > 0 and n <= maximum and n = trunc(n,12);
$$;
create function furgo_ai.set_fx(p_rate numeric,p_source text,p_observed timestamptz,p_expected bigint,p_actor uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare old bigint; v bigint;
begin
 if furgo_ai.valid_decimal(p_rate,1000) is not true or p_source is null
   or p_source not in ('manual','automatic') or p_observed is null or p_observed > now() then
   raise exception 'Invalid FX rate' using errcode='22023';
 end if;
 select active_version into old from furgo_ai.fx_state where singleton for update;
 if p_source='manual' and old is distinct from p_expected then
   raise exception 'FX version changed' using errcode='40001';
 end if;
 insert into furgo_ai.fx_rates(usd_myr,source,observed_at,actor)
 values(p_rate,p_source,p_observed,p_actor) returning version into v;
 update furgo_ai.fx_state set active_version=v where singleton;
 return v;
end;
$$;
create function public.furgo_ai_override_fx(p_rate numeric,p_expected bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 return furgo_ai.set_fx(p_rate,'manual',now(),p_expected,auth.uid());
end;
$$;
-- Future trusted scheduler only. Failure leaves the active rate unchanged.
create function public.furgo_ai_record_fx(p_rate numeric,p_observed timestamptz,p_failure text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
begin
 if p_failure is not null then
   if p_rate is not null or p_failure not in ('network','invalid_response','provider') then
     raise exception 'Invalid FX failure' using errcode='22023';
   end if;
   insert into furgo_ai.fx_failures(code) values(p_failure);
   return null;
 end if;
 return furgo_ai.set_fx(p_rate,'automatic',p_observed,null,null);
end;
$$;
-- Publish new immutable pricing, then activate it explicitly using a separate RPC.
create function public.furgo_ai_publish_pricing(p_service text,p_models jsonb,p_multiplier numeric,
 p_energy_per_myr numeric default 10000,p_buffer numeric default 1.05)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint; m jsonb; seen text[] := array[]::text[]; k text; a numeric; b numeric; c numeric;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 if furgo_ai.valid_decimal(p_multiplier,1000) is not true or p_multiplier <> trunc(p_multiplier,8)
   or furgo_ai.valid_decimal(p_energy_per_myr,1000000) is not true or p_energy_per_myr<>trunc(p_energy_per_myr,8)
   or furgo_ai.valid_decimal(p_buffer,10) is not true or p_buffer<1 or p_buffer<>trunc(p_buffer,8)
   or jsonb_typeof(p_models) is distinct from 'array' then
   raise exception 'Invalid pricing' using errcode='22023';
 end if;
 if jsonb_array_length(p_models) <> 2 then raise exception 'Two model rates required' using errcode='22023'; end if;
 perform 1 from furgo_ai.services where service_id=p_service for update;
 if not found then raise exception 'Unknown service' using errcode='22023'; end if;
 select coalesce(max(version),0)+1 into v from furgo_ai.pricing_versions where service_id=p_service;
 insert into furgo_ai.pricing_versions(service_id,version) values(p_service,v);
 insert into furgo_ai.pricing_parameters values(p_service,v,p_multiplier,p_energy_per_myr,p_buffer,100);
 for m in select value from jsonb_array_elements(p_models) loop
   if jsonb_typeof(m) is distinct from 'object' or not (m ?& array['model_id','reasoning','input_usd','cached_usd','output_usd'])
     or (select count(*) from jsonb_object_keys(m)) <> 5
     or jsonb_typeof(m->'input_usd') is distinct from 'number'
     or jsonb_typeof(m->'cached_usd') is distinct from 'number'
     or jsonb_typeof(m->'output_usd') is distinct from 'number' then
     raise exception 'Invalid model pricing' using errcode='22023';
   end if;
   k := (m->>'model_id') || ':' || (m->>'reasoning');
   a := (m->>'input_usd')::numeric; b := (m->>'cached_usd')::numeric; c := (m->>'output_usd')::numeric;
   if k is null or k=any(seen) or not exists(select from furgo_ai.models
     where model_id=m->>'model_id' and m->>'reasoning'=any(reasoning_settings))
     or a::text in ('NaN','Infinity','-Infinity') or b::text in ('NaN','Infinity','-Infinity')
     or c::text in ('NaN','Infinity','-Infinity') or a not between 0 and 1000000
     or b not between 0 and a or c not between 0 and 1000000
     or a<>trunc(a,8) or b<>trunc(b,8) or c<>trunc(c,8) then
     raise exception 'Invalid model pricing' using errcode='22023';
   end if;
   seen := array_append(seen,k);
   insert into furgo_ai.pricing_models values(p_service,v,m->>'model_id',m->>'reasoning',a,b,c);
 end loop;
 return v;
end;
$$;
create function public.furgo_ai_activate_pricing(p_service text,p_expected bigint,p_pricing bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare old bigint; v bigint;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 select active_version into old from furgo_ai.services where service_id=p_service for update;
 if not found or old is distinct from p_expected then raise exception 'Configuration changed' using errcode='40001'; end if;
 if not exists(select from furgo_ai.fx_state where singleton and active_version is not null)
   or not exists(select from furgo_ai.pricing_parameters where service_id=p_service and version=p_pricing)
   or exists(select from furgo_ai.mode_versions m where m.service_id=p_service and m.config_version=old
     and not exists(select from furgo_ai.pricing_models p where p.service_id=p_service and p.version=p_pricing
       and p.model_id=m.model_id and p.reasoning=m.reasoning)) then
   raise exception 'Pricing or FX unavailable' using errcode='22023';
 end if;
 v := old+1;
 insert into furgo_ai.config_versions(service_id,version,rollout,pricing_version,created_by)
 select service_id,v,rollout,p_pricing,auth.uid() from furgo_ai.config_versions where service_id=p_service and version=old;
 insert into furgo_ai.mode_versions
 select service_id,v,mode,model_id,reasoning,display_name,enabled,max_input,max_characters,max_output,min_output
 from furgo_ai.mode_versions where service_id=p_service and config_version=old;
 update furgo_ai.services set active_version=v where service_id=p_service;
 insert into furgo_ai.config_audit(actor,service_id,action,previous_config,new_config,config_version)
 values(auth.uid(),p_service,'configure',furgo_ai.configuration(p_service,old),furgo_ai.configuration(p_service,v),v);
 return v;
end;
$$;
create function furgo_ai.lock_request_fx() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if tg_op='UPDATE' then
   if (new.user_id,new.service_id,new.config_version,new.pricing_version,new.fx_version,new.mode)
     is distinct from (old.user_id,old.service_id,old.config_version,old.pricing_version,old.fx_version,old.mode) then
     raise exception 'Request pricing is locked' using errcode='42501';
   end if;
   return new;
 end if;
 if new.pricing_version is not null then
   select active_version into new.fx_version from furgo_ai.fx_state where singleton for share;
   if new.fx_version is null or not exists (
     select from furgo_ai.mode_versions m join furgo_ai.pricing_models p
       on p.service_id=m.service_id and p.version=new.pricing_version and p.model_id=m.model_id and p.reasoning=m.reasoning
     where m.service_id=new.service_id and m.config_version=new.config_version and m.mode=new.mode
   ) then raise exception 'Billable pricing unavailable' using errcode='22023'; end if;
 else new.fx_version := null;
 end if;
 return new;
end;
$$;
create trigger lock_request_pricing before insert or update on furgo_ai.requests
 for each row execute function furgo_ai.lock_request_fx();

-- Prevent a later WP01 mode edit from selecting an unpriced model.
create function furgo_ai.validate_priced_mode() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p bigint;
begin
 select pricing_version into p from furgo_ai.config_versions
 where service_id=new.service_id and version=new.config_version;
 if p is not null and not exists(select from furgo_ai.pricing_models where service_id=new.service_id
   and version=p and model_id=new.model_id and reasoning=new.reasoning) then
   raise exception 'Mode lacks an activated price' using errcode='22023';
 end if;
 return new;
end;
$$;
create trigger validate_priced_mode before insert on furgo_ai.mode_versions
 for each row execute function furgo_ai.validate_priced_mode();

-- Pure calculation over the request's immutable pricing and FX anchors. No settlement.
create function public.furgo_ai_calculate_cost(p_request uuid,p_input bigint,p_cached bigint,p_output bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r record; usd numeric; myr numeric; energy numeric;
begin
 select q.service_id,q.config_version,q.pricing_version,q.fx_version,q.created_at,m.model_id,m.reasoning,
   m.max_input,m.max_output,p.input_usd,p.cached_usd,p.output_usd,f.usd_myr,f.observed_at,
   a.multiplier,a.energy_per_myr,a.reservation_buffer
 into r from furgo_ai.requests q
 join furgo_ai.mode_versions m on (m.service_id,m.config_version,m.mode)=(q.service_id,q.config_version,q.mode)
 join furgo_ai.pricing_models p on (p.service_id,p.version,p.model_id,p.reasoning)=
   (q.service_id,q.pricing_version,m.model_id,m.reasoning)
 join furgo_ai.pricing_parameters a on (a.service_id,a.version)=(q.service_id,q.pricing_version)
 join furgo_ai.fx_rates f on f.version=q.fx_version where q.id=p_request;
 if not found then raise exception 'Billable request unavailable' using errcode='22023'; end if;
 if p_input is null or p_cached is null or p_output is null or p_input not between 0 and r.max_input
   or p_cached not between 0 and p_input or p_output not between 0 and r.max_output then
   raise exception 'Invalid token usage' using errcode='22023';
 end if;
 usd := ((p_input-p_cached)*r.input_usd+p_cached*r.cached_usd+p_output*r.output_usd)/1000000;
 myr := usd*r.usd_myr;
 energy := round(myr*r.energy_per_myr*r.multiplier,8);
 return jsonb_build_object('service',r.service_id,'config_version',r.config_version,
   'pricing_version',r.pricing_version,'fx_version',r.fx_version,'model_id',r.model_id,
   'reasoning',r.reasoning,'input_usd',r.input_usd::text,'cached_usd',r.cached_usd::text,
   'output_usd',r.output_usd::text,'usd_myr',r.usd_myr::text,'multiplier',r.multiplier::text,
   'energy_per_myr',r.energy_per_myr::text,'reservation_buffer',r.reservation_buffer::text,
   'request_created_at',r.created_at,'fx_observed_at',r.observed_at,'cost_usd',usd::text,
   'cost_myr',myr::text,'energy',energy::text,
   'buffered_energy',(ceil(myr*r.energy_per_myr*r.multiplier*r.reservation_buffer*100000000)/100000000)::text);
end;
$$;

create table furgo_ai.energy_wallets (
 user_id uuid not null references auth.users(id) on delete cascade,
 service_id text not null references furgo_ai.services,
 balance numeric(38,8) not null default 0 check (balance >= 0 and balance <> 'NaN'::numeric),
 primary key(user_id,service_id)
);
create table furgo_ai.financial_ledger (
 id uuid primary key default gen_random_uuid(), user_id uuid not null,
 service_id text not null references furgo_ai.services, operation_id uuid not null,
 kind text not null check (kind in ('coin_exchange','daily_reward')),
 source text not null check (source in ('manual_coin_exchange','daily_free_energy')),
 created_at timestamptz not null default now(),
 energy_before numeric(38,8) not null check (energy_before >= 0),
 energy_after numeric(38,8) not null check (energy_after >= 0),
 energy_amount numeric(38,8) not null check (energy_amount > 0),
 coin_before bigint, coin_after bigint, coin_amount bigint,
 related_request uuid, related_claim uuid, pricing_version bigint, actual_cost_myr numeric(38,16),
 unique(user_id,operation_id),
 check (energy_after=energy_before+energy_amount),
 check ((kind='coin_exchange' and source='manual_coin_exchange' and coin_amount > 0
   and coin_before >= coin_amount and coin_after=coin_before-coin_amount
   and energy_amount=coin_amount::numeric*100)
   or (kind='daily_reward' and source='daily_free_energy' and coin_before is null
     and coin_after is null and coin_amount is null and related_claim is not null))
);
create index financial_ledger_owner_idx on furgo_ai.financial_ledger(user_id,service_id,created_at desc);
create index financial_ledger_reporting_idx on furgo_ai.financial_ledger(service_id,created_at,kind);
create table furgo_ai.reward_versions (
 kind text not null check (kind in ('coin_checkin','pet_assistant','nutritionist')),
 version bigint not null check (version>0), effective_day date not null,
 enabled boolean not null, amount numeric(20,8), reset_minute integer not null check (reset_minute between 0 and 1439),
 coin_schedule bigint[], actor uuid, created_at timestamptz not null default now(),
 primary key(kind,version), unique(kind,effective_day),
 check ((kind='coin_checkin' and amount is null and cardinality(coin_schedule)=7)
   or (kind<>'coin_checkin' and amount > 0 and amount <> 'NaN'::numeric and coin_schedule is null))
);
insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,amount,reset_minute,coin_schedule)
 values ('coin_checkin',1,'1900-01-01',true,null,0,array[1,1,1,1,5,5,20]::bigint[]),
 ('pet_assistant',1,'1900-01-01',true,100,0,null),
 ('nutritionist',1,'1900-01-01',true,100,0,null);
create table furgo_ai.reward_claims (
 id uuid primary key default gen_random_uuid(), user_id uuid not null,
 service_id text not null references furgo_ai.services, claim_day date not null,
 reward_version bigint not null, amount numeric(20,8) not null check (amount>0),
 created_at timestamptz not null default now(),
 unique(user_id,service_id,claim_day),
 foreign key(service_id,reward_version) references furgo_ai.reward_versions(kind,version)
);
create table furgo_ai.first_claims (
 user_id uuid not null, service_id text not null references furgo_ai.services,
 claim_id uuid not null references furgo_ai.reward_claims, claim_day date not null,
 primary key(user_id,service_id)
);
create table furgo_ai.cutover_state (
 singleton boolean primary key default true check(singleton), active boolean not null default false,
 activated_at timestamptz
);
insert into furgo_ai.cutover_state values(true,false,null);
create table furgo_ai.legacy_reset_accounts (
 user_id uuid primary key, previous_energy numeric(20,8) not null,
 new_energy numeric(20,8) not null default 0 check(new_energy=0),
 created_at timestamptz not null default now()
);
create table furgo_ai.legacy_reset_reservations (
 reservation_id uuid primary key, user_id uuid not null, reserved_energy numeric(20,8) not null,
 created_at timestamptz not null default now()
);

-- WP03 must replace this boundary with a current, service-specific consent check.
create function furgo_ai.consent_allowed(p_user uuid,p_service text) returns boolean
language sql stable set search_path = '' as $$ select false $$;
create function furgo_ai.require_financial_access(p_service text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
 if u is null or furgo_registration.current_access_allowed() is not true
   or furgo_ai.allowed(u,p_service) is not true or furgo_ai.consent_allowed(u,p_service) is not true
   or not exists(select from furgo_ai.cutover_state where singleton and active) then
   raise exception 'Financial access denied' using errcode='42501';
 end if;
 return u;
end;
$$;
create function furgo_ai.local_day(p_time timestamptz) returns date
language sql immutable set search_path = '' as $$ select (p_time at time zone 'Asia/Kuala_Lumpur')::date $$;

create function public.furgo_ai_wallet(p_service text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); b numeric;
begin
 if u is null or furgo_registration.current_access_allowed() is not true
   or furgo_ai.allowed(u,p_service) is not true then raise exception 'Access denied' using errcode='42501'; end if;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=p_service;
 b := coalesce(b,0);
 return jsonb_build_object('service',p_service,'energy',b::text,'display_floor',floor(b)::text);
end;
$$;
create function public.furgo_ai_claim(p_service text,p_operation uuid)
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
 if exists(select from furgo_ai.reward_claims where user_id=u and service_id=p_service and claim_day=d) then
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
-- Future reward changes start on the next Malaysian calendar day.
-- Coin configuration is recorded for future check-in integration; existing check-in remains unchanged.
create function public.furgo_ai_configure_reward(p_kind text,p_expected bigint,p_enabled boolean,
 p_amount numeric,p_reset_minute integer,p_schedule bigint[] default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare old bigint; v bigint; d date := furgo_ai.local_day(now())+1;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('coin_checkin','pet_assistant','nutritionist') or p_enabled is null
   or p_reset_minute is null or p_reset_minute not between 0 and 1439 then
   raise exception 'Invalid reward configuration' using errcode='22023'; end if;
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
 insert into furgo_ai.reward_versions(kind,version,effective_day,enabled,amount,reset_minute,coin_schedule,actor)
 values(p_kind,v,d,p_enabled,p_amount,p_reset_minute,p_schedule,auth.uid());
 return v;
end;
$$;

-- Legacy writers are untouched until the explicit cutover. After activation,
-- even old SECURITY DEFINER functions cannot mutate the obsolete wallet.
create function furgo_ai.guard_legacy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare enabled boolean;
begin
 select active into enabled from furgo_ai.cutover_state where singleton for share;
 if enabled then
   if tg_table_name='pet_assistant_energy_ledger' and tg_op='INSERT' then
     if new.energy_delta=0 and new.entry_type in ('coin_top_up','coin_exchange','coin_checkin') then return new; end if;
   end if;
   raise exception 'Legacy Energy is closed' using errcode='42501';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
create trigger guard_legacy_accounts before insert or update or delete on public.pet_assistant_energy_accounts
 for each row execute function furgo_ai.guard_legacy();
create trigger guard_legacy_reservations before insert or update or delete on public.pet_assistant_energy_reservations
 for each row execute function furgo_ai.guard_legacy();
create trigger guard_legacy_ledger before insert or update or delete on public.pet_assistant_energy_ledger
 for each row execute function furgo_ai.guard_legacy();

-- Never called by this migration. Requires a separately approved WP09 maintenance window.
create function furgo_ai.activate_legacy_cutover(p_confirmation text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a bigint; r bigint; enabled boolean;
begin
 if p_confirmation is distinct from 'RESET LEGACY ENERGY FOR WP09' then
   raise exception 'Explicit cutover confirmation required' using errcode='42501'; end if;
 -- Wait for in-flight legacy writes. Drain legacy traffic first to avoid deadlocks.
 lock table public.pet_assistant_energy_accounts, public.pet_assistant_energy_reservations,
   public.pet_assistant_energy_ledger in access exclusive mode;
 select active into enabled from furgo_ai.cutover_state where singleton for update;
 if enabled then return jsonb_build_object('already_active',true); end if;
 if exists(select from furgo_ai.energy_wallets where balance<>0)
   or exists(select from furgo_ai.financial_ledger) then
   raise exception 'Unexpected pre-cutover financial activity' using errcode='42501';
 end if;
 insert into furgo_ai.legacy_reset_accounts(user_id,previous_energy)
 select user_id,energy_balance from public.pet_assistant_energy_accounts;
 get diagnostics a=row_count;
 insert into furgo_ai.legacy_reset_reservations(reservation_id,user_id,reserved_energy)
 select id,user_id,reserved_energy from public.pet_assistant_energy_reservations where status='pending';
 get diagnostics r=row_count;
 update public.pet_assistant_energy_accounts set energy_balance=0,updated_at=now();
 update public.pet_assistant_energy_reservations set status='released' where status='pending';
 insert into furgo_ai.energy_wallets(user_id,service_id)
 select u.id,s.service_id from auth.users u cross join furgo_ai.services s
 on conflict do nothing;
 update furgo_ai.cutover_state set active=true,activated_at=clock_timestamp() where singleton;
 return jsonb_build_object('already_active',false,'accounts',a,'reservations',r);
end;
$$;

-- Coin-only entry in the existing shared ledger, linked to the new financial entry.
alter table furgo_ai.financial_ledger add column shared_ledger_id uuid unique;
alter table furgo_ai.financial_ledger alter column created_at set default clock_timestamp();
-- Replace the exchange body to record the Coin debit in the shared ledger as well.
create function public.furgo_ai_exchange(p_service text,p_coins numeric,p_operation uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid; cb bigint; eb numeric; ea numeric; t furgo_ai.financial_ledger%rowtype; shared uuid;
begin
 u := furgo_ai.require_financial_access(p_service);
 if p_operation is null or furgo_ai.valid_decimal(p_coins,9223372036854775807) is not true
   or p_coins<>trunc(p_coins) then raise exception 'Invalid exchange' using errcode='22023'; end if;
 insert into public.furgo_coin_wallets(user_id) values(u) on conflict do nothing;
 select balance into strict cb from public.furgo_coin_wallets where user_id=u for update;
 insert into furgo_ai.energy_wallets(user_id,service_id) values(u,p_service) on conflict do nothing;
 select balance into strict eb from furgo_ai.energy_wallets where user_id=u and service_id=p_service for update;
 select * into t from furgo_ai.financial_ledger where user_id=u and operation_id=p_operation;
 if found then
   if t.kind<>'coin_exchange' or t.service_id<>p_service or t.coin_amount<>p_coins then
     raise exception 'Operation identity conflict' using errcode='23505'; end if;
   return jsonb_build_object('transaction',t.id,'energy',t.energy_after::text,'coins',t.coin_after::text,'replayed',true);
 end if;
 if cb < p_coins then raise exception 'Insufficient Coins' using errcode='22003'; end if;
 ea := eb+p_coins*100;
 if ea >= 1e30::numeric then raise exception 'Energy storage limit exceeded' using errcode='22003'; end if;
 update public.furgo_coin_wallets set balance=cb-p_coins::bigint,updated_at=now() where user_id=u;
 update furgo_ai.energy_wallets set balance=ea where user_id=u and service_id=p_service;
 insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta,energy_delta)
 values(u,'coin_top_up',-p_coins::bigint,0) returning id into shared;
 insert into furgo_ai.financial_ledger(user_id,service_id,operation_id,kind,source,energy_before,energy_after,
   energy_amount,coin_before,coin_after,coin_amount,shared_ledger_id)
 values(u,p_service,p_operation,'coin_exchange','manual_coin_exchange',eb,ea,ea-eb,cb,cb-p_coins::bigint,p_coins::bigint,shared)
 returning * into t;
 return jsonb_build_object('transaction',t.id,'energy',ea::text,'coins',t.coin_after::text,'replayed',false);
end;
$$;

-- Preserve the legacy read contract after cutover without touching the obsolete wallet.
create or replace function public.get_furgo_coin_energy_balance() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c bigint; e numeric;
begin
 if u is null then raise exception 'Sign in to view your balance.'; end if;
 if (select active from furgo_ai.cutover_state where singleton) then
   if furgo_registration.current_access_allowed() is not true then
     raise exception 'Access denied' using errcode='42501'; end if;
   select balance into c from public.furgo_coin_wallets where user_id=u;
   select balance into e from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant';
 else
   insert into public.furgo_coin_wallets(user_id) values(u) on conflict do nothing;
   insert into public.pet_assistant_energy_accounts(user_id) values(u) on conflict do nothing;
   perform public.release_expired_pet_assistant_energy_reservations(u);
   select balance into c from public.furgo_coin_wallets where user_id=u;
   select energy_balance into e from public.pet_assistant_energy_accounts where user_id=u;
 end if;
 return jsonb_build_object('coin_balance',coalesce(c,0),'energy_balance',coalesce(e,0));
end;
$$;

-- Aggregate reporting foundation. Provider cost is unknown until WP04 settlement.
create function public.furgo_ai_financial_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 return jsonb_build_object(
   'outstanding_coins',(select coalesce(sum(balance),0)::text from public.furgo_coin_wallets),
   'energy_by_service',(select jsonb_object_agg(s.service_id,coalesce(w.balance,0)::text)
     from furgo_ai.services s left join (select service_id,sum(balance) balance from furgo_ai.energy_wallets group by service_id) w
       using(service_id)),
   'credits_by_service',(select jsonb_object_agg(service_id,amount::text) from
      (select service_id,sum(energy_amount) amount from furgo_ai.financial_ledger group by service_id) x),
   'estimated_potential_cost_myr_by_service',(select jsonb_object_agg(s.service_id,
     case when p.version is null then null else (coalesce(w.balance,0)/p.energy_per_myr/p.multiplier)::text end)
     from furgo_ai.services s join furgo_ai.config_versions c on (c.service_id,c.version)=(s.service_id,s.active_version)
     left join furgo_ai.pricing_parameters p on (p.service_id,p.version)=(s.service_id,c.pricing_version)
     left join (select service_id,sum(balance) balance from furgo_ai.energy_wallets group by service_id) w on w.service_id=s.service_id),
   'reward_claims',(select count(*) from furgo_ai.reward_claims),
   'actual_provider_cost_myr',(select sum(actual_cost_myr)::text from furgo_ai.financial_ledger)
 );
end;
$$;

-- Director read-only configuration and operational status for the future Admin UI.
create function public.furgo_ai_financial_configuration() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 return jsonb_build_object(
   'active_fx',(select to_jsonb(f) from furgo_ai.fx_state s join furgo_ai.fx_rates f on f.version=s.active_version),
   'latest_fx_failure',(select to_jsonb(f) from furgo_ai.fx_failures f order by created_at desc,id desc limit 1),
   'rewards',(select jsonb_agg(to_jsonb(r) order by r.kind,r.version) from furgo_ai.reward_versions r),
   'pricing',(select jsonb_agg(jsonb_build_object('service',p.service_id,'version',p.version,
     'created_at',v.created_at,'parameters',to_jsonb(p),'models',(
       select jsonb_agg(to_jsonb(m) order by m.model_id,m.reasoning) from furgo_ai.pricing_models m
       where (m.service_id,m.version)=(p.service_id,p.version))) order by p.service_id,p.version)
     from furgo_ai.pricing_parameters p join furgo_ai.pricing_versions v using(service_id,version)),
   'cutover_active',(select active from furgo_ai.cutover_state where singleton)
 );
end;
$$;

-- All financial records and configuration history are immutable to application roles.
create trigger immutable_pricing_parameters before update or delete on furgo_ai.pricing_parameters
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_pricing_models before update or delete on furgo_ai.pricing_models
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_fx before update or delete on furgo_ai.fx_rates
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_rewards before update or delete on furgo_ai.reward_versions
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_claims before update or delete on furgo_ai.reward_claims
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_first_claims before update or delete on furgo_ai.first_claims
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_financial before update or delete on furgo_ai.financial_ledger
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_reset_accounts before update or delete on furgo_ai.legacy_reset_accounts
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_reset_reservations before update or delete on furgo_ai.legacy_reset_reservations
 for each row execute function furgo_ai.immutable_record();
create trigger immutable_fx_failures before update or delete on furgo_ai.fx_failures
 for each row execute function furgo_ai.immutable_record();

do $$
declare t record;
begin
 for t in select tablename from pg_tables where schemaname='furgo_ai' loop
   execute format('alter table furgo_ai.%I enable row level security',t.tablename);
 end loop;
end;
$$;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all sequences in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all functions in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_wallet(text),public.furgo_ai_exchange(text,numeric,uuid),
 public.furgo_ai_claim(text,uuid),public.furgo_ai_configure_reward(text,bigint,boolean,numeric,integer,bigint[]),
 public.furgo_ai_override_fx(numeric,bigint),public.furgo_ai_record_fx(numeric,timestamptz,text),
 public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric),public.furgo_ai_activate_pricing(text,bigint,bigint),
 public.furgo_ai_calculate_cost(uuid,bigint,bigint,bigint),public.furgo_ai_financial_summary(),public.furgo_ai_financial_configuration()
 from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_wallet(text),public.furgo_ai_exchange(text,numeric,uuid),
 public.furgo_ai_claim(text,uuid),public.furgo_ai_configure_reward(text,bigint,boolean,numeric,integer,bigint[]),
 public.furgo_ai_override_fx(numeric,bigint),public.furgo_ai_publish_pricing(text,jsonb,numeric,numeric,numeric),
 public.furgo_ai_activate_pricing(text,bigint,bigint),public.furgo_ai_financial_summary(),
 public.furgo_ai_financial_configuration() to authenticated;
grant execute on function public.furgo_ai_record_fx(numeric,timestamptz,text),
 public.furgo_ai_calculate_cost(uuid,bigint,bigint,bigint) to service_role;
commit;
