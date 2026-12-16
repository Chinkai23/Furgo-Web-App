-- WP04 additive context mapping update. Existing function permissions retained.
begin;
create or replace function public.furgo_ai_pet_context(p_user uuid,p_service text,p_pet uuid,p_topics text[],
 p_from date default null,p_to date default null,p_request uuid default null,p_terms text[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; today date:=furgo_ai.local_day(now()); r furgo_ai.requests%rowtype; g bigint;
begin
 if p_user is null or furgo_ai.allowed(p_user,p_service) is not true
   or furgo_ai.consent_allowed(p_user,p_service) is not true then
   raise exception 'Consent required' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,p_service,false);
 if furgo_ai.consent_allowed(p_user,p_service) is not true then
   raise exception 'Consent required' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user and service_id=p_service;
 if not found or r.selected_pet_id is distinct from p_pet then
   raise exception 'Request context mismatch' using errcode='42501'; end if;
 select generation into g from furgo_ai.conversations where id=r.conversation_id for share;
 if g is distinct from r.conversation_generation or furgo_ai.owned_conversation(p_user,r.conversation_id) is not true
 then raise exception 'Context expired' using errcode='42501'; end if;
 if p_pet is null then
   if p_service='nutritionist' then return jsonb_build_object('clarification_required',true); end if;
   raise exception 'Pet required' using errcode='42501';
 end if;
 if furgo_ai.pet_owned(p_user,p_pet) is not true then raise exception 'Pet unavailable' using errcode='42501'; end if;
 if (p_from is null) <> (p_to is null) or (p_from is not null and (p_to<p_from or p_to-p_from>366)) then
   raise exception 'Invalid date range' using errcode='22023'; end if;
 if p_topics is null or not p_topics <@ array['profile','care_notes','health','daily','medicine','reminders','bookings','knowledge']::text[]
 then raise exception 'Invalid context topics' using errcode='22023'; end if;
 result:=jsonb_build_object('pet_id',p_pet,'untrusted_data',true);
 if 'profile'=any(p_topics) or 'care_notes'=any(p_topics) then
   result:=result||coalesce((select jsonb_build_object('profile',
     (case when 'profile'=any(p_topics) then jsonb_build_object('breed',breed,'sex',sex,'birth_date',birth_date,
       'weight_kg',weight_kg,'neutered',neutered) else '{}'::jsonb end) ||
     (case when 'care_notes'=any(p_topics) then jsonb_build_object('remarks',remarks) else '{}'::jsonb end))
     from public.pet_profiles where id=p_pet and user_id=p_user),'{}'::jsonb);
 end if;
 if 'health'=any(p_topics) then
   result:=result||jsonb_build_object('health',coalesce((select jsonb_agg(to_jsonb(h) order by h.completed_on desc nulls last,h.id)
     from (select id,care_type,care_name,product_name,completed_on,next_due_on,notes from public.pet_health_records
       where pet_id=p_pet and (p_from is null or completed_on between p_from and p_to or next_due_on between p_from and p_to)
       order by completed_on desc nulls last,id limit 30) h),'[]'::jsonb));
 end if;
 -- Daily care and medicines are legacy per-pet JSON collections. Project only known fields.
 if 'daily'=any(p_topics) then
   result:=result||jsonb_build_object('daily',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
     'date',x->'date','weightKg',x->'weightKg','foodCount',x->'foodCount','waterCount',x->'waterCount','medicineCount',x->'medicineCount','exerciseKm',x->'exerciseKm')))
     from public.app_data d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.payload->p_pet::text)='array'
       then d.payload->p_pet::text else '[]'::jsonb end) x
     where d.scope='customer' and d.owner_id=p_user and d.storage_key='furgo-demo-pet-records'
       and x->>'date' between coalesce(p_from,today-6)::text and coalesce(p_to,today)::text),'[]'::jsonb));
 end if;
 if 'medicine'=any(p_topics) then
   result:=result||jsonb_build_object('care_schedule',coalesce((select jsonb_agg(distinct jsonb_strip_nulls(jsonb_build_object(
     'name',x->'name','startDate',x->'startDate','endDate',x->'endDate','frequency',x->'frequency','dosage',x->'dosage')))
     from public.app_data d cross join lateral jsonb_array_elements(case
       when 'medicine'=any(p_topics) then
       (case when jsonb_typeof(d.payload->p_pet::text->'medicines')='array'
         then d.payload->p_pet::text->'medicines' else '[]'::jsonb end) ||
       (case when jsonb_typeof(d.payload->p_pet::text->'medicine')='object'
         then jsonb_build_array(d.payload->p_pet::text->'medicine') else '[]'::jsonb end)
       else '[]'::jsonb end) x
     where d.scope='customer' and d.owner_id=p_user and d.storage_key='furgo-demo-pet-reminders'
       and coalesce(x->>'startDate','0000')<=coalesce(p_to,today+7)::text
       and coalesce(x->>'endDate','9999')>=coalesce(p_from,today)::text),'[]'::jsonb));
 end if;
 if 'reminders'=any(p_topics) then
   result:=result||jsonb_build_object('reminders',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'due_at',next_due_at)
     order by next_due_at) from public.pet_care_reminder_schedule where user_id=p_user and pet_id=p_pet
     and next_due_at is not null and furgo_ai.local_day(next_due_at) between coalesce(p_from,today) and coalesce(p_to,today+7)
   ),'[]'::jsonb));
 end if;
 if 'bookings'=any(p_topics) then
   result:=result||jsonb_build_object('bookings',coalesce((select jsonb_agg(jsonb_build_object('service',kind,'date',booking_day,'status',status))
   from (select 'hotel' kind,check_in as booking_day,status,details from public.pet_hotel_bookings where user_id=p_user
     union all select 'daycare',visit_date,status,details from public.pet_daycare_bookings where user_id=p_user
     union all select 'grooming',appointment_date,status,details from public.grooming_bookings where user_id=p_user) b
   where booking_day between coalesce(p_from,today) and coalesce(p_to,today+30)
     and lower(status) not in ('cancelled','completed','rejected')
     and (details->>'petId'=p_pet::text or exists (
       select from jsonb_array_elements(case when jsonb_typeof(details->'pets')='array'
         then details->'pets' else '[]'::jsonb end) pet where pet->>'id'=p_pet::text) or
       (jsonb_typeof(details->'petIds')='array' and (details->'petIds') ? p_pet::text))
   ),'[]'::jsonb));
 end if;
 if 'knowledge'=any(p_topics) and p_topics is not null then
   if p_terms is not null and cardinality(p_terms)>10 then raise exception 'Too many terms' using errcode='22023'; end if;
   result:=result||jsonb_build_object('knowledge',coalesce((select jsonb_agg(to_jsonb(h) order by h.id)
     from (select id,topic,answer from public.help_faqs f where exists(
       select from unnest(p_terms) t where char_length(t) between 3 and 80
         and strpos(lower(f.topic),lower(t))>0) order by id limit 5) h),'[]'::jsonb));
 end if;
 return result;
end;
$$;

commit;
