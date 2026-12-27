-- Masked demo metadata only; never a payment token, card number, expiry or CVC.
-- Requires 0143-0146. Apply only after review and isolated testing.
begin;
create or replace function public.is_versioned_customer_document_key(p_key text) returns boolean
language sql immutable strict set search_path = '' as $$
  select p_key in ('furgo-demo-addresses', 'furgo-demo-pet-assistant-preferences',
    'furgo-demo-pet-reminders', 'furgo-demo-pet-records', 'furgo-pet-assistant-preview-history',
    'furgo-demo-payment-methods');
$$;
update public.app_data set sync_version = gen_random_uuid()
where scope='customer' and owner_id is not null and storage_key='furgo-demo-payment-methods'
  and record_id='customer:'||storage_key||':'||owner_id::text;
create or replace function public.save_versioned_customer_document(p_actor uuid, p_key text, p_expected_version uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_id text; saved_version uuid; entry jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor then raise exception 'Sign-in session changed' using errcode='42501'; end if;
  if not coalesce(public.is_versioned_customer_document_key(p_key),false)
    or jsonb_typeof(p_payload) is distinct from (case when p_key in ('furgo-demo-addresses','furgo-demo-payment-methods') then 'array' else 'object' end) then
    raise exception 'Invalid customer document' using errcode='22023';
  end if;
  if p_key='furgo-demo-payment-methods' then
    if jsonb_array_length(p_payload)>50 then raise exception 'Too many payment methods' using errcode='22023'; end if;
    for entry in select value from jsonb_array_elements(p_payload) loop
      if jsonb_typeof(entry) is distinct from 'object' then raise exception 'Invalid payment metadata' using errcode='22023'; end if;
      if (entry - array['type','brand','lastFour','default']) <> '{}'::jsonb
         or entry->>'type' is distinct from 'card'
         or coalesce(entry->>'brand','') not in ('Visa','Mastercard','Payment card')
         or jsonb_typeof(entry->'brand') is distinct from 'string'
         or jsonb_typeof(entry->'lastFour') is distinct from 'string'
         or coalesce(entry->>'lastFour','') !~ '^[0-9]{4}$'
         or jsonb_typeof(entry->'default') is distinct from 'boolean' then
        raise exception 'Invalid payment metadata' using errcode='22023';
      end if;
    end loop;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,0));
  target_id:='customer:'||p_key||':'||p_actor::text;
  if p_expected_version is null then
    insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
      values(target_id,'customer',p_key,p_actor,p_payload) on conflict(record_id) do nothing returning sync_version into saved_version;
  else
    update public.app_data set payload=p_payload,updated_at=now()
      where record_id=target_id and scope='customer' and storage_key=p_key and owner_id=p_actor and sync_version=p_expected_version
      returning sync_version into saved_version;
  end if;
  if saved_version is null then raise exception 'Customer document changed' using errcode='PT409'; end if;
  return saved_version;
end $$;
commit;
