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
set local role service_role;
select set_config('img.receipt',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000041','instant',repeat('a',64))::text,true);
reset role;
update furgo_ai.image_capacity set limit_bytes=1000;
set local role service_role;
select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051',100);
select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052',100);
select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000053',100);
select pg_temp.err('23514',$q$select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000054',100)$q$);
reset role;
select pg_temp.ok(not has_function_privilege('anon','public.furgo_ai_image_authorize(uuid,uuid,text)','execute') and not has_function_privilege('authenticated','public.furgo_ai_image_authorize(uuid,uuid,text)','execute'),'anonymous and all authenticated staff denied privileged RPC');
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000003','99000000-0000-4000-8000-000000000051','view')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000002',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000054',100)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000051','view')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000051','delete')$q$);
select pg_temp.err('23505',$q$select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051',100)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000051','finalize')$q$);
reset role;
select set_config('img.upload_path',(select object_path from furgo_ai.image_upload_attempts where attachment_id='99000000-0000-4000-8000-000000000051'),true);
set local role service_role;
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000051',current_setting('img.upload_path'),'settled');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','finalize');
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'bind owner');
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'idempotent retry');
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'),'bound provider');
select pg_temp.err('23505',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000099','99000000-0000-4000-8000-000000000051')$q$);
select set_config('img.other',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','pet_assistant','99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000044','instant',repeat('e',64))::text,true);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000099'::uuid])$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000052'::uuid,'99000000-0000-4000-8000-000000000053'::uuid,'99000000-0000-4000-8000-000000000054'::uuid])$q$);
select set_config('img.alternate',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','pet_assistant','99000000-0000-4000-8000-000000000012','99000000-0000-4000-8000-000000000045','instant',repeat('f',64))::text,true);
select set_config('img.petreg',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000055',100)::text,true);
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000055',current_setting('img.petreg')::jsonb->>'path','settled');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000055','finalize');
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000055'::uuid]),'same-service owner control');
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.alternate')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000055'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.alternate')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000055')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.alternate')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.alternate')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051')$q$);
reset role;
select pg_temp.ok((select reserved_bytes=400 from furgo_ai.image_capacity where singleton),'denials preserve capacity');
select pg_temp.ok((select state='ready' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000051'),'denials preserve image');
rollback;
