-- Unified care history. Existing pet_profiles vaccination fields remain intact.
create table public.pet_health_records (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pet_profiles(id) on delete cascade,
  care_type text not null check (care_type in ('vaccination','deworming','flea_tick','heartworm','checkup','dental','blood_test','other')),
  care_name text not null default '',
  product_name text not null default '',
  completed_on date,
  next_due_on date,
  clinic text not null default '',
  notes text not null default '',
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array'),
  reminder_days integer[] not null default '{}',
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (care_type <> 'other' or btrim(care_name) <> ''),
  check (completed_on is not null or legacy_key is not null),
  check (reminder_days <@ array[30,14,7,1,0]::integer[])
);
create index pet_health_records_pet_completed_idx on public.pet_health_records (pet_id, completed_on desc nulls last, created_at desc);
alter table public.pet_health_records enable row level security;
create policy "Owners read pet health records" on public.pet_health_records for select to authenticated
  using (exists (select 1 from public.pet_profiles p where p.id = pet_id and p.user_id = (select auth.uid())));
create policy "Owners add pet health records" on public.pet_health_records for insert to authenticated
  with check (exists (select 1 from public.pet_profiles p where p.id = pet_id and p.user_id = (select auth.uid())));
create policy "Owners edit pet health records" on public.pet_health_records for update to authenticated
  using (exists (select 1 from public.pet_profiles p where p.id = pet_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.pet_profiles p where p.id = pet_id and p.user_id = (select auth.uid())));
create policy "Owners delete pet health records" on public.pet_health_records for delete to authenticated
  using (exists (select 1 from public.pet_profiles p where p.id = pet_id and p.user_id = (select auth.uid())));
grant select, delete on public.pet_health_records to authenticated;
grant insert (pet_id,care_type,care_name,product_name,completed_on,next_due_on,clinic,notes,attachments,reminder_days)
  on public.pet_health_records to authenticated;
grant update (care_type,care_name,product_name,completed_on,next_due_on,clinic,notes,attachments,reminder_days,updated_at)
  on public.pet_health_records to authenticated;

-- Preserve date-only entries and existing vaccination cards as separate records.
insert into public.pet_health_records (pet_id, care_type, next_due_on, legacy_key)
select id, 'vaccination', vaccination_valid_until, 'vaccination-date:' || id::text
from public.pet_profiles where vaccination_valid_until is not null
on conflict (legacy_key) do nothing;

-- Keep the preserved vaccination editor in sync with the unified view.
create or replace function public.sync_legacy_vaccination_health_records()
returns trigger language plpgsql security definer set search_path = '' as $$
declare card record;
begin
  if new.vaccination_valid_until is distinct from old.vaccination_valid_until then
    if new.vaccination_valid_until is null then
      delete from public.pet_health_records where legacy_key = 'vaccination-date:' || new.id::text;
    else
      insert into public.pet_health_records (pet_id, care_type, next_due_on, legacy_key)
      values (new.id, 'vaccination', new.vaccination_valid_until, 'vaccination-date:' || new.id::text)
      on conflict (legacy_key) do update set next_due_on = excluded.next_due_on, updated_at = now();
    end if;
  end if;
  if new.vaccination_cards is distinct from old.vaccination_cards then
    for card in select value, ordinality from jsonb_array_elements(new.vaccination_cards) with ordinality loop
      insert into public.pet_health_records (pet_id, care_type, product_name, attachments, legacy_key)
      values (new.id, 'vaccination', coalesce(card.value->>'name', 'Vaccination card'),
        case when nullif(card.value->>'path', '') is null then '[]'::jsonb
             else jsonb_build_array(jsonb_build_object('name', coalesce(card.value->>'name', 'Vaccination card'), 'path', card.value->>'path')) end,
        'vaccination-card:' || new.id::text || ':' || card.ordinality::text)
      on conflict (legacy_key) do update set product_name = excluded.product_name, attachments = excluded.attachments, updated_at = now();
    end loop;
    delete from public.pet_health_records
    where pet_id = new.id and legacy_key like 'vaccination-card:' || new.id::text || ':%'
      and split_part(legacy_key, ':', 3)::integer > jsonb_array_length(new.vaccination_cards);
  end if;
  return new;
end;
$$;
revoke all on function public.sync_legacy_vaccination_health_records() from public;
create trigger sync_legacy_vaccination_health_records
after update of vaccination_cards, vaccination_valid_until on public.pet_profiles
for each row execute function public.sync_legacy_vaccination_health_records();

insert into public.pet_health_records (pet_id, care_type, product_name, attachments, legacy_key)
select p.id, 'vaccination', coalesce(card.value->>'name', 'Vaccination card'),
  case when nullif(card.value->>'path', '') is null then '[]'::jsonb
       else jsonb_build_array(jsonb_build_object('name', coalesce(card.value->>'name', 'Vaccination card'), 'path', card.value->>'path')) end,
  'vaccination-card:' || p.id::text || ':' || card.ordinality::text
from public.pet_profiles p
cross join lateral jsonb_array_elements(p.vaccination_cards) with ordinality as card(value, ordinality)
on conflict (legacy_key) do nothing;
