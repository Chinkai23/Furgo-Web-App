begin;

create table if not exists public.promotion_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) between 2 and 64),
  title text not null check (length(title) between 1 and 120),
  state text not null default 'draft' check (state in ('draft','live','unpublished')),
  manifest jsonb not null,
  landing_page jsonb not null,
  asset_paths text[] not null default '{}',
  display_order integer not null default 0,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_catalog.octet_length(manifest::text) <= 65536),
  check (pg_catalog.octet_length(landing_page::text) <= 131072),
  check (cardinality(asset_paths) <= 64)
);

create index if not exists promotion_packages_public_order_idx
  on public.promotion_packages(display_order, updated_at desc) where state = 'live';
alter table public.promotion_packages enable row level security;
revoke all on public.promotion_packages from public, anon, authenticated;
grant select on public.promotion_packages to anon, authenticated;
create policy promotion_packages_read_live on public.promotion_packages
  for select to anon, authenticated using (state = 'live');
create policy promotion_packages_read_manager on public.promotion_packages
  for select to authenticated using ((select public.current_portal_level(auth.uid())) >= 2);

-- The shared carousel document is visible to customers. Keep non-live
-- banner images and destinations in a separate director-only document.
create table public.promotion_banner_editor (
  singleton boolean primary key default true check(singleton),
  records jsonb not null
);
alter table public.promotion_banner_editor enable row level security;
revoke all on public.promotion_banner_editor from public,anon,authenticated;
create function public.read_promotion_editor(p_version uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select e.records from public.promotion_banner_editor e
    join public.app_data d on d.record_id='shared:furgo-demo-promotions:shared'
    where d.sync_version=p_version and auth.uid() is not null
      and public.current_portal_level(auth.uid())=3 and public.has_role(auth.uid(),'admin')
$$;
revoke all on function public.read_promotion_editor(uuid) from public,anon;
grant execute on function public.read_promotion_editor(uuid) to authenticated;

create or replace function public.synchronize_promotion_visibility()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.record_id <> 'shared:furgo-demo-promotions:shared' then return new; end if;
  if jsonb_typeof(new.payload)='array' then
    insert into public.promotion_banner_editor(records) values(new.payload)
      on conflict(singleton) do update set records=excluded.records;
    select coalesce(jsonb_agg(item order by position_index),'[]'::jsonb) into new.payload
      from jsonb_array_elements(new.payload) with ordinality as banners(item,position_index)
      where item->>'type'='announcement' or coalesce(item->>'status','live') not in ('draft','unpublished');
  end if;
  return new;
end;
$$;
revoke all on function public.synchronize_promotion_visibility() from public,anon,authenticated;
drop trigger if exists enforce_live_promotion_limit on public.app_data;
drop trigger if exists synchronize_promotion_visibility on public.app_data;
create trigger synchronize_promotion_visibility before insert or update of payload,record_id on public.app_data
  for each row execute function public.synchronize_promotion_visibility();

update public.app_data set payload=payload where record_id='shared:furgo-demo-promotions:shared'
 and jsonb_typeof(payload)='array' and (payload @> '[{"status":"draft"}]' or payload @> '[{"status":"unpublished"}]');

create table if not exists public.promotion_package_cleanup (
  path text primary key check (path ~ '^campaigns/[a-z0-9-]+/[0-9a-f-]{36}/[a-zA-Z0-9._/-]+$'),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.promotion_package_cleanup enable row level security;
revoke all on public.promotion_package_cleanup from public,anon,authenticated;

create or replace function public.set_promotion_package_state(p_id uuid,p_state text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select public.current_portal_level(auth.uid())) < 2 or p_state not in ('live','unpublished','draft') then
    raise sqlstate '42501' using message='Manager access required.';
  end if;
  update public.promotion_packages set state=p_state,updated_at=pg_catalog.clock_timestamp() where id=p_id;
  if not found then raise sqlstate 'PT404' using message='Promotion no longer exists.'; end if;
  return true;
end;
$$;
revoke all on function public.set_promotion_package_state(uuid,text) from public,anon;
grant execute on function public.set_promotion_package_state(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('promotion-packages','promotion-packages',false,5242880,array['image/png','image/jpeg','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- Only the package Edge Function uses service_role to write/remove these isolated objects.
-- Client roles receive no object read or write policy; asset reads pass through the state check on each request.
drop policy if exists promotion_package_assets_manager_read on storage.objects;
drop policy if exists promotion_package_assets_manager_write on storage.objects;
drop policy if exists promotion_package_assets_manager_delete on storage.objects;

-- A reservation is durable before the first Storage request. Activation and
-- retirement of immutable object names happen in the metadata transaction.
grant select, insert, update, delete on public.promotion_packages, public.promotion_package_cleanup to service_role;
alter table public.promotion_package_cleanup add column staging boolean not null default false;
create index promotion_cleanup_due on public.promotion_package_cleanup(next_attempt_at);
create function public.track_promotion_assets()
returns trigger language plpgsql security definer set search_path='' as $$
declare path_name text;
begin
  if tg_op <> 'INSERT' then
    insert into public.promotion_package_cleanup(path)
      select unnest(old.asset_paths);
  end if;
  if tg_op = 'DELETE' then return old; end if;
  foreach path_name in array new.asset_paths loop
    if path_name is null or path_name !~ ('^campaigns/' || new.slug || '/[0-9a-f-]{36}/assets/[A-Za-z0-9._/-]+$')
       or path_name ~ '(^|/)[.]{1,2}(/|$)|//' then
      raise exception 'Invalid package asset path';
    end if;
    delete from public.promotion_package_cleanup
      where path=path_name and staging and next_attempt_at > clock_timestamp();
    if not found then raise exception 'Upload reservation expired'; end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.track_promotion_assets() from public,anon,authenticated;
create trigger track_promotion_assets after insert or update of asset_paths or delete
 on public.promotion_packages for each row execute function public.track_promotion_assets();

-- Also deny access through broad policies installed for other buckets.
create policy isolate_promotion_objects on storage.objects as restrictive for all to anon,authenticated
 using (bucket_id <> 'promotion-packages') with check (bucket_id <> 'promotion-packages');
create function public.claim_promotion_cleanup()
returns table(path text) language sql set search_path='' as $$
  with due as (
    select q.path from public.promotion_package_cleanup q
    where q.next_attempt_at <= now()
      and not exists (select from public.promotion_packages p where q.path=any(p.asset_paths))
    order by q.next_attempt_at limit 32 for update skip locked
  )
  update public.promotion_package_cleanup q
    set staging=false, attempts=q.attempts+1,
        next_attempt_at=now()+interval '1 minute' * power(2,least(q.attempts,6))
    from due where due.path=q.path returning q.path
$$;
revoke all on function public.claim_promotion_cleanup() from public,anon,authenticated;
grant execute on function public.claim_promotion_cleanup() to service_role;
commit;
