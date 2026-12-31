-- Owner postflight. Run the complete file. Read-only, with no location or note output.
begin read only;
do $$
declare
  finish_fn regprocedure := 'public.finish_pet_exercise(uuid,uuid,uuid,timestamptz,integer,double precision,text,text,jsonb)'::regprocedure;
  read_fn regprocedure := 'public.read_pet_exercises(uuid,date)'::regprocedure;
  fn regprocedure;
begin
  if not exists (select from pg_class where oid='furgo_exercise.sessions'::regclass and relrowsecurity)
     or not exists (select from pg_class where oid='public.app_data'::regclass and relrowsecurity)
     or not exists (select from pg_policy where polrelid='public.app_data'::regclass
       and polname='exercise_legacy_owner' and not polpermissive and polcmd='r')
     or not exists (select from pg_constraint where conrelid='furgo_exercise.sessions'::regclass
       and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (id)') then
    raise exception 'Exercise protection missing';
  end if;
  foreach fn in array array[finish_fn,read_fn] loop
    if has_function_privilege('anon',fn,'EXECUTE') or not has_function_privilege('authenticated',fn,'EXECUTE')
       or not exists(select from pg_proc where oid=fn and prosecdef and
         prosrc like '%auth.uid()%' and prosrc like '%current_access_allowed()%'
         and prosrc like '%pet_profiles%' and prosrc like '%user_id%') then
      raise exception 'Check exercise RPC access';
    end if;
  end loop;
  if has_table_privilege('authenticated','furgo_exercise.sessions','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('anon','furgo_exercise.sessions','SELECT,INSERT,UPDATE,DELETE')
     or exists (select from furgo_exercise.sessions s left join public.pet_profiles p on p.id=s.pet_id
        where p.user_id is distinct from s.owner_id) then
    raise exception 'Check exercise ownership';
  end if;
end $$;
select count(*) as legacy_documents, count(*) filter(where sync_version is null) as missing_versions
from public.app_data where storage_key='furgo-demo-pet-records';
select count(*) as sessions, count(distinct id) as unique_ids from furgo_exercise.sessions;
-- Review all privileged document readers before making an owner-only privacy claim.
select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where p.prosecdef and p.prosrc ilike '%app_data%' and has_function_privilege('authenticated',p.oid,'EXECUTE')
order by 1,2;
rollback;
