-- Synthetic WP05 SQL integration checks. Run only in the disposable isolated local DB.
\set ON_ERROR_STOP on
begin;
create table furgo_ai.image_upload_attempts (
 attachment_id uuid primary key, object_path text not null unique,
 state text not null default 'in_flight' check(state in ('in_flight','uncertain','settled')),
 settled_at timestamptz, created_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.image_upload_attempts enable row level security;
revoke all on furgo_ai.image_upload_attempts from public,anon,authenticated,service_role;


create or replace function public.furgo_ai_image_register(p_user uuid,p_request uuid,p_id uuid,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype; cap furgo_ai.image_capacity%rowtype; path text;
begin
 if p_user is null or p_id is null or p_bytes is null or p_bytes not between 1 and 10485760 then raise exception 'Invalid image' using errcode='22023'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 if r.state<>'created' or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true or
 furgo_ai.consent_allowed(p_user,r.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then
 raise exception 'Image access unavailable' using errcode='42501'; end if;
 if exists(select from furgo_ai.image_upload_attempts where attachment_id=p_id) then raise exception 'Duplicate image' using errcode='23505'; end if;
 if (select count(*) from furgo_ai.image_attachments where request_id=p_request and state in ('pending','ready'))>=3 then raise exception 'Image limit' using errcode='23514'; end if;
 select * into cap from furgo_ai.image_capacity where singleton for update;
 if cap.reserved_bytes+p_bytes>cap.limit_bytes then raise exception 'Image capacity unavailable' using errcode='54000'; end if;
 path:=p_user::text||'/'||r.service_id||'/'||c.id::text||'/'||p_id::text||'.jpg';
 insert into furgo_ai.image_attachments(id,user_id,service_id,conversation_id,request_id,generation,object_path,reserved_bytes)
 values(p_id,p_user,r.service_id,c.id,r.id,c.generation,path,p_bytes);
 insert into furgo_ai.image_upload_attempts(attachment_id,object_path) values(p_id,path);
 update furgo_ai.image_capacity set reserved_bytes=reserved_bytes+p_bytes where singleton;
 return jsonb_build_object('id',p_id,'path',path);
end $$;
create or replace function public.furgo_ai_image_authorize(p_user uuid,p_image uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; c furgo_ai.conversations%rowtype; r furgo_ai.requests%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_image and user_id=p_user for update;
 if not found or p_action not in ('finalize','view','delete','provider') then raise exception 'Image unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id for update;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
 if furgo_ai.owned_conversation(p_user,c.id) is not true or c.generation is distinct from a.generation then raise exception 'Image unavailable' using errcode='42501'; end if;
 if p_action in ('finalize','provider') and (furgo_ai.allowed(p_user,a.service_id) is not true or furgo_ai.consent_allowed(p_user,a.service_id) is not true or r.state<>'created') then raise exception 'Image unavailable' using errcode='42501'; end if;
 if p_action='delete' then
  if a.state in ('pending','ready') then update furgo_ai.image_attachments set state='deleted',deleted_at=clock_timestamp() where id=a.id; end if;
  return jsonb_build_object('id',a.id,'path',a.object_path,'delete',true);
 end if;
 if a.expires_at<=clock_timestamp() or a.state in ('deleted','expired') then raise exception 'Image expired' using errcode='42501'; end if;
 if p_action='finalize' then
  if not exists(select from furgo_ai.image_upload_attempts where attachment_id=a.id and state='settled') then raise exception 'Upload outcome unresolved' using errcode='55000'; end if;
  if a.state<>'pending' or a.created_at<clock_timestamp()-interval '1 hour' then raise exception 'Upload expired' using errcode='42501'; end if;
  update furgo_ai.image_attachments set state='ready' where id=a.id;
 elsif a.state<>'ready' then raise exception 'Image unavailable' using errcode='42501'; end if;
 return jsonb_build_object('id',a.id,'path',a.object_path,'expires_in',300);
end $$;

create or replace function public.furgo_ai_image_cleanup_ack(p_path text,p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare q furgo_ai.image_cleanup_queue%rowtype;
begin
 select * into q from furgo_ai.image_cleanup_queue where object_path=p_path and attachment_id=p_id for update;
 if not found then raise exception 'Cleanup unavailable' using errcode='42501'; end if;
 if not exists(select from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path and state='settled') then
  raise exception 'Upload outcome unresolved' using errcode='55000'; end if;
 if q.confirmed_at is null then
  update furgo_ai.image_cleanup_queue set confirmed_at=clock_timestamp() where object_path=p_path;
  update furgo_ai.image_capacity set reserved_bytes=reserved_bytes-q.reserved_bytes where singleton and reserved_bytes>=q.reserved_bytes;
  if not found then raise exception 'Capacity inconsistency' using errcode='23514'; end if;
 end if;
 return true;
end $$;
-- Trusted upload worker records a terminal outcome only after its storage request has ended.
-- An ambiguous worker must use uncertain; only independently verified reconciliation may settle it.
create or replace function public.furgo_ai_image_upload_outcome(p_id uuid,p_path text,p_outcome text)
returns text language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_upload_attempts%rowtype;
begin
 if p_outcome is null or p_outcome not in ('settled','uncertain') then raise exception 'Invalid outcome' using errcode='22023'; end if;
 select * into a from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path for update;
 if not found then raise exception 'Upload unavailable' using errcode='42501'; end if;
 if a.state='settled' then return 'settled'; end if;
 if a.state='uncertain' and p_outcome='settled' then raise exception 'Reconciliation required' using errcode='55000'; end if;
 update furgo_ai.image_upload_attempts set state=p_outcome,settled_at=case when p_outcome='settled' then clock_timestamp() end where attachment_id=p_id;
 return p_outcome;
end $$;
-- Calling this requires external proof that the writer can no longer finish; never use a timeout alone.
create or replace function public.furgo_ai_image_resolve_uncertain(p_id uuid,p_path text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update furgo_ai.image_upload_attempts set state='settled',settled_at=clock_timestamp()
 where attachment_id=p_id and object_path=p_path and state='uncertain';
 if not found then raise exception 'Upload unavailable' using errcode='42501'; end if;
 return true;
end $$;
revoke all on function public.furgo_ai_image_upload_outcome(uuid,text,text),public.furgo_ai_image_resolve_uncertain(uuid,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_image_upload_outcome(uuid,text,text),public.furgo_ai_image_resolve_uncertain(uuid,text) to service_role;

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
select pg_temp.err('23505',$q$select public.furgo_ai_image_register('99000000-0000-4000-8000-000000000001',(current_setting('img.receipt')::jsonb->>'id')::uuid,'99000000-0000-4000-8000-000000000051',100)$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000051','finalize')$q$);
reset role;
select set_config('img.upload_path',(select object_path from furgo_ai.image_upload_attempts where attachment_id='99000000-0000-4000-8000-000000000051'),true);
set local role service_role;
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000051',current_setting('img.upload_path'),'settled');
select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','finalize');
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','view')->>'expires_in')::int=300,'owner view ttl');
reset role;
set local role authenticated;
select pg_temp.actor('99000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('nutritionist',null,false,false);
reset role;
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','provider')$q$);
select pg_temp.ok((public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','view')->>'expires_in')::int=300,'withdrawn consent old image view');
reset role;
set local role authenticated;
select public.furgo_ai_clear_chat((current_setting('img.receipt')::jsonb->>'conversation_id')::uuid);
reset role;
select pg_temp.ok((select state='deleted' from furgo_ai.image_attachments where id='99000000-0000-4000-8000-000000000051'),'clear invalidates image');
select pg_temp.ok((select count(*)=1 from furgo_ai.image_cleanup_queue where attachment_id='99000000-0000-4000-8000-000000000051'),'clear queues cleanup');
reset role;
select set_config('img.late_path',(select object_path from furgo_ai.image_cleanup_queue where attachment_id='99000000-0000-4000-8000-000000000052'),true);
set local role service_role;
select pg_temp.err('55000',$q$select public.furgo_ai_image_cleanup_ack(current_setting('img.late_path'),'99000000-0000-4000-8000-000000000052')$q$);
select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000052',current_setting('img.late_path'),'uncertain');
select pg_temp.err('55000',$q$select public.furgo_ai_image_upload_outcome('99000000-0000-4000-8000-000000000052',current_setting('img.late_path'),'settled')$q$);
select pg_temp.err('55000',$q$select public.furgo_ai_image_cleanup_ack(current_setting('img.late_path'),'99000000-0000-4000-8000-000000000052')$q$);
select public.furgo_ai_image_resolve_uncertain('99000000-0000-4000-8000-000000000052',current_setting('img.late_path'));
select public.furgo_ai_image_cleanup_ack(current_setting('img.late_path'),'99000000-0000-4000-8000-000000000052');
select public.furgo_ai_image_cleanup_ack(current_setting('img.late_path'),'99000000-0000-4000-8000-000000000052');
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_image_authorize('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000051','finalize')$q$);
reset role;
select set_config('img.path',(select object_path from furgo_ai.image_cleanup_queue where attachment_id='99000000-0000-4000-8000-000000000051'),true);
set local role service_role;
select public.furgo_ai_image_cleanup_ack(current_setting('img.path'),'99000000-0000-4000-8000-000000000051');
select public.furgo_ai_image_cleanup_ack(current_setting('img.path'),'99000000-0000-4000-8000-000000000051');
reset role;
select pg_temp.ok((select reserved_bytes=100 from furgo_ai.image_capacity where singleton),'ack release once');
rollback;

