\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
insert into furgo_ai.legal_approvals values('pet_assistant','audit-v3','Approved synthetic audit text','major');
select public.furgo_ai_publish_consent('pet_assistant','audit-v3','Approved synthetic audit text','v1');
do $$begin if not exists(select from furgo_ai.settings_audit where setting='consent_major_version'and new_value->>'version'='audit-v3' and actor=auth.uid())then raise exception 'audit missing';end if;raise notice 'PASS legacy approved publication audited';end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select set_config('qa.conv',(select conversation_id::text from furgo_ai.requests where user_id=auth.uid()and service_id='nutritionist'limit 1),true);
insert into furgo_ai.messages(conversation_id,user_id,service_id,generation,role,content)select id,user_id,service_id,generation,'assistant','Synthetic privacy history'from furgo_ai.conversations where id=current_setting('qa.conv')::uuid;
select public.furgo_ai_set_consent('nutritionist','v1',false,true);
do $$begin if not exists(select from jsonb_array_elements(public.furgo_ai_history(current_setting('qa.conv')::uuid,null))x where x->>'content'='Synthetic privacy history')then raise exception 'history unavailable';end if;raise notice 'PASS withdrawn owner retains authorized history';end$$;
select public.furgo_ai_clear_chat(current_setting('qa.conv')::uuid);
do $$begin if jsonb_array_length(public.furgo_ai_history(current_setting('qa.conv')::uuid,null))<>0 then raise exception 'clear failed';end if;raise notice 'PASS withdrawn owner retains authorized deletion';end$$;
rollback;
