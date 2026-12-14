-- WP05.7 per-pet schedule only. The current weight stays in pet_profiles.
begin;
create table public.pet_weight_checkin_settings (
  pet_id uuid primary key references public.pet_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  interval_days smallint not null default 30 check (interval_days in (7,14,30,60,90)),
  last_checkin_on date,
  next_due_on date,
  version uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default clock_timestamp(),
  check ((enabled and next_due_on is not null) or (not enabled and next_due_on is null))
);
create index pet_weight_checkin_due_idx on public.pet_weight_checkin_settings(next_due_on,pet_id)
  where enabled;
alter table public.pet_weight_checkin_settings enable row level security;
create policy pet_weight_checkin_owner_read on public.pet_weight_checkin_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy furgo_registration_required on public.pet_weight_checkin_settings
  as restrictive for all to authenticated
  using ((select furgo_registration.current_access_allowed()))
  with check ((select furgo_registration.current_access_allowed()));
revoke all on public.pet_weight_checkin_settings from public, anon, authenticated;
grant select on public.pet_weight_checkin_settings to authenticated;

create function public.wp05_save_weight_checkin(
  p_pet_id uuid, p_expected_pet_version uuid, p_expected_settings_version uuid,
  p_enabled boolean, p_interval_days integer, p_weight_kg numeric default null,
  p_confirm boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare pet public.pet_profiles%rowtype;
declare settings public.pet_weight_checkin_settings%rowtype;
declare today date := (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
declare next_version uuid := gen_random_uuid();
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  if p_enabled is null or p_interval_days is null or p_interval_days not in (7,14,30,60,90)
     or (p_weight_kg is not null and (p_weight_kg <= 0 or p_weight_kg > 9999.99)) then
    raise sqlstate 'PT400' using message = 'Check-in settings are invalid.';
  end if;
  select * into pet from public.pet_profiles
    where id = p_pet_id and user_id = actor for update;
  if not found then raise sqlstate 'PT403' using message = 'Pet access is required.'; end if;
  if pet.pet_data_version is distinct from p_expected_pet_version then
    raise sqlstate 'PT409' using message = 'Pet profile changed. Reload before saving.';
  end if;
  select * into settings from public.pet_weight_checkin_settings
    where pet_id = p_pet_id and user_id = actor for update;
  if found and settings.version is distinct from p_expected_settings_version
     or not found and p_expected_settings_version is not null then
    raise sqlstate 'PT409' using message = 'Check-in settings changed. Reload before saving.';
  end if;
  if p_confirm and (not coalesce(settings.enabled,false)
      or settings.next_due_on > today or coalesce(pet.weight_kg,0) <= 0) then
    raise sqlstate 'PT409' using message = 'This check-in is no longer due.';
  end if;
  if p_confirm then
    delete from public.portal_notification_personal
      where recipient_user_id = actor and source_type = 'pet_profile'
        and source_id = p_pet_id::text and event_key = 'weight:' || settings.next_due_on::text
        and read_at is null;
  end if;
  if p_weight_kg is not null and p_weight_kg is distinct from pet.weight_kg then
    update public.pet_profiles set weight_kg = p_weight_kg, updated_at = clock_timestamp()
      where id = p_pet_id returning * into pet;
  end if;
  insert into public.pet_weight_checkin_settings
    (pet_id,user_id,enabled,interval_days,last_checkin_on,next_due_on,version,updated_at)
  values (p_pet_id,actor,p_enabled,p_interval_days,
    case when p_confirm or p_weight_kg is not null then today else null end,
    case when p_enabled then today + p_interval_days else null end,
    next_version,clock_timestamp())
  on conflict (pet_id) do update set enabled = excluded.enabled,
    interval_days = excluded.interval_days,
    last_checkin_on = case when p_confirm or p_weight_kg is not null
      then today else public.pet_weight_checkin_settings.last_checkin_on end,
    next_due_on = case when not p_enabled then null
      when p_confirm or p_weight_kg is not null or not public.pet_weight_checkin_settings.enabled
        or public.pet_weight_checkin_settings.interval_days <> p_interval_days
        then today + p_interval_days
      else public.pet_weight_checkin_settings.next_due_on end,
    version = next_version, updated_at = clock_timestamp()
  returning * into settings;
  return jsonb_build_object('weight_kg',pet.weight_kg,
    'pet_data_version',pet.pet_data_version,'settings_version',settings.version,
    'last_checkin_on',settings.last_checkin_on,'next_due_on',settings.next_due_on);
end;
$$;
revoke all on function public.wp05_save_weight_checkin(uuid,uuid,uuid,boolean,integer,numeric,boolean)
  from public, anon, authenticated;
grant execute on function public.wp05_save_weight_checkin(uuid,uuid,uuid,boolean,integer,numeric,boolean)
  to authenticated;

-- Existing Edit Pet Profile and authorised staff writes reset the same schedule.
create function public.wp05_weight_change_reschedule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.weight_kg is distinct from old.weight_kg then
    delete from public.portal_notification_personal
      where recipient_user_id = new.user_id and source_type = 'pet_profile'
        and source_id = new.id::text and event_key like 'weight:%' and read_at is null;
    update public.pet_weight_checkin_settings set
      last_checkin_on = (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date,
      next_due_on = case when enabled then
        (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date + interval_days else null end,
      version = gen_random_uuid(), updated_at = clock_timestamp()
    where pet_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_weight_change_reschedule() from public, anon, authenticated;
create trigger wp05_weight_profile_reschedule after update of weight_kg on public.pet_profiles
  for each row execute function public.wp05_weight_change_reschedule();
commit;
