\set ON_ERROR_STOP on
do $$begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end$$;
create schema auth;
create schema storage;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.user_id', true), '')::uuid$$;
create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1, '/')$$;
create table public.test_levels(user_id uuid primary key, level integer, outlet text);
create function public.current_portal_level(uuid) returns integer language sql stable security definer as $$select coalesce((select level from public.test_levels where user_id=$1),0)$$;
create function public.admin_order_outlet_allowed(text) returns boolean language sql stable security definer as $$select public.current_portal_level(auth.uid())>=3 or exists(select 1 from public.test_levels where user_id=auth.uid() and level between 1 and 2 and outlet=$1)$$;
create function public.has_role(uuid,text) returns boolean language sql stable security definer as $$select public.current_portal_level($1)>=3 and $2='admin'$$;
create table public.pet_profiles(id uuid primary key, user_id uuid, name text, vaccination_cards jsonb default '[]', vaccination_valid_until date, weight_kg numeric, remarks jsonb, breed text, sex text, species text, updated_at timestamptz);
create table public.pet_health_records(id uuid primary key default gen_random_uuid(),pet_id uuid,care_type text,care_name text default '',product_name text default '',completed_on date,next_due_on date,clinic text default '',notes text default '',attachments jsonb default '[]',reminder_days integer[] default '{}',legacy_key text unique,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.grooming_bookings(user_id uuid,outlet text,details jsonb default '{}');
create table public.pet_hotel_bookings(user_id uuid,outlet text,details jsonb default '{}');
create table public.pet_daycare_bookings(user_id uuid,outlet text,details jsonb default '{}');
create table public.marketplace_orders(details jsonb);
create table public.app_data(record_id text, owner_id uuid, storage_key text,scope text,payload jsonb);
create table public.portal_notifications(recipient_user_id uuid,event_type text,title text,message text,entity_id text, unique(recipient_user_id,event_type,entity_id));
create function public.sync_legacy_vaccination_health_records()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.vaccination_valid_until is distinct from old.vaccination_valid_until then
    if new.vaccination_valid_until is null then
      delete from public.pet_health_records
      where legacy_key='vaccination-date:' || new.id::text;
    else
      insert into public.pet_health_records(pet_id,care_type,next_due_on,legacy_key)
      values(new.id,'vaccination',new.vaccination_valid_until,'vaccination-date:' || new.id::text)
      on conflict(legacy_key) do update set next_due_on=excluded.next_due_on;
    end if;
  end if;
  return new;
end;$$;
create trigger sync_legacy_vaccination_health_records after update of vaccination_valid_until
on public.pet_profiles for each row execute function public.sync_legacy_vaccination_health_records();
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema public,auth,storage to authenticated,anon;
grant select,insert,update,delete on public.pet_health_records to authenticated;
grant select on public.pet_profiles to authenticated;
grant update(vaccination_valid_until) on public.pet_profiles to authenticated;
grant select,delete on storage.objects to authenticated;
create policy owner_health on public.pet_health_records for select to authenticated using (exists (select 1 from public.pet_profiles p where p.id=pet_id and p.user_id=auth.uid()));
create policy owner_health_insert on public.pet_health_records for insert to authenticated with check (exists (select 1 from public.pet_profiles p where p.id=pet_id and p.user_id=auth.uid()));
create policy owner_health_update on public.pet_health_records for update to authenticated using (exists (select 1 from public.pet_profiles p where p.id=pet_id and p.user_id=auth.uid())) with check (exists (select 1 from public.pet_profiles p where p.id=pet_id and p.user_id=auth.uid()));
create policy owner_health_delete on public.pet_health_records for delete to authenticated using (exists (select 1 from public.pet_profiles p where p.id=pet_id and p.user_id=auth.uid()));
alter table public.pet_health_records enable row level security;
\i supabase/migrations/20261208141932_unified_pet_health_cutover.sql
create policy synthetic_additional_storage_delete on storage.objects
  for delete to authenticated using (true);
insert into public.test_levels values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',0,null),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',0,null),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc',2,'East'),
 ('dddddddd-dddd-dddd-dddd-dddddddddddd',2,'West'),
 ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',3,null),
 ('ffffffff-ffff-ffff-ffff-ffffffffffff',1,'East');
insert into public.pet_profiles(id,user_id,name) values
 ('11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','One'),
 ('22222222-2222-2222-2222-222222222222','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Two'),
 ('33333333-3333-3333-3333-333333333333','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Other pet of One');
insert into public.grooming_bookings(user_id,outlet,details) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','East',
  '{"petId":"11111111-1111-1111-1111-111111111111"}'),
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','West',
  '{"petIds":["33333333-3333-3333-3333-333333333333"]}');
insert into storage.objects(bucket_id,name) values ('pet-records','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/doc.pdf');
insert into storage.objects(bucket_id,name) values ('pet-records','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/new.pdf');
insert into storage.objects(bucket_id,name) values ('pet-records','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/22222222-2222-2222-2222-222222222222/health/foreign.pdf');
insert into public.pet_health_records(pet_id,care_type,completed_on,next_due_on,attachments)
values ('11111111-1111-1111-1111-111111111111','vaccination','2024-02-29','2027-02-28',
 '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/doc.pdf"}]');
set test.user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
do $$begin if (select count(*) from public.customer_vaccination_attachment_paths()) <> 1 then raise exception 'owner path missing'; end if; end$$;
do $$begin if public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/doc.pdf') then raise exception 'referenced path could be removed'; end if; end$$;
do $$begin if not public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/new.pdf') then raise exception 'unreferenced owner path denied'; end if; end$$;
do $$begin if public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/profile.jpg') then raise exception 'unrelated profile object allowed'; end if; end$$;
begin;
insert into storage.objects(bucket_id,name) values ('pet-records','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/shared.pdf');
insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01',
 '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/shared.pdf"}]');
do $$begin
  begin
    insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2025-01-01',
      '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/shared.pdf"}]');
    raise exception 'shared Health attachment accepted';
  exception when sqlstate '23505' then null; end;
end$$;
do $$begin if public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/shared.pdf') then raise exception 'referenced attachment allowed'; end if; end$$;
delete from public.pet_health_records where completed_on = '2024-01-01';
do $$begin if not public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/shared.pdf') then raise exception 'detached attachment denied'; end if; end$$;
insert into public.pet_hotel_bookings(user_id,outlet,details) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','East',
  '{"vaccinationCards":[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/history.pdf"}]}');
do $$begin if public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/history.pdf') then raise exception 'historical booking path allowed'; end if; end$$;
rollback;
set test.user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
do $$begin if (select count(*) from public.customer_vaccination_attachment_paths()) <> 0 then raise exception 'cross-owner path leaked'; end if; end$$;
do $$begin if public.customer_health_attachment_can_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/new.pdf') then raise exception 'cross-owner removal allowed'; end if; end$$;
set test.user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
do $$begin if (select count(*) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 1 then raise exception 'assigned admin denied'; end if; end$$;
do $$begin if public.admin_pet_health_allowed('33333333-3333-3333-3333-333333333333') then raise exception 'admin accessed unrelated pet of booked customer'; end if; end$$;
do $$begin if (select jsonb_array_length(attachments) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 1 then raise exception 'admin attachment missing'; end if; end$$;
set test.user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
do $$begin if (select count(*) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 0 then raise exception 'cross-outlet admin leaked'; end if; end$$;
do $$begin if not public.admin_pet_health_allowed('33333333-3333-3333-3333-333333333333') then raise exception 'West manager denied its booked pet'; end if; end$$;
set test.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
do $$begin if (select count(*) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 1 then raise exception 'director denied'; end if; end$$;
set test.user_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
do $$begin if (select count(*) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 1 then raise exception 'assigned executive denied'; end if; end$$;
do $$begin if public.admin_pet_health_allowed('33333333-3333-3333-3333-333333333333') then raise exception 'executive accessed unrelated pet of booked customer'; end if; end$$;
do $$begin
  begin insert into public.pet_health_records(pet_id,care_type,completed_on)
    values ('11111111-1111-1111-1111-111111111111','vaccination','0008-07-05');
    raise exception 'bad year accepted';
  exception when sqlstate '22007' then null; end;
  begin insert into public.pet_health_records(pet_id,care_type,completed_on)
    values ('11111111-1111-1111-1111-111111111111','vaccination',null);
    raise exception 'missing completed accepted';
  exception when sqlstate '22007' then null; end;
  begin insert into public.pet_health_records(pet_id,care_type,completed_on,next_due_on)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01','2023-01-01');
    raise exception 'earlier due accepted';
  exception when sqlstate '22007' then null; end;
  begin insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01',
      '[{"path":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/22222222-2222-2222-2222-222222222222/health/foreign.pdf"}]');
    raise exception 'foreign owner attachment accepted';
  exception when sqlstate '23514' then null; end;
  begin insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01',
      '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/missing.pdf"}]');
    raise exception 'missing Storage object accepted';
  exception when sqlstate '23514' then null; end;
end$$;
set role authenticated;
set test.user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
begin;
do $$begin
  begin
    insert into public.pet_health_records(pet_id,care_type,legacy_key)
    values('11111111-1111-1111-1111-111111111111','vaccination','forged');
    raise exception 'customer inserted a forged legacy mirror';
  exception when sqlstate '42501' then null; end;
  begin
    update public.pet_health_records set legacy_key='forged', completed_on=null
    where pet_id='11111111-1111-1111-1111-111111111111';
    raise exception 'customer used legacy key to bypass date validation';
  exception when sqlstate '42501' then null; end;
end$$;
update public.pet_profiles set vaccination_valid_until='2027-01-01'
where id='11111111-1111-1111-1111-111111111111';
do $$begin
  if not exists (select 1 from public.pet_health_records
     where legacy_key='vaccination-date:11111111-1111-1111-1111-111111111111'
       and completed_on is null) then
    raise exception 'legitimate legacy profile synchronization failed';
  end if;
  begin
    update public.pet_health_records set legacy_key=null,completed_on='2024-01-01'
    where legacy_key='vaccination-date:11111111-1111-1111-1111-111111111111';
    raise exception 'customer detached a legacy mirror from its sync key';
  exception when sqlstate '42501' then null; end;
end$$;
rollback;
do $$begin
  if (select count(*) from public.pet_health_records) <> 1 then raise exception 'owner RLS failed'; end if;
  if (select count(*) from storage.objects) <> 2 then raise exception 'owner Storage read failed'; end if;
  delete from storage.objects where name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/doc.pdf';
  if not exists (select 1 from storage.objects where name like '%/health/doc.pdf') then raise exception 'referenced Storage object deleted'; end if;
  delete from storage.objects where name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/new.pdf';
  if exists (select 1 from storage.objects where name like '%/health/new.pdf') then raise exception 'unreferenced Storage object not deleted'; end if;
end$$;
set test.user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
do $$begin
  if (select count(*) from public.pet_health_records) <> 0 then raise exception 'cross-owner RLS failed'; end if;
  if (select count(*) from storage.objects where name like 'aaaaaaaa-%') <> 0 then raise exception 'cross-owner Storage read failed'; end if;
end$$;
set test.user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
do $$begin
  if (select count(*) from public.pet_health_records) <> 0 then raise exception 'admin got broad RLS'; end if;
  if (select count(*) from public.admin_pet_health_records(array['11111111-1111-1111-1111-111111111111'::uuid])) <> 1 then raise exception 'admin RPC denied'; end if;
  if (select count(*) from storage.objects) <> 1 then raise exception 'assigned admin Storage denied'; end if;
end$$;
set test.user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
do $$begin
  if (select count(*) from storage.objects) <> 0 then raise exception 'cross-outlet Storage leaked'; end if;
end$$;
set test.user_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
do $$begin
  if (select count(*) from storage.objects) <> 1 then raise exception 'assigned executive Storage denied'; end if;
end$$;
reset role;
\echo ISOLATED_HEALTH_CUTOVER_PASS
