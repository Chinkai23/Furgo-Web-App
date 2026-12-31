begin;

-- One durable order for banner records and imported package rows. This keeps
-- mixed-type reordering server-authoritative across Admin and Customer views.
create table if not exists public.promotion_display_order (
  promotion_type text not null check (promotion_type in ('banner','package')),
  promotion_id text not null check (length(promotion_id) between 1 and 120),
  display_order bigint not null check (display_order >= 0),
  primary key (promotion_type, promotion_id)
);
create index if not exists promotion_display_order_order_idx
  on public.promotion_display_order(display_order, promotion_type, promotion_id);
alter table public.promotion_display_order enable row level security;
revoke all on public.promotion_display_order from public, anon, authenticated;
grant select, insert, update, delete on public.promotion_display_order to service_role;

-- Preserve the old banner order first, then package order. That matches the
-- existing customer homepage, which displayed banners before appended packages.
with current_items as (
  select 'banner'::text as promotion_type, item->>'id' as promotion_id,
         0::integer as type_order, banner.position_index::bigint as old_order
  from (
    select editor.records from public.promotion_banner_editor editor where editor.singleton
    union all
    select data.payload from public.app_data data
    where data.record_id='shared:furgo-demo-promotions:shared'
      and not exists (select 1 from public.promotion_banner_editor editor where editor.singleton)
  ) source
  cross join lateral jsonb_array_elements(source.records) with ordinality as banner(item, position_index)
  where coalesce(item->>'type','promotion') <> 'announcement'
    and nullif(item->>'id','') is not null
  union all
  select 'package', package.id::text, 1, package.display_order::bigint
  from public.promotion_packages package
), ranked as (
  select promotion_type, promotion_id,
         row_number() over(order by type_order, old_order, promotion_id) - 1 as display_order
  from current_items
)
insert into public.promotion_display_order(promotion_type, promotion_id, display_order)
select promotion_type, promotion_id, display_order from ranked
on conflict (promotion_type, promotion_id) do nothing;

create or replace function public.sync_promotion_display_order_from_banners()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  editor_records jsonb;
  max_order bigint;
begin
  if new.record_id <> 'shared:furgo-demo-promotions:shared' then return null; end if;
  perform pg_catalog.pg_advisory_xact_lock(741923840112::bigint);
  select editor.records into editor_records
    from public.promotion_banner_editor editor where editor.singleton;
  editor_records := coalesce(editor_records, new.payload, '[]'::jsonb);
  select coalesce(max(display_order), -1) into max_order from public.promotion_display_order;
  insert into public.promotion_display_order(promotion_type, promotion_id, display_order)
  select 'banner', item->>'id', max_order + row_number() over(order by banners.position_index)
  from jsonb_array_elements(editor_records) with ordinality as banners(item, position_index)
  where coalesce(item->>'type','promotion') <> 'announcement' and nullif(item->>'id','') is not null
  on conflict (promotion_type, promotion_id) do nothing;
  delete from public.promotion_display_order existing
  where existing.promotion_type='banner'
    and not exists (
      select 1 from jsonb_array_elements(editor_records) as banner(item)
      where coalesce(item->>'type','promotion') <> 'announcement'
        and item->>'id'=existing.promotion_id
    );
  return null;
end;
$$;
revoke all on function public.sync_promotion_display_order_from_banners() from public, anon, authenticated;
drop trigger if exists sync_promotion_display_order_from_banners on public.app_data;
create trigger sync_promotion_display_order_from_banners
  after insert or update of payload, record_id on public.app_data
  for each row execute function public.sync_promotion_display_order_from_banners();

create or replace function public.sync_promotion_display_order_from_packages()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  max_order bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(741923840112::bigint);
  if tg_op = 'DELETE' then
    delete from public.promotion_display_order where promotion_type='package' and promotion_id=old.id::text;
    return old;
  end if;
  if tg_op = 'INSERT' then
    select coalesce(max(display_order), -1) into max_order from public.promotion_display_order;
    insert into public.promotion_display_order(promotion_type, promotion_id, display_order)
      values('package', new.id::text, max_order + 1) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_promotion_display_order_from_packages() from public, anon, authenticated;
drop trigger if exists sync_promotion_display_order_from_packages on public.promotion_packages;
create trigger sync_promotion_display_order_from_packages
  after insert or delete on public.promotion_packages
  for each row execute function public.sync_promotion_display_order_from_packages();

create or replace function public.get_promotion_display_order()
returns table(promotion_type text, promotion_id text, display_order bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  can_manage boolean := auth.uid() is not null and coalesce(public.current_portal_level(auth.uid()), 0) >= 2;
begin
  return query
  select ordering.promotion_type, ordering.promotion_id, ordering.display_order
  from public.promotion_display_order ordering
  where can_manage
     or (ordering.promotion_type='package' and exists (
       select 1 from public.promotion_packages package
       where package.id::text=ordering.promotion_id and package.state='live'
     ))
     or (ordering.promotion_type='banner' and exists (
       select 1 from public.app_data data,
         lateral jsonb_array_elements(data.payload) as banner(item)
       where data.record_id='shared:furgo-demo-promotions:shared'
         and coalesce(banner.item->>'type','promotion') <> 'announcement'
         and coalesce(banner.item->>'status','live') not in ('draft','unpublished')
         and banner.item->>'id'=ordering.promotion_id
     ))
  order by ordering.display_order, ordering.promotion_type, ordering.promotion_id;
end;
$$;
revoke all on function public.get_promotion_display_order() from public;
grant execute on function public.get_promotion_display_order() to anon, authenticated;

create or replace function public.set_promotion_display_order(p_items jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_count bigint;
  supplied_count bigint;
begin
  if auth.uid() is null or coalesce(public.current_portal_level(auth.uid()), 0) < 2 then
    raise sqlstate '42501' using message='Manager access required.';
  end if;
  if jsonb_typeof(p_items) <> 'array' then raise sqlstate '22023' using message='Invalid promotion order.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(741923840112::bigint);
  select count(*) into current_count from public.promotion_display_order;
  select count(*) into supplied_count from jsonb_array_elements(p_items);
  if current_count <> supplied_count
     or supplied_count <> (select count(distinct (item->>'type',item->>'id')) from jsonb_array_elements(p_items) as rows(item))
     or exists (select 1 from jsonb_array_elements(p_items) as rows(item)
       where item->>'type' not in ('banner','package') or coalesce(item->>'id','')='')
     or exists (select 1 from public.promotion_display_order existing
       where not exists (select 1 from jsonb_array_elements(p_items) as rows(item)
         where item->>'type'=existing.promotion_type and item->>'id'=existing.promotion_id)) then
    raise sqlstate '22023' using message='Promotion list changed. Reload before reordering.';
  end if;
  update public.promotion_display_order ordering
    set display_order=ordered.ordinality-1
  from jsonb_array_elements(p_items) with ordinality as ordered(item, ordinality)
  where ordering.promotion_type=ordered.item->>'type'
    and ordering.promotion_id=ordered.item->>'id';
  return true;
end;
$$;
revoke all on function public.set_promotion_display_order(jsonb) from public, anon;
grant execute on function public.set_promotion_display_order(jsonb) to authenticated;

commit;
