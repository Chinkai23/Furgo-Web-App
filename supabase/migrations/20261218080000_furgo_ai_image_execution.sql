-- WP06B.3: bind image input counts to the existing wallet/execution/settlement engine.
-- Production eligibility deliberately has no configurable override.
begin;
create function furgo_ai.image_accounting_eligible(p_model text) returns boolean
language sql immutable set search_path='' as $$ select false $$;
create table furgo_ai.image_input_counts (
 id uuid primary key default gen_random_uuid(),request_id uuid not null references furgo_ai.requests(id),
 identity text not null check(identity ~ '^[0-9a-f]{64}$'),context jsonb not null,
 input_tokens integer not null check(input_tokens between 1 and 4000),
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null default(clock_timestamp()+interval '60 seconds')
);
alter table furgo_ai.image_input_counts enable row level security;
create trigger image_input_counts_immutable before update or delete on furgo_ai.image_input_counts
 for each row execute function furgo_ai.immutable_record();
alter table furgo_ai.executions add column image_count_id uuid references furgo_ai.image_input_counts(id),
 add column image_input_identity text,add column image_dispatch_claimed_at timestamptz;
create function furgo_ai.image_execution_binding_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.state='captured' and new.image_count_id is not null and new.image_dispatch_claimed_at is null then raise exception 'Image dispatch claim required' using errcode='42501';end if;
 if old.image_count_id is not null and (new.image_count_id is distinct from old.image_count_id or new.image_input_identity is distinct from old.image_input_identity)
 then raise exception 'Immutable image execution binding' using errcode='42501';end if;
 if old.image_dispatch_claimed_at is not null and new.image_dispatch_claimed_at is distinct from old.image_dispatch_claimed_at
 then raise exception 'Immutable dispatch claim' using errcode='42501';end if;
 return new;
end $$;
create trigger image_execution_binding_guard before update on furgo_ai.executions for each row execute function furgo_ai.image_execution_binding_guard();

create function furgo_ai.image_execution_context(p_user uuid,p_request uuid,p_images uuid[],p_processing boolean default false,p_lock boolean default true)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;c furgo_ai.conversations%rowtype;m furgo_ai.mode_versions%rowtype;
begin
 if p_lock then select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 else select * into r from furgo_ai.requests where id=p_request and user_id=p_user;end if;
 if r.id is null then raise exception 'Image request unavailable' using errcode='42501';end if;
 if p_lock then perform furgo_ai.consent_lock(p_user,r.service_id,false);select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 else select * into c from furgo_ai.conversations where id=r.conversation_id;end if;
 if ((p_lock and r.state<>(case when p_processing then 'processing' else 'created' end)) or (not p_lock and r.state not in ('created','processing','completed','failed','recovery_pending'))) or c.generation is distinct from r.conversation_generation
 or furgo_ai.allowed(p_user,r.service_id) is not true or furgo_ai.consent_allowed(p_user,r.service_id) is not true
 or furgo_ai.owned_conversation(p_user,c.id) is not true or (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true)
 or p_images is null or cardinality(p_images) not between 1 and 3 or array_position(p_images,null) is not null
 or r.image_binding is distinct from p_images or (select count(distinct x) from unnest(p_images)x)<>cardinality(p_images)
 then raise exception 'Image authorization expired' using errcode='42501';end if;
 if p_lock then perform 1 from furgo_ai.image_attachments where id=any(p_images) order by id for update;end if;
 if (select count(*) from furgo_ai.image_attachments a where a.id=any(p_images) and a.user_id=p_user and a.request_id=r.id
 and a.service_id=r.service_id and a.conversation_id=r.conversation_id and a.generation=r.conversation_generation
 and a.pet_provenance is not distinct from r.selected_pet_id and a.state='ready' and a.expires_at>clock_timestamp())<>cardinality(p_images)
 then raise exception 'Image unavailable' using errcode='42501';end if;
 if (select count(*) from furgo_ai.image_writers w join furgo_ai.image_writer_dispatches d on d.writer_id=w.id join furgo_ai.image_terminal_receipts t on t.writer_id=w.id and t.dispatch_token=d.token where w.attachment_id=any(p_images))<>cardinality(p_images) then raise exception 'Verified image integrity required' using errcode='42501';end if;
 select m0.* into m from furgo_ai.services s join furgo_ai.mode_versions m0 on m0.service_id=s.service_id and m0.config_version=s.active_version
 where s.service_id=r.service_id and s.active_version=r.config_version and m0.mode=r.mode and m0.enabled;
 if m.model_id is distinct from (case r.mode when 'instant' then 'gpt-6-luna' else 'gpt-6.1-terra' end)
 or m.reasoning is distinct from (case r.mode when 'instant' then 'none' else 'low' end) or r.pricing_version is null or r.fx_version is null
 then raise exception 'Image configuration changed' using errcode='42501';end if;
 return jsonb_build_object('request',r.id,'user',p_user,'service',r.service_id,'pet',r.selected_pet_id,'conversation',r.conversation_id,
 'generation',r.conversation_generation,'config',r.config_version,'pricing',r.pricing_version,'fx',r.fx_version,
 'mode',r.mode,'model',m.model_id,'effort',m.reasoning,'images',p_images,
 'integrity',(select jsonb_agg(jsonb_build_object('image',x.id,'sha256',w.sha256,'bytes',w.bytes) order by x.n)
 from unnest(p_images) with ordinality x(id,n) join furgo_ai.image_writers w on w.attachment_id=x.id));
end $$;
create function public.furgo_ai_image_count_context(p_user uuid,p_request uuid,p_images uuid[]) returns jsonb
language sql security definer set search_path='' as $$ select furgo_ai.image_execution_context(p_user,p_request,p_images) $$;
create function furgo_ai.record_image_count(p_user uuid,p_request uuid,p_images uuid[],p_identity text,p_context jsonb,p_input integer) returns uuid
language plpgsql security definer set search_path='' as $$ declare ctx jsonb;k uuid;
begin
 ctx:=furgo_ai.image_execution_context(p_user,p_request,p_images);
 if ctx is distinct from p_context then raise exception 'Count context changed' using errcode='42501';end if;
 insert into furgo_ai.image_input_counts(request_id,identity,context,input_tokens)values(p_request,p_identity,ctx,p_input)returning id into k;return k;
end $$;
create function public.furgo_ai_record_image_count(p_user uuid,p_request uuid,p_images uuid[],p_identity text,p_context jsonb,p_input integer) returns uuid
language plpgsql security definer set search_path='' as $$ begin
 if furgo_ai.image_accounting_eligible(p_context->>'model') is not true then raise exception 'Production image accounting unverified' using errcode='42501';end if;
 return furgo_ai.record_image_count(p_user,p_request,p_images,p_identity,p_context,p_input);end $$;

-- Preserve one canonical original reservation body privately; both paths delegate to it.
-- Replace public RPCs in place so existing callers retain their function identities.
create function furgo_ai.reserve_execution_base(p_user uuid,p_request uuid,p_input integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; e furgo_ai.executions%rowtype;
 b numeric; n integer; minimum integer; maximum integer; cost numeric; snap jsonb;
begin
 if p_input is null or p_input not between 1 and 4000 then raise exception 'Invalid input budget' using errcode='22023'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 if furgo_ai.allowed(p_user,r.service_id) is not true or furgo_ai.consent_allowed(p_user,r.service_id) is not true
   or not exists(select from furgo_ai.conversations c where c.id=r.conversation_id
     and c.generation=r.conversation_generation and furgo_ai.owned_conversation(p_user,c.id))
   or (r.selected_pet_id is not null and not furgo_ai.pet_owned(p_user,r.selected_pet_id))
 then raise exception 'Authorization expired' using errcode='42501'; end if;
 insert into furgo_ai.energy_wallets(user_id,service_id) values(p_user,r.service_id) on conflict do nothing;
 select balance into b from furgo_ai.energy_wallets where user_id=p_user and service_id=r.service_id for update;
 select * into e from furgo_ai.executions where request_id=p_request for update;
 if found then return jsonb_build_object('dispatch',false,'state',e.state); end if;
 if exists(select from furgo_ai.executions where user_id=p_user and service_id=r.service_id
   and state in ('dispatched','captured','unknown')) then raise exception 'Wallet busy' using errcode='55000'; end if;
 if (select count(*) from furgo_ai.executions where user_id=p_user and service_id=r.service_id
   and dispatched_at>clock_timestamp()-interval '1 minute')>=10
 or (select count(*) from furgo_ai.executions where user_id=p_user and service_id=r.service_id
   and dispatched_at>clock_timestamp()-interval '1 hour')>=100
 then raise exception 'Rate limited' using errcode='54000'; end if;
 if not exists(select from furgo_ai.mode_versions m where m.service_id=r.service_id
   and m.config_version=r.config_version and m.mode=r.mode
   and m.model_id=case r.mode when 'instant' then 'gpt-6-luna' else 'gpt-6.1-terra' end
   and m.reasoning=case r.mode when 'instant' then 'none' else 'low' end)
 then raise exception 'Model unavailable' using errcode='42501'; end if;
 if r.parent_id is not null and (
   not exists(select from furgo_ai.requests parent join furgo_ai.executions pe on pe.request_id=parent.id
     where parent.id=r.parent_id and parent.user_id=p_user and parent.service_id=r.service_id
       and parent.mode=r.mode and ((pe.state='settled' and pe.outcome='limit') or
         (pe.state='paused' and parent.fingerprint=r.fingerprint)))
   or exists(select from furgo_ai.requests child join furgo_ai.executions ce on ce.request_id=child.id
     where child.parent_id=r.parent_id and child.id<>r.id and ce.state<>'paused')
 ) then raise exception 'Continuation unavailable' using errcode='42501'; end if;
 if not exists(select from furgo_ai.services s join furgo_ai.mode_versions m
   on m.service_id=s.service_id and m.config_version=s.active_version
   where s.service_id=r.service_id and m.mode=r.mode and m.enabled
    and m.model_id=case r.mode when 'instant' then 'gpt-6-luna' else 'gpt-6.1-terra' end
    and m.reasoning=case r.mode when 'instant' then 'none' else 'low' end)
 then raise exception 'Model unavailable' using errcode='42501'; end if;
 if r.pricing_version is null or r.fx_version is null then raise exception 'Pricing unavailable' using errcode='22023'; end if;
 minimum:=case r.mode when 'instant' then 128 else 256 end;
 maximum:=case r.mode when 'instant' then 400 else 800 end;
 snap:=public.furgo_ai_calculate_cost(p_request,p_input,0,minimum);
 cost:=(snap->>'buffered_energy')::numeric;
 if cost>b then
   insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,max_output,input_bound)
    values(p_request,p_user,r.service_id,'paused',snap,0,minimum,p_input)
    on conflict(request_id) do update set snapshot=excluded.snapshot,input_bound=excluded.input_bound,updated_at=clock_timestamp();
   return jsonb_build_object('dispatch',false,'state','paused','additional_energy',(cost-b)::text);
 end if;
 n:=minimum;
 while n<maximum loop
   snap:=public.furgo_ai_calculate_cost(p_request,p_input,0,n+1);
   exit when (snap->>'buffered_energy')::numeric>b;
   n:=n+1;
 end loop;
 snap:=public.furgo_ai_calculate_cost(p_request,p_input,0,n);
 cost:=(snap->>'buffered_energy')::numeric;
 update furgo_ai.energy_wallets set balance=balance-cost where user_id=p_user and service_id=r.service_id;
 insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,max_output,input_bound,dispatched_at)
 values(p_request,p_user,r.service_id,'dispatched',snap,cost,n,p_input,clock_timestamp())
 on conflict(request_id) do update set state='dispatched',snapshot=excluded.snapshot,reserved=excluded.reserved,
 max_output=excluded.max_output,input_bound=excluded.input_bound,dispatched_at=excluded.dispatched_at,updated_at=clock_timestamp();
 update furgo_ai.requests set state='processing',updated_at=clock_timestamp() where id=p_request;
 return jsonb_build_object('dispatch',true,'mode',r.mode,'maxOutput',n);
end;
$$;
create or replace function public.furgo_ai_reserve_execution(p_user uuid,p_request uuid,p_input integer) returns jsonb
language plpgsql security definer set search_path='' as $$ declare r furgo_ai.requests%rowtype;begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if cardinality(r.image_binding)>0 or exists(select from furgo_ai.requests parent where parent.id=r.parent_id and cardinality(parent.image_binding)>0) then raise exception 'Image count required' using errcode='42501';end if;
 return furgo_ai.reserve_execution_base(p_user,p_request,p_input);end $$;
create function furgo_ai.reserve_image_execution(p_user uuid,p_request uuid,p_count uuid,p_identity text) returns jsonb
language plpgsql security definer set search_path='' as $$ declare k furgo_ai.image_input_counts%rowtype;ctx jsonb;g jsonb;r furgo_ai.requests%rowtype;begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.id is null then raise exception 'Request unavailable' using errcode='42501';end if;
 if exists(select from furgo_ai.executions where request_id=p_request) then
   if not exists(select from furgo_ai.executions where request_id=p_request and image_count_id=p_count and image_input_identity=p_identity)
   then raise exception 'Input binding conflict' using errcode='23505';end if;
   return jsonb_build_object('dispatch',false,'state',(select state from furgo_ai.executions where request_id=p_request));
 end if;
 select * into k from furgo_ai.image_input_counts where id=p_count and request_id=p_request and identity=p_identity;
 if k.id is null or k.expires_at<=clock_timestamp() then raise exception 'Count unavailable' using errcode='42501';end if;
 ctx:=furgo_ai.image_execution_context(p_user,p_request,r.image_binding);
 if ctx is distinct from k.context then raise exception 'Stale count context' using errcode='42501';end if;
 g:=furgo_ai.reserve_execution_base(p_user,p_request,k.input_tokens);
 update furgo_ai.executions set image_count_id=k.id,image_input_identity=k.identity where request_id=p_request;
 return g||jsonb_build_object('identity',k.identity);
end $$;
create function public.furgo_ai_reserve_image_execution(p_user uuid,p_request uuid,p_count uuid,p_identity text) returns jsonb
language plpgsql security definer set search_path='' as $$ begin
 if not exists(select from furgo_ai.image_input_counts where id=p_count and furgo_ai.image_accounting_eligible(context->>'model'))
 then raise exception 'Production image accounting unverified' using errcode='42501';end if;
 return furgo_ai.reserve_image_execution(p_user,p_request,p_count,p_identity);end $$;
create function furgo_ai.claim_image_dispatch(p_user uuid,p_request uuid,p_count uuid,p_identity text) returns boolean
language plpgsql security definer set search_path='' as $$ declare r furgo_ai.requests%rowtype;k furgo_ai.image_input_counts%rowtype;ctx jsonb;begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 ctx:=furgo_ai.image_execution_context(p_user,p_request,r.image_binding,true);
 select * into k from furgo_ai.image_input_counts where id=p_count and request_id=p_request and identity=p_identity;
 if k.id is null or k.expires_at<=clock_timestamp() or k.context is distinct from ctx then raise exception 'Dispatch count changed' using errcode='42501';end if;
 update furgo_ai.executions set image_dispatch_claimed_at=clock_timestamp() where request_id=p_request and state='dispatched'
 and image_count_id=k.id and image_input_identity=k.identity and image_dispatch_claimed_at is null and stop_requested_at is null;
 return found;
end $$;
create function public.furgo_ai_claim_image_dispatch(p_user uuid,p_request uuid,p_count uuid,p_identity text) returns boolean
language plpgsql security definer set search_path='' as $$ begin
 if not exists(select from furgo_ai.image_input_counts where id=p_count and furgo_ai.image_accounting_eligible(context->>'model'))
 then raise exception 'Production image accounting unverified' using errcode='42501';end if;
 return furgo_ai.claim_image_dispatch(p_user,p_request,p_count,p_identity);end $$;
-- Disclosure/capture use the same image fences without upgrading historical view permission.
create function furgo_ai.execution_authorized_base(p_request uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;
begin
 select * into r from furgo_ai.requests where id=p_request;
 if not found then return false; end if;
 perform furgo_ai.consent_lock(r.user_id,r.service_id,false);
 return furgo_ai.allowed(r.user_id,r.service_id) is true
  and furgo_ai.consent_allowed(r.user_id,r.service_id) is true
  and exists(select from furgo_ai.conversations c where c.id=r.conversation_id
    and c.generation=r.conversation_generation and furgo_ai.owned_conversation(r.user_id,c.id))
  and (r.selected_pet_id is null or furgo_ai.pet_owned(r.user_id,r.selected_pet_id))
  and exists(select from furgo_ai.services s join furgo_ai.mode_versions m
   on m.service_id=s.service_id and m.config_version=s.active_version
   where s.service_id=r.service_id and m.mode=r.mode and m.enabled
   and m.model_id=case r.mode when 'instant' then 'gpt-6-luna' else 'gpt-6.1-terra' end
   and m.reasoning=case r.mode when 'instant' then 'none' else 'low' end);
end;
$$;
create or replace function public.furgo_ai_execution_authorized(p_request uuid) returns boolean
language plpgsql security definer set search_path='' as $$ declare r furgo_ai.requests%rowtype;e furgo_ai.executions%rowtype;k furgo_ai.image_input_counts%rowtype;begin
 if furgo_ai.execution_authorized_base(p_request) is not true then return false;end if;
 select * into r from furgo_ai.requests where id=p_request;select * into e from furgo_ai.executions where request_id=p_request;
 if e.image_count_id is null then return cardinality(r.image_binding) is null or cardinality(r.image_binding)=0;end if;
 select * into k from furgo_ai.image_input_counts where id=e.image_count_id;
 return k.context=furgo_ai.image_execution_context(r.user_id,r.id,r.image_binding,r.state='processing',false);
 exception when insufficient_privilege then return false;
end $$;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function furgo_ai.image_accounting_eligible(text),furgo_ai.image_execution_binding_guard(),
 furgo_ai.image_execution_context(uuid,uuid,uuid[],boolean,boolean),furgo_ai.record_image_count(uuid,uuid,uuid[],text,jsonb,integer),
 furgo_ai.reserve_execution_base(uuid,uuid,integer),furgo_ai.reserve_image_execution(uuid,uuid,uuid,text),
 furgo_ai.claim_image_dispatch(uuid,uuid,uuid,text),furgo_ai.execution_authorized_base(uuid) from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_reserve_execution(uuid,uuid,integer),public.furgo_ai_execution_authorized(uuid),
 public.furgo_ai_image_count_context(uuid,uuid,uuid[]),public.furgo_ai_record_image_count(uuid,uuid,uuid[],text,jsonb,integer),
 public.furgo_ai_reserve_image_execution(uuid,uuid,uuid,text),public.furgo_ai_claim_image_dispatch(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_reserve_execution(uuid,uuid,integer),public.furgo_ai_execution_authorized(uuid),
 public.furgo_ai_image_count_context(uuid,uuid,uuid[]),public.furgo_ai_record_image_count(uuid,uuid,uuid[],text,jsonb,integer),
 public.furgo_ai_reserve_image_execution(uuid,uuid,uuid,text),public.furgo_ai_claim_image_dispatch(uuid,uuid,uuid,text) to service_role;
commit;
