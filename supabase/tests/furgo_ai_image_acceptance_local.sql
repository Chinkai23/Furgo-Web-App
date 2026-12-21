-- Synthetic WP05 SQL integration checks. Run only in the disposable isolated local DB.
\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$
begin if b is not true then raise exception 'Failed: %',l; end if; end $$;
create function pg_temp.err(code text,q text) returns void language plpgsql as $$
begin begin execute q; exception when others then if sqlstate=code then return; end if; raise; end;
raise exception 'Expected %',code; end $$;
create function pg_temp.actor(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',u::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); end $$;
create function pg_temp.modes() returns jsonb language sql as $$
select '[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb $$;

insert into auth.users(id,email,email_confirmed_at) values
 ('99000000-0000-4000-8000-000000000001','wp05-a@example.test',now()),
 ('99000000-0000-4000-8000-000000000002','wp05-b@example.test',now()),
 ('99000000-0000-4000-8000-000000000003','wp05-director@example.test',now());
insert into furgo_registration.legacy_accounts(user_id)
 values ('99000000-0000-4000-8000-000000000001'),('99000000-0000-4000-8000-000000000002'),('99000000-0000-4000-8000-000000000003');
insert into public.portal_access(user_id,level) values ('99000000-0000-4000-8000-000000000003','director');
insert into public.user_roles(user_id,role) values ('99000000-0000-4000-8000-000000000003','admin');
insert into public.pet_profiles(id,user_id,name,species,weight_kg,birth_date,birth_date_type,neutered) values
 ('99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000001','Synthetic Dog A','Dog',10,'2020-01-01','birthday',true),
 ('99000000-0000-4000-8000-000000000012','99000000-0000-4000-8000-000000000001','Synthetic Dog B','Dog',8,'2020-02-02','birthday',false),
 ('99000000-0000-4000-8000-000000000013','99000000-0000-4000-8000-000000000002','Synthetic Cat C','Cat',4,'2021-03-03','birthday',true);
insert into furgo_ai.energy_wallets(user_id,service_id,balance) values
 ('99000000-0000-4000-8000-000000000001','nutritionist',100),
 ('99000000-0000-4000-8000-000000000001','pet_assistant',70),
 ('99000000-0000-4000-8000-000000000002','nutritionist',55);
select set_config('wp05.nutrition_consent_version',coalesce((select version from furgo_ai.consent_required where service_id='nutritionist'),''),true);
select set_config('wp05.assistant_consent_version',coalesce((select version from furgo_ai.consent_required where service_id='pet_assistant'),''),true);
select set_config('wp05.nutrition_config_version',(select active_version::text from furgo_ai.services where service_id='nutritionist'),true);
select set_config('wp05.assistant_config_version',(select active_version::text from furgo_ai.services where service_id='pet_assistant'),true);

set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000003');
select public.furgo_ai_publish_consent('nutritionist','wp05-local-v1','Synthetic local test',
 nullif(current_setting('wp05.nutrition_consent_version'),''));
select public.furgo_ai_publish_consent('pet_assistant','wp05-local-v1','Synthetic local test',
 nullif(current_setting('wp05.assistant_consent_version'),''));
select public.furgo_ai_configure('nutritionist',current_setting('wp05.nutrition_config_version')::bigint,'all',pg_temp.modes());
select public.furgo_ai_configure('pet_assistant',current_setting('wp05.assistant_config_version')::bigint,'all',pg_temp.modes());
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('nutritionist','wp05-local-v1',true,true);
select public.furgo_ai_set_consent('pet_assistant','wp05-local-v1',true,true);
select pg_temp.actor('99000000-0000-4000-8000-000000000002');
select public.furgo_ai_set_consent('nutritionist','wp05-local-v1',true,true);
reset role;

-- Run with psql -v scenario=1 (through 7), each in its own connection.
select :'scenario' = '1' as s1, :'scenario' = '2' as s2, :'scenario' = '3' as s3,
       :'scenario' = '4' as s4, :'scenario' = '5' as s5, :'scenario' = '6' as s6,
       :'scenario' = '7' as s7 \gset
update furgo_ai.image_capacity set limit_bytes=10000;
set local role service_role;
select set_config('img.receipt',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000041','instant',repeat('a',64))::text,true);
select set_config('img.foreign',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000002','nutritionist','99000000-0000-4000-8000-000000000013','99000000-0000-4000-8000-000000000042','instant',repeat('b',64))::text,true);
select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid, x::uuid, 100) from unnest(array['99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000052','99000000-0000-4000-8000-000000000053']) x;
select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000002',(current_setting('img.foreign')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000054',100);
reset role;
select set_config('img.path_'||right(attachment_id::text,2),object_path,true) from furgo_ai.image_upload_attempts where attachment_id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000052','99000000-0000-4000-8000-000000000053','99000000-0000-4000-8000-000000000054');
set local role service_role;
select public.furgo_ai_image_upload_outcome(('99000000-0000-4000-8000-0000000000'||n)::uuid,current_setting('img.path_'||n),'settled') from unnest(array['51','52','53','54']) n;
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001',('99000000-0000-4000-8000-0000000000'||n)::uuid,'finalize') from unnest(array['51','52','53']) n;
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000054','finalize');
reset role;
-- Whole-table snapshots include all wallet and legacy reservations, execution reservations,
-- financial ledger, execution records, attachment rows, bindings, and capacity.
create function pg_temp.snapshot() returns jsonb language sql as $$
 select jsonb_build_object(
 'wallets',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.energy_wallets t),
 'legacy_accounts',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from public.pet_assistant_energy_accounts t),
 'legacy_reservations',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from public.pet_assistant_energy_reservations t),
 'reset_reservations',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.legacy_reset_reservations t),
 'ledger',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.financial_ledger t),
 'executions',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.executions t),
 'execution_entries',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.execution_entries t),
 'requests',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.requests t),
 'attachments',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.image_attachments t),
 'capacity',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.image_capacity t),
 'upload_attempts',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.image_upload_attempts t),
 'cleanup_queue',(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.image_cleanup_queue t)) $$;
\if :s1
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000052'::uuid,'99000000-0000-4000-8000-000000000053'::uuid]),'three ready images bind');
reset role;
select pg_temp.ok((select image_binding=array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000052'::uuid,'99000000-0000-4000-8000-000000000053'::uuid] from furgo_ai.requests where id=(current_setting('img.receipt')::jsonb->>'id')::uuid),'exact binding persisted');
\echo PASS scenario 1
\endif
\if :s2
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'initial binding');
reset role;
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('23505',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid])$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
\echo PASS scenario 2
\endif
\if :s3
set local role service_role;
reset role;
select pg_temp.ok((select count(*)=2 from furgo_ai.image_attachments where id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000054') and state='ready' and expires_at>clock_timestamp()),'both mixed-batch attachments ready and unexpired');
select pg_temp.ok((select user_id='99000000-0000-4000-8000-000000000002' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000054'),'foreign attachment owner');
set local role service_role;
reset role;
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000054'::uuid])$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
select pg_temp.ok((select image_binding is null from furgo_ai.requests where id=(current_setting('img.receipt')::jsonb->>'id')::uuid),'mixed batch did not partially bind');
\echo PASS scenario 3
\endif
\if :s4
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'initial binding');
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid),'provider before invalidation');
reset role;
update furgo_ai.image_attachments set expires_at=clock_timestamp()-interval '1 second' where id='99000000-0000-4000-8000-000000000051'::uuid;
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid)$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
\echo PASS scenario 4
\endif
\if :s5
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'initial binding');
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid),'provider before invalidation');
reset role;
set local role service_role;
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051'::uuid,'delete');
reset role;
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid)$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
\echo PASS scenario 5
\endif
\if :s6
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'initial binding');
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid),'provider before invalidation');
reset role;
update furgo_ai.conversations set generation=generation+1 where id=(select conversation_id from furgo_ai.requests where id=(current_setting('img.receipt')::jsonb->>'id')::uuid);
select pg_temp.ok((select c.generation<>r.conversation_generation from furgo_ai.conversations c join furgo_ai.requests r on r.conversation_id=c.id where r.id=(current_setting('img.receipt')::jsonb->>'id')::uuid),'stale generation fixture');
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'::uuid)$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
\echo PASS scenario 6
\endif
\if :s7
set local role service_role;
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'initial binding');
reset role;
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role service_role;
select pg_temp.err('23505',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000054'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052'::uuid)$q$);
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denial preserves financial, execution, attachment, binding and capacity state');
\echo PASS scenario 7
\endif
rollback;
