\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(v boolean,l text)returns void language plpgsql as $$begin if v is not true then raise exception 'FAIL %',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.err(c text,q text)returns void language plpgsql as $$begin begin execute q;exception when others then if sqlstate=c then return;end if;raise;end;raise exception 'Expected %',c;end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
create temp table originals as select k,public.furgo_ai_statement(k,furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null)d from unnest(array['coins','api'])k;
select pg_temp.ok((public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,25,false,null)->'rows')||(public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,25,25,false,null)->'rows')=(select d->'rows'from originals where k='coins'),'Pagination concatenates exactly to complete ordered export');
select public.furgo_ai_publish_pricing('pet_assistant','[{"model_id":"gpt-6-luna","reasoning":"none","input_usd":3,"cached_usd":1,"output_usd":10},{"model_id":"gpt-6.1-terra","reasoning":"low","input_usd":10,"cached_usd":2,"output_usd":50}]',2,10000,1.05);
select public.furgo_ai_activate_pricing('pet_assistant',3,2);
select pg_temp.ok((public.furgo_ai_statement('api',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,null)->'rows')=(select d->'rows'from originals where k='api'),'New active pricing cannot change old USD/FX/rate rows');
-- A new matching movement invalidates the UI revision, never exports different data silently.
insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta)values('91000000-0000-4000-8000-000000000001','coin_top_up',1);
update public.furgo_coin_wallets set balance=balance+1 where user_id='91000000-0000-4000-8000-000000000001';
select set_config('qa.old_revision',(select d->>'revision'from originals where k='coins'),true);
select pg_temp.err('40001',$q$select public.furgo_ai_statement('coins',furgo_ai.local_day(now()),furgo_ai.local_day(now()),null,null,null,null,0,100,true,current_setting('qa.old_revision'))$q$);
-- Director statement access does not grant customer conversation/image access.
select pg_temp.err('42501',$q$select public.furgo_ai_history((select conversation_id from furgo_ai.requests limit 1),null)$q$);
set local role authenticated;
select pg_temp.err('42501',$q$select * from furgo_ai.statement_rows$q$);
select pg_temp.err('42501',$q$select * from furgo_ai.messages$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('91000000-0000-4000-8000-000000000001','99500000-0000-4000-8000-000000000009','view')$q$);
reset role;
rollback;
