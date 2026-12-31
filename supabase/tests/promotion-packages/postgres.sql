-- Disposable empty PostgreSQL database fixture. Run only on a local socket.
\set ON_ERROR_STOP on
begin;
do $$begin
  if inet_server_addr() is not null or to_regclass('public.promotion_packages') is not null
    then raise exception 'Use an empty disposable local database'; end if;
end$$;
do $$begin
  if not exists(select from pg_roles where rolname='anon') then execute 'create role anon nologin'; end if;
  if not exists(select from pg_roles where rolname='authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists(select from pg_roles where rolname='service_role') then execute 'create role service_role nologin bypassrls'; end if;
end$$;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
create function public.has_role(uuid,text) returns boolean language sql as $$select false$$;
grant usage on schema auth to authenticated;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;

-- Section: Shared prototype application data
-- Function: Sync customer-owned records and Admin-managed catalogs/settings across signed-in devices.

create table public.app_data (
  record_id text primary key,
  scope text not null check (scope in ('shared', 'customer', 'operation')),
  storage_key text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  payload jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  check ((scope = 'shared' and owner_id is null) or (scope <> 'shared' and owner_id is not null))
);

-- Store portal levels separately from the legacy customer/admin/driver roles.
create type public.portal_level as enum ('executive', 'manager', 'director');

alter table public.app_data add column sync_version uuid default gen_random_uuid();
create table public.portal_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  level public.portal_level not null,
  assigned_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.portal_access enable row level security;
create policy "Users can read their own portal level"
  on public.portal_access for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.portal_access to authenticated;

-- Legacy Admin accounts become Directors; legacy Staff accounts become Executives.
create or replace function public.current_portal_level(_user_id uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case access.level when 'director' then 3 when 'manager' then 2 when 'executive' then 1 end
     from public.portal_access access where access.user_id = _user_id),
    case when public.has_role(_user_id, 'admin') then 3
         when public.has_role(_user_id, 'staff') then 1
         else 0 end
  )::smallint;
$$;
revoke all on function public.current_portal_level(uuid) from public;
grant execute on function public.current_portal_level(uuid) to authenticated;


commit;
\ir ../../migrations/20261231090000_furgo_promotion_packages.sql
\ir ../../migrations/20261231100000_unified_promotion_order.sql
begin;
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111');
insert into public.portal_access(user_id,level) select id,'manager' from auth.users;
insert into public.app_data(record_id,scope,storage_key,payload)
 select 'shared:furgo-demo-promotions:shared','shared','furgo-demo-promotions',
   jsonb_agg(jsonb_build_object('id','banner-'||n,'status','live'))||
   '[{"id":"banner-draft","status":"draft"},{"id":"announcement-1","type":"announcement"}]'::jsonb
 from generate_series(1,7) n;
do $$begin
 if exists(select from public.app_data where jsonb_array_length(payload)<>8) then raise exception 'private banner leaked or announcement removed'; end if;
 if not exists(select from public.promotion_banner_editor where jsonb_array_length(records)=9) then raise exception 'editor lost draft'; end if;
end$$;
insert into public.promotion_package_cleanup(path,staging,next_attempt_at) values
 ('campaigns/abc/11111111-1111-4111-8111-111111111111/assets/img.jpg',true,now()+interval '1 hour');
insert into public.promotion_packages(slug,title,manifest,landing_page,asset_paths,created_by)
 select 'abc','Test','{}','{}',array[path],id from auth.users cross join promotion_package_cleanup;
insert into public.promotion_packages(slug,title,manifest,landing_page,created_by)
 select 'xyz','Test 2','{}','{}',id from auth.users;
set role anon;
do $$begin if (select count(*) from promotion_packages) <> 0 then raise exception 'public_drafts failed'; end if; end$$;
reset role;
set role authenticated;
do $$begin
 begin perform public.set_promotion_package_state(id,'live') from (select '99999999-9999-4999-8999-999999999999'::uuid as id) q; raise exception 'Access failure'; exception when insufficient_privilege then null; end;
end$$;
set test.actor='11111111-1111-4111-8111-111111111111';
select public.set_promotion_package_state(id,'live') from promotion_packages where slug='abc';
select public.set_promotion_package_state(id,'live') from public.promotion_packages where slug='xyz';
reset role;
insert into public.promotion_packages(slug,title,manifest,landing_page,created_by)
  select 'qa-'||to_char(n,'fm00'),'No promotion cap','{}','{}',id
  from generate_series(1,9) n cross join auth.users;
set role authenticated;
do $$begin
  perform public.set_promotion_package_state(package.id,'live')
    from public.promotion_packages package where package.slug like 'qa-%';
  if (select count(*) from public.promotion_packages where state='live') <> 11 then
    raise exception 'more than eight packages did not go live'; end if;
end$$;
reset role;
update public.app_data set payload=(select jsonb_agg(jsonb_build_object('id','banner-live-'||n,'status','live')) from generate_series(1,9) n)
 where record_id='shared:furgo-demo-promotions:shared';
do $$begin
 if (select jsonb_array_length(payload) from public.app_data where record_id='shared:furgo-demo-promotions:shared') <> 9 then raise exception 'live banner cap remains'; end if;
 if (select count(*) from public.promotion_display_order where promotion_type='banner') <> 9 then raise exception 'banner order sync failed'; end if;
 if (select count(*) from public.get_promotion_display_order()) <> 20 then raise exception 'combined public order or no-cap failed'; end if;
end$$;
set role authenticated;
select public.set_promotion_display_order((
  select jsonb_agg(jsonb_build_object('type',promotion_type,'id',promotion_id) order by display_order desc)
  from public.get_promotion_display_order()
));
reset role;
do $$begin
 if (select promotion_id from public.promotion_display_order order by display_order limit 1) <> 'banner-live-9' then raise exception 'mixed reorder failed'; end if;
end$$;
set role anon;
do $$begin
 if (select count(*) from promotion_packages) <> 11 then raise exception 'public_live failed'; end if;
 begin perform count(*) from public.promotion_display_order; raise exception 'private order table readable'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
select public.set_promotion_package_state(id,'unpublished') from promotion_packages where slug='abc';
reset role;
set role anon;
do $$begin if (select count(*) from promotion_packages) <> 10 then raise exception 'public_unpublished failed'; end if; end$$;
reset role;
insert into promotion_package_cleanup(path,staging,next_attempt_at) values('campaigns/abc/22222222-2222-4222-8222-222222222222/assets/img.jpg',true,now()+interval '1 hour');
savepoint simulate_failure;
update promotion_packages set asset_paths=array(select path from promotion_package_cleanup) where slug='abc';
rollback to simulate_failure;
do $$begin if (select count(*) from claim_promotion_cleanup()) <> 0 then raise exception 'after_rollback failed'; end if; end$$;
update promotion_packages set asset_paths=array(select path from promotion_package_cleanup) where slug='abc';
select * from claim_promotion_cleanup();
do $$begin if (select count(*) from claim_promotion_cleanup()) <> 0 then raise exception 'leased failed'; end if; end$$;
do $$declare deleted_id text; begin
 select id::text into deleted_id from public.promotion_packages where slug='abc';
 delete from public.promotion_packages where id=deleted_id::uuid;
 if exists(select from public.promotion_display_order where promotion_type='package' and promotion_id=deleted_id) then raise exception 'deleted package order remained'; end if;
end$$;
update promotion_package_cleanup set next_attempt_at=now()-interval '1 second';
select * from claim_promotion_cleanup();

insert into promotion_package_cleanup(path,staging,next_attempt_at)
values('campaigns/abc/33333333-3333-4333-8333-333333333333/assets/staged.jpg',true,now()-interval '1 second');
do $$begin if (select count(*) from claim_promotion_cleanup()) <> 1 then raise exception 'expired_import failed'; end if; end$$;
do $$begin
 begin update promotion_packages set asset_paths=array['campaigns/abc/33333333-3333-4333-8333-333333333333/assets/staged.jpg'] where slug='xyz';
 raise exception 'activation after claim'; exception when raise_exception then
 if sqlerrm='activation after claim' then raise; end if; end;
end$$;
set role authenticated;
do $$begin
 begin delete from promotion_package_cleanup; raise exception 'cleanup access failure'; exception when insufficient_privilege then null; end;
 begin update promotion_packages set state='live'; raise exception 'direct update allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;

rollback;
