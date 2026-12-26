-- WP08.2A: additive management contracts; no production/provider activation.
begin;
create table furgo_ai.settings_audit (
 id bigint generated always as identity primary key, actor uuid, created_at timestamptz not null default clock_timestamp(),
 setting text not null, service_id text, previous_value jsonb, new_value jsonb not null, version bigint not null
);
alter table furgo_ai.settings_audit enable row level security;
create trigger immutable_settings_audit before update or delete on furgo_ai.settings_audit for each row execute function furgo_ai.immutable_record();
create table furgo_ai.model_candidates (
 model_id text not null references furgo_ai.models, version bigint not null, reasoning_settings text[] not null,
 validation jsonb not null, actor uuid not null, created_at timestamptz not null default clock_timestamp(),primary key(model_id,version)
);
alter table furgo_ai.model_candidates enable row level security;
create trigger immutable_model_candidates before update or delete on furgo_ai.model_candidates for each row execute function furgo_ai.immutable_record();
create function furgo_ai.audit_management_insert() returns trigger language plpgsql security definer set search_path='' as $$
declare old jsonb; v bigint; s text; k text;
begin
 if tg_table_name='fx_rates' then
  select to_jsonb(x) into old from furgo_ai.fx_rates x where version<new.version order by version desc limit 1;
  v:=new.version;k:='fx';
 elsif tg_table_name='reward_versions' then
  select to_jsonb(x) into old from furgo_ai.reward_versions x where kind=new.kind and version<new.version order by version desc limit 1;
  v:=new.version;s:=new.kind;k:='reward';
 elsif tg_table_name='pricing_parameters' then
  select to_jsonb(x) into old from furgo_ai.pricing_parameters x where service_id=new.service_id and version<new.version order by version desc limit 1;
  v:=new.version;s:=new.service_id;k:='pricing_parameters';
 elsif tg_table_name='pricing_models' then
  select to_jsonb(x) into old from furgo_ai.pricing_models x where service_id=new.service_id and model_id=new.model_id and reasoning=new.reasoning and version<new.version order by version desc limit 1;
  v:=new.version;s:=new.service_id;k:='model_price';
 elsif tg_table_name='model_candidates' then
  select to_jsonb(x) into old from furgo_ai.model_candidates x where model_id=new.model_id and version<new.version order by version desc limit 1;
  v:=new.version;k:='model_candidate';
 elsif tg_table_name='config_audit' then
  old:=new.previous_config;v:=new.config_version;s:=new.service_id;k:='configuration';
 end if;
 insert into furgo_ai.settings_audit(actor,setting,service_id,previous_value,new_value,version)
 values(auth.uid(),k,s,old,case when tg_table_name='config_audit' then to_jsonb(new)->'new_config' else to_jsonb(new) end,v);
 return new;
end $$;
create trigger audit_fx after insert on furgo_ai.fx_rates for each row execute function furgo_ai.audit_management_insert();
create trigger audit_reward after insert on furgo_ai.reward_versions for each row execute function furgo_ai.audit_management_insert();
create trigger audit_parameters after insert on furgo_ai.pricing_parameters for each row execute function furgo_ai.audit_management_insert();
create trigger audit_prices after insert on furgo_ai.pricing_models for each row execute function furgo_ai.audit_management_insert();
create trigger audit_candidate after insert on furgo_ai.model_candidates for each row execute function furgo_ai.audit_management_insert();
create trigger audit_configuration after insert on furgo_ai.config_audit for each row execute function furgo_ai.audit_management_insert();
create function public.furgo_ai_register_model(p_model text,p_reasonings text[],p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare v bigint; old text[];
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if p_model is null or p_model !~ '^[a-z0-9][a-z0-9.-]{0,79}$' or cardinality(p_reasonings) not between 1 and 7 or array_position(p_reasonings,null) is not null
 or exists(select from unnest(p_reasonings) x where x not in ('none','minimal','low','medium','high','xhigh','max'))
 or (select count(distinct x) from unnest(p_reasonings) x)<>cardinality(p_reasonings) then raise exception 'Invalid model declaration' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('furgo_ai_model_'||p_model,0));
 select coalesce(max(version),0) into v from furgo_ai.model_candidates where model_id=p_model;
 if v is distinct from p_expected then raise exception 'Model changed' using errcode='40001';end if;
 select reasoning_settings into old from furgo_ai.models where model_id=p_model;
 if found and old is distinct from p_reasonings then raise exception 'Registered reasoning contract is immutable; use a new model identifier' using errcode='22023';end if;
 insert into furgo_ai.models(model_id,reasoning_settings) values(p_model,p_reasonings) on conflict do nothing;
 insert into furgo_ai.model_candidates values(p_model,v+1,p_reasonings,
 jsonb_build_object('status','mock_only','actual_provider_validated',false,'production_eligible',false,'image_eligible',false,
 'checks',jsonb_build_object('identity','mock syntax only','api_compatibility','mock only','pricing','checked on service save','reasoning','declared only','streaming','mock only','usage_reporting','mock only','output_budgets','existing fixed budgets only','image_capability','unverified; disabled')),auth.uid(),clock_timestamp());
 return v+1;
end $$;
create function public.furgo_ai_save_model_settings(p_service text,p_expected bigint,p_modes jsonb,p_prices jsonb,p_multiplier numeric) returns bigint
language plpgsql security definer set search_path='' as $$
declare old bigint; price bigint; v bigint; m jsonb; previous jsonb; rollout_value text;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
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
 previous:=furgo_ai.configuration(p_service,old);
 price:=public.furgo_ai_publish_pricing(p_service,p_prices,p_multiplier,10000,1.05);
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
 return v;
end $$;
-- Guard legacy Director configuration paths too: no alternate mock-activation route.
create function furgo_ai.guard_model_activation() returns trigger language plpgsql set search_path='' as $$
begin
 if new.enabled and ((new.mode='instant' and (new.model_id<>'gpt-6-luna' or new.reasoning<>'none'))
 or (new.mode='think' and (new.model_id<>'gpt-6.1-terra' or new.reasoning<>'low'))) then
 raise exception 'Provider validation required; production replacement disabled' using errcode='42501';end if;
 return new;
end $$;
create trigger guard_model_activation before insert on furgo_ai.mode_versions for each row execute function furgo_ai.guard_model_activation();
create function public.furgo_ai_settings_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 return jsonb_build_object('management',public.furgo_ai_management(),'financial',public.furgo_ai_financial_configuration(),
 'provider','ExchangeRate-API Open Access','automatic_schedule','Unavailable until WP08.4',
 'fx_history',(select coalesce(jsonb_agg(to_jsonb(x) order by version desc),'[]'::jsonb) from (select * from furgo_ai.fx_rates order by version desc limit 50)x),
 'model_candidates',(select coalesce(jsonb_agg(to_jsonb(x) order by model_id,version desc),'[]'::jsonb) from furgo_ai.model_candidates x),
 'audit',(select coalesce(jsonb_agg(to_jsonb(x) order by id desc),'[]'::jsonb) from (select * from furgo_ai.settings_audit order by id desc limit 100)x));
end $$;
revoke all on furgo_ai.settings_audit,furgo_ai.model_candidates from public,anon,authenticated,service_role;
revoke all on all sequences in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function furgo_ai.audit_management_insert(),furgo_ai.guard_model_activation() from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_register_model(text,text[],bigint),public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric),public.furgo_ai_settings_state() from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_register_model(text,text[],bigint),public.furgo_ai_save_model_settings(text,bigint,jsonb,jsonb,numeric),public.furgo_ai_settings_state() to authenticated;
create or replace function public.get_furgo_coin_checkin_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  malaysia_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  last_checkin date;
  streak_anchor date;
  streak_count integer := 0;
  checked_today boolean := false;
  cfg furgo_ai.reward_versions%rowtype;
begin
  if caller is null then
    raise exception 'Sign in to view your check-in status.';
  end if;

  select max(checkin_date)
    into last_checkin
    from public.furgo_coin_checkins
   where user_id = caller;

  select exists (
    select 1
      from public.furgo_coin_checkins
     where user_id = caller
       and checkin_date = malaysia_today
  ) into checked_today;

  streak_anchor := case when checked_today then malaysia_today else malaysia_today - 1 end;

  with recursive consecutive_days(checkin_date, days_back) as (
    select streak_anchor, 0
     where exists (
       select 1 from public.furgo_coin_checkins
        where user_id = caller and checkin_date = streak_anchor
     )
    union all
    select consecutive_days.checkin_date - 1, consecutive_days.days_back + 1
      from consecutive_days
     where consecutive_days.days_back < 36500
       and exists (
         select 1 from public.furgo_coin_checkins
          where user_id = caller
            and checkin_date = consecutive_days.checkin_date - 1
       )
  )
  select count(*)::integer into streak_count from consecutive_days;

  -- A completed seventh day is shown as day 7 today, then resets to day 0
  -- tomorrow so the next check-in starts a fresh cycle at day 1.
  if checked_today and streak_count > 0 and streak_count % 7 = 0 then
    streak_count := 7;
  else
    streak_count := streak_count % 7;
  end if;

  select * into strict cfg from furgo_ai.reward_versions where kind='coin_checkin' and effective_day<=malaysia_today order by effective_day desc limit 1;
  return jsonb_build_object('coin_schedule',cfg.coin_schedule,'enabled',cfg.enabled,'claim_eligible',cfg.enabled and not checked_today and extract(hour from now() at time zone 'Asia/Kuala_Lumpur')*60+extract(minute from now() at time zone 'Asia/Kuala_Lumpur')>=cfg.reset_minute,'reward_version',cfg.version::text,
    'today', malaysia_today,
    'checked_in_today', checked_today,
    'streak', streak_count,
    'last_checkin_date', last_checkin
  );
end;
$$;

create or replace function public.claim_furgo_coin_checkin()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  malaysia_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  inserted_rows integer := 0;
  checkin_day integer := 1;
  reward_coins bigint := 1;
  cfg furgo_ai.reward_versions%rowtype;
  current_balance bigint := 0;
  state_before jsonb;
  result jsonb;
begin
  if caller is null then
    raise exception 'Sign in before checking in.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('furgo_coin_checkin_'||caller::text,0));
  select * into strict cfg from furgo_ai.reward_versions where kind='coin_checkin' and effective_day<=malaysia_today order by effective_day desc limit 1;
  if not cfg.enabled or extract(hour from now() at time zone 'Asia/Kuala_Lumpur')*60+extract(minute from now() at time zone 'Asia/Kuala_Lumpur')<cfg.reset_minute then raise exception 'Reward unavailable' using errcode='42501';end if;
  state_before := public.get_furgo_coin_checkin_state();

  insert into public.furgo_coin_checkins (user_id, checkin_date)
  values (caller, malaysia_today)
  on conflict (user_id, checkin_date) do nothing;
  get diagnostics inserted_rows = row_count;

  if inserted_rows = 1 then
    checkin_day := mod(coalesce((state_before->>'streak')::integer, 0), 7) + 1;
    reward_coins := cfg.coin_schedule[checkin_day];

    insert into public.furgo_coin_wallets (user_id, balance)
    values (caller, reward_coins)
    on conflict (user_id) do update
      set balance = public.furgo_coin_wallets.balance + excluded.balance,
          updated_at = now()
    returning balance into current_balance;

    insert into public.pet_assistant_energy_ledger (user_id, entry_type, coin_delta)
    values (caller, 'coin_checkin', reward_coins);
  else
    reward_coins := 0;
    select balance into current_balance
      from public.furgo_coin_wallets
     where user_id = caller;
    current_balance := coalesce(current_balance, 0);
  end if;

  result := public.get_furgo_coin_checkin_state();
  return result || jsonb_build_object(
    'checked_in_now', inserted_rows = 1,
    'checkin_day', case when inserted_rows = 1 then checkin_day else null end,
    'reward_coins', reward_coins,
    'coin_balance', current_balance
  );
end;
$$;

revoke all on function public.get_furgo_coin_checkin_state() from public, anon;
revoke all on function public.claim_furgo_coin_checkin() from public, anon;
grant execute on function public.get_furgo_coin_checkin_state() to authenticated;
grant execute on function public.claim_furgo_coin_checkin() to authenticated;

-- Manual entry preserves lexical validation before numeric conversion.
create function public.furgo_ai_manual_fx(p_rate text,p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $$
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501';end if;
 if p_rate is null or length(p_rate)>32 or p_rate !~ '^[0-9]+([.][0-9]{1,12})?$' then raise exception 'Enter a positive plain decimal rate, maximum 12 decimals' using errcode='22023';end if;
 return public.furgo_ai_override_fx(p_rate::numeric,p_expected);
end $$;
revoke all on function public.furgo_ai_manual_fx(text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_manual_fx(text,bigint) to authenticated;
commit;
