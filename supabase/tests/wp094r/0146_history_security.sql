-- Disposable database only; requires migrations through 0146. Rolls back.
begin;
do $$
declare actor uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); k text:='furgo-pet-assistant-preview-history'; v1 uuid; v2 uuid;
begin
  perform wp094r_qa.enroll(actor);
perform wp094r_qa.enroll(other);

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  v1:=public.save_versioned_customer_document(actor,k,null,'{"pet":[{"text":"old"}]}');
  v2:=public.save_versioned_customer_document(actor,k,v1,'{"pet":[{"text":"old"},{"text":"new"}]}');
  if v1=v2 or v1 is null or v2 is null then raise exception 'Version did not change'; end if;
  begin perform public.save_versioned_customer_document(actor,k,v1,'{}'); raise exception 'Stale write accepted'; exception when sqlstate 'PT409' then null; end;
  begin perform public.save_versioned_customer_document(other,k,v2,'{}'); raise exception 'Actor mismatch accepted'; exception when insufficient_privilege then null; end;
  begin
    insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values('customer:'||k||':'||actor::text,'customer',k,actor,'{}')
    on conflict(record_id) do update set payload=excluded.payload;
    raise exception 'Legacy history write accepted';
  exception when insufficient_privilege then null; end;
  if not exists(select 1 from public.app_data where record_id='customer:'||k||':'||actor::text and sync_version=v2 and jsonb_array_length(payload->'pet')=2) then raise exception 'History changed'; end if;
  reset role;
end $$;
rollback;
