-- Requires 0139. Review and test in a disposable database before deployment.
begin;
create function public.is_versioned_favorite_key(p_key text) returns boolean
language sql immutable strict set search_path = '' as $$
  select p_key in ('furgo-demo-marketplace-favorites', 'furgo-demo-local-finder-favorites');
$$;
revoke all on function public.is_versioned_favorite_key(text) from public, anon;
grant execute on function public.is_versioned_favorite_key(text) to authenticated;

-- The existing trigger already stamps shared settings and clears other versions.
create or replace function public.stamp_shared_app_data_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.scope = 'shared' and new.owner_id is null
      and new.record_id = 'shared:' || new.storage_key || ':shared'
      and public.is_versioned_shared_app_data_key(new.storage_key))
     or (new.scope = 'customer' and new.owner_id is not null
      and new.record_id = 'customer:' || new.storage_key || ':' || new.owner_id::text
      and public.is_versioned_favorite_key(new.storage_key)) then
    new.sync_version := gen_random_uuid();
  else new.sync_version := null;
  end if;
  return new;
end $$;
update public.app_data set sync_version = gen_random_uuid()
where scope = 'customer' and owner_id is not null
  and record_id = 'customer:' || storage_key || ':' || owner_id::text
  and public.is_versioned_favorite_key(storage_key);

create policy "Favorites use versioned RPC insert" on public.app_data as restrictive for insert to authenticated
with check (not public.is_versioned_favorite_key(storage_key) and not public.is_versioned_favorite_key(split_part(record_id, ':', 2)));
create policy "Favorites use versioned RPC update" on public.app_data as restrictive for update to authenticated
using (not public.is_versioned_favorite_key(storage_key) and not public.is_versioned_favorite_key(split_part(record_id, ':', 2)))
with check (not public.is_versioned_favorite_key(storage_key) and not public.is_versioned_favorite_key(split_part(record_id, ':', 2)));
create policy "Favorites use versioned RPC delete" on public.app_data as restrictive for delete to authenticated
using (not public.is_versioned_favorite_key(storage_key) and not public.is_versioned_favorite_key(split_part(record_id, ':', 2)));

create function public.save_versioned_favorites(p_actor uuid, p_key text, p_expected_version uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_id text; saved_version uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then
    raise exception 'Sign-in session changed' using errcode = '42501';
  end if;
  -- Validate the container before calling jsonb_array_elements. SQL expression
  -- evaluation order is not a safe guard against a non-array payload.
  if not coalesce(public.is_versioned_favorite_key(p_key), false)
     or jsonb_typeof(p_payload) is distinct from 'array' then
    raise exception 'Invalid favorites' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_payload) e where jsonb_typeof(e) <> 'string') then
    raise exception 'Invalid favorites' using errcode = '22023';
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
  if saved_version is null then raise exception 'Favorites changed' using errcode = 'PT409'; end if;
  return saved_version;
end $$;
revoke all on function public.save_versioned_favorites(uuid,text,uuid,jsonb) from public, anon;
grant execute on function public.save_versioned_favorites(uuid,text,uuid,jsonb) to authenticated;
commit;
