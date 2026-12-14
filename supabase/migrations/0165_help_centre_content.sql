begin;

-- One revision per collection serializes edits, including inserts and reorders.
create table public.help_content_revisions (
  kind text primary key check (kind in ('faq', 'detail')),
  version uuid not null default gen_random_uuid()
);
insert into public.help_content_revisions (kind) values ('faq'), ('detail');

create table public.help_faqs (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (char_length(btrim(topic)) between 1 and 120),
  answer text not null check (char_length(btrim(answer)) between 1 and 5000),
  display_order integer not null check (display_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index help_faqs_topic_unique on public.help_faqs (lower(btrim(topic)));
create index help_faqs_order_idx on public.help_faqs (display_order, id);

create table public.help_details (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  display_order integer not null check (display_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index help_details_order_idx on public.help_details (display_order, id);

-- Stable IDs and conflict guards make the seed safe if initialization is repeated.
insert into public.help_faqs (id, topic, answer, display_order) values
  ('f1650000-0000-4000-8000-000000000001', 'Account and profile',
   'Review your profile from My Profile. Name edits are available in Edit Profile; phone and email changes need verified account support.', 1),
  ('f1650000-0000-4000-8000-000000000002', 'Marketplace orders',
   'Order tracking and returns will be available when marketplace services are connected.', 2),
  ('f1650000-0000-4000-8000-000000000003', 'Grooming, hotel, and daycare',
   'Booking changes and service questions will be supported here as those services are added.', 3)
on conflict do nothing;

-- Keep the legacy app_data document, including aboutUs and unknown fields.
-- Copy only nonempty contact values, without replacing any existing detail row.
insert into public.help_details (id, title, content, display_order)
select 'd1650000-0000-4000-8000-000000000001', 'Phone Number',
  left(btrim(payload->>'phone'), 2000), 1
from public.app_data
where record_id = 'shared:furgo-demo-help-center-details:shared'
  and scope = 'shared' and storage_key = 'furgo-demo-help-center-details'
  and owner_id is null and nullif(btrim(payload->>'phone'), '') is not null
on conflict do nothing;
insert into public.help_details (id, title, content, display_order)
select 'd1650000-0000-4000-8000-000000000002', 'Address',
  left(btrim(payload->>'address'), 2000), 2
from public.app_data
where record_id = 'shared:furgo-demo-help-center-details:shared'
  and scope = 'shared' and storage_key = 'furgo-demo-help-center-details'
  and owner_id is null and nullif(btrim(payload->>'address'), '') is not null
on conflict do nothing;

alter table public.help_content_revisions enable row level security;
alter table public.help_faqs enable row level security;
alter table public.help_details enable row level security;
revoke all on public.help_content_revisions, public.help_faqs, public.help_details from public, anon, authenticated;
grant select on public.help_content_revisions, public.help_faqs, public.help_details to authenticated;
create policy "Signed-in readers see help revisions" on public.help_content_revisions
  for select to authenticated using (true);
create policy "Signed-in readers see help FAQs" on public.help_faqs
  for select to authenticated using (true);
create policy "Signed-in readers see help details" on public.help_details
  for select to authenticated using (true);

create function public.get_help_content()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'faqs', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'topic', topic, 'answer', answer, 'display_order', display_order)
      order by display_order, id) from public.help_faqs), '[]'::jsonb),
    'details', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'title', title, 'content', content, 'display_order', display_order)
      order by display_order, id) from public.help_details), '[]'::jsonb),
    'faq_revision', (select version from public.help_content_revisions where kind = 'faq'),
    'detail_revision', (select version from public.help_content_revisions where kind = 'detail')
  );
$$;
revoke all on function public.get_help_content() from public, anon;
grant execute on function public.get_help_content() to authenticated;

create function public.require_help_director()
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null or public.current_portal_level(actor) <> 3
     or not public.has_role(actor, 'admin') then
    raise exception 'Director access is required to manage Help Centre content.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_help_director() from public, anon, authenticated;

create function public.advance_help_revision(p_kind text, p_expected uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare current_version uuid;
declare next_version uuid := gen_random_uuid();
begin
  select version into current_version from public.help_content_revisions
    where kind = p_kind for update;
  if not found then raise exception 'Invalid Help Centre content type.' using errcode = '22023'; end if;
  if p_expected is null or current_version is distinct from p_expected then
    raise exception 'Help Centre content changed. Reload before saving.' using errcode = 'PT409';
  end if;
  update public.help_content_revisions set version = next_version where kind = p_kind;
  return next_version;
end;
$$;
revoke all on function public.advance_help_revision(text, uuid) from public, anon, authenticated;

create function public.save_help_item(
  p_kind text, p_id uuid, p_expected_revision uuid, p_title text, p_content text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare clean_title text := btrim(coalesce(p_title, ''));
declare clean_content text := btrim(coalesce(p_content, ''));
declare saved_id uuid;
declare new_revision uuid;
begin
  perform public.require_help_director();
  if p_kind not in ('faq', 'detail') then raise exception 'Invalid Help Centre content type.' using errcode = '22023'; end if;
  if char_length(clean_title) not between 1 and 120
     or char_length(clean_content) not between 1 and (case when p_kind = 'faq' then 5000 else 2000 end) then
    raise exception 'Enter a title and content within the allowed lengths.' using errcode = '22023';
  end if;
  new_revision := public.advance_help_revision(p_kind, p_expected_revision);
  if p_kind = 'faq' then
    if p_id is null then
      insert into public.help_faqs (topic, answer, display_order)
      values (clean_title, clean_content, (select coalesce(max(display_order), 0) + 1 from public.help_faqs))
      returning id into saved_id;
    else
      update public.help_faqs set topic = clean_title, answer = clean_content, updated_at = now()
      where id = p_id returning id into saved_id;
    end if;
  else
    if p_id is null then
      insert into public.help_details (title, content, display_order)
      values (clean_title, clean_content, (select coalesce(max(display_order), 0) + 1 from public.help_details))
      returning id into saved_id;
    else
      update public.help_details set title = clean_title, content = clean_content, updated_at = now()
      where id = p_id returning id into saved_id;
    end if;
  end if;
  if saved_id is null then raise exception 'This item no longer exists. Reload before saving.' using errcode = 'PT409'; end if;
  return jsonb_build_object('id', saved_id, 'revision', new_revision);
end;
$$;
revoke all on function public.save_help_item(text, uuid, uuid, text, text) from public, anon;
grant execute on function public.save_help_item(text, uuid, uuid, text, text) to authenticated;

create function public.delete_help_item(p_kind text, p_id uuid, p_expected_revision uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_revision uuid;
begin
  perform public.require_help_director();
  if p_id is null or p_kind not in ('faq', 'detail') then
    raise exception 'Choose a valid Help Centre item.' using errcode = '22023';
  end if;
  new_revision := public.advance_help_revision(p_kind, p_expected_revision);
  if p_kind = 'faq' then
    delete from public.help_faqs where id = p_id;
  else
    delete from public.help_details where id = p_id;
  end if;
  if not found then raise exception 'This item no longer exists. Reload before deleting.' using errcode = 'PT409'; end if;
  return new_revision;
end;
$$;
revoke all on function public.delete_help_item(text, uuid, uuid) from public, anon;
grant execute on function public.delete_help_item(text, uuid, uuid) to authenticated;

create function public.reorder_help_details(p_expected_revision uuid, p_order uuid[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_revision uuid;
declare current_count integer;
begin
  perform public.require_help_director();
  new_revision := public.advance_help_revision('detail', p_expected_revision);
  select count(*) into current_count from public.help_details;
  if p_order is null or array_length(p_order, 1) is distinct from current_count
     or (select count(distinct id) from unnest(p_order) as ids(id)) <> current_count
     or exists (select 1 from unnest(p_order) as ids(id)
                where ids.id is null or not exists (select 1 from public.help_details d where d.id = ids.id)) then
    raise exception 'The detail list changed. Reload before reordering.' using errcode = 'PT409';
  end if;
  update public.help_details d
  set display_order = ordered.position::integer, updated_at = now()
  from unnest(p_order) with ordinality as ordered(id, position)
  where d.id = ordered.id;
  return new_revision;
end;
$$;
revoke all on function public.reorder_help_details(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_help_details(uuid, uuid[]) to authenticated;

-- 0026's staff restriction hides every shared row. Permit this one Help copy
-- document to Managers and Executives without opening other shared settings.
create or replace function public.admin_app_data_outlet_allowed(_scope text, _storage_key text, _payload jsonb)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare assigned_name text;
declare item jsonb;
begin
  if public.current_portal_level(auth.uid()) >= 3 then return true; end if;
  if public.current_portal_level(auth.uid()) < 1 then return false; end if;
  if _scope = 'shared' and _storage_key = 'furgo-demo-help-center-details' then return true; end if;
  if _scope <> 'operation' then return false; end if;
  if _storage_key = 'furgo-demo-check-in-tokens' then return true; end if;
  if _storage_key not in (
    'furgo-demo-marketplace-orders', 'furgo-demo-hotel-bookings',
    'furgo-demo-daycare-bookings', 'furgo-demo-daycare-orders'
  ) then return false; end if;
  select outlet.name into assigned_name from public.portal_access access
  join public.admin_outlets outlet on outlet.id = access.outlet_id
  where access.user_id = auth.uid();
  if assigned_name is null or jsonb_typeof(_payload) is distinct from 'array' then return false; end if;
  for item in select value from jsonb_array_elements(_payload) loop
    if lower(trim(coalesce(item->>'outlet', ''))) <> lower(trim(assigned_name)) then return false; end if;
  end loop;
  return true;
end;
$$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'help_faqs') then
      alter publication supabase_realtime add table public.help_faqs;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'help_details') then
      alter publication supabase_realtime add table public.help_details;
    end if;
  end if;
end;
$$;

commit;
