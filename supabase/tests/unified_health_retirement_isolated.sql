\set ON_ERROR_STOP on
do $$begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='pet_profiles'
               and column_name in ('vaccination_valid_until','vaccination_cards'))
     or exists (select 1 from information_schema.columns
                where table_schema='public' and table_name='pet_health_records'
                  and column_name='legacy_key')
     or to_regprocedure('public.sync_legacy_vaccination_health_records()') is not null then
    raise exception 'legacy schema remains after retirement';
  end if;
end$$;
insert into storage.objects(bucket_id,name) values
 ('pet-records','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/post.pdf');
set role authenticated;
set test.user_id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
begin;
insert into public.pet_health_records(pet_id,care_type,completed_on,next_due_on)
values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01','2027-01-01');
insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01',
 '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/post.pdf"}]');
do $$begin
  if not public.customer_health_attachment_can_remove(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/detached.pdf') then
    raise exception 'post-retirement detached Health object denied';
  end if;
  begin
    insert into public.pet_health_records(pet_id,care_type,next_due_on)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2027-01-01');
    raise exception 'post-retirement missing completion accepted';
  exception when sqlstate '22007' then null; end;
  begin
    insert into public.pet_health_records(pet_id,care_type,completed_on,attachments)
    values ('11111111-1111-1111-1111-111111111111','vaccination','2024-01-01',
      '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/post.pdf"}]');
    raise exception 'post-retirement shared attachment accepted';
  exception when sqlstate '23505' then null; end;
end$$;
delete from public.pet_health_records where attachments @> '[{"path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/post.pdf"}]';
delete from storage.objects where name='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/11111111-1111-1111-1111-111111111111/health/post.pdf';
do $$begin if exists (select 1 from storage.objects where name like '%/health/post.pdf') then
  raise exception 'post-retirement detached Storage deletion failed'; end if; end$$;
rollback;
set test.user_id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
do $$begin
  if exists (select 1 from public.pet_health_records
             where pet_id='11111111-1111-1111-1111-111111111111') then
    raise exception 'post-retirement cross-owner Health read allowed';
  end if;
end$$;
reset role;
\echo ISOLATED_HEALTH_RETIREMENT_PASS
