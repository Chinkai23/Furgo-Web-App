-- Disposable local database ONLY. Provide two synthetic registered owners and their pets,
-- plus one synthetic gated user. psql -v a=... -v b=... -v pet_a=... -v pet_b=... -v gated=...
-- Run as database owner after the exercise migration. No hosted usage.
\set ON_ERROR_STOP on
begin;
select set_config('exercise.user_a', :'a', true), set_config('exercise.user_b', :'b', true),
  set_config('exercise.pet_a', :'pet_a', true), set_config('exercise.pet_b', :'pet_b', true),
  set_config('exercise.gated', :'gated', true);
set local role authenticated;
do $$
declare
  a uuid := current_setting('exercise.user_a')::uuid;
  b uuid := current_setting('exercise.user_b')::uuid;
  pa uuid := current_setting('exercise.pet_a')::uuid;
  pb uuid := current_setting('exercise.pet_b')::uuid;
  gated uuid := current_setting('exercise.gated')::uuid;
  sid uuid := gen_random_uuid();
  completion timestamptz := timestamptz '2025-01-01 16:00:00+00';
  result jsonb;
begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
  for i in 1..2 loop
    if public.finish_pet_exercise(a,sid,pa,completion,30,null,'gps','','[]') is distinct from sid then
      raise exception 'Missing acknowledgement';
    end if;
  end loop;
  result := public.read_pet_exercises(a,date '2025-01-02');
  if (select count(*) from jsonb_array_elements(result) r where r->>'id'=sid::text
      and r->'meters'='null'::jsonb and r->>'seconds'='30')<>1 then raise exception 'Wrong total'; end if;
  begin
    perform public.finish_pet_exercise(a,sid,pa,completion,31,null,'gps','','[]');
    raise exception 'Conflicting replay accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.finish_pet_exercise(a,gen_random_uuid(),pb,completion,20,null,'gps','','[]');
    raise exception 'Foreign pet accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.finish_pet_exercise(a,gen_random_uuid(),pa,completion,20,0,'gps','','[[[91,1,1700000000000,5]]]');
    raise exception 'Invalid latitude accepted';
  exception when invalid_parameter_value then null; end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
  if exists(select from jsonb_array_elements(public.read_pet_exercises(b)) r where r->>'id'=sid::text)
     or exists(select from public.app_data where owner_id=a and storage_key='furgo-demo-pet-records') then
    raise exception 'Foreign record visible';
  end if;
  begin
    perform public.read_pet_exercises(a);
    raise exception 'Actor substitution accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',gated::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',gated,'role','authenticated')::text,true);
  begin
    perform public.read_pet_exercises(gated);
    raise exception 'Registration gate bypassed';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
