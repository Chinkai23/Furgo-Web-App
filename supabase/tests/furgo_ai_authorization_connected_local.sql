-- Disposable local database only. All changes roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.check_ok(b boolean, label text) returns void language plpgsql as $$
begin if b is not true then raise exception 'Failed: %',label; end if; end $$;
create function pg_temp.actor(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); end $$;
do $$
declare
 customer uuid:='93000000-0000-4000-8000-000000000001';
 director uuid:='93000000-0000-4000-8000-000000000002';
 other_user uuid:='93000000-0000-4000-8000-000000000003';
 v bigint; lvl text; fn text; tbl text; role_name text;
 modes jsonb:='[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]';
begin
 perform pg_temp.actor(director);
 perform pg_temp.check_ok(furgo_ai.is_director(),'director');
 select active_version into v from furgo_ai.services where service_id='pet_assistant';
 perform public.furgo_ai_configure('pet_assistant',v,'internal',modes);
 perform pg_temp.check_ok(furgo_ai.allowed(director,'pet_assistant'),'internal eligible');
 perform pg_temp.check_ok(not furgo_ai.allowed(customer,'pet_assistant'),'internal ineligible');
 select active_version into v from furgo_ai.services where service_id='pet_assistant';
 perform public.furgo_ai_configure('pet_assistant',v,'all',modes);
 perform pg_temp.check_ok(furgo_ai.allowed(customer,'pet_assistant'),'all eligible');
 perform pg_temp.check_ok(not furgo_ai.allowed('93000000-0000-4000-8000-000000000099','pet_assistant'),'all ineligible');
 select active_version into v from furgo_ai.services where service_id='pet_assistant';
 foreach lvl in array array['manager','executive'] loop
  update public.portal_access set level=lvl::public.portal_level where user_id=director;
  perform pg_temp.actor(director);
  perform pg_temp.check_ok(not furgo_ai.is_director(),lvl||' boundary');
  begin perform public.furgo_ai_configure('pet_assistant',v,'all',modes);
    raise exception 'Unexpected configuration permission';
  exception when insufficient_privilege then null; end;
 end loop;
 update public.portal_access set level='director' where user_id=director;
 perform pg_temp.actor(customer);
 update auth.users set raw_user_meta_data=coalesce(raw_user_meta_data,'{}'::jsonb)||'{"role":"director","level":"director"}'::jsonb where id=customer;
 perform pg_temp.check_ok(not furgo_ai.is_director(),'metadata escalation');
 begin perform public.furgo_ai_configure('pet_assistant',v,'all',modes);
   raise exception 'Unexpected configuration permission';
 exception when insufficient_privilege then null; end;
 perform pg_temp.check_ok(not exists(select from furgo_ai.conversations c where c.user_id=other_user and furgo_ai.owned_conversation(customer,c.id)), 'cross customer');
 perform pg_temp.check_ok(exists(select from furgo_ai.conversations c where c.user_id=customer and furgo_ai.owned_conversation(customer,c.id)), 'owner conversation');
 perform pg_temp.check_ok(not exists(select from furgo_ai.conversations c where c.user_id=customer and furgo_ai.owned_conversation(other_user,c.id)), 'staff cross-account');
 perform pg_temp.actor(other_user);
 perform pg_temp.check_ok(not furgo_ai.is_director(),'supplier boundary');
 perform pg_temp.actor('93000000-0000-4000-8000-000000000004');
 perform pg_temp.check_ok(not furgo_ai.is_director(),'driver boundary');
 perform pg_temp.check_ok(not exists(select from furgo_ai.conversations c where c.user_id=customer and furgo_ai.owned_conversation('93000000-0000-4000-8000-000000000004',c.id)), 'driver private data');
 foreach role_name in array array['anon','authenticated'] loop
  perform pg_temp.check_ok(not has_schema_privilege(role_name,'furgo_ai','usage'),'private schema');
  foreach tbl in array array['messages','stream_checkpoints','executions','execution_entries','energy_wallets','financial_ledger'] loop
   perform pg_temp.check_ok(not has_table_privilege(role_name,'furgo_ai.'||tbl,'SELECT,INSERT,UPDATE,DELETE'),'private table '||tbl);
  end loop;
  foreach fn in array array['public.furgo_ai_reserve_execution(uuid,uuid,integer)',
   'public.furgo_ai_capture_response(uuid,text,jsonb,text)',
   'public.furgo_ai_write_message(uuid,uuid,text,text,uuid)',
   'public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid)',
   'public.furgo_ai_settle_execution(uuid)',
   'public.furgo_ai_release_stale(uuid)','public.furgo_ai_checkpoint(uuid,bigint,text)'] loop
   perform pg_temp.check_ok(not has_function_privilege(role_name,fn,'execute'),'privileged RPC '||fn);
  end loop;
 end loop;
end $$;
rollback;
