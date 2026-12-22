-- WP07.1R: narrow owner-only customer projections and operation recovery.
-- No changes to wallet/ledger accounting, rollout, consent or image eligibility.
begin;
create table furgo_ai.customer_mode_preferences (
 user_id uuid not null references auth.users(id) on delete cascade,
 service_id text not null references furgo_ai.services,
 mode text not null check(mode in ('instant','think')),
 primary key(user_id,service_id)
);
-- A durable idempotency envelope only. Financial truth remains financial_ledger.
-- One unacknowledged operation per service prevents a fresh ambiguous exchange.
create table furgo_ai.customer_exchange_intents (
 user_id uuid not null references auth.users(id) on delete cascade,
 service_id text not null references furgo_ai.services,
 operation_id uuid not null default gen_random_uuid(),
 coins bigint not null check(coins>0),
 rejection text check(rejection in ('insufficient_coins','access_denied')),
 primary key(user_id,service_id), unique(user_id,operation_id)
);
alter table furgo_ai.customer_mode_preferences enable row level security;
alter table furgo_ai.customer_exchange_intents enable row level security;
revoke all on furgo_ai.customer_mode_preferences,furgo_ai.customer_exchange_intents from public,anon,authenticated,service_role;

create function furgo_ai.customer_owner(p_service text) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
  raise exception 'Access denied' using errcode='42501'; end if;
 if p_service is null or not exists(select from furgo_ai.services where service_id=p_service) then
  raise exception 'Unknown service' using errcode='22023'; end if;
 return u;
end $$;

create function public.furgo_ai_customer_status(p_service text) returns jsonb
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
 reward_open:=financial and coalesce(rw.enabled,false) and not claimed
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
    'claim_eligible',reward_open and (cs->>'valid')::boolean,
    'welcome_eligible',reward_open and not first_claim and not withdrawn and cs->>'version' is not null),
  'estimates',jsonb_build_object('available',false,'reason','wp08_historical_reference_required'));
end $$;

create function public.furgo_ai_set_mode_preference(p_service text,p_mode text,p_config_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; v bigint; s jsonb;
begin
 u:=furgo_ai.customer_owner(p_service);
 select active_version into v from furgo_ai.services where service_id=p_service for share;
 if v is distinct from p_config_version then raise exception 'Configuration changed' using errcode='40001';end if;
 s:=public.furgo_ai_customer_status(p_service);
 if not exists(select from jsonb_array_elements(s->'modes') m where m->>'mode'=p_mode and (m->>'available')::boolean) then
  raise exception 'Mode unavailable' using errcode='42501';end if;
 insert into furgo_ai.customer_mode_preferences values(u,p_service,p_mode)
 on conflict(user_id,service_id) do update set mode=excluded.mode;
 return jsonb_build_object('default_mode',p_mode);
end $$;

create function furgo_ai.customer_exchange_state(p_user uuid,p_service text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare i furgo_ai.customer_exchange_intents%rowtype; l furgo_ai.financial_ledger%rowtype; eb numeric; cb bigint;
begin
 select * into i from furgo_ai.customer_exchange_intents where user_id=p_user and service_id=p_service;
 if not found then return jsonb_build_object('state','none');end if;
 select * into l from furgo_ai.financial_ledger where user_id=p_user and operation_id=i.operation_id;
 if found and (l.kind<>'coin_exchange' or l.service_id<>p_service or l.coin_amount<>i.coins) then
  raise exception 'Operation identity conflict' using errcode='23505';end if;
 select balance into eb from furgo_ai.energy_wallets where user_id=p_user and service_id=p_service;
 select balance into cb from public.furgo_coin_wallets where user_id=p_user;
 return jsonb_build_object('state',case when l.id is not null then 'settled' when i.rejection is not null then 'rejected' else 'pending' end,
  'operation',i.operation_id,'coins_requested',i.coins::text,'reason',i.rejection,
  'result',case when l.id is not null then jsonb_build_object('energy',l.energy_after::text,'coins',l.coin_after::text) else null end,
  'wallet',jsonb_build_object('energy',coalesce(eb,0)::text,'coins',coalesce(cb,0)::text));
end $$;
create function public.furgo_ai_exchange_status(p_service text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin return furgo_ai.customer_exchange_state(furgo_ai.customer_owner(p_service),p_service);end $$;

create function public.furgo_ai_prepare_exchange(p_service text,p_coins numeric) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; n integer;
begin
 u:=furgo_ai.require_financial_access(p_service);
 if furgo_ai.valid_decimal(p_coins,9223372036854775807) is not true or p_coins<>trunc(p_coins) then
  raise exception 'Invalid exchange' using errcode='22023';end if;
 insert into furgo_ai.customer_exchange_intents(user_id,service_id,coins) values(u,p_service,p_coins::bigint)
 on conflict(user_id,service_id) do nothing;
 get diagnostics n=row_count;
 -- Serialize with submit/ack, including the conflict path.
 perform 1 from furgo_ai.customer_exchange_intents where user_id=u and service_id=p_service for update;
 return furgo_ai.customer_exchange_state(u,p_service)||jsonb_build_object('created',n=1);
end $$;

create function public.furgo_ai_submit_exchange(p_service text,p_operation uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; i furgo_ai.customer_exchange_intents%rowtype; s jsonb;
begin
 u:=furgo_ai.customer_owner(p_service);
 -- Same consent-before-intent lock ordering as prepare; withdrawal remains authoritative.
 perform furgo_ai.consent_lock(u,p_service,false);
 select * into i from furgo_ai.customer_exchange_intents where user_id=u and service_id=p_service for update;
 if not found or i.operation_id is distinct from p_operation then raise exception 'Operation unavailable' using errcode='42501';end if;
 s:=furgo_ai.customer_exchange_state(u,p_service);
 if s->>'state'<>'pending' then return s;end if;
 begin
  perform public.furgo_ai_exchange(p_service,i.coins::numeric,i.operation_id);
 exception
  when sqlstate '22003' then
   -- Only the documented insufficient balance is a definitive rejection here.
   if sqlerrm<>'Insufficient Coins' then raise;end if;
   update furgo_ai.customer_exchange_intents set rejection='insufficient_coins' where user_id=u and service_id=p_service;
  when sqlstate '42501' then
   update furgo_ai.customer_exchange_intents set rejection='access_denied' where user_id=u and service_id=p_service;
 end;
 return furgo_ai.customer_exchange_state(u,p_service);
end $$;

create function public.furgo_ai_ack_exchange(p_service text,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid; s jsonb; op uuid;
begin
 u:=furgo_ai.customer_owner(p_service);
 select operation_id into op from furgo_ai.customer_exchange_intents where user_id=u and service_id=p_service for update;
 if not found or op is distinct from p_operation then raise exception 'Operation unavailable' using errcode='42501';end if;
 s:=furgo_ai.customer_exchange_state(u,p_service);
 if s->>'state' not in ('settled','rejected') then raise exception 'Operation still pending' using errcode='42501';end if;
 delete from furgo_ai.customer_exchange_intents where user_id=u and service_id=p_service;
end $$;

revoke all on function furgo_ai.customer_owner(text),furgo_ai.customer_exchange_state(uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_customer_status(text),public.furgo_ai_set_mode_preference(text,text,bigint),
 public.furgo_ai_exchange_status(text),public.furgo_ai_prepare_exchange(text,numeric),public.furgo_ai_submit_exchange(text,uuid),
 public.furgo_ai_ack_exchange(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_customer_status(text),public.furgo_ai_set_mode_preference(text,text,bigint),
 public.furgo_ai_exchange_status(text),public.furgo_ai_prepare_exchange(text,numeric),public.furgo_ai_submit_exchange(text,uuid),
 public.furgo_ai_ack_exchange(text,uuid) to authenticated;
commit;
