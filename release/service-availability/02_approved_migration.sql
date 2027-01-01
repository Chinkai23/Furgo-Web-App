-- Global availability for the existing Furgo-operated booking flows only.
-- Additive: no order data, existing grants, lifecycle RPCs or payment history removed.
begin;
insert into public.service_settings(service_key, settings)
values ('legacy-availability', '{"grooming":false,"hotel":false,"daycare":false,"revision":"00000000-0000-0000-0000-000000000001"}')
on conflict (service_key) do nothing;

-- Existing service_settings has broad admin/manager policies. Reserve this key
-- for the Director RPC rather than extending those policies to a global switch.
create policy legacy_availability_insert_rpc_only on public.service_settings
as restrictive for insert to authenticated with check (service_key <> 'legacy-availability');
create policy legacy_availability_update_rpc_only on public.service_settings
as restrictive for update to authenticated
using (service_key <> 'legacy-availability') with check (service_key <> 'legacy-availability');
create policy legacy_availability_delete_rpc_only on public.service_settings
as restrictive for delete to authenticated using (service_key <> 'legacy-availability');

create function public.get_legacy_service_availability() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grooming', coalesce(settings->'grooming' = 'true'::jsonb, false),
    'hotel', coalesce(settings->'hotel' = 'true'::jsonb, false),
    'daycare', coalesce(settings->'daycare' = 'true'::jsonb, false),
    'revision', settings->>'revision')
  from public.service_settings where service_key = 'legacy-availability';
$$;
revoke all on function public.get_legacy_service_availability() from public;
grant execute on function public.get_legacy_service_availability() to anon, authenticated, service_role;

create function public.set_legacy_service_availability(p_settings jsonb, p_expected_revision text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare previous jsonb; next_settings jsonb; actor uuid := auth.uid();
begin
  if actor is null or public.current_portal_level(actor) <> 3 then
    raise exception 'Only Directors can change service availability.' using errcode = '42501';
  end if;
  if p_settings is null or jsonb_typeof(p_settings) <> 'object'
     or not (p_settings ?& array['grooming','hotel','daycare'])
     or (p_settings - array['grooming','hotel','daycare']) <> '{}'::jsonb
     or jsonb_typeof(p_settings->'grooming') <> 'boolean'
     or jsonb_typeof(p_settings->'hotel') <> 'boolean'
     or jsonb_typeof(p_settings->'daycare') <> 'boolean' then
    raise exception 'Provide all three boolean service settings.' using errcode = '22023';
  end if;
  select settings into previous from public.service_settings where service_key = 'legacy-availability' for update;
  if not found or p_expected_revision is null or previous->>'revision' is distinct from p_expected_revision then
    raise exception 'Service availability changed or could not be confirmed. Reload and retry.' using errcode = '40001';
  end if;
  next_settings := p_settings || jsonb_build_object('revision', gen_random_uuid()::text);
  update public.service_settings set settings = next_settings, updated_by = actor, updated_at = clock_timestamp()
  where service_key = 'legacy-availability';
  insert into public.admin_audit_logs(actor_id, actor_name, actor_level, action, target_type, target_id, details)
  values (actor, 'Director', 'director', 'legacy_service_availability_updated', 'service_settings', 'legacy-availability',
    jsonb_build_object('before', previous, 'after', next_settings));
  return next_settings;
end;
$$;
revoke all on function public.set_legacy_service_availability(jsonb,text) from public, anon, service_role;
grant execute on function public.set_legacy_service_availability(jsonb,text) to authenticated;

-- A row lock serializes new orders with Director changes. Missing/malformed
-- configuration never authorizes a booking, including SECURITY DEFINER RPCs
-- and service-role APIs. Historical UPDATE/DELETE operations are unaffected.
create function public.assert_legacy_service_available(p_service text) returns void
language plpgsql security definer set search_path = '' as $$
declare config jsonb;
begin
  select settings into config from public.service_settings where service_key = 'legacy-availability' for share;
  if p_service not in ('grooming','hotel','daycare') or p_service is null
     or (config->p_service = 'true'::jsonb) is not true then
    raise exception 'This service is currently unavailable. Stay tuned for future updates.' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.assert_legacy_service_available(text) from public, anon, authenticated, service_role;

create function public.guard_new_legacy_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_legacy_service_available(tg_argv[0]);
  -- Optional cross-service add-ons must obey their own switch as well.
  if tg_argv[0] <> 'grooming' and new.details->'grooming' is not null
     and new.details->'grooming' <> 'null'::jsonb and new.details->'grooming' <> 'false'::jsonb then
    perform public.assert_legacy_service_available('grooming');
  end if;
  if tg_argv[0] = 'grooming' and (coalesce(new.details->>'includeDaycare','false') = 'true'
      or coalesce(new.details->>'daycareHours','0') not in ('0','')) then
    perform public.assert_legacy_service_available('daycare');
  end if;
  return new;
end;
$$;
revoke all on function public.guard_new_legacy_booking() from public, anon, authenticated, service_role;
-- AFTER INSERT deliberately permits an UPSERT of an existing order: only rows
-- that are actually inserted are new bookings. A rejection rolls back the transaction.
create trigger legacy_grooming_availability after insert on public.grooming_bookings
for each row execute function public.guard_new_legacy_booking('grooming');
create trigger legacy_hotel_availability after insert on public.pet_hotel_bookings
for each row execute function public.guard_new_legacy_booking('hotel');
create trigger legacy_daycare_availability after insert on public.pet_daycare_bookings
for each row execute function public.guard_new_legacy_booking('daycare');

-- Cover obsolete JSON booking/pass clients too. Existing entries may still be
-- updated/cancelled; a newly appended identity requires current availability.
create function public.guard_legacy_booking_documents() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kind text; previous jsonb := '[]'::jsonb; entry jsonb;
begin
  kind := case new.storage_key
    when 'furgo-demo-grooming-bookings' then 'grooming'
    when 'furgo-demo-hotel-bookings' then 'hotel'
    when 'furgo-demo-pet-hotel-bookings' then 'hotel'
    when 'furgo-demo-daycare-bookings' then 'daycare'
    when 'furgo-demo-pet-daycare-bookings' then 'daycare'
    when 'furgo-demo-daycare-orders' then 'daycare'
    when 'furgo-demo-daycare-passes' then 'daycare'
    else null end;
  if kind is null then return new; end if;
  if tg_op = 'UPDATE' and old.storage_key = new.storage_key and old.scope = new.scope
     and old.owner_id is not distinct from new.owner_id then previous := old.payload; end if;
  if new.payload is not distinct from previous then return new; end if;
  if jsonb_typeof(new.payload) <> 'array' then
    perform public.assert_legacy_service_available(kind);
    return new;
  end if;
  for entry in select value from jsonb_array_elements(new.payload) loop
    if nullif(entry->>'id','') is null or not exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(previous) = 'array' then previous else '[]'::jsonb end) x
      where x->>'id' = entry->>'id'
    ) then perform public.assert_legacy_service_available(kind); end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.guard_legacy_booking_documents() from public, anon, authenticated, service_role;
create trigger legacy_booking_document_availability before insert or update on public.app_data
for each row execute function public.guard_legacy_booking_documents();

-- Retain the existing consent/ownership/catalog RPC; filter disabled kinds before
-- it can return booking options to an old AI edge deployment.
alter function public.furgo_ai_service_options(text,text[]) rename to furgo_ai_service_options_before_availability;
revoke all on function public.furgo_ai_service_options_before_availability(text,text[]) from public, anon, authenticated, service_role;
create function public.furgo_ai_service_options(p_service text,p_kinds text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare enabled_kinds text[]; config jsonb;
begin
  if p_kinds is null or cardinality(p_kinds)>3 or not(p_kinds <@ array['grooming','hotel','daycare']::text[]) then
    raise exception 'Invalid service query';
  end if;
  config := public.get_legacy_service_availability();
  select coalesce(array_agg(kind),array[]::text[]) into enabled_kinds
  from unnest(p_kinds) kind where config->kind = 'true'::jsonb;
  return public.furgo_ai_service_options_before_availability(p_service, enabled_kinds);
end;
$$;
revoke all on function public.furgo_ai_service_options(text,text[]) from public, anon, service_role;
grant execute on function public.furgo_ai_service_options(text,text[]) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
       and schemaname='public' and tablename='service_settings') then
    alter publication supabase_realtime add table public.service_settings;
  end if;
end $$;
commit;
