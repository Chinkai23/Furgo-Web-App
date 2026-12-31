-- Additive. Existing daily documents remain in place.
begin;
create schema furgo_exercise;
revoke all on schema furgo_exercise from public, anon, authenticated;
create table furgo_exercise.sessions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pet_id uuid not null references public.pet_profiles(id) on delete cascade,
  ended_at timestamptz not null,
  exercise_day date generated always as ((ended_at at time zone 'Asia/Kuala_Lumpur')::date) stored,
  duration_seconds integer check (duration_seconds between 1 and 86400),
  distance_m double precision check (distance_m between 0 and 200000),
  source text not null check (source in ('gps','manual')),
  notes text not null check (length(notes) <= 240),
  segments jsonb not null check (jsonb_typeof(segments)='array' and pg_column_size(segments)<=524288),
  check (duration_seconds is not null or distance_m is not null),
  check (source <> 'gps' or duration_seconds is not null),
  check (source <> 'manual' or segments='[]'::jsonb)
);
create index exercise_owner_day on furgo_exercise.sessions(owner_id,exercise_day,pet_id);
alter table furgo_exercise.sessions enable row level security;
revoke all on furgo_exercise.sessions from public,anon,authenticated;
-- Direct customer document reads contain legacy routes and private notes.
create policy exercise_legacy_anon on public.app_data as restrictive for select to anon
using (storage_key <> 'furgo-demo-pet-records');
create policy exercise_legacy_owner on public.app_data as restrictive for select to authenticated
using (storage_key <> 'furgo-demo-pet-records'
       or (scope='customer' and owner_id=(select auth.uid())
           and (select furgo_registration.current_access_allowed())));

create function public.finish_pet_exercise(p_actor uuid,p_id uuid,p_pet uuid,p_end timestamptz,
  p_seconds integer,p_meters double precision,p_source text,p_notes text,p_segments jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  section jsonb;
  fix jsonb;
  point_count int := 0;
  last_ms bigint := 0;
  saved uuid;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor
     or furgo_registration.current_access_allowed() is not true then
    raise exception 'Access denied' using errcode='42501';
  end if;
  perform 1 from public.pet_profiles where id=p_pet and user_id=p_actor for share;
  if not found then raise exception 'Pet unavailable' using errcode='42501'; end if;
  if p_end is null or p_end < timestamptz '2000-01-01 UTC' or p_end > now()+interval '5 minutes'
    or p_source is null or p_source not in ('manual','gps') or p_notes is null or length(p_notes)>240
    or (p_source='gps' and p_seconds is null)
    or (p_seconds is null and p_meters is null)
    or (p_seconds is not null and p_seconds not between 1 and 86400)
    or (p_meters is not null and p_meters not between 0 and 200000)
    or jsonb_typeof(p_segments) is distinct from 'array' or octet_length(p_segments::text)>524288
    or jsonb_array_length(p_segments)>4096 then
    raise exception 'Invalid session' using errcode='22023';
  end if;
  for section in select value from jsonb_array_elements(p_segments) loop
    if jsonb_typeof(section)<>'array' or jsonb_array_length(section)=0 then
      raise exception 'Invalid segment' using errcode='22023';
    end if;
    for fix in select value from jsonb_array_elements(section) loop
      point_count := point_count+1;
      if point_count>4096 or jsonb_typeof(fix)<>'array' or jsonb_array_length(fix)<>4
        or jsonb_typeof(fix->0)<>'number' or jsonb_typeof(fix->1)<>'number'
        or jsonb_typeof(fix->2)<>'number' or jsonb_typeof(fix->3)<>'number'
        or abs((fix->>0)::numeric)>90 or abs((fix->>1)::numeric)>180
        or (fix->>2)::numeric not between 946684800000 and extract(epoch from p_end)*1000
        or (fix->>2)::numeric<=last_ms or (fix->>2)::numeric<>trunc((fix->>2)::numeric)
        or (fix->>3)::numeric not between 0 and 70 then
        raise exception 'Invalid fix' using errcode='22023';
      end if;
      last_ms := (fix->>2)::bigint;
    end loop;
  end loop;
  if p_source='gps' and ((point_count=0) is distinct from (p_meters is null)
      or (point_count<2 and p_meters>0)) then
    raise exception 'Missing measurement' using errcode='22023';
  end if;
  insert into furgo_exercise.sessions(id,owner_id,pet_id,ended_at,duration_seconds,distance_m,source,notes,segments)
    values(p_id,p_actor,p_pet,p_end,p_seconds,p_meters,p_source,p_notes,p_segments)
    on conflict (id) do nothing;
  select id into saved from furgo_exercise.sessions
    where id=p_id and owner_id=p_actor and pet_id=p_pet and ended_at=p_end
      and duration_seconds is not distinct from p_seconds and distance_m is not distinct from p_meters
      and source=p_source and notes=p_notes and segments=p_segments;
  if saved is null then raise exception 'Session conflict' using errcode='PT409'; end if;
  return saved;
end $$;

create function public.read_pet_exercises(p_actor uuid,p_day date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor
     or furgo_registration.current_access_allowed() is not true then
    raise exception 'Access denied' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id',s.id,'pet',s.pet_id,'day',s.exercise_day,'end',s.ended_at,'seconds',s.duration_seconds,
      'meters',s.distance_m,'source',s.source,'notes',s.notes,'segments',s.segments)
      order by s.ended_at desc),'[]'::jsonb)
    from furgo_exercise.sessions s join public.pet_profiles p on p.id=s.pet_id
    where s.owner_id=p_actor and p.user_id=p_actor and (p_day is null or s.exercise_day=p_day));
end $$;

revoke all on function public.finish_pet_exercise(uuid,uuid,uuid,timestamptz,integer,double precision,text,text,jsonb),
  public.read_pet_exercises(uuid,date) from public,anon;
grant execute on function public.finish_pet_exercise(uuid,uuid,uuid,timestamptz,integer,double precision,text,text,jsonb),
  public.read_pet_exercises(uuid,date) to authenticated;
commit;
