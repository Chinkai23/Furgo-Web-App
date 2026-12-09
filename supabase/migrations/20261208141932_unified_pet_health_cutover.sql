-- Preparation only. Keep 0164's legacy columns and trigger until all old clients are retired.
alter table public.pet_health_records
  add column due_state text not null default 'outstanding'
  check (due_state in ('outstanding', 'resolved', 'superseded', 'cancelled'));
grant insert (due_state), update (due_state) on public.pet_health_records to authenticated;
create index pet_health_records_outstanding_due_idx
  on public.pet_health_records (pet_id, care_type, next_due_on)
  where next_due_on is not null and due_state = 'outstanding';
create index pet_health_records_attachment_paths_idx
  on public.pet_health_records using gin (attachments jsonb_path_ops);

-- New records require real completion dates. Existing 0164 mirror rows remain readable
-- until the owner reviews and deletes the confirmed test data.
create or replace function public.validate_pet_health_record_dates()
returns trigger language plpgsql set search_path = '' as $$
declare
  today_my date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  owner_id uuid;
  file jsonb;
  file_path text;
  seen_paths text[] := array[]::text[];
begin
  -- The 0164 sync function runs as its owner. Customer table writes must never
  -- opt into its exception by supplying or retaining a legacy_key.
  if new.legacy_key is not null or (tg_op = 'UPDATE' and old.legacy_key is not null) then
    if current_user <> pg_catalog.pg_get_userbyid((
      select proowner from pg_catalog.pg_proc
      where oid = 'public.sync_legacy_vaccination_health_records()'::regprocedure
    )) then
      raise exception 'Legacy health mirrors are managed by the profile sync trigger.' using errcode = '42501';
    end if;
    return new;
  end if;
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
    -- The Storage DELETE guard takes this same transaction lock. A second
    -- writer cannot claim the path while the first writer or deletion commits.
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
revoke all on function public.validate_pet_health_record_dates() from public, anon, authenticated;
create trigger validate_pet_health_record_dates
  before insert or update on public.pet_health_records
  for each row execute function public.validate_pet_health_record_dates();

-- Owner-only summary of files that still exist in private Storage. Never expose
-- another account's object names via this security-definer function.
create or replace function public.customer_vaccination_attachment_paths()
returns table(pet_id uuid, path text)
language sql stable security definer set search_path = '' as $$
  select distinct h.pet_id, file.value->>'path'
  from public.pet_health_records h
  join public.pet_profiles p on p.id = h.pet_id
  cross join lateral pg_catalog.jsonb_array_elements(h.attachments) as file(value)
  where p.user_id = (select auth.uid())
    and h.care_type = 'vaccination'
    and file.value->>'path' like p.user_id::text || '/' || p.id::text || '/%'
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'pet-records' and o.name = file.value->>'path'
    );
$$;
revoke all on function public.customer_vaccination_attachment_paths() from public, anon;
grant execute on function public.customer_vaccination_attachment_paths() to authenticated;

-- A detached Health upload may be removed only by its owner and only when no
-- current record, legacy profile, customer data, or immutable order refers to it.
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
    and not exists (
      select 1 from public.pet_profiles p
      cross join lateral pg_catalog.jsonb_array_elements(p.vaccination_cards) card(value)
      where card.value->>'path' = _path
    )
    and not exists (select 1 from public.app_data d where d.payload::text like '%' || _path || '%')
    and not exists (select 1 from public.grooming_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.pet_hotel_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.pet_daycare_bookings b where b.details::text like '%' || _path || '%')
    and not exists (select 1 from public.marketplace_orders b where b.details::text like '%' || _path || '%')), false);
end;
$$;
revoke all on function public.customer_health_attachment_can_remove(text) from public, anon;
grant execute on function public.customer_health_attachment_can_remove(text) to authenticated;

-- Admin health access follows the existing portal rank and outlet-booking scope.
-- Non-directors can inspect only pets explicitly named in a booking at their
-- assigned outlet. Owner RLS policies remain unchanged.
create or replace function public.admin_pet_health_allowed(_pet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pet_profiles p where p.id = _pet_id
      and (select auth.uid()) is not null
      and (
        public.current_portal_level((select auth.uid())) >= 3
        or (public.current_portal_level((select auth.uid())) between 1 and 2 and (
          exists (select 1 from public.grooming_bookings b where b.user_id = p.user_id and public.admin_order_outlet_allowed(b.outlet)
            and (b.details->>'petId' = p.id::text or b.details->'petIds' ? p.id::text
                 or b.details->'pets' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id',p.id::text))))
          or exists (select 1 from public.pet_hotel_bookings b where b.user_id = p.user_id and public.admin_order_outlet_allowed(b.outlet)
            and (b.details->>'petId' = p.id::text or b.details->'petIds' ? p.id::text
                 or b.details->'pets' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id',p.id::text))))
          or exists (select 1 from public.pet_daycare_bookings b where b.user_id = p.user_id and public.admin_order_outlet_allowed(b.outlet)
            and (b.details->>'petId' = p.id::text or b.details->'petIds' ? p.id::text
                 or b.details->'pets' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id',p.id::text))))
        ))
      )
  );
$$;
revoke all on function public.admin_pet_health_allowed(uuid) from public, anon;
grant execute on function public.admin_pet_health_allowed(uuid) to authenticated;

create or replace function public.admin_pet_health_records(_pet_ids uuid[])
returns table(pet_id uuid, care_type text, product_name text,
              completed_on date, next_due_on date, due_state text, attachments jsonb)
language sql stable security definer set search_path = '' as $$
  select h.pet_id, h.care_type, h.product_name, h.completed_on,
         h.next_due_on, h.due_state,
         coalesce((
           select pg_catalog.jsonb_agg(file.value)
           from pg_catalog.jsonb_array_elements(h.attachments) file(value)
           where file.value->>'path' like p.user_id::text || '/' || p.id::text || '/%'
             and exists (select 1 from storage.objects o
                         where o.bucket_id = 'pet-records' and o.name = file.value->>'path')
         ), '[]'::jsonb)
  from public.pet_health_records h
  join public.pet_profiles p on p.id = h.pet_id
  where h.pet_id = any(_pet_ids)
    and h.care_type = 'vaccination'
    and public.admin_pet_health_allowed(h.pet_id);
$$;
revoke all on function public.admin_pet_health_records(uuid[]) from public, anon;
grant execute on function public.admin_pet_health_records(uuid[]) to authenticated;

-- Keep the original private bucket. Limit admin reads of Health attachments to
-- the same pet authorization; owners retain their existing access.
drop policy if exists "Owners and admins can view pet records" on storage.objects;
create policy "Owners and admins can view pet records"
  on storage.objects for select to authenticated using (
    bucket_id = 'pet-records' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (case when (storage.foldername(name))[3] = 'health' then
        case when (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
          then public.admin_pet_health_allowed(((storage.foldername(name))[2])::uuid)
          else false end
      else public.has_role((select auth.uid()), 'admin') end)
    )
  );

-- A direct Storage API call must follow the same guard as the Health UI.
-- Existing photo/avatar and historical-file deletion behavior is unchanged.
drop policy if exists "Owners and admins can delete pet records" on storage.objects;
create policy "Owners and admins can delete pet records"
  on storage.objects for delete to authenticated using (
    bucket_id = 'pet-records' and (
      case when (storage.foldername(name))[3] = 'health' then
        (storage.foldername(name))[1] = (select auth.uid())::text
        and public.customer_health_attachment_can_remove(name)
      else
        (storage.foldername(name))[1] = (select auth.uid())::text
        or public.has_role((select auth.uid()), 'admin')
      end
    )
  );

-- Restrictive policies combine with every permissive policy. Keep the Health
-- guard effective even if another hosted DELETE policy is present.
drop policy if exists "Guard referenced health attachments" on storage.objects;
create policy "Guard referenced health attachments"
  on storage.objects as restrictive for delete to authenticated using (
    bucket_id <> 'pet-records' or (storage.foldername(name))[3] is distinct from 'health'
    or ((storage.foldername(name))[1] = (select auth.uid())::text
      and public.customer_health_attachment_can_remove(name))
  );

