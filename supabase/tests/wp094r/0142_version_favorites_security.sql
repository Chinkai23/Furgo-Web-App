-- Run only on a disposable database after migrations through 0142. Rolls back.
begin;
do $$
declare
  alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid(); key text;
  v1 uuid; v2 uuid;
begin
  perform wp094r_qa.enroll(alice);
perform wp094r_qa.enroll(bob);

  if has_function_privilege('anon', 'public.save_versioned_favorites(uuid,text,uuid,jsonb)', 'EXECUTE') then
    raise exception 'Anonymous execution allowed';
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', alice::text, true);
  foreach key in array array['furgo-demo-marketplace-favorites', 'furgo-demo-local-finder-favorites'] loop
    begin
      perform public.save_versioned_favorites(alice, key, null, '{}');
      raise exception 'Object payload accepted';
    exception when sqlstate '22023' then null; end;
    begin
      perform public.save_versioned_favorites(alice, key, null, '[1]');
      raise exception 'Non-string favorite accepted';
    exception when sqlstate '22023' then null; end;
    v1 := public.save_versioned_favorites(alice, key, null, '["one"]');
    v2 := public.save_versioned_favorites(alice, key, v1, '["two"]');
    if v1 is null or v2 is null or v1 = v2 then raise exception 'Version did not advance'; end if;
    begin
      perform public.save_versioned_favorites(alice, key, v1, '["stale"]');
      raise exception 'Stale save accepted';
    exception when sqlstate 'PT409' then null; end;
    begin
      perform public.save_versioned_favorites(alice, key, null, '[]');
      raise exception 'Missing baseline replaced existing row';
    exception when sqlstate 'PT409' then null; end;
    begin
      perform public.save_versioned_favorites(bob, key, v2, '[]');
      raise exception 'Different actor accepted';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.app_data(record_id, scope, storage_key, owner_id, payload)
        values ('customer:' || key || ':' || alice::text, 'customer', key, alice, '[]')
        on conflict(record_id) do update set payload = excluded.payload;
      raise exception 'Legacy write accepted';
    exception when insufficient_privilege then null; end;
    if not exists (select 1 from public.app_data where record_id = 'customer:' || key || ':' || alice::text
       and sync_version = v2 and payload = '["two"]') then raise exception 'Rejected write changed data'; end if;
  end loop;
  reset role;
end $$;
rollback;
