-- Persist preview schedules only; this does not create orders or payments.
-- Both preview documents change atomically. Requires 0148.
begin;
create function public.is_versioned_subscription_preview_key(p_key text) returns boolean
language sql immutable strict set search_path='' as $$
 select p_key in ('furgo-demo-marketplace-subscription-cart','furgo-demo-marketplace-active-subscriptions');
$$;
revoke all on function public.is_versioned_subscription_preview_key(text) from public,anon;
grant execute on function public.is_versioned_subscription_preview_key(text) to authenticated;
create or replace function public.stamp_shared_app_data_version() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.scope='shared' and new.owner_id is null and new.record_id='shared:'||new.storage_key||':shared' and public.is_versioned_shared_app_data_key(new.storage_key))
 or (new.scope='customer' and new.owner_id is not null and new.record_id='customer:'||new.storage_key||':'||new.owner_id::text
  and (public.is_versioned_favorite_key(new.storage_key) or public.is_versioned_customer_document_key(new.storage_key)
   or public.is_versioned_subscription_preview_key(new.storage_key) or new.storage_key='furgo-demo-marketplace-cart'))
 then new.sync_version:=gen_random_uuid(); else new.sync_version:=null; end if;
 return new;
end $$;
update public.app_data set sync_version=gen_random_uuid()
where scope='customer' and owner_id is not null and public.is_versioned_subscription_preview_key(storage_key)
  and record_id='customer:'||storage_key||':'||owner_id::text;
create policy "Subscription previews use RPC insert" on public.app_data as restrictive for insert to authenticated
with check (not public.is_versioned_subscription_preview_key(storage_key) and not public.is_versioned_subscription_preview_key(split_part(record_id,':',2)));
create policy "Subscription previews use RPC update" on public.app_data as restrictive for update to authenticated
using (not public.is_versioned_subscription_preview_key(storage_key) and not public.is_versioned_subscription_preview_key(split_part(record_id,':',2)))
with check (not public.is_versioned_subscription_preview_key(storage_key) and not public.is_versioned_subscription_preview_key(split_part(record_id,':',2)));
create policy "Subscription previews use RPC delete" on public.app_data as restrictive for delete to authenticated
using (not public.is_versioned_subscription_preview_key(storage_key) and not public.is_versioned_subscription_preview_key(split_part(record_id,':',2)));
create function public.save_subscription_previews(p_actor uuid,p_expected_cart uuid,p_expected_active uuid,p_cart jsonb,p_active jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare k text; expected uuid; actual uuid; saved uuid; next_payload jsonb; result jsonb:='{}'::jsonb;
begin
 if auth.uid() is null or auth.uid() is distinct from p_actor then raise exception 'Session changed' using errcode='42501'; end if;
 if jsonb_typeof(p_cart) is distinct from 'array' or jsonb_typeof(p_active) is distinct from 'array' then raise exception 'Invalid previews' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_cart) x where jsonb_typeof(x)<>'object') or exists(select 1 from jsonb_array_elements(p_active) x where jsonb_typeof(x)<>'object') then raise exception 'Invalid preview record' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,0));
 foreach k in array array['furgo-demo-marketplace-subscription-cart','furgo-demo-marketplace-active-subscriptions'] loop
  expected:=case when k='furgo-demo-marketplace-subscription-cart' then p_expected_cart else p_expected_active end;
  actual:=null;
  select sync_version into actual from public.app_data where record_id='customer:'||k||':'||p_actor::text and scope='customer' and storage_key=k and owner_id=p_actor for update;
  if actual is distinct from expected then raise exception 'Subscription previews changed' using errcode='PT409'; end if;
 end loop;
 foreach k in array array['furgo-demo-marketplace-subscription-cart','furgo-demo-marketplace-active-subscriptions'] loop
  expected:=case when k='furgo-demo-marketplace-subscription-cart' then p_expected_cart else p_expected_active end;
  next_payload:=case when k='furgo-demo-marketplace-subscription-cart' then p_cart else p_active end;
  saved:=null;
  if expected is null then
   insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values('customer:'||k||':'||p_actor::text,'customer',k,p_actor,next_payload)
    on conflict(record_id) do nothing returning sync_version into saved;
  else
   update public.app_data set payload=next_payload,updated_at=now() where record_id='customer:'||k||':'||p_actor::text and scope='customer' and storage_key=k and owner_id=p_actor and sync_version=expected returning sync_version into saved;
  end if;
  if saved is null then raise exception 'Subscription previews changed' using errcode='PT409'; end if;
  result:=result||jsonb_build_object(k,saved);
 end loop;
 return result;
end $$;
revoke all on function public.save_subscription_previews(uuid,uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_subscription_previews(uuid,uuid,uuid,jsonb,jsonb) to authenticated;
commit;
