-- MANUAL, DESTRUCTIVE. Execute only after exporting 01 inventory, reviewing
-- exact IDs, confirming these are test vaccinations, and backing up rows.
-- Replace the empty allowlist with approved UUIDs. Empty list fails closed.
begin;
create temporary table approved_test_vaccinations(id uuid primary key) on commit drop;
create temporary table approved_test_pets(id uuid primary key, user_id uuid not null) on commit drop;
-- Example ONLY: insert into approved_test_vaccinations values ('reviewed-record-uuid');
-- Example ONLY: insert into approved_test_pets values ('reviewed-pet-uuid', 'reviewed-owner-uuid');
do $$ begin
  if not exists (select 1 from approved_test_vaccinations)
     or not exists (select 1 from approved_test_pets) then
    raise exception 'Both record and pet allowlists are required; cleanup aborted';
  end if;
  if exists (
    select 1 from approved_test_pets a
    left join public.pet_profiles p on p.id = a.id and p.user_id = a.user_id
    where p.id is null
  ) then raise exception 'Pet and owner allowlist does not match current profiles'; end if;
  if exists (
    select 1 from approved_test_vaccinations a
    left join public.pet_health_records h on h.id = a.id
    where h.id is null or h.care_type <> 'vaccination'
      or not exists (select 1 from approved_test_pets p where p.id = h.pet_id)
  ) then raise exception 'Allowlist has missing or non-vaccination IDs'; end if;
  -- Clearing legacy profile fields fires the 0164 sync trigger, which deletes
  -- mirror rows. Require every such row to be explicitly reviewed and allowed.
  if exists (
    select 1 from public.pet_health_records h
    join approved_test_pets p on p.id = h.pet_id
    where h.legacy_key is not null
      and not exists (select 1 from approved_test_vaccinations a where a.id = h.id)
  ) then raise exception 'All legacy mirror IDs must be explicitly allowlisted'; end if;
end $$;
-- Review the returned rows and compare with the export BEFORE committing.
select h.*, p.user_id as approved_owner_id from public.pet_health_records h
join approved_test_vaccinations a on a.id = h.id
join approved_test_pets p on p.id = h.pet_id order by h.pet_id, h.id;
select p.id, p.user_id, p.vaccination_valid_until, p.vaccination_cards
from public.pet_profiles p join approved_test_pets a on a.id = p.id and a.user_id = p.user_id;
select d.owner_id, d.record_id, d.payload
from public.app_data d join approved_test_pets p on p.user_id = d.owner_id
where d.storage_key = 'furgo-demo-pet-reminders' and d.scope = 'customer'
  and d.payload ? p.id::text
  and ((d.payload -> p.id::text) ? 'vaccinationDate'
    or (d.payload #> array[p.id::text, 'showInAssistant']) ? 'vaccination');
-- Run only after owner approval. The active rollback below previews the effects.
update public.pet_profiles p
set vaccination_valid_until = null, vaccination_cards = '[]'::jsonb
from approved_test_pets a where p.id = a.id and p.user_id = a.user_id;
delete from public.pet_health_records h using approved_test_vaccinations a
where h.id = a.id and h.care_type = 'vaccination';
-- Remove the retired reminder key only within the reviewed pet IDs.
do $$ declare pet record; begin
  for pet in select id, user_id from approved_test_pets loop
    update public.app_data d
    set payload = (d.payload #- array[pet.id::text, 'vaccinationDate'])
                  #- array[pet.id::text, 'showInAssistant', 'vaccination']
    where d.storage_key = 'furgo-demo-pet-reminders'
      and d.scope = 'customer'
      and d.owner_id = pet.user_id
      and jsonb_typeof(d.payload) = 'object'
      and d.payload ? pet.id::text
      and ((d.payload -> pet.id::text) ? 'vaccinationDate'
        or (d.payload #> array[pet.id::text, 'showInAssistant']) ? 'vaccination');
  end loop;
end $$;
select count(*) as remaining_selected_legacy_values
from public.pet_profiles p join approved_test_pets a on a.id = p.id
where p.vaccination_valid_until is not null or p.vaccination_cards <> '[]'::jsonb;
-- Replace ROLLBACK with COMMIT only after reviewing the transaction results.
rollback;
