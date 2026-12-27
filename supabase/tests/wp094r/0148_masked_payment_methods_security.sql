-- Disposable database only. Requires migrations through 0148. Rolls back.
begin;
do $$
declare owner_id uuid := gen_random_uuid(); other uuid := gen_random_uuid(); v1 uuid; v2 uuid;
  k constant text := 'furgo-demo-payment-methods'; safe jsonb := '[{"type":"card","brand":"Visa","lastFour":"1234","default":true}]';
begin
  perform wp094r_qa.enroll(owner_id);
perform wp094r_qa.enroll(other);

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  v1 := public.save_versioned_customer_document(owner_id,k,null,safe);
  v2 := public.save_versioned_customer_document(owner_id,k,v1,safe);
  if v1 is null or v2 is null or v1=v2 then raise exception 'Version did not advance'; end if;
  begin perform public.save_versioned_customer_document(owner_id,k,v1,safe); raise exception 'Stale save accepted'; exception when sqlstate 'PT409' then null; end;
  begin perform public.save_versioned_customer_document(other,k,v2,safe); raise exception 'Actor mismatch accepted'; exception when insufficient_privilege then null; end;
  begin perform public.save_versioned_customer_document(owner_id,k,v2,'[{"type":"card","brand":"Visa","lastFour":"1234","default":true,"number":"4111111111111111"}]'); raise exception 'PAN accepted'; exception when sqlstate '22023' then null; end;
  begin perform public.save_versioned_customer_document(owner_id,k,v2,'[{"type":"card","brand":"Visa","lastFour":"1234","default":true,"cvc":"123"}]'); raise exception 'CVC accepted'; exception when sqlstate '22023' then null; end;
  begin
    insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values('customer:'||k||':'||owner_id::text,'customer',k,owner_id,safe)
      on conflict(record_id) do update set payload=excluded.payload;
    raise exception 'Legacy payment write accepted';
  exception when insufficient_privilege then null; end;
  reset role;
end $$;
rollback;
