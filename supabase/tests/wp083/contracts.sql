\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(v boolean,l text)returns void language plpgsql as $$begin if v is not true then raise exception 'FAIL %',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.err(c text,q text)returns void language plpgsql as $$begin begin execute q;exception when others then if sqlstate=c then return;end if;raise;end;raise exception 'Expected %',c;end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
create temp table statements as select kind,public.furgo_ai_statement(kind,furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null) data from unnest(array['coins','energy','api','rewards'])kind;
select pg_temp.ok((select(data->>'total')::integer=32 and(data->'summary'->>'coin_credits')::numeric=31 and(data->'summary'->>'coin_deductions')::numeric=1 from statements where kind='coins'),'Coin rows and complete totals');
select pg_temp.ok((select(data->'balances'->0->>'opening_available')::numeric=7 and(data->'balances'->0->>'closing_available')::numeric=37 from statements where kind='coins'),'Coin opening 7 closing 37');
select pg_temp.ok((select(data->'summary'->>'energy_credits')::numeric=300 and(data->'summary'->>'reserved')::numeric=32 and(data->'summary'->>'charged')::numeric=10 and(data->'summary'->>'released')::numeric=10 from statements where kind='energy'),'Energy credit reservation charge release separation');
select pg_temp.ok((select bool_and((x->>'opening_available')::numeric=1000)and sum((x->>'closing_available')::numeric)=2278 and sum((x->>'held_close')::numeric)=12 from statements,jsonb_array_elements(data->'balances')x where kind='energy'),'Independent Energy opening/closing and unresolved held');
select pg_temp.ok((select(data->'summary'->>'recorded_myr_unverified')::numeric=.001245 and(data->'summary'->>'input_tokens')::integer=2000 and(data->'summary'->>'cached_input_tokens')::integer=400 and(data->'summary'->>'output_tokens')::integer=200 and(data->'summary'->>'missing_cost_rows')::integer=1 from statements where kind='api'),'Recorded cost and token aggregates without double counts');
select pg_temp.ok((select bool_and(x->'details'->'image_tokens'='null'::jsonb and x->'details'->'reasoning_tokens'='null'::jsonb)from statements,jsonb_array_elements(data->'rows')x where kind='api'),'Unavailable image/reasoning splits are NULL not fabricated');
select pg_temp.ok((select(data->'summary'->>'reward_coins')::numeric=1 and(data->'summary'->>'reward_energy_pet_assistant')::numeric=100 and(data->'summary'->>'reward_energy_nutritionist')::numeric=100 from statements where kind='rewards'),'Three reward systems separate unit totals');
select pg_temp.ok((select exists(select from jsonb_array_elements(data->'rows')x where x->>'service'='pet_assistant'and(x->'details'->>'interval_days')::integer=3)from statements where kind='rewards'),'Frozen 3-day reward cycle included');
select pg_temp.ok((public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,25,false,null)->>'total')::integer=32 and jsonb_array_length(public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,25,25,false,null)->'rows')=7,'Bounded pagination retains all-filter total');
select pg_temp.ok((public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),'pet_assistant',null,null,null,0,25,false,null)->'summary'->>'net_movement')::numeric=-1,'AI-only Coin filter');
select pg_temp.ok((public.furgo_ai_statement('api',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,'gpt-6-luna','recorded_unverified','settled',0,25,false,null)->>'total')::integer=2,'Service/model/category/status filters');
select pg_temp.ok((public.furgo_ai_statement('coins',furgo_ai.local_day(now())-2,furgo_ai.local_day(now())-1,null,null,null,null,0,25,false,null)->>'total')::integer=0,'Empty past MYT range');
-- New active FX/pricing cannot change statements tied to old immutable anchors.
select public.furgo_ai_override_fx(9.5,1);
select pg_temp.ok((public.furgo_ai_statement('api',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null)->'rows')=(select data->'rows'from statements where kind='api'),'Historical FX statements unchanged after current rate update');
select pg_temp.err('40001',$q$select public.furgo_ai_statement('coins',current_date,current_date,null,null,null,null,0,25,false,'stale-token')$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_statement('coins',current_date-400,current_date)$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_statement('coins',current_date,current_date,null,null,null,null,0,101)$q$);
-- Exact export boundary; all rows participate in totals, none silently omitted.
insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta)select'91000000-0000-4000-8000-000000000001','coin_top_up',1 from generate_series(1,968);
update public.furgo_coin_wallets set balance=balance+968 where user_id='91000000-0000-4000-8000-000000000001';
select pg_temp.ok((public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null)->>'total')::integer=1000,'Exactly 1000 export records accepted');
insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta)values('91000000-0000-4000-8000-000000000001','coin_top_up',1);
select pg_temp.err('54000',$q$select public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null)$q$);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select pg_temp.err('42501',$q$select public.furgo_ai_statement('coins',current_date,current_date)$q$);
select set_config('request.jwt.claim.sub','',true);
select pg_temp.err('42501',$q$select public.furgo_ai_statement('coins',current_date,current_date)$q$);
rollback;
