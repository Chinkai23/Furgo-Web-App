-- Read-only checks for manual execution after migration 0164.
select to_regclass('public.pet_health_records') as health_records_table;
select tgname, tgenabled from pg_trigger
where tgrelid = 'public.pet_profiles'::regclass and tgname = 'sync_legacy_vaccination_health_records';
select policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename = 'pet_health_records'
order by policyname;
select care_type, count(*) as records, count(*) filter (where completed_on is null) as without_completion_date
from public.pet_health_records group by care_type order by care_type;
select count(*) as legacy_vaccination_dates_missing
from public.pet_profiles p
where p.vaccination_valid_until is not null
  and not exists (select 1 from public.pet_health_records r where r.legacy_key = 'vaccination-date:' || p.id::text);
select count(*) as legacy_vaccination_cards_missing
from public.pet_profiles p
cross join lateral jsonb_array_elements(p.vaccination_cards) with ordinality as card(value, ordinality)
where not exists (select 1 from public.pet_health_records r where r.legacy_key = 'vaccination-card:' || p.id::text || ':' || card.ordinality::text);
