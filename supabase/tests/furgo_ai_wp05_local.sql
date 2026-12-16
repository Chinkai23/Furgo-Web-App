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
select pg_temp.ok(jsonb_array_length(public.furgo_ai_my_pets())=1 and public.furgo_ai_my_pets()->0->>'id'='99000000-0000-4000-8000-000000000013',
 'pet picker returns only signed-in account pets');
select pg_temp.err('42501',$q$select public.furgo_ai_confirm_nutrition_pet('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000011')$q$);
reset role;

set local role service_role;
select set_config('wp05.receipt_a',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001',
 'nutritionist','99000000-0000-4000-8000-000000000011','99000000-0000-4000-8000-000000000021','instant',repeat('a',64))::text,true);
select set_config('wp05.request_a',current_setting('wp05.receipt_a')::jsonb->>'id',true);
select set_config('wp05.conversation_a',current_setting('wp05.receipt_a')::jsonb->>'conversation_id',true);
select set_config('wp05.conversation_before_switch',current_setting('wp05.receipt_a')::jsonb->>'conversation_id',true);
select pg_temp.err('42501',$q$select public.furgo_ai_nutrition_context('99000000-0000-4000-8000-000000000001',
 current_setting('wp05.request_a')::uuid,'99000000-0000-4000-8000-000000000013')$q$);
select set_config('wp05.nutrition_context',public.furgo_ai_nutrition_context('99000000-0000-4000-8000-000000000001',
 current_setting('wp05.request_a')::uuid,'99000000-0000-4000-8000-000000000011')::text,true);
select pg_temp.ok(current_setting('wp05.nutrition_context')::jsonb->>'species'='Dog'
 and current_setting('wp05.nutrition_context')::jsonb->>'birth_date_type'='birthday','minimal authorized nutrition profile');
select set_config('wp05.receipt_persist',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001',
 'nutritionist',null,'99000000-0000-4000-8000-000000000022','instant',repeat('b',64))::text,true);
select set_config('wp05.request_persist',current_setting('wp05.receipt_persist')::jsonb->>'id',true);
select set_config('wp05.receipt_switch',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001',
 'nutritionist','99000000-0000-4000-8000-000000000012','99000000-0000-4000-8000-000000000023','instant',repeat('c',64))::text,true);
select pg_temp.ok(current_setting('wp05.receipt_switch')::jsonb->>'selected_pet_id'='99000000-0000-4000-8000-000000000012',
 'explicit switch updates selected pet on the same continuous conversation');
select pg_temp.ok(current_setting('wp05.receipt_switch')::jsonb->>'conversation_id'=current_setting('wp05.conversation_before_switch'),
 'pet switch retains conversation identity');
select pg_temp.ok(current_setting('wp05.receipt_persist')::jsonb->>'selected_pet_id'='99000000-0000-4000-8000-000000000011',
 'confirmed pet persists when next request omits pet');
select public.furgo_ai_write_message('99000000-0000-4000-8000-000000000001',current_setting('wp05.request_persist')::uuid,
 'user','How many calories should my dog eat?','99000000-0000-4000-8000-000000000011');
select pg_temp.ok(public.furgo_ai_local_response('99000000-0000-4000-8000-000000000001',current_setting('wp05.request_persist')::uuid,
 'Synthetic local estimate','{"nutrition":{"status":"estimate","medicalPlan":false},"safety":{"readOnly":true}}'::jsonb),
 'local response completes without provider execution');
reset role;
select pg_temp.ok(not exists(select from furgo_ai.executions where request_id=current_setting('wp05.request_persist')::uuid)
 and not exists(select from furgo_ai.execution_entries where request_id=current_setting('wp05.request_persist')::uuid)
 and not exists(select from furgo_ai.financial_ledger where related_request=current_setting('wp05.request_persist')::uuid),
 'local nutrition response creates no execution or ledger charge');
select pg_temp.ok((select balance=100 from furgo_ai.energy_wallets where user_id='99000000-0000-4000-8000-000000000001' and service_id='nutritionist')
 and (select balance=70 from furgo_ai.energy_wallets where user_id='99000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),
 'local response preserves both Energy balances');
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select pg_temp.ok(public.furgo_ai_confirm_nutrition_pet(current_setting('wp05.conversation_a')::uuid,
 '99000000-0000-4000-8000-000000000012'),'explicit authenticated confirmation switches owned pet');

select pg_temp.actor('99000000-0000-4000-8000-000000000002');
select pg_temp.err('42501',$q$select public.furgo_ai_local_response(null,null,'forged','{}'::jsonb)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_nutrition_context(null,null,null)$q$);
select pg_temp.err('42501',$q$select * from furgo_ai.local_responses$q$);
select pg_temp.err('42501',$q$select response_metadata from furgo_ai.messages$q$);
select set_config('wp05.pets_b',public.furgo_ai_my_pets()::text,true);
select pg_temp.ok(jsonb_array_length(current_setting('wp05.pets_b')::jsonb)=1
 and current_setting('wp05.pets_b')::jsonb->0->>'id'='99000000-0000-4000-8000-000000000013',
 'clarification options are account scoped');
reset role;
set local role service_role;
select set_config('wp05.receipt_b',public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000002',
 'nutritionist',null,'99000000-0000-4000-8000-000000000031','instant',repeat('d',64))::text,true);
select set_config('wp05.request_b',current_setting('wp05.receipt_b')::jsonb->>'id',true);
select pg_temp.ok(current_setting('wp05.receipt_b')::jsonb->>'selected_pet_id' is null,
 'ambiguous Nutritionist conversation remains unconfirmed');
select public.furgo_ai_write_message('99000000-0000-4000-8000-000000000002',current_setting('wp05.request_b')::uuid,
 'user','My cat needs nutrition help',null);
select pg_temp.ok(public.furgo_ai_local_response('99000000-0000-4000-8000-000000000002',current_setting('wp05.request_b')::uuid,
 'Which pet do you mean?','{"petClarification":{"required":true,"options":[{"id":"99000000-0000-4000-8000-000000000013"}]}}'::jsonb),
 'clarification is persisted as local response');
reset role;
select pg_temp.ok(not exists(select from furgo_ai.executions where request_id=current_setting('wp05.request_b')::uuid)
 and (select balance=55 from furgo_ai.energy_wallets where user_id='99000000-0000-4000-8000-000000000002' and service_id='nutritionist'),
 'clarification consumes no Energy');
rollback;
