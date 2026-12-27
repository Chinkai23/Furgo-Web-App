-- Disposable database only, requires migrations through 0144. Rolls back.
begin;
do $$
declare alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid(); v1 uuid; v2 uuid; target text;
begin
  perform wp094r_qa.enroll(alice);
perform wp094r_qa.enroll(bob);

  if has_function_privilege('anon', 'public.save_versioned_marketplace_cart(uuid,uuid,jsonb)', 'execute') then raise exception 'Anonymous access'; end if;
  target := 'customer:furgo-demo-marketplace-cart:' || alice::text;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', alice::text, true);
  begin perform public.save_versioned_marketplace_cart(alice, null, '{}'); raise exception 'Object cart accepted'; exception when sqlstate '22023' then null; end;
  begin perform public.save_versioned_marketplace_cart(alice, null, '[1]'); raise exception 'Non-object cart line accepted'; exception when sqlstate '22023' then null; end;
  v1 := public.save_versioned_marketplace_cart(alice, null, '[{"productId":"a"}]');
  v2 := public.save_versioned_marketplace_cart(alice, v1, '[{"productId":"b"}]');
  if v1 is null or v2 is null or v1 = v2 then raise exception 'Version did not advance'; end if;
  begin
    perform public.save_versioned_marketplace_cart(alice, v1, '[]'); raise exception 'Stale cart accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.save_versioned_marketplace_cart(alice, null, '[]'); raise exception 'Existing cart replaced';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.save_versioned_marketplace_cart(bob, v2, '[]'); raise exception 'Other actor accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
    values(target,'customer','furgo-demo-marketplace-cart',alice,'[]') on conflict(record_id) do update set payload = excluded.payload;
    raise exception 'Legacy write accepted';
  exception when insufficient_privilege then null; end;
  if not exists (select 1 from public.app_data where record_id = target and sync_version = v2 and payload = '[{"productId":"b"}]') then raise exception 'Rejected write changed cart'; end if;
  reset role;
end $$;
rollback;
