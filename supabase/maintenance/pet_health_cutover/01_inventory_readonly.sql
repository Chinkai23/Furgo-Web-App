-- Run manually in Hosted SQL Editor; export every result before selecting deletion IDs.
-- No data or Storage mutation.
select p.id as pet_id, p.user_id, p.name,
       p.vaccination_valid_until, p.vaccination_cards,
       jsonb_array_length(p.vaccination_cards) as legacy_card_count
from public.pet_profiles p
where p.vaccination_valid_until is not null or p.vaccination_cards <> '[]'::jsonb
order by p.user_id, p.id;

select h.id as health_record_id, h.pet_id, p.user_id, h.care_type,
       h.completed_on, h.next_due_on, h.legacy_key,
       h.attachments,
       (h.completed_on is null or h.completed_on < date '1900-01-01'
        or h.next_due_on < date '1900-01-01') as invalid_or_missing_date
from public.pet_health_records h
join public.pet_profiles p on p.id = h.pet_id
order by p.user_id, h.pet_id, h.created_at;

with referenced as (
  select h.id as health_record_id, h.pet_id, p.user_id,
         file.value->>'path' as path, h.care_type
  from public.pet_health_records h
  join public.pet_profiles p on p.id = h.pet_id
  cross join lateral jsonb_array_elements(h.attachments) file(value)
  union all
  select null::uuid, p.id, p.user_id, card.value->>'path', 'legacy-profile'
  from public.pet_profiles p
  cross join lateral jsonb_array_elements(p.vaccination_cards) card(value)
)
select r.*, o.id is not null as storage_exists,
       (select count(*) from referenced other where other.path = r.path) as reference_count,
       (select count(*) from public.pet_hotel_bookings b where b.details::text like '%' || r.path || '%') as hotel_snapshot_refs,
       (select count(*) from public.pet_daycare_bookings b where b.details::text like '%' || r.path || '%') as daycare_snapshot_refs,
       (select count(*) from public.grooming_bookings b where b.details::text like '%' || r.path || '%') as grooming_snapshot_refs,
       (select count(*) from public.marketplace_orders b where b.details::text like '%' || r.path || '%') as marketplace_snapshot_refs
from referenced r
left join storage.objects o on o.bucket_id = 'pet-records' and o.name = r.path
where r.path is not null and r.path <> ''
order by r.path, r.health_record_id;

select o.name as unreferenced_candidate_path, o.id as storage_object_id
from storage.objects o
where o.bucket_id = 'pet-records'
  and (o.name ~ '/vaccination[^/]*$' or o.name like '%/health/%')
  and not exists (
    select 1 from public.pet_profiles p, lateral jsonb_array_elements(p.vaccination_cards) card(value)
    where card.value->>'path' = o.name
  )
  and not exists (
    select 1 from public.pet_health_records h, lateral jsonb_array_elements(h.attachments) file(value)
    where file.value->>'path' = o.name
  )
  and not exists (select 1 from public.app_data d where d.payload::text like '%' || o.name || '%')
  and not exists (select 1 from public.grooming_bookings b where b.details::text like '%' || o.name || '%')
  and not exists (select 1 from public.pet_hotel_bookings b where b.details::text like '%' || o.name || '%')
  and not exists (select 1 from public.pet_daycare_bookings b where b.details::text like '%' || o.name || '%')
  and not exists (select 1 from public.marketplace_orders b where b.details::text like '%' || o.name || '%');

select owner_id, record_id, payload
from public.app_data
where storage_key = 'furgo-demo-pet-reminders'
  and payload::text like '%vaccinationDate%';
