-- PREPARATION ONLY. Do not apply until every address and Pet Care writer has
-- been migrated and reviewed. Requires 0142. Old clients will be blocked.
begin;
create function public.is_versioned_customer_document_key(p_key text) returns boolean
language sql immutable strict set search_path = '' as $$
  select p_key in ('furgo-demo-addresses', 'furgo-demo-pet-assistant-preferences',
    'furgo-demo-pet-reminders', 'furgo-demo-pet-records');
$$;
revoke all on function public.is_versioned_customer_document_key(text) from public, anon;
grant execute on function public.is_versioned_customer_document_key(text) to authenticated;
create or replace function public.stamp_shared_app_data_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.scope = 'shared' and new.owner_id is null
      and new.record_id = 'shared:' || new.storage_key || ':shared'
      and public.is_versioned_shared_app_data_key(new.storage_key))
     or (new.scope = 'customer' and new.owner_id is not null
      and new.record_id = 'customer:' || new.storage_key || ':' || new.owner_id::text
      and (public.is_versioned_favorite_key(new.storage_key) or public.is_versioned_customer_document_key(new.storage_key))) then
    new.sync_version := gen_random_uuid();
  else new.sync_version := null;
  end if;
  return new;
end $$;
update public.app_data set sync_version = gen_random_uuid()
where scope = 'customer' and owner_id is not null
  and record_id = 'customer:' || storage_key || ':' || owner_id::text
  and public.is_versioned_customer_document_key(storage_key);
create policy "Customer documents use versioned RPC insert" on public.app_data as restrictive for insert to authenticated
with check (not public.is_versioned_customer_document_key(storage_key) and not public.is_versioned_customer_document_key(split_part(record_id, ':', 2)));
create policy "Customer documents use versioned RPC update" on public.app_data as restrictive for update to authenticated
using (not public.is_versioned_customer_document_key(storage_key) and not public.is_versioned_customer_document_key(split_part(record_id, ':', 2)))
with check (not public.is_versioned_customer_document_key(storage_key) and not public.is_versioned_customer_document_key(split_part(record_id, ':', 2)));
create policy "Customer documents use versioned RPC delete" on public.app_data as restrictive for delete to authenticated
using (not public.is_versioned_customer_document_key(storage_key) and not public.is_versioned_customer_document_key(split_part(record_id, ':', 2)));
create function public.save_versioned_customer_document(p_actor uuid, p_key text, p_expected_version uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_id text; saved_version uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then
    raise exception 'Sign-in session changed' using errcode = '42501';
  end if;
  if not coalesce(public.is_versioned_customer_document_key(p_key), false)
    or jsonb_typeof(p_payload) is distinct from (case when p_key = 'furgo-demo-addresses' then 'array' else 'object' end) then
    raise exception 'Invalid customer document' using errcode = '22023';
  end if;
  target_id := 'customer:' || p_key || ':' || p_actor::text;
  if p_expected_version is null then
    insert into public.app_data(record_id, scope, storage_key, owner_id, payload)
      values(target_id, 'customer', p_key, p_actor, p_payload) on conflict(record_id) do nothing
      returning sync_version into saved_version;
  else
    update public.app_data set payload = p_payload, updated_at = now()
      where record_id = target_id and scope = 'customer' and storage_key = p_key
        and owner_id = p_actor and sync_version = p_expected_version returning sync_version into saved_version;
  end if;
  if saved_version is null then raise exception 'Customer document changed' using errcode = 'PT409'; end if;
  return saved_version;
end $$;
revoke all on function public.save_versioned_customer_document(uuid,text,uuid,jsonb) from public, anon;
grant execute on function public.save_versioned_customer_document(uuid,text,uuid,jsonb) to authenticated;
commit;
