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
select public.furgo_ai_publish_consent('nutritionist','wp068b1-sql','Synthetic local test',
 nullif(current_setting('wp05.nutrition_consent_version'),''));
select public.furgo_ai_publish_consent('pet_assistant','wp068b1-sql','Synthetic local test',
 nullif(current_setting('wp05.assistant_consent_version'),''));
select public.furgo_ai_configure('nutritionist',current_setting('wp05.nutrition_config_version')::bigint,'all',pg_temp.modes());
select public.furgo_ai_configure('pet_assistant',current_setting('wp05.assistant_config_version')::bigint,'all',pg_temp.modes());
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('nutritionist','wp068b1-sql',true,true);
select public.furgo_ai_set_consent('pet_assistant','wp068b1-sql',true,true);
select pg_temp.actor('99000000-0000-4000-8000-000000000002');
select public.furgo_ai_set_consent('nutritionist','wp068b1-sql',true,true);
reset role;


-- SQL contract proofs only. Synthetic HMAC fixtures do not establish real Storage outcomes.
update furgo_ai.image_capacity set limit_bytes=10000;
insert into furgo_ai.image_receipt_verifiers values ('88000000-0000-4000-8000-000000000001',decode(repeat('ab',32),'hex'),clock_timestamp());
create temp table audit_snapshot as select jsonb_build_array(
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.financial_ledger t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.executions t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.execution_entries t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.pet_assistant_energy_ledger t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.pet_assistant_energy_reservations t)) snapshot;
create function pg_temp.new_image() returns uuid language plpgsql as $$
declare r jsonb; i uuid:=gen_random_uuid(); begin
 r:=public.furgo_ai_begin_context_request('99000000-0000-4000-8000-000000000001','nutritionist','99000000-0000-4000-8000-000000000011',gen_random_uuid(),'instant',repeat('a',64));
 perform public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(r->>'id')::uuid,i,22);return i;end $$;
create function pg_temp.proof(w uuid,nonce uuid default null,token uuid default null,attempt uuid default null,receipt uuid default null) returns jsonb language plpgsql as $$
declare a furgo_ai.image_writers; d furgo_ai.image_writer_dispatches; p text; v uuid:='88000000-0000-4000-8000-000000000001'; o uuid:=gen_random_uuid(); ver uuid:=gen_random_uuid(); rid uuid:=coalesce(receipt,gen_random_uuid()); begin
 select * into a from furgo_ai.image_writers where id=w;select * into d from furgo_ai.image_writer_dispatches where writer_id=w;
 p:=concat_ws(E'\n','furgo-image-terminal-v1',v::text,w::text,coalesce(attempt,a.attachment_id)::text,a.object_path,coalesce(nonce,a.nonce)::text,coalesce(token,d.token)::text,a.sha256,a.bytes::text,o::text,ver::text,'200',rid::text);
 return jsonb_build_object('writer',w,'attempt',coalesce(attempt,a.attachment_id),'nonce',coalesce(nonce,a.nonce),'token',coalesce(token,d.token),'verifier',v,'receipt',rid,'object',o,'version',ver,'status',200,'signature',encode(extensions.hmac(convert_to(p,'UTF8'),decode(repeat('ab',32),'hex'),'sha256'),'hex'));end $$;
create function pg_temp.submit(p jsonb) returns boolean language sql as $$
 select public.furgo_ai_image_terminal_receipt((p->>'writer')::uuid,(p->>'attempt')::uuid,(p->>'nonce')::uuid,(p->>'token')::uuid,(p->>'verifier')::uuid,(p->>'receipt')::uuid,(p->>'object')::uuid,(p->>'version')::uuid,(p->>'status')::int,p->>'signature') $$;
create temp table scenario(id uuid,w uuid,proof jsonb);
do $$ declare i uuid:=pg_temp.new_image(); w jsonb; p jsonb; path text; begin
 select object_path into path from furgo_ai.image_upload_attempts where attachment_id=i;
 perform pg_temp.err('55000',format('select public.furgo_ai_image_upload_outcome(%L,%L,''settled'')',i,path));
 perform pg_temp.err('42501',format('select public.furgo_ai_image_writer_prepare(%L,%L,%L,%L)','99000000-0000-4000-8000-000000000002',i,path,repeat('a',64)));
 w:=public.furgo_ai_image_writer_prepare('99000000-0000-4000-8000-000000000001',i,path,repeat('a',64));
 perform pg_temp.err('55000',format('select public.furgo_ai_image_writer_prepare(%L,%L,%L,%L)','99000000-0000-4000-8000-000000000001',i,path,repeat('a',64)));
 perform pg_temp.err('42501',format('select public.furgo_ai_image_writer_dispatch(%L,%L,%L)','99000000-0000-4000-8000-000000000001',w->>'writer',gen_random_uuid()));
 perform public.furgo_ai_image_writer_dispatch('99000000-0000-4000-8000-000000000001',(w->>'writer')::uuid,(w->>'nonce')::uuid);
 perform pg_temp.err('55000',format('select public.furgo_ai_image_writer_dispatch(%L,%L,%L)','99000000-0000-4000-8000-000000000001',w->>'writer',w->>'nonce'));
 perform pg_temp.err('55000',format('select public.furgo_ai_image_upload_outcome(%L,%L,''settled'')',i,path));
 p:=pg_temp.proof((w->>'writer')::uuid);perform pg_temp.err('42501',format('select pg_temp.submit(%L::jsonb)',p||jsonb_build_object('signature',repeat('0',64))));
 perform pg_temp.err('42501',format('select pg_temp.submit(%L::jsonb)',p||jsonb_build_object('writer',gen_random_uuid())));
 perform pg_temp.err('42501',format('select pg_temp.submit(%L::jsonb)',pg_temp.proof((w->>'writer')::uuid,attempt=>gen_random_uuid())));
 perform pg_temp.err('42501',format('select pg_temp.submit(%L::jsonb)',pg_temp.proof((w->>'writer')::uuid,token=>gen_random_uuid())));
 perform pg_temp.err('42501',format('select pg_temp.submit(%L::jsonb)',pg_temp.proof((w->>'writer')::uuid,nonce=>gen_random_uuid())));
 perform public.furgo_ai_image_upload_outcome(i,path,'uncertain');
 perform pg_temp.ok(pg_temp.submit(p),'valid receipt');perform pg_temp.ok(pg_temp.submit(p),'duplicate receipt idempotent');
 perform pg_temp.err('55000',format('select pg_temp.submit(%L::jsonb)',pg_temp.proof((w->>'writer')::uuid)));
 perform pg_temp.ok(public.furgo_ai_image_upload_outcome(i,path,'settled')='settled','verified closure');
 perform pg_temp.err('42501',format('delete from furgo_ai.image_terminal_receipts where writer_id=%L',w->>'writer'));
 insert into scenario values(i,(w->>'writer')::uuid,p);
 raise notice 'PASS valid permit, duplicate denial, missing evidence, wrong writer/attempt/nonce/token, forgery, idempotence, verified uncertain closure and immutable receipt';end $$;
-- A prepared writer cannot be dispatched after Clear Chat; no lease reissues a permit.
do $$ declare i uuid:=pg_temp.new_image(); a furgo_ai.image_attachments; w jsonb; begin
 select * into a from furgo_ai.image_attachments where id=i;
 w:=public.furgo_ai_image_writer_prepare(a.user_id,i,a.object_path,repeat('b',64));
 perform pg_temp.actor(a.user_id);perform public.furgo_ai_clear_chat(a.conversation_id);
 perform pg_temp.err('42501',format('select public.furgo_ai_image_writer_dispatch(%L,%L,%L)',a.user_id,w->>'writer',w->>'nonce'));
 raise notice 'PASS stale generation/marked attachment fences dispatch';end $$;
-- Permission checks apply to customer, staff and anonymous roles; service cannot read keys.
set local role anon;
select pg_temp.err('42501','select public.furgo_ai_image_writer_prepare(null,null,null,null)');
select pg_temp.err('42501','select public.furgo_ai_image_terminal_receipt(null,null,null,null,null,null,null,null,null,null)');
reset role;
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000003');
select pg_temp.err('42501','select public.furgo_ai_image_writer_dispatch(null,null,null)');
select pg_temp.err('42501','select * from furgo_ai.image_terminal_receipts');
reset role;
set local role service_role;
select pg_temp.err('42501','select * from furgo_ai.image_receipt_verifiers');
select pg_temp.err('42501','insert into furgo_ai.image_terminal_receipts(writer_id) values(null)');
reset role;
-- Durable records survive actual account/attachment/pet cascades. Late genuine receipts may close,
-- but do not restore attachments. Synthetic SQL proof is only a contract fixture.
do $$ declare i uuid:=pg_temp.new_image(); a furgo_ai.image_attachments; w jsonb; p jsonb; cap bigint; begin
 select * into a from furgo_ai.image_attachments where id=i;
 w:=public.furgo_ai_image_writer_prepare(a.user_id,i,a.object_path,repeat('c',64));perform public.furgo_ai_image_writer_dispatch(a.user_id,(w->>'writer')::uuid,(w->>'nonce')::uuid);p:=pg_temp.proof((w->>'writer')::uuid);
 select reserved_bytes into cap from furgo_ai.image_capacity;
 delete from auth.users where id=a.user_id;
 perform pg_temp.ok(not exists(select from furgo_ai.image_attachments where id=i),'attachment cascade');
 perform pg_temp.ok(exists(select from furgo_ai.image_writers where id=(w->>'writer')::uuid),'writer survived account/pet cascade');
 perform pg_temp.ok(exists(select from furgo_ai.image_writer_dispatches where writer_id=(w->>'writer')::uuid),'permit survived');
 perform pg_temp.ok(exists(select from furgo_ai.image_cleanup_queue where attachment_id=i and confirmed_at is null),'cleanup survived');
 perform pg_temp.ok((select reserved_bytes=cap from furgo_ai.image_capacity),'cascade holds reservation');
 perform pg_temp.err('55000',format('select public.furgo_ai_image_cleanup_claim(%L,%L)',a.object_path,i));
 perform pg_temp.ok(pg_temp.submit(p),'post-cascade receipt');perform public.furgo_ai_image_upload_outcome(i,a.object_path,'settled');
 perform pg_temp.err('42501',format('select public.furgo_ai_image_authorize(%L,%L,''finalize'')',a.user_id,i));
 perform pg_temp.ok((select balance=55 from furgo_ai.energy_wallets where user_id='99000000-0000-4000-8000-000000000002' and service_id='nutritionist'),'unrelated wallet');
 raise notice 'PASS durable writer/dispatch/receipt after account/attachment/pet cascades; no resurrection, independent customer wallet protected';end $$;
select pg_temp.ok((select snapshot=jsonb_build_array(
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.financial_ledger t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.executions t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.execution_entries t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.pet_assistant_energy_ledger t),
 (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.pet_assistant_energy_reservations t)) from audit_snapshot),'financial/execution retention');
rollback;
