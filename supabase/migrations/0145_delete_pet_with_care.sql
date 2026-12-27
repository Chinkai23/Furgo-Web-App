-- Apply only after review and isolated-database tests. Requires 0143.
-- Atomic profile and customer-document deletion; Storage objects are untouched.
begin;
-- A profile version is stamped even when an older authorized writer updates it.
alter table public.pet_profiles add column pet_data_version uuid not null default gen_random_uuid();
create function public.stamp_pet_data_version() returns trigger language plpgsql set search_path = '' as $$
begin new.pet_data_version := gen_random_uuid(); return new; end $$;
create trigger stamp_pet_data_version before update on public.pet_profiles for each row execute function public.stamp_pet_data_version();
revoke all on function public.stamp_pet_data_version() from public, anon, authenticated;
-- Serialize missing-row creation with deletion, including concurrent first saves.
create or replace function public.save_versioned_customer_document(p_actor uuid, p_key text, p_expected_version uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_id text; saved_version uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then raise exception 'Sign-in session changed' using errcode = '42501'; end if;
  if not coalesce(public.is_versioned_customer_document_key(p_key), false)
    or jsonb_typeof(p_payload) is distinct from (case when p_key = 'furgo-demo-addresses' then 'array' else 'object' end) then
    raise exception 'Invalid customer document' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text, 0));
  target_id := 'customer:' || p_key || ':' || p_actor::text;
  if p_expected_version is null then
    insert into public.app_data(record_id, scope, storage_key, owner_id, payload)
      values(target_id, 'customer', p_key, p_actor, p_payload) on conflict(record_id) do nothing returning sync_version into saved_version;
  else
    update public.app_data set payload = p_payload, updated_at = now()
      where record_id = target_id and scope = 'customer' and storage_key = p_key
        and owner_id = p_actor and sync_version = p_expected_version returning sync_version into saved_version;
  end if;
  if saved_version is null then raise exception 'Customer document changed' using errcode = 'PT409'; end if;
  return saved_version;
end $$;
create function public.delete_pet_with_care(p_actor uuid, p_pet_id uuid, p_expected_pet_version uuid, p_expected_versions jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  k text; actual uuid; expected uuid; doc jsonb; enabled jsonb;
  pet_version uuid;
  keys constant text[] := array['furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records'];
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then raise exception 'Session changed' using errcode = '42501'; end if;
  if p_pet_id is null or jsonb_typeof(p_expected_versions) is distinct from 'object' then raise exception 'Invalid request' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text, 0));
  -- Lock the profile and all existing documents before checking any version.
  select pet_data_version into pet_version from public.pet_profiles where id = p_pet_id and user_id = p_actor for update;
  if not found then raise exception 'Pet profile not found' using errcode = 'P0002'; end if;
  if p_expected_pet_version is null or pet_version is distinct from p_expected_pet_version then raise exception 'Pet profile changed' using errcode = 'PT409'; end if;
  foreach k in array keys loop
    if not (p_expected_versions ? k) then raise exception 'Missing baseline' using errcode = '22023'; end if;
    actual := null;
    select sync_version into actual from public.app_data
      where record_id = 'customer:' || k || ':' || p_actor::text and scope = 'customer' and storage_key = k and owner_id = p_actor for update;
    expected := nullif(p_expected_versions ->> k, '')::uuid;
    if actual is distinct from expected then raise exception 'Pet Care changed' using errcode = 'PT409'; end if;
  end loop;
  foreach k in array keys loop
    select payload into doc from public.app_data where record_id = 'customer:' || k || ':' || p_actor::text and scope = 'customer' and owner_id = p_actor;
    if found then
      if jsonb_typeof(doc) is distinct from 'object' then raise exception 'Invalid Pet Care document' using errcode = '22023'; end if;
      if k = 'furgo-demo-pet-assistant-preferences' then
        if jsonb_typeof(doc->'enabledPetIds') = 'array' then
          select coalesce(jsonb_agg(x.value order by x.ordinality), '[]'::jsonb) into enabled
          from jsonb_array_elements(doc->'enabledPetIds') with ordinality as x(value, ordinality)
          where x.value <> to_jsonb(p_pet_id::text);
          doc := jsonb_set(doc, '{enabledPetIds}', enabled, true);
        end if;
        if doc->>'selectedPetId' = p_pet_id::text then
          doc := jsonb_set(doc, '{selectedPetId}', to_jsonb(coalesce(enabled->>0, '')), true);
        end if;
      else doc := doc - p_pet_id::text;
      end if;
      update public.app_data set payload = doc, updated_at = now()
        where record_id = 'customer:' || k || ':' || p_actor::text and scope = 'customer' and owner_id = p_actor;
    end if;
  end loop;
  delete from public.pet_profiles where id = p_pet_id and user_id = p_actor;
  return p_pet_id;
end $$;
revoke all on function public.delete_pet_with_care(uuid,uuid,uuid,jsonb) from public, anon;
grant execute on function public.delete_pet_with_care(uuid,uuid,uuid,jsonb) to authenticated;
commit;
