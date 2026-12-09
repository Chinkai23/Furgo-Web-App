-- Run manually after approved DB and separate Storage cleanup.
select count(*) as remaining_legacy_profile_values
from public.pet_profiles
where vaccination_valid_until is not null or vaccination_cards <> '[]'::jsonb;
select count(*) as remaining_legacy_mirror_rows
from public.pet_health_records where legacy_key is not null;
select care_type, count(*) from public.pet_health_records group by care_type order by care_type;
select h.id, h.pet_id, h.completed_on, h.next_due_on
from public.pet_health_records h
where h.legacy_key is null and (h.completed_on is null
  or h.completed_on < date '1900-01-01'
  or h.next_due_on < h.completed_on);
select h.id, file.value->>'path' as missing_path
from public.pet_health_records h
cross join lateral jsonb_array_elements(h.attachments) file(value)
where file.value ? 'path' and not exists (
  select 1 from storage.objects o where o.bucket_id = 'pet-records' and o.name = file.value->>'path'
);
select tgname, tgenabled from pg_trigger
where tgrelid = 'public.pet_profiles'::regclass and tgname = 'sync_legacy_vaccination_health_records';
