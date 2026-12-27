-- Requires 0143 and 0145. Review before applying. Existing browser-only history is untouched.
begin;
create or replace function public.is_versioned_customer_document_key(p_key text) returns boolean
language sql immutable strict set search_path = '' as $$
  select p_key in ('furgo-demo-addresses', 'furgo-demo-pet-assistant-preferences',
    'furgo-demo-pet-reminders', 'furgo-demo-pet-records', 'furgo-pet-assistant-preview-history');
$$;
update public.app_data set sync_version = gen_random_uuid()
where scope = 'customer' and owner_id is not null and storage_key = 'furgo-pet-assistant-preview-history'
  and record_id = 'customer:' || storage_key || ':' || owner_id::text;
commit;
