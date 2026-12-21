-- Run through furgo_wp06b2r_pet_connected.mjs in its fresh disposable QA environment.
-- Stage markers require real durable writer/Storage receipts; standalone psql fails closed.
-- Durable fixtures are committed; SQL security assertions and cleanup are retained.
-- Synthetic WP05 SQL integration checks. Run only in the disposable isolated local DB.
\set ON_ERROR_STOP on
update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$
begin if b is not true then raise exception 'Failed: %',l; end if; end $$;
create function pg_temp.err(code text,q text) returns void language plpgsql as $$
begin begin execute q; exception when others then if sqlstate=code then return; end if; raise; end;
raise exception 'Expected %',code; end $$;
create function pg_temp.actor(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',u::text,false);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,false); end $$;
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
select set_config('wp05.nutrition_consent_version',coalesce((select version from furgo_ai.consent_required where service_id='nutritionist'),''),false);
select set_config('wp05.assistant_consent_version',coalesce((select version from furgo_ai.consent_required where service_id='pet_assistant'),''),false);
select set_config('wp05.nutrition_config_version',(select active_version::text from furgo_ai.services where service_id='nutritionist'),false);
select set_config('wp05.assistant_config_version',(select active_version::text from furgo_ai.services where service_id='pet_assistant'),false);

set role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000003');
select public.furgo_ai_publish_consent('nutritionist','nutrition-pet-check-1612','Synthetic local test',
 nullif(current_setting('wp05.nutrition_consent_version'),''));
select public.furgo_ai_publish_consent('pet_assistant','nutrition-pet-check-1612','Synthetic local test',
 nullif(current_setting('wp05.assistant_consent_version'),''));
select public.furgo_ai_configure('nutritionist',current_setting('wp05.nutrition_config_version')::bigint,'all',pg_temp.modes());
select public.furgo_ai_configure('pet_assistant',current_setting('wp05.assistant_config_version')::bigint,'all',pg_temp.modes());
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('nutritionist','nutrition-pet-check-1612',true,true);
select public.furgo_ai_set_consent('pet_assistant','nutrition-pet-check-1612',true,true);
select pg_temp.actor('99000000-0000-4000-8000-000000000002');
select public.furgo_ai_set_consent('nutritionist','nutrition-pet-check-1612',true,true);
reset role;


update furgo_ai.image_capacity set limit_bytes=1000;
set role service_role;
select set_config('x.r3',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist',null,gen_random_uuid(),'instant',repeat('c',64))::text,false);
select set_config('x.r1',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000011',gen_random_uuid(),'instant',repeat('a',64))::text,false);
select set_config('x.r2',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('b',64))::text,false);
select set_config('x.i1',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r1')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051',22)::text,false);
select set_config('x.i2',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052',22)::text,false);
-- @b2r:ready51_52
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000051',current_setting('x.i1')::jsonb->>'path','settled');
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000052',current_setting('x.i2')::jsonb->>'path','settled');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','finalize');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000052','finalize');
-- Additional unassociated, pending, foreign-customer and cross-service images.
select set_config('x.r4',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000002','nutritionist','99000000-0000-4000-8000-000000000013',gen_random_uuid(),'instant',repeat('d',64))::text,false);
select set_config('x.r5',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','pet_assistant','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('e',64))::text,false);
select set_config('x.i3',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r3')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000053',22)::text,false);
select set_config('x.i4',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000002',(current_setting('x.r4')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000054',22)::text,false);
select set_config('x.i5',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r5')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000055',22)::text,false);
select set_config('x.pending',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000056',22)::text,false);
select set_config('x.target_pending',public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('x.r1')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000057',22)::text,false);
-- @b2r:ready53_54_55
select public.furgo_ai_image_upload_outcome(('99000000-0000-4000-8000-0000000000'||n)::uuid,current_setting('x.i'||(n::int-50))::jsonb->>'path','settled') from unnest(array['53','54','55']) n;
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000053','finalize');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000054','finalize');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000055','finalize');
select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid]);
select pg_temp.ok(public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052'),'current bound image provider authorization');
select pg_temp.err('23505',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid,'99000000-0000-4000-8000-000000000052'::uuid])$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid,'99000000-0000-4000-8000-000000000052'::uuid,'99000000-0000-4000-8000-000000000053'::uuid,'99000000-0000-4000-8000-000000000054'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000054'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000055'::uuid])$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000051'::uuid])$q$);
select public.furgo_ai_write_message('99000000-0000-4000-8000-000000000001',(current_setting('x.r1')::jsonb->>'id')::uuid,'user','retired pet message','99000000-0000-4000-8000-000000000011');
select public.furgo_ai_write_message('99000000-0000-4000-8000-000000000001',(current_setting('x.r3')::jsonb->>'id')::uuid,'user','STALE MESSAGE',null);
select set_config('x.parent',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('a',64))::text,false);
reset role;
update furgo_ai.requests set state='completed' where id=(current_setting('x.parent')::jsonb->>'id')::uuid;
set role service_role;
select pg_temp.ok((public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('b',64),(current_setting('x.parent')::jsonb->>'id')::uuid)->>'id') is not null,'current completed parent accepted');
reset role;
-- @b2r:hold56_57
-- Simulate a pre-existing older generation message: retirement must never resurrect it.
update furgo_ai.messages set generation=0 where request_id=(current_setting('x.r3')::jsonb->>'id')::uuid;
select set_config('x.financial',(select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.execution_entries t))::text),false);
reset role;
select 'BEFORE',jsonb_agg(jsonb_build_object('id',id,'state',state,'request',request_id) order by id) from furgo_ai.image_attachments where id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000052');
select set_config('x.petversion',(select pet_data_version::text from public.pet_profiles where id='99000000-0000-4000-8000-000000000011'),false);
set role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select pg_temp.err('PT409',$q$select public.delete_pet_with_care('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000011',gen_random_uuid(),'{"furgo-demo-pet-assistant-preferences":null,"furgo-demo-pet-reminders":null,"furgo-demo-pet-records":null}'::jsonb)$q$);
select pg_temp.err('42501',$q$select public.delete_pet_with_care('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000011',gen_random_uuid(),'{"furgo-demo-pet-assistant-preferences":null,"furgo-demo-pet-reminders":null,"furgo-demo-pet-records":null}'::jsonb)$q$);
select public.delete_pet_with_care('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000011',current_setting('x.petversion')::uuid,'{"furgo-demo-pet-assistant-preferences":null,"furgo-demo-pet-reminders":null,"furgo-demo-pet-records":null}'::jsonb);
reset role;
select 'AFTER',jsonb_agg(jsonb_build_object('id',id,'state',state,'request',request_id) order by id) from furgo_ai.image_attachments where id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000052');
select pg_temp.ok((select state='deleted' and pet_provenance='99000000-0000-4000-8000-000000000011' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000051'),'retired image deleted with immutable provenance');
select pg_temp.ok((select state='ready' and historical_view_allowed and pet_provenance='99000000-0000-4000-8000-000000000012' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000052'),'surviving image ready');
select pg_temp.ok((select state='ready' and historical_view_allowed and pet_provenance is null from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000053'),'unassociated image preserved');
select pg_temp.ok((select state='pending' and not historical_view_allowed from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000056'),'pending image retained but fenced');
select pg_temp.ok((select count(*)=2 from furgo_ai.image_attachments where id in ('99000000-0000-4000-8000-000000000054','99000000-0000-4000-8000-000000000055') and state='ready' and not historical_view_allowed),'foreign and other service unchanged');
select pg_temp.ok((select reserved_bytes=154 from furgo_ai.image_capacity where singleton),'no capacity released by retirement');
select pg_temp.ok((select count(*)=2 from furgo_ai.image_cleanup_queue where attachment_id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000057') and confirmed_at is null),'only target images queued');
select pg_temp.ok((select state='deleted' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000057'),'target pending upload tombstoned');
select pg_temp.ok((select count(*)=0 from furgo_ai.image_retirement_context),'private retirement context removed');
select pg_temp.ok(not has_table_privilege('authenticated','furgo_ai.image_retirement_context','INSERT') and not has_table_privilege('service_role','furgo_ai.image_retirement_context','INSERT'),'retirement reason cannot be supplied by client or service role');
select pg_temp.ok((select a.generation=r.conversation_generation and a.generation<>c.generation and r.selected_pet_id='99000000-0000-4000-8000-000000000012' from furgo_ai.image_attachments a join furgo_ai.requests r on r.id=a.request_id join furgo_ai.conversations c on c.id=a.conversation_id where a.id='99000000-0000-4000-8000-000000000052'),'historical attachment and request generations unchanged');
select pg_temp.ok((select count(*)=0 from furgo_ai.messages m join furgo_ai.conversations c on c.id=m.conversation_id and c.generation=m.generation where m.content='STALE MESSAGE'),'stale message not resurrected');
set role service_role;
select pg_temp.err('55000',$q$select public.furgo_ai_image_cleanup_claim(current_setting('x.target_pending')::jsonb->>'path','99000000-0000-4000-8000-000000000057')$q$);
select set_config('x.new',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('d',64))::text,false);
select pg_temp.err('42501',$q$select public.furgo_ai_bind_images('99000000-0000-4000-8000-000000000001',(current_setting('x.new')::jsonb->>'id')::uuid,array['99000000-0000-4000-8000-000000000052'::uuid])$q$);
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000052','view')->>'expires_in')::int=300,'surviving view');
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000053','view')->>'expires_in')::int=300,'unassociated view');
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000052','view')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_provider_authorize('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000052')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_write_message('99000000-0000-4000-8000-000000000001',(current_setting('x.r2')::jsonb->>'id')::uuid,'assistant','stale finalize','99000000-0000-4000-8000-000000000012')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000012',gen_random_uuid(),'instant',repeat('f',64),(current_setting('x.parent')::jsonb->>'id')::uuid)$q$);
-- @b2r:receipt56
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000056',current_setting('x.pending')::jsonb->>'path','settled');
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000056','finalize')$q$);
reset role;
select pg_temp.ok(current_setting('x.financial')::jsonb=(select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.execution_entries t))),'financial unchanged');
set role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_clear_chat((current_setting('x.r2')::jsonb->>'conversation_id')::uuid);
reset role;
select pg_temp.ok((select count(*)=5 from furgo_ai.image_attachments where id in ('99000000-0000-4000-8000-000000000051','99000000-0000-4000-8000-000000000052','99000000-0000-4000-8000-000000000053','99000000-0000-4000-8000-000000000056','99000000-0000-4000-8000-000000000057') and state='deleted'),'clear tombstones all');
select pg_temp.ok((select reserved_bytes=154 from furgo_ai.image_capacity where singleton),'clear does not release capacity');
\echo PASS WP06A.4S focused SQL isolation
-- @b2r:cleanup
