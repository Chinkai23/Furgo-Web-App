-- WP08.1 aggregate read-only management foundation. No activation or financial mutation.
begin;
create table furgo_ai.dashboard_budgets (
 scope text primary key check(scope in ('overall','pet_assistant','nutritionist')),
 daily_myr numeric(18,8) not null check(daily_myr>0),
 monthly_myr numeric(18,8) not null check(monthly_myr>0)
);
insert into furgo_ai.dashboard_budgets values ('overall',10,300),('pet_assistant',6,180),('nutritionist',4,120);
alter table furgo_ai.dashboard_budgets enable row level security;
revoke all on furgo_ai.dashboard_budgets from public,anon,authenticated,service_role;
create trigger immutable_dashboard_budgets before update or delete on furgo_ai.dashboard_budgets
 for each row execute function furgo_ai.immutable_record();
create function public.furgo_ai_management_dashboard() returns jsonb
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
revoke all on function public.furgo_ai_management_dashboard() from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_management_dashboard() to authenticated;
commit;
