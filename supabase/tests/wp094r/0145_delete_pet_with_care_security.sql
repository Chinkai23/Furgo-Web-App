-- Disposable database only. Requires migrations through 0145. Rolls back.
begin;
do $$
declare alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid(); pet uuid := gen_random_uuid(); other_pet uuid := gen_random_uuid(); k text; versions jsonb := '{}'::jsonb; v uuid;
  pv uuid; keys text[] := array['furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records'];
begin
  perform wp094r_qa.enroll(alice);
perform wp094r_qa.enroll(bob);

  insert into public.pet_profiles(id,user_id,name) values(pet,alice,'Test pet');
  select pet_data_version into pv from public.pet_profiles where id=pet;
  if has_function_privilege('anon','public.delete_pet_with_care(uuid,uuid,uuid,jsonb)','execute') then raise exception 'Anonymous access'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', alice::text, true);
  foreach k in array keys loop
    v := public.save_versioned_customer_document(alice, k, null, case when k=keys[1] then jsonb_build_object('enabledPetIds',jsonb_build_array(pet::text,other_pet::text),'selectedPetId',pet::text) else jsonb_build_object(pet::text, jsonb_build_object('history','remove'),other_pet::text,jsonb_build_object('history','preserve')) end);
    versions := versions || jsonb_build_object(k,v);
  end loop;
  begin
    perform public.delete_pet_with_care(alice,pet,gen_random_uuid(),versions); raise exception 'Stale profile deletion accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.delete_pet_with_care(bob,pet,pv,versions); raise exception 'Actor mismatch accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.delete_pet_with_care(alice,pet,pv,versions || jsonb_build_object(keys[2], gen_random_uuid())); raise exception 'Stale deletion accepted';
  exception when sqlstate 'PT409' then null; end;
  if not exists(select 1 from public.pet_profiles where id=pet) then raise exception 'Conflict deleted pet'; end if;
  if public.delete_pet_with_care(alice,pet,pv,versions) <> pet then raise exception 'Delete not confirmed'; end if;
  if exists(select 1 from public.pet_profiles where id=pet) then raise exception 'Pet remains'; end if;
  if exists(select 1 from public.app_data where owner_id=alice and storage_key=any(keys[2:3]) and payload ? pet::text) then raise exception 'Pet care remains'; end if;
  if exists(select 1 from public.app_data where owner_id=alice and storage_key=keys[1] and ((payload->'enabledPetIds') ? pet::text or payload->>'selectedPetId'=pet::text)) then raise exception 'Pet preferences remain'; end if;
  if (select count(*) from public.app_data where owner_id=alice and storage_key=any(keys[2:3]) and payload ? other_pet::text) <> 2 then raise exception 'Other pet history lost'; end if;
  if not exists(select 1 from public.app_data where owner_id=alice and storage_key=keys[1] and (payload->'enabledPetIds') ? other_pet::text and payload->>'selectedPetId'=other_pet::text) then raise exception 'Other pet preference lost'; end if;
  reset role;
end $$;
rollback;
