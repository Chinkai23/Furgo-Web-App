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


select set_config('test.service',:'service',true),set_config('test.boundary',:'boundary',true);
select set_config('test.other',case when :'service'='nutritionist' then 'pet_assistant' else 'nutritionist' end,true);
update furgo_ai.image_capacity set limit_bytes=10000;
set local role service_role;
select set_config('img.target',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001',current_setting('test.service'),'99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000041','instant',repeat('a',64))::text,true);
select set_config('img.other',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001',current_setting('test.other'),'99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000042','instant',repeat('b',64))::text,true);
select set_config('img.reg',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051',100)::text,true);
select set_config('img.oreg',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052',100)::text,true);
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000051',current_setting('img.reg')::jsonb->>'path','settled');
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000052',current_setting('img.oreg')::jsonb->>'path','settled');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','finalize');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000052','finalize');
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid]),'target positive bind');
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051'),'target positive provider');
select pg_temp.ok(public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid]),'other bind');
reset role;
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select pg_temp.ok(public.furgo_ai_image_preflight((current_setting('img.target')::jsonb->>'id')::uuid),'positive preflight');
reset role;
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

select :'boundary'='consent' as is_consent \gset
\if :is_consent
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent(current_setting('test.service'),null,false,false);
reset role;
\else
select set_config('test.version',(select active_version::text from furgo_ai.services where service_id=current_setting('test.service')),true);
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000003');
select public.furgo_ai_configure(current_setting('test.service'),current_setting('test.version')::bigint,'disabled',pg_temp.modes());
reset role;
\endif
select pg_temp.ok(furgo_ai.consent_allowed('99000000-0000-4000-8000-000000000001',current_setting('test.service')) = (current_setting('test.boundary')='rollout'),'target consent boundary');
select pg_temp.ok(furgo_ai.allowed('99000000-0000-4000-8000-000000000001',current_setting('test.service')) = (current_setting('test.boundary')='consent'),'target rollout boundary');
select pg_temp.ok(furgo_ai.consent_allowed('99000000-0000-4000-8000-000000000001',current_setting('test.other')) and furgo_ai.allowed('99000000-0000-4000-8000-000000000001',current_setting('test.other')),'other service unaffected');
select set_config('img.before',pg_temp.snapshot()::text,true);
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select pg_temp.err('42501',$q$select public.furgo_ai_image_preflight((current_setting('img.target')::jsonb->>'id')::uuid)$q$);
select pg_temp.ok(public.furgo_ai_image_preflight((current_setting('img.other')::jsonb->>'id')::uuid),'other preflight');
reset role;
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000053',100)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.target')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051')$q$);
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('img.other')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052'),'other provider');
reset role;
select pg_temp.ok(pg_temp.snapshot()=current_setting('img.before')::jsonb,'denials preserve state');
\if :is_consent
set local role service_role;
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','view')->>'expires_in')::int=300,'view after withdrawal');
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','delete')->>'delete')::boolean,'delete after withdrawal');
reset role;
\endif
\echo PASS group C
rollback;
