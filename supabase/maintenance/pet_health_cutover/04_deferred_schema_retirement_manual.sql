-- MANUAL, DESTRUCTIVE. Only after new frontend + Edge Function are deployed,
-- older cached clients are expired, inventory/backup reviewed, and test cleanup
-- postflight confirms no legacy values or mirror records remain.
begin;
do $$ begin
  if exists (select 1 from public.pet_profiles
             where vaccination_valid_until is not null or vaccination_cards <> '[]'::jsonb)
     or exists (select 1 from public.pet_health_records where legacy_key is not null)
     or exists (select 1 from public.pet_health_records
                where completed_on is null or completed_on < date '1900-01-01'
                  or completed_on > (now() at time zone 'Asia/Kuala_Lumpur')::date
                  or next_due_on < completed_on) then
    raise exception 'Legacy values/mirror records remain; retirement aborted';
  end if;
end $$;
drop trigger if exists sync_legacy_vaccination_health_records on public.pet_profiles;
drop function if exists public.sync_legacy_vaccination_health_records();
-- Remove the temporary 0164 compatibility branches before dropping columns.
create or replace function public.validate_pet_health_record_dates()
returns trigger language plpgsql set search_path = '' as $$
declare
  today_my date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  owner_id uuid;
  file jsonb;
  file_path text;
  seen_paths text[] := array[]::text[];
begin
  if new.completed_on is null or new.completed_on < date '1900-01-01'
     or new.completed_on > today_my then
    raise exception 'Date Completed must be a real date from 1900 through today.' using errcode = '22007';
  end if;
  if new.next_due_on is not null and (
    new.next_due_on < new.completed_on or
    new.next_due_on > (today_my + interval '30 years')::date
  ) then
    raise exception 'Next Due Date must be between Date Completed and 30 years from today.' using errcode = '22007';
  end if;
  if cardinality(new.reminder_days) > 0 and
     (new.next_due_on is null or new.due_state <> 'outstanding') then
    raise exception 'Reminders require an outstanding due date.' using errcode = '22007';
  end if;
  select p.user_id into owner_id from public.pet_profiles p where p.id = new.pet_id;
  for file in select value from pg_catalog.jsonb_array_elements(new.attachments) as item(value)
              order by value->>'path' loop
    file_path := file->>'path';
    if file_path is null or file_path not like owner_id::text || '/' || new.pet_id::text || '/health/%'
       or file_path = any(seen_paths) then
      raise exception 'Each attachment must have one unique path under its owning pet.' using errcode = '23514';
    end if;
    seen_paths := pg_catalog.array_append(seen_paths, file_path);
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(file_path, 73));
    if not exists (select 1 from storage.objects o
                   where o.bucket_id = 'pet-records' and o.name = file_path) then
      raise exception 'Attachment object does not exist in private Storage.' using errcode = '23514';
    end if;
    if exists (select 1 from public.pet_health_records h
               where h.id is distinct from new.id
                 and h.attachments @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('path', file_path))) then
      raise exception 'Attachment path already belongs to another Health Record.' using errcode = '23505';
    end if;
  end loop;
  return new;
end;
$$;
create or replace function public.customer_health_attachment_can_remove(_path text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if _path is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_path, 73));
  return coalesce((select
    _path like (select auth.uid())::text || '/%/health/%'
    and exists (
      select 1 from public.pet_profiles p
      where p.user_id = (select auth.uid())
        and _path like p.user_id::text || '/' || p.id::text || '/health/%'
    )
    and not exists (
      select 1 from public.pet_health_records h
      cross join lateral pg_catalog.jsonb_array_elements(h.attachments) file(value)
      where file.value->>'path' = _path
    )
    and not exists (select 1 from public.app_data d where d.payload::text like '%' || _path || '%')
    and not exists (select 1 from public.grooming_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.pet_hotel_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.pet_daycare_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.marketplace_orders b where b.details::text like '%' || _path || '%')), false);
end;
$$;
-- Keep legacy vaccination notifications until every legacy-writing client is
-- retired. Replace this branch only in the deferred schema stage.
create or replace function public.notify_customer_pet_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  changed_fields text[] := array[]::text[];
  changed_at timestamptz := coalesce(new.updated_at, now());
begin
  if new.weight_kg is distinct from old.weight_kg then changed_fields := array_append(changed_fields, 'weight'); end if;
  if new.remarks is distinct from old.remarks then changed_fields := array_append(changed_fields, 'care notes'); end if;
  if new.name is distinct from old.name or new.breed is distinct from old.breed
     or new.sex is distinct from old.sex or new.species is distinct from old.species then
    changed_fields := array_append(changed_fields, 'profile');
  end if;
  if cardinality(changed_fields) = 0 then return new; end if;
  insert into public.portal_notifications (recipient_user_id, event_type, title, message, entity_id)
  values (new.user_id, 'pet_care_update',
    coalesce(nullif(trim(new.name), ''), 'Pet') || ' care profile updated',
    coalesce(nullif(trim(new.name), ''), 'Your pet') || '’s ' || array_to_string(changed_fields, ', ') || ' details were updated.',
    'pet-profile:' || new.id::text || ':' || md5(to_jsonb(new)::text || changed_at::text))
  on conflict (recipient_user_id, event_type, entity_id) do nothing;
  return new;
end;
$$;
alter table public.pet_profiles
  drop column vaccination_valid_until,
  drop column vaccination_cards;
alter table public.pet_health_records drop column legacy_key;
commit;
