-- Disposable C5 QA schema only. Production wrappers/eligibility are unchanged.
create schema c5qa;
revoke all on schema c5qa from public,anon,authenticated;
grant usage on schema c5qa to service_role;
create function c5qa.furgo_ai_record_image_count(p_user uuid,p_request uuid,p_images uuid[],p_identity text,p_context jsonb,p_input integer)returns uuid language sql security definer set search_path='' as $$select furgo_ai.record_image_count(p_user,p_request,p_images,p_identity,p_context,p_input)$$;
create function c5qa.furgo_ai_reserve_image_execution(p_user uuid,p_request uuid,p_count uuid,p_identity text)returns jsonb language sql security definer set search_path='' as $$select furgo_ai.reserve_image_execution(p_user,p_request,p_count,p_identity)$$;
create function c5qa.furgo_ai_claim_image_dispatch(p_user uuid,p_request uuid,p_count uuid,p_identity text)returns boolean language sql security definer set search_path='' as $$select furgo_ai.claim_image_dispatch(p_user,p_request,p_count,p_identity)$$;
create function c5qa.integrity(p_user uuid,p_request uuid,p_image uuid)returns jsonb language plpgsql security definer set search_path='' as $$begin
 perform public.furgo_ai_image_provider_authorize(p_user,p_request,p_image);
 return(select jsonb_build_object('id',attachment_id,'path',object_path,'bytes',bytes,'sha256',sha256)from furgo_ai.image_writers where attachment_id=p_image);end$$;
create table c5qa.mock_dispatches(id bigint generated always as identity,request_id uuid,identity text,payload_hash text,claimed boolean,created_at timestamptz default now());
revoke all on c5qa.mock_dispatches from public,anon,authenticated,service_role;
create function c5qa.audit_dispatch(p_request uuid,p_identity text,p_payload_hash text)returns boolean language plpgsql security definer set search_path='' as $$declare ok boolean;begin
 select image_dispatch_claimed_at is not null and image_input_identity=p_identity and state='dispatched' into ok from furgo_ai.executions where request_id=p_request;
 insert into c5qa.mock_dispatches(request_id,identity,payload_hash,claimed)values(p_request,p_identity,p_payload_hash,coalesce(ok,false));return coalesce(ok,false);end$$;
revoke all on all functions in schema c5qa from public,anon,authenticated;
grant execute on all functions in schema c5qa to service_role;
notify pgrst,'reload schema';
