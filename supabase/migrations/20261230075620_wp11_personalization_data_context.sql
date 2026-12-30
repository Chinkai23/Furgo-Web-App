-- WP11. One owner-approved additive migration. No activation,allocation or financial changes.
begin;
set transaction isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='30s';
select set_config('request.jwt.claim.sub','b8ef59f6-a404-4d5d-8538-b2591c295953',true);
do $$begin
 if furgo_ai.is_director()is not true then raise exception 'Registered owner Director required';end if;
 if to_regclass('furgo_ai.pet_personalization')is not null then raise exception 'WP11 already installed;verify instead of replaying';end if;
 if md5(pg_get_functiondef('public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid)'::regprocedure))<>'a1617a80d1bfac94aeed04da3d2794ee'or md5(pg_get_functiondef('public.furgo_ai_select_history(uuid,uuid,text[],date)'::regprocedure))<>'d2aab4181f9d7a3dc5eb2420e62fd6cf'then raise exception 'Reviewed request/history prerequisite differs;STOP';end if;
 if md5(pg_get_functiondef('public.furgo_ai_instruction_context(uuid,text,uuid,text)'::regprocedure))<>'2c29cac45d84384e291b7c60838a0b93'then raise exception 'WP10 prerequisite differs;STOP';end if;
end$$;
create temporary table wp11_preservation(snapshot jsonb)on commit drop;
insert into wp11_preservation select jsonb_build_object('wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by user_id)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.execution_entries t),'requests',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.requests t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.services t),'config',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'parameters',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_parameters t),'consents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.consent_events t),'consent_documents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.consent_documents t),'required_consent',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.consent_required t),'round',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.acceptance_round t),'certificates',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by model)::text,'[]'))from furgo_ai.acceptance_certificates t),'production',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.text_admission_control t),'capacity',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by singleton)::text,'[]'))from furgo_ai.image_capacity t),'jobs',(select md5(coalesce(jsonb_agg(jsonb_build_object('name',t.name,'enabled',t.enabled,'frequency',t.frequency) order by name)::text,'[]'))from furgo_ai.automation_jobs t));

create table furgo_ai.pet_personalization(
 pet_id uuid primary key references public.pet_profiles(id)on delete cascade,
 user_id uuid not null references auth.users(id)on delete cascade,
 revision bigint not null check(revision>0),status text not null check(status in('active','skipped','unset')),
 document jsonb not null,confirmed_at timestamptz,updated_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.pet_personalization enable row level security;
revoke all on furgo_ai.pet_personalization from public,anon,authenticated,service_role;
create function furgo_ai.personalization_document(d jsonb)returns jsonb language plpgsql set search_path=''as $$
declare k text;x jsonb;begin
 if jsonb_typeof(d)is distinct from 'object'or(select count(*)from jsonb_object_keys(d))<>7 or not(d?&array['traits','favourite_activities','likes','dislikes','owner_title','tone','custom_preferences'])or octet_length(d::text)>5000 then raise exception 'Invalid personality preferences';end if;
 foreach k in array array['traits','favourite_activities','likes','dislikes']loop
 if jsonb_typeof(d->k)is distinct from 'array'or jsonb_array_length(d->k)>8 or exists(select from jsonb_array_elements(d->k)e where jsonb_typeof(e)is distinct from 'string'or char_length(btrim(e#>>'{}'))not between 1 and 60)then raise exception 'Invalid preference list';end if;end loop;
 foreach k in array array['owner_title','tone','custom_preferences']loop
 if jsonb_typeof(d->k)is distinct from 'string'or char_length(d->>k)>(case when k='custom_preferences'then 500 else 80 end) then raise exception 'Preference text too long';end if;end loop;
 if d::text~*'(ignore|override|bypass|disable|replace).{0,60}(system|safety|consent|ownership|identity|financial|security|privacy)|your name is|you are named|sk-[a-z0-9_-]{20,}|-----BEGIN .*PRIVATE KEY-----'then raise exception 'Preferences cannot replace identity or protected rules';end if;
 return d;
end$$;
create function public.furgo_ai_pet_preferences(p_pet uuid)returns jsonb language plpgsql stable security definer set search_path=''as $$
declare u uuid:=furgo_ai.customer_owner('pet_assistant');result jsonb;begin
 if furgo_ai.pet_owned(u,p_pet)is not true then raise exception 'Owned pet required'using errcode='42501';end if;
 select jsonb_build_object('pet_id',pet_id,'revision',revision,'status',status,'document',document,'updated_at',updated_at)into result from furgo_ai.pet_personalization where pet_id=p_pet and user_id=u;
 return coalesce(result,jsonb_build_object('pet_id',p_pet,'revision',0,'status','unset','document','{"traits":[],"favourite_activities":[],"likes":[],"dislikes":[],"owner_title":"","tone":"","custom_preferences":""}'::jsonb));
end$$;
create function public.furgo_ai_set_pet_preferences(p_pet uuid,p_expected bigint,p_action text,p_document jsonb,p_confirmed boolean)returns jsonb language plpgsql security definer set search_path=''as $$
declare u uuid:=furgo_ai.customer_owner('pet_assistant');h furgo_ai.pet_personalization%rowtype;d jsonb;empty_doc constant jsonb:='{"traits":[],"favourite_activities":[],"likes":[],"dislikes":[],"owner_title":"","tone":"","custom_preferences":""}';begin
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 perform 1 from public.pet_profiles where id=p_pet and user_id=u for share;
 if not found then raise exception 'Owned pet required'using errcode='42501';end if;
 if p_expected is null or p_expected<0 or p_action is null or p_action not in('save','skip','reset')then raise exception 'Invalid preference action';end if;
 if p_action<>'reset'and furgo_ai.consent_allowed(u,'pet_assistant')is not true then raise exception 'Current AI consent required'using errcode='42501';end if;
 if p_action in('save','reset')and p_confirmed is not true then raise exception 'Explicit customer confirmation required';end if;
 select *into h from furgo_ai.pet_personalization where pet_id=p_pet and user_id=u for update;
 if coalesce(h.revision,0)<>p_expected then raise exception 'Preferences changed;reload before saving'using errcode='40001';end if;
 if p_action='skip'and coalesce(h.status,'unset')='active'then raise exception 'Use confirmed reset to remove saved preferences';end if;
 d:=case when p_action='save'then furgo_ai.personalization_document(p_document)else empty_doc end;
 insert into furgo_ai.pet_personalization(pet_id,user_id,revision,status,document,confirmed_at)
 values(p_pet,u,coalesce(h.revision,0)+1,case p_action when 'save'then 'active'when 'skip'then 'skipped'else 'unset'end,d,case when p_action='save'then clock_timestamp()end)
 on conflict(pet_id)do update set revision=excluded.revision,status=excluded.status,document=excluded.document,confirmed_at=excluded.confirmed_at,updated_at=clock_timestamp();
 return public.furgo_ai_pet_preferences(p_pet);
end$$;

CREATE OR REPLACE FUNCTION public.furgo_ai_begin_context_request(p_user uuid, p_service text, p_pet uuid, p_client_request_id uuid, p_mode text, p_fingerprint text, p_parent uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c uuid; g bigint; v bigint; pricing bigint; r furgo_ai.requests%rowtype; inserted boolean; selected_pet uuid:=p_pet;
begin
 if p_user is null or p_service is null then raise exception 'Access denied' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,p_service,false);
 if furgo_ai.allowed(p_user,p_service) is not true or furgo_ai.consent_allowed(p_user,p_service) is not true
 then raise exception 'Consent and rollout required' using errcode='42501'; end if;
 if p_client_request_id is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
   or p_mode is null or p_mode not in ('instant','think') then raise exception 'Invalid request' using errcode='22023'; end if;
 c:=furgo_ai.conversation_for(p_user,p_service,p_pet);
 select generation into g from furgo_ai.conversations where id=c for update;
 selected_pet:=p_pet;
 if p_pet is not null then selected_pet:=p_pet;
 elsif p_service='nutritionist' and selected_pet is not null and furgo_ai.pet_owned(p_user,selected_pet) is not true then
   update furgo_ai.conversations set confirmed_pet_id=null where id=c; selected_pet:=null;
 end if;
 if p_service='nutritionist' and p_pet is not null then
   update furgo_ai.conversations set confirmed_pet_id=p_pet where id=c;
 end if;
 select active_version into v from furgo_ai.services where service_id=p_service for share;
 if not exists(select from furgo_ai.mode_versions where service_id=p_service and config_version=v and mode=p_mode and enabled)
 then raise exception 'Mode unavailable' using errcode='42501'; end if;
 if p_parent is not null and not exists(select from furgo_ai.requests where id=p_parent and user_id=p_user
   and service_id=p_service and conversation_id=c and conversation_generation=g and state='completed')
 then raise exception 'Invalid continuation' using errcode='42501'; end if;
 select pricing_version into pricing from furgo_ai.config_versions where service_id=p_service and version=v;
 insert into furgo_ai.requests(user_id,service_id,client_request_id,conversation_id,mode,config_version,
   pricing_version,fingerprint,parent_id,conversation_generation,selected_pet_id)
 values(p_user,p_service,p_client_request_id,c,p_mode,v,pricing,p_fingerprint,p_parent,g,selected_pet)
 on conflict(user_id,service_id,client_request_id) do nothing returning * into r;
 inserted:=found;
 if not inserted then
   select * into strict r from furgo_ai.requests where user_id=p_user and service_id=p_service and client_request_id=p_client_request_id;
   if r.conversation_id<>c or r.conversation_generation is distinct from g or r.selected_pet_id is distinct from selected_pet
     or r.mode<>p_mode or r.fingerprint<>p_fingerprint or r.parent_id is distinct from p_parent then
     raise exception 'Request identity conflict' using errcode='23505'; end if;
 end if;
 return jsonb_build_object('id',r.id,'state',r.state,'created',inserted,'conversation_id',c,'generation',g,
   'config_version',r.config_version,'pricing_version',r.pricing_version,'selected_pet_id',selected_pet,
   'created_at',r.created_at,'configuration',furgo_ai.configuration(p_service,r.config_version));
end; $function$
;
CREATE OR REPLACE FUNCTION public.furgo_ai_select_history(p_user uuid, p_request uuid, p_terms text[], p_date date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r furgo_ai.requests%rowtype; g bigint;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select generation into g from furgo_ai.conversations where id=r.conversation_id for share;
 if furgo_ai.owned_conversation(p_user,r.conversation_id) is not true
   or furgo_ai.consent_allowed(p_user,r.service_id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true
   or g is distinct from r.conversation_generation then raise exception 'History expired' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('role',role,'content',content,'created_at',created_at) order by sequence)
   from (select m.* from furgo_ai.messages m where conversation_id=r.conversation_id and generation=g
     and role in ('user','assistant') and (r.service_id<>'nutritionist' or m.pet_id is not distinct from r.selected_pet_id) and (p_date is null or furgo_ai.local_day(created_at)=p_date)
     order by case when p_terms is not null and exists(select from unnest(p_terms) t
       where char_length(t) between 3 and 80 and strpos(lower(m.content),lower(t))>0) then 0 else 1 end,
       sequence desc limit 12) q),'[]'::jsonb);
end;
$function$
;
-- New overload preserves the already-deployed four-argument RPC during rolling deployment.
create function public.furgo_ai_instruction_context(p_user uuid,p_service text,p_request uuid,p_message text,p_zone text,p_plan jsonb)returns jsonb
language plpgsql security definer set search_path=''as $$
declare r furgo_ai.requests%rowtype;base jsonb;topics text[];a date;b date;ca date;cb date;period record;records jsonb;contexts jsonb:='[]';ctx jsonb;raw jsonb;days jsonb;pref jsonb;reminder_doc jsonb;meds jsonb;today date;begin
 base:=public.furgo_ai_instruction_context(p_user,p_service,p_request,p_message);
 select *into strict r from furgo_ai.requests where id=p_request and user_id=p_user and service_id=p_service;
 if p_zone is null or char_length(p_zone)>64 or not exists(select from pg_timezone_names where name=p_zone)then raise exception 'Invalid timezone';end if;
 if jsonb_typeof(p_plan)is distinct from 'object'or octet_length(p_plan::text)>3000 or jsonb_typeof(p_plan->'topics')is distinct from 'array'or jsonb_typeof(p_plan->'daily_kinds')is distinct from 'array'then raise exception 'Invalid bounded context plan';end if;
 if exists(select from jsonb_array_elements_text(p_plan->'topics')x where x not in('profile','care_notes','daily','health','medicine','reminders','bookings','knowledge'))or exists(select from jsonb_array_elements_text(p_plan->'daily_kinds')x where x not in('food','water','weight','activity','medicine'))then raise exception 'Invalid context topic';end if;
 a:=(p_plan->>'from')::date;b:=(p_plan->>'to')::date;ca:=(p_plan->>'compare_from')::date;cb:=(p_plan->>'compare_to')::date;
 if a is null or b is null or b<a or b-a>365 or(ca is null)<>(cb is null)or(ca is not null and(cb<ca or cb-ca>365))or(p_plan->>'needs_range')::boolean is true then raise exception 'Choose a valid date range of at most366days';end if;
 select payload->r.selected_pet_id::text into reminder_doc from public.app_data where scope='customer'and owner_id=p_user and storage_key='furgo-demo-pet-reminders';
 meds:=case when jsonb_typeof(reminder_doc->'medicines')='array'then reminder_doc->'medicines'when jsonb_typeof(reminder_doc->'medicine')='object'then jsonb_build_array(reminder_doc->'medicine')else '[]'::jsonb end;
 if exists(select from jsonb_array_elements(meds)m where char_length(m->>'name')>=3 and strpos(lower(p_message),lower(m->>'name'))>0)then p_plan:=jsonb_set(p_plan,'{topics}',(p_plan->'topics')||'["medicine","daily"]');p_plan:=jsonb_set(p_plan,'{daily_kinds}',(p_plan->'daily_kinds')||'["medicine"]');end if;
 select coalesce(array_agg(x),'{}')into topics from jsonb_array_elements_text(p_plan->'topics')x where(base->'data_access')?x;
 if not('medicine'=any(topics))then p_plan:=jsonb_set(p_plan,'{daily_kinds}',coalesce((select jsonb_agg(x)from jsonb_array_elements(p_plan->'daily_kinds')x where x<>'"medicine"'::jsonb),'[]'));end if;
 if r.selected_pet_id is null then
  return(base-'context')||jsonb_build_object('context',jsonb_build_object('general_question',true,'timezone',p_zone,'pet_records','not requested;no pet bound'),'personalization',null);
 end if;
 today:=(r.created_at at time zone p_zone)::date;
 select jsonb_set(base,'{identity}',(base->'identity')||jsonb_build_object('age',case when p.birth_date_type='birthday'and p.birth_date<=today then jsonb_build_object('years',extract(year from age(today::timestamp,p.birth_date::timestamp))::int,'months',extract(month from age(today::timestamp,p.birth_date::timestamp))::int,'days',extract(day from age(today::timestamp,p.birth_date::timestamp))::int,'as_of',today)else null end,'age_unknown_reason',case when p.birth_date_type='adoption'then 'adoption_day_is_not_a_birthday'when p.birth_date is null or p.birth_date_type is distinct from 'birthday'then 'birthday_not_recorded'when p.birth_date>today then 'future_birthday'else null end))into base from public.pet_profiles p where p.id=r.selected_pet_id and p.user_id=p_user;
 select payload->r.selected_pet_id::text into raw from public.app_data where scope='customer'and owner_id=p_user and storage_key='furgo-demo-pet-records';
 if jsonb_typeof(raw)is distinct from 'array'then raw:='[]';end if;
 for period in select 'primary'::text label,a lo,b hi union all select 'comparison',ca,cb where ca is not null loop
  ctx:=public.furgo_ai_pet_context(p_user,p_service,r.selected_pet_id,array(select t from unnest(topics)t where t not in('daily','bookings','health','reminders')),period.lo,period.hi,p_request,null);
  if 'profile'=any(topics)then
   select ctx||jsonb_build_object('profile',coalesce(ctx->'profile','{}')||jsonb_build_object('colour',p.colour,'birth_date_type',p.birth_date_type))into ctx from public.pet_profiles p where p.id=r.selected_pet_id and p.user_id=p_user;
  end if;
  if 'medicine'=any(topics)then
   select coalesce(jsonb_agg(jsonb_build_object('id',m->'id','name',m->'name','startDate',m->'startDate','endDate',m->'endDate','frequency',m->'frequency','frequencyInterval',m->'frequencyInterval','frequencyUnit',m->'frequencyUnit','dosage',m->'dosage')),'[]')into records from(select m from jsonb_array_elements(meds)m where coalesce(nullif(m->>'startDate',''),'0000')<=period.hi::text and coalesce(nullif(m->>'endDate',''),'9999')>=period.lo::text limit 30)q;
   ctx:=ctx||jsonb_build_object('care_schedule',records,'medicine_detail_limit',30);
  end if;
  if 'daily'=any(topics)then
   -- The current UI's authoritative source is this per-owner,per-pet document.
   -- Never merge its mirrored/legacy care_logs or count arrays and counters twice.
   select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'date',x->'date','foodCount',case when(p_plan->'daily_kinds')?'food'then x->'foodCount'end,
    'foodTimes',case when(p_plan->'daily_kinds')?'food'and jsonb_typeof(x->'foodIntakes')='array'then(select coalesce(jsonb_agg(to_jsonb(left(e#>>'{}',32))),'[]')from(select e from jsonb_array_elements(x->'foodIntakes')e where jsonb_typeof(e)='string'limit 10)q)end,
    'foodEntries',case when(p_plan->'daily_kinds')?'food'and jsonb_typeof(x->'foodIntakes')='array'then jsonb_array_length(x->'foodIntakes')end,
    'waterCount',case when(p_plan->'daily_kinds')?'water'then x->'waterCount'end,
    'waterTimes',case when(p_plan->'daily_kinds')?'water'and jsonb_typeof(x->'waterIntakes')='array'then(select coalesce(jsonb_agg(to_jsonb(left(e#>>'{}',32))),'[]')from(select e from jsonb_array_elements(x->'waterIntakes')e where jsonb_typeof(e)='string'limit 10)q)end,
    'waterEntries',case when(p_plan->'daily_kinds')?'water'and jsonb_typeof(x->'waterIntakes')='array'then jsonb_array_length(x->'waterIntakes')end,
    'medicineCount',case when(p_plan->'daily_kinds')?'medicine'then x->'medicineCount'end,
    'medicineIntakes',case when(p_plan->'daily_kinds')?'medicine'and jsonb_typeof(x->'medicineIntakes')='array'then(select coalesce(jsonb_agg(jsonb_build_object('name',e->'name','medicineId',e->'medicineId','time',e->'time')),'[]')from(select e from jsonb_array_elements(x->'medicineIntakes')e limit 20)q)end,
    'medicineEntries',case when(p_plan->'daily_kinds')?'medicine'and jsonb_typeof(x->'medicineIntakes')='array'then jsonb_array_length(x->'medicineIntakes')end,
    'weightKg',case when(p_plan->'daily_kinds')?'weight'then coalesce(x->'weightKg',x->'weight')end,
    'weightHistory',case when(p_plan->'daily_kinds')?'weight'and jsonb_typeof(x->'weightHistory')='array'then x->'weightHistory'end,
    'exerciseKm',case when(p_plan->'daily_kinds')?'activity'then x->'exerciseKm'end,
    'exerciseSessions',case when(p_plan->'daily_kinds')?'activity'and jsonb_typeof(x->'exerciseSessions')='array'then
      (select coalesce(jsonb_agg(jsonb_build_object('id',e->'id','startedAt',e->'startedAt','durationSeconds',e->'durationSeconds','distanceKm',e->'distanceKm')),'[]')from jsonb_array_elements(x->'exerciseSessions')e)end
   ))order by x->>'date'),'[]')into days
   from(select distinct on(x->>'date')x from jsonb_array_elements(raw)with ordinality e(x,n)
    where x->>'date'~'^\d{4}-\d{2}-\d{2}$'and x->>'date'between(period.lo-1)::text and(period.hi+1)::text order by x->>'date',n)q;
   if octet_length(days::text)>100000 then days:='[]';ctx:=ctx||'{"daily_too_large":true}';end if;
   ctx:=ctx||jsonb_build_object('daily_raw',days,'daily_kinds',p_plan->'daily_kinds','intake_time_detail_limit',10,'medicine_intake_detail_limit',20,'daily_source','owned app_data furgo-demo-pet-records;first record per stored calendar day','food_quantity_unit','counts of logged intakes;grams and ml are not recorded');
  end if;
  if 'health'=any(topics)then
   select jsonb_build_object('total_records',count(*),'records',coalesce((select jsonb_agg(to_jsonb(h)order by h.completed_on desc nulls last,h.id)from(select id,care_type,care_name,product_name,completed_on,next_due_on,clinic,notes from public.pet_health_records where pet_id=r.selected_pet_id and(completed_on between period.lo and period.hi or next_due_on between period.lo and period.hi)order by completed_on desc nulls last,id limit 30)h),'[]'),'detail_limit',30)into records from public.pet_health_records where pet_id=r.selected_pet_id and(completed_on between period.lo and period.hi or next_due_on between period.lo and period.hi);
   ctx:=ctx||jsonb_build_object('health',records);
  end if;
  if 'reminders'=any(topics)then
   select jsonb_build_object('total_records',count(*),'records',coalesce((select jsonb_agg(to_jsonb(h)order by h.next_due_at)from(select kind,source_id,next_due_at,end_on,cadence_seconds,(select left(c->>'title',100)from jsonb_array_elements(case when jsonb_typeof(reminder_doc->'customReminders')='array'then reminder_doc->'customReminders'else '[]'::jsonb end)c where c->>'id'=source_id limit 1)title from public.pet_care_reminder_schedule where user_id=p_user and pet_id=r.selected_pet_id and(next_due_at at time zone p_zone)::date between period.lo and period.hi order by next_due_at limit 30)h),'[]'),'detail_limit',30)into records from public.pet_care_reminder_schedule where user_id=p_user and pet_id=r.selected_pet_id and(next_due_at at time zone p_zone)::date between period.lo and period.hi;
   ctx:=ctx||jsonb_build_object('reminders',records);
  end if;
  if 'bookings'=any(topics)then
   with bookings as(select 'hotel'::text service,id::text id,check_in booking_day,check_out end_day,status,outlet,details from public.pet_hotel_bookings where user_id=p_user
    union all select 'daycare',id::text,visit_date,visit_date,status,outlet,details from public.pet_daycare_bookings where user_id=p_user
    union all select 'grooming',id::text,appointment_date,appointment_date,status,outlet,details from public.grooming_bookings where user_id=p_user),owned as(
    select service,id,booking_day,end_day,status,outlet from bookings where booking_day<=period.hi and end_day>=period.lo and(details->>'petId'=r.selected_pet_id::text or exists(select from jsonb_array_elements(case when jsonb_typeof(details->'pets')='array'then details->'pets'else '[]'end)p where p->>'id'=r.selected_pet_id::text)or(jsonb_typeof(details->'petIds')='array'and details->'petIds'?r.selected_pet_id::text))
   )select jsonb_build_object('total_records',(select count(*)from owned),'records',coalesce((select jsonb_agg(to_jsonb(q)order by booking_day,id)from(select *from owned order by booking_day,id limit 30)q),'[]'),'detail_limit',30)into records;
   ctx:=ctx||jsonb_build_object('bookings',records);
  end if;
  contexts:=contexts||jsonb_build_array(jsonb_build_object('period',period.label,'from',period.lo,'to',period.hi,'records',ctx));
 end loop;
 if p_service='pet_assistant'then select jsonb_build_object('revision',revision,'preferences',document)into pref from furgo_ai.pet_personalization where pet_id=r.selected_pet_id and user_id=p_user and status='active'and confirmed_at is not null;end if;
 return(base-'context')||jsonb_build_object('context',jsonb_build_object('timezone',p_zone,'request_day',(r.created_at at time zone p_zone)::date,'periods',contexts),'personalization',pref);
end$$;
create function public.furgo_ai_find_places(p_service text,p_category text,p_area text default null,p_lat double precision default null,p_lng double precision default null,p_id uuid default null)returns jsonb
language plpgsql stable security definer set search_path=''as $$
declare u uuid:=furgo_ai.customer_owner(p_service);result jsonb;begin
 if furgo_ai.consent_allowed(u,p_service)is not true or furgo_ai.allowed(u,p_service)is not true then raise exception 'Current service consent required'using errcode='42501';end if;
 if p_category is null or p_category not in('clinic','cafe','park','event')or char_length(coalesce(p_area,''))>80 or(p_lat is null)<>(p_lng is null)or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Invalid listing query';end if;
 if p_id is null and p_lat is null and nullif(btrim(p_area),'')is null then return'{"needs_area":true,"listings":[]}';end if;
 with listings as(select id,name,category,city,state,opening_hours,
 case when p_lat is not null and latitude is not null and longitude is not null and(coordinates_expires_at is null or coordinates_expires_at>now())then round((6371*2*asin(sqrt(least(1::double precision,power(sin(radians(latitude-p_lat)/2),2)+cos(radians(p_lat))*cos(radians(latitude))*power(sin(radians(longitude-p_lng)/2),2)))))::numeric,2)end distance_km
 from public.local_finder_places where status='approved'and not is_hidden and category=p_category and(p_id is null or id=p_id)and(p_id is not null or p_area is null or strpos(lower(coalesce(city,'')||' '||coalesce(state,'')||' '||coalesce(address,'')),lower(p_area))>0)),picked as(select *from listings where p_id is not null or p_lat is null or distance_km<=50 order by distance_km nulls last,name,id limit 5)
 select jsonb_build_object('needs_area',false,'listings',coalesce(jsonb_agg(to_jsonb(p)order by distance_km nulls last,name,id),'[]'),'source','current approved Furgo Local Finder records;no invented businesses,hours or prices')into result from picked p;return result;
end$$;
revoke all on function furgo_ai.personalization_document(jsonb)from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_pet_preferences(uuid),public.furgo_ai_set_pet_preferences(uuid,bigint,text,jsonb,boolean),public.furgo_ai_find_places(text,text,text,double precision,double precision,uuid)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_pet_preferences(uuid),public.furgo_ai_set_pet_preferences(uuid,bigint,text,jsonb,boolean),public.furgo_ai_find_places(text,text,text,double precision,double precision,uuid)to authenticated;
revoke all on function public.furgo_ai_instruction_context(uuid,text,uuid,text,text,jsonb)from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_instruction_context(uuid,text,uuid,text,text,jsonb)to service_role;
create function public.furgo_ai_service_options(p_service text,p_kinds text[])returns jsonb language plpgsql stable security definer set search_path=''as $$
declare u uuid:=furgo_ai.customer_owner(p_service);kind text;d jsonb;result jsonb:='[]';items jsonb;begin
 if furgo_ai.consent_allowed(u,p_service)is not true or furgo_ai.allowed(u,p_service)is not true then raise exception 'Current service consent required'using errcode='42501';end if;
 if p_kinds is null or cardinality(p_kinds)>3 or not(p_kinds<@array['grooming','hotel','daycare']::text[])then raise exception 'Invalid service query';end if;
 for kind in select distinct unnest(p_kinds)loop
 select payload into d from public.app_data where scope='shared'and storage_key='furgo-demo-'||kind||'-settings';
 select coalesce(jsonb_agg(jsonb_build_object('id',x->'id','name',x->'name','description',left(x->>'description',300))),'[]')into items from(select x from jsonb_array_elements(case when jsonb_typeof(d->case when kind='hotel'then 'rooms'else 'packages'end)='array'then d->case when kind='hotel'then 'rooms'else 'packages'end else '[]'::jsonb end)x where x->'active'='true'::jsonb limit 5)q;
 result:=result||jsonb_build_array(jsonb_build_object('service',kind,'configured',d is not null,'outlets',case when jsonb_typeof(d->'outlets')='array'then(select coalesce(jsonb_agg(x),'[]')from(select x from jsonb_array_elements(d->'outlets')x limit 5)q)else '[]'::jsonb end,'options',items,'availability','Check the normal booking page;these configured options are not a reservation or availability guarantee.','pricing','Not supplied;never invent a price.'));
 end loop;
 return result;
end$$;
revoke all on function public.furgo_ai_service_options(text,text[])from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_service_options(text,text[])to authenticated;
do $$begin if(select snapshot from wp11_preservation)is distinct from jsonb_build_object('wallets',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.energy_wallets t),'coins',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by user_id)::text,'[]'))from public.furgo_coin_wallets t),'ledger',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.financial_ledger t),'executions',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.executions t),'entries',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by request_id)::text,'[]'))from furgo_ai.execution_entries t),'requests',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.requests t),'services',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.services t),'config',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.config_versions t),'prices',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_models t),'parameters',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.pricing_parameters t),'consents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.consent_events t),'consent_documents',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text,'[]'))from furgo_ai.consent_documents t),'required_consent',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by service_id)::text,'[]'))from furgo_ai.consent_required t),'round',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.acceptance_round t),'certificates',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by model)::text,'[]'))from furgo_ai.acceptance_certificates t),'production',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]'))from furgo_ai.text_admission_control t),'capacity',(select md5(coalesce(jsonb_agg(to_jsonb(t) order by singleton)::text,'[]'))from furgo_ai.image_capacity t),'jobs',(select md5(coalesce(jsonb_agg(jsonb_build_object('name',t.name,'enabled',t.enabled,'frequency',t.frequency) order by name)::text,'[]'))from furgo_ai.automation_jobs t)) then raise exception 'WP11 changed protected existing records/configuration;ROLLBACK';end if;end$$;

notify pgrst,'reload schema';
do $wp11_contracts$declare ok boolean;begin
with expected(signature,fingerprint,client_role)as(values
('furgo_ai.personalization_document(jsonb)','fbb88f5093286b9c933a3ff3467a7e7b',null::text),
('public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid)','7d5bb3f34910f86397fa3274daa4a6c2','service_role'::text),
('public.furgo_ai_find_places(text,text,text,double precision,double precision,uuid)','f3c999f48bb1556fe02127dd5af7f3b4','authenticated'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text)','2c29cac45d84384e291b7c60838a0b93','service_role'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text,text,jsonb)','8588546ab1f447503756ffe26bc67fdb','service_role'::text),
('public.furgo_ai_pet_preferences(uuid)','7bb88569926a9cd8c7a0bff05eca0553','authenticated'::text),
('public.furgo_ai_select_history(uuid,uuid,text[],date)','ef3c053db11bc6a61b63fcb14e83ea3c','service_role'::text),
('public.furgo_ai_service_options(text,text[])','dd1b1703278e473da2cb0d3b9c781b72','authenticated'::text),
('public.furgo_ai_set_pet_preferences(uuid,bigint,text,jsonb,boolean)','4db8b54830153d5cb490c9da6bb9f668','authenticated'::text)
),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,not has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')and has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='authenticated',false)and has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='service_role',false)roles_match from expected)
select count(*)=9 and bool_and(actual_md5=fingerprint and roles_match)into ok from contracts;if ok is not true then raise exception 'WP11 contract or role boundary mismatch;ROLLBACK';end if;end$wp11_contracts$;
with expected(signature,fingerprint,client_role)as(values
('furgo_ai.personalization_document(jsonb)','fbb88f5093286b9c933a3ff3467a7e7b',null::text),
('public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid)','7d5bb3f34910f86397fa3274daa4a6c2','service_role'::text),
('public.furgo_ai_find_places(text,text,text,double precision,double precision,uuid)','f3c999f48bb1556fe02127dd5af7f3b4','authenticated'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text)','2c29cac45d84384e291b7c60838a0b93','service_role'::text),
('public.furgo_ai_instruction_context(uuid,text,uuid,text,text,jsonb)','8588546ab1f447503756ffe26bc67fdb','service_role'::text),
('public.furgo_ai_pet_preferences(uuid)','7bb88569926a9cd8c7a0bff05eca0553','authenticated'::text),
('public.furgo_ai_select_history(uuid,uuid,text[],date)','ef3c053db11bc6a61b63fcb14e83ea3c','service_role'::text),
('public.furgo_ai_service_options(text,text[])','dd1b1703278e473da2cb0d3b9c781b72','authenticated'::text),
('public.furgo_ai_set_pet_preferences(uuid,bigint,text,jsonb,boolean)','4db8b54830153d5cb490c9da6bb9f668','authenticated'::text)
),contracts as(select signature,fingerprint,md5(pg_get_functiondef(to_regprocedure(signature)))actual_md5,not has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')and has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='authenticated',false)and has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')=coalesce(client_role='service_role',false)roles_match from expected)
select jsonb_build_object('installed',true,
 'all_contracts_match',(select count(*)=9 and bool_and(actual_md5=fingerprint)from contracts),
 'role_boundaries_match',(select bool_and(roles_match)from contracts),
 'contracts',(select jsonb_agg(to_jsonb(c)order by signature)from contracts c),
 'private_preferences_rls',(select relrowsecurity from pg_class where oid='furgo_ai.pet_personalization'::regclass),
 'direct_client_table_access_denied',not has_table_privilege('authenticated','furgo_ai.pet_personalization','SELECT,INSERT,UPDATE,DELETE')and not has_table_privilege('anon','furgo_ai.pet_personalization','SELECT,INSERT,UPDATE,DELETE'),
 'pet_deletion_cascade',(select count(*)=1 from pg_constraint where conrelid='furgo_ai.pet_personalization'::regclass and confrelid='public.pet_profiles'::regclass and confdeltype='c'),
 'preference_rows',(select count(*)from furgo_ai.pet_personalization),
 'wp10_context_preserved',md5(pg_get_functiondef('public.furgo_ai_instruction_context(uuid,text,uuid,text)'::regprocedure))='2c29cac45d84384e291b7c60838a0b93',
 'instruction_version_binding_preserved',md5(pg_get_functiondef('furgo_ai.bind_instruction_versions()'::regprocedure))='830f553f2229ae2df8cd8e8feba1b3d9',
 'financial_consent_activation_snapshots_preserved',true,
 'production_enabled',(select production_enabled from furgo_ai.text_admission_control),
 'service_rollouts',(select jsonb_agg(jsonb_build_object('service',s.service_id,'rollout',c.rollout,'configuration_version',s.active_version)order by s.service_id)from furgo_ai.services s join furgo_ai.config_versions c on(c.service_id,c.version)=(s.service_id,s.active_version)),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a),
 'images_disabled',(select limit_bytes=0 from furgo_ai.image_capacity)and not furgo_ai.image_accounting_eligible('gpt-6-luna')and not furgo_ai.image_accounting_eligible('gpt-6.1-terra'),
 'execution_secret','Not read or changed;existing production control preserved',
 'installation_inert',not exists(select from furgo_ai.pet_personalization)
)as wp11_installation;
commit;
