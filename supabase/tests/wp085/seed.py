from pathlib import Path
import subprocess,secrets,os,json
r=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App');d=Path('/tmp/furgo-wp085')
def sql(q):
 p=subprocess.run(['docker','exec','-i','furgo-wp085-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,capture_output=True);assert p.returncode==0,p.stderr;return p.stdout.strip()
helper=(r/'supabase/tests/furgo_wp06a8b1_contract_fixture.sql').read_text()
q="begin;\n"+helper+"""
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
update furgo_ai.image_capacity set limit_bytes=10000;
"""
q+="""create temp table qa_images(label text,id uuid,path text);
do $$declare req uuid; id uuid; reg jsonb; i integer;labels text[]:=array['expired_settled','uncertain','stale_pending','missing','mismatch'];begin
 for i in 1..5 loop
 req:=(public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001','pet_assistant','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
 id:=gen_random_uuid();
 if i in(1,4,5)then reg:=pg_temp.contract_register('91000000-0000-4000-8000-000000000001',req,id,90+i*10);perform pg_temp.contract_outcome(id,reg->>'path','settled');perform public.furgo_ai_image_authorize('91000000-0000-4000-8000-000000000001',id,'finalize');
 else reg:=public.furgo_ai_image_register('91000000-0000-4000-8000-000000000001',req,id,90+i*10);if i=2 then perform public.furgo_ai_image_writer_prepare('91000000-0000-4000-8000-000000000001',id,reg->>'path',repeat('a',64));perform public.furgo_ai_image_upload_outcome(id,reg->>'path','uncertain');end if;end if;
 insert into qa_images values(labels[i],id,reg->>'path');
 if i in(1,2)then update furgo_ai.image_attachments set created_at=clock_timestamp()-interval '31 days',expires_at=clock_timestamp()-interval '1 day'where image_attachments.id=id;
 elsif i=3 then update furgo_ai.image_attachments set created_at=clock_timestamp()-interval '2 hours'where image_attachments.id=id;end if;
 end loop;end$$;
"""
# Avoid ambiguous local variable id in qualified comparisons.
q=q.replace('image_attachments.id=id','image_attachments.id=reg->>\'id\'') if False else q.replace('image_attachments.id=id','image_attachments.id=(reg->>\'id\')::uuid')
q+="""
insert into furgo_ai.messages(conversation_id,user_id,service_id,generation,role,content)select id,user_id,service_id,generation,'user','Synthetic text survives attachment expiry'from furgo_ai.conversations where user_id='91000000-0000-4000-8000-000000000001'and service_id='pet_assistant'and canonical;
select set_config('qa.req',(public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001','nutritionist','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))->>'id'),true);
select public.furgo_ai_reserve_execution('91000000-0000-4000-8000-000000000001',current_setting('qa.req')::uuid,1000);
select public.furgo_ai_capture_response(current_setting('qa.req')::uuid,'Synthetic completed reply','{"input":1000,"cached":200,"output":100}','completed');
update furgo_ai.executions set updated_at=clock_timestamp()-interval '6 minutes'where request_id=current_setting('qa.req')::uuid;
insert into auth.users(id,email,email_confirmed_at)values('99600000-0000-4000-8000-000000000001','automation-uncertain@example.test',now());
insert into furgo_registration.legacy_accounts values('99600000-0000-4000-8000-000000000001');
insert into public.pet_profiles(id,user_id,name)values('99600000-0000-4000-8000-000000000002','99600000-0000-4000-8000-000000000001','Synthetic Automation');
insert into furgo_ai.energy_wallets values('99600000-0000-4000-8000-000000000001','nutritionist',100);
select set_config('request.jwt.claim.sub','99600000-0000-4000-8000-000000000001',true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);
select set_config('qa.unknown',(public.furgo_ai_begin_context_request('99600000-0000-4000-8000-000000000001','nutritionist','99600000-0000-4000-8000-000000000002',gen_random_uuid(),'instant',repeat('c',64))->>'id'),true);
select public.furgo_ai_reserve_execution('99600000-0000-4000-8000-000000000001',current_setting('qa.unknown')::uuid,1000);
update furgo_ai.executions set updated_at=clock_timestamp()-interval '6 minutes'where request_id=current_setting('qa.unknown')::uuid;
select jsonb_build_object('images',(select jsonb_agg(to_jsonb(i))from qa_images i),'captured',current_setting('qa.req'),'uncertainExecution',current_setting('qa.unknown'),'originalUnknown',(select to_jsonb(e)from furgo_ai.executions e where service_id='pet_assistant'and state='unknown'),'reservedBytes',(select reserved_bytes from furgo_ai.image_capacity));
commit;
"""
out=sql(q);data=json.loads(next(line for line in reversed(out.splitlines())if line.startswith('{"images"')));(d/'fixtures-private.json').write_text(json.dumps(data));os.chmod(d/'fixtures-private.json',0o600)
(d/'scanner-secret').write_text(secrets.token_hex(32));os.chmod(d/'scanner-secret',0o600)
print('Synthetic trusted receipts, expiry/uncertain fixtures and captured/dispatched recovery records prepared; no protected fixture touched')
