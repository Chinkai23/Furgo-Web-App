-- Disposable database only; requires 0143. All changes roll back.
begin;
do $$
declare alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid(); key text; initial jsonb; v1 uuid; v2 uuid;
begin
  perform wp094r_qa.enroll(alice);
perform wp094r_qa.enroll(bob);

  if has_function_privilege('anon', 'public.save_versioned_customer_document(uuid,text,uuid,jsonb)', 'execute') then raise exception 'Anonymous access'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', alice::text, true);
  foreach key in array array['furgo-demo-addresses','furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records'] loop
    initial := case when key = 'furgo-demo-addresses' then '[]'::jsonb else '{}'::jsonb end;
    v1 := public.save_versioned_customer_document(alice, key, null, initial);
    v2 := public.save_versioned_customer_document(alice, key, v1, initial);
    if v1 is null or v2 is null or v1 = v2 then raise exception 'Version did not advance'; end if;
    begin
      perform public.save_versioned_customer_document(alice, key, v1, initial);
      raise exception 'Stale save accepted';
    exception when sqlstate 'PT409' then null; end;
    begin
      perform public.save_versioned_customer_document(bob, key, v2, initial);
      raise exception 'Actor mismatch accepted';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
        values('customer:' || key || ':' || alice::text, 'customer', key, alice, initial)
        on conflict(record_id) do update set payload = excluded.payload;
      raise exception 'Legacy write accepted';
    exception when insufficient_privilege then null; end;
  end loop;
  reset role;
end $$;
rollback;
