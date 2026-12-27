-- Apply only after the matching checkout recovery client is reviewed and tested.
begin;
create or replace function public.stamp_shared_app_data_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.scope = 'shared' and new.owner_id is null
      and new.record_id = 'shared:' || new.storage_key || ':shared'
      and public.is_versioned_shared_app_data_key(new.storage_key))
     or (new.scope = 'customer' and new.owner_id is not null
      and new.record_id = 'customer:' || new.storage_key || ':' || new.owner_id::text
      and (public.is_versioned_favorite_key(new.storage_key) or public.is_versioned_customer_document_key(new.storage_key)
           or new.storage_key = 'furgo-demo-marketplace-cart')) then
    new.sync_version := gen_random_uuid();
  else new.sync_version := null;
  end if;
  return new;
end $$;
update public.app_data set sync_version = gen_random_uuid()
where scope = 'customer' and owner_id is not null and storage_key = 'furgo-demo-marketplace-cart'
  and record_id = 'customer:' || storage_key || ':' || owner_id::text;
create policy "Cart uses versioned RPC insert" on public.app_data as restrictive for insert to authenticated
with check (storage_key <> 'furgo-demo-marketplace-cart' and split_part(record_id, ':', 2) <> 'furgo-demo-marketplace-cart');
create policy "Cart uses versioned RPC update" on public.app_data as restrictive for update to authenticated
using (storage_key <> 'furgo-demo-marketplace-cart' and split_part(record_id, ':', 2) <> 'furgo-demo-marketplace-cart')
with check (storage_key <> 'furgo-demo-marketplace-cart' and split_part(record_id, ':', 2) <> 'furgo-demo-marketplace-cart');
create policy "Cart uses versioned RPC delete" on public.app_data as restrictive for delete to authenticated
using (storage_key <> 'furgo-demo-marketplace-cart' and split_part(record_id, ':', 2) <> 'furgo-demo-marketplace-cart');
create function public.save_versioned_marketplace_cart(p_actor uuid, p_expected_version uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_id text; saved_version uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then raise exception 'Sign-in session changed' using errcode = '42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'array' then raise exception 'Invalid cart' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_payload) entry where jsonb_typeof(entry) <> 'object') then
    raise exception 'Invalid cart' using errcode = '22023';
  end if;
  target_id := 'customer:furgo-demo-marketplace-cart:' || p_actor::text;
  if p_expected_version is null then
    insert into public.app_data(record_id, scope, storage_key, owner_id, payload)
    values(target_id, 'customer', 'furgo-demo-marketplace-cart', p_actor, p_payload) on conflict(record_id) do nothing returning sync_version into saved_version;
  else
    update public.app_data set payload = p_payload, updated_at = now()
    where record_id = target_id and scope = 'customer' and storage_key = 'furgo-demo-marketplace-cart'
      and owner_id = p_actor and sync_version = p_expected_version returning sync_version into saved_version;
  end if;
  if saved_version is null then raise exception 'Cart changed' using errcode = 'PT409'; end if;
  return saved_version;
end $$;
revoke all on function public.save_versioned_marketplace_cart(uuid,uuid,jsonb) from public, anon;
grant execute on function public.save_versioned_marketplace_cart(uuid,uuid,jsonb) to authenticated;
commit;
