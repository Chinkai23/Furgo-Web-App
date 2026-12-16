-- WP04 private execution accounting. No rollout or cutover is activated.
begin;
create table furgo_ai.executions (
 request_id uuid primary key references furgo_ai.requests(id) on delete restrict,
 user_id uuid not null, service_id text not null,
 state text not null check(state in ('paused','dispatched','captured','settled','failed','unknown','released')),
 snapshot jsonb not null, reserved numeric(38,8) not null check(reserved>=0),
 charged numeric(38,8) not null default 0 check(charged>=0 and charged<=reserved),
 max_output integer not null, input_bound integer not null,
 usage jsonb, actual_myr numeric, outcome text, dispatched_at timestamptz,
 created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp()
);
create unique index one_active_execution on furgo_ai.executions(user_id,service_id)
 where state in ('dispatched','captured','unknown');
create index execution_rate on furgo_ai.executions(user_id,service_id,dispatched_at);
create table furgo_ai.execution_entries (
 request_id uuid primary key references furgo_ai.executions(request_id),
 user_id uuid not null, service_id text not null, reserved numeric(38,8) not null,
 charged numeric(38,8) not null, released numeric(38,8) not null,
 actual_myr numeric, outcome text not null, created_at timestamptz not null default clock_timestamp(),
 check(charged>=0 and released>=0 and charged+released=reserved)
);
alter table furgo_ai.executions enable row level security;
alter table furgo_ai.execution_entries enable row level security;
create trigger execution_entries_immutable before update or delete on furgo_ai.execution_entries
 for each row execute function furgo_ai.immutable_record();

-- Called exclusively by the trusted server after Auth verification.
create function public.furgo_ai_reserve_execution(p_user uuid,p_request uuid,p_input integer)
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

-- Capture verified usage before settlement. No message content is stored here.
create function public.furgo_ai_capture_usage(p_request uuid,p_usage jsonb,p_outcome text)
returns void language plpgsql security definer set search_path='' as $$
declare e furgo_ai.executions%rowtype;
begin
 if p_outcome not in ('completed','limit','failed','cancelled') then raise exception 'Invalid outcome'; end if;
 select * into strict e from furgo_ai.executions where request_id=p_request for update;
 if e.state in ('captured','settled') then
   if e.usage is distinct from p_usage or e.outcome is distinct from p_outcome then raise exception 'Capture conflict'; end if;
   return;
 end if;
 if e.state not in ('dispatched','unknown') then raise exception 'Execution unavailable'; end if;
 if p_usage is not null then
   if jsonb_typeof(p_usage) is distinct from 'object' or
      jsonb_typeof(p_usage->'input') is distinct from 'number' or
      jsonb_typeof(p_usage->'cached') is distinct from 'number' or
      jsonb_typeof(p_usage->'output') is distinct from 'number' or
      coalesce(p_usage->>'input','') !~ '^[0-9]{1,15}$' or
      coalesce(p_usage->>'cached','') !~ '^[0-9]{1,15}$' or
      coalesce(p_usage->>'output','') !~ '^[0-9]{1,15}$'
   then raise exception 'Invalid usage'; end if;
   if (p_usage->>'cached')::bigint>(p_usage->>'input')::bigint then raise exception 'Invalid usage'; end if;
 end if;
 update furgo_ai.executions set state='captured',usage=p_usage,outcome=p_outcome,updated_at=clock_timestamp()
 where request_id=p_request;
end;
$$;

create function public.furgo_ai_settle_execution(p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e furgo_ai.executions%rowtype; calc jsonb; charge numeric:=0; actual numeric; credit numeric;
begin
 select * into strict e from furgo_ai.executions where request_id=p_request for update;
 if e.state in ('settled','released') then return jsonb_build_object('charged',e.charged::text,'state',e.state); end if;
 if e.state<>'captured' then raise exception 'Capture required'; end if;
 -- WP02 calculator bounds usage to configured model limits; overages beyond
 -- those limits require separate provider-cost reconciliation.
 if e.usage is not null then
   -- Calculate full provider cost from the immutable snapshot, even for overages.
   actual:=(((e.usage->>'input')::numeric-(e.usage->>'cached')::numeric)*(e.snapshot->>'input_usd')::numeric
      +(e.usage->>'cached')::numeric*(e.snapshot->>'cached_usd')::numeric
      +(e.usage->>'output')::numeric*(e.snapshot->>'output_usd')::numeric)
      /1000000*(e.snapshot->>'usd_myr')::numeric;
   calc:=jsonb_build_object('energy',round(actual*(e.snapshot->>'energy_per_myr')::numeric
     *(e.snapshot->>'multiplier')::numeric,8));
   if e.outcome in ('completed','limit','cancelled') then charge:=least(e.reserved,(calc->>'energy')::numeric); end if;
 end if;
 credit:=e.reserved-charge;
 update furgo_ai.energy_wallets set balance=balance+credit where user_id=e.user_id and service_id=e.service_id;
 insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,actual_myr,outcome)
 values(p_request,e.user_id,e.service_id,e.reserved,charge,credit,actual,coalesce(e.outcome,'unknown'));
 update furgo_ai.executions set state='settled',charged=charge,actual_myr=actual,updated_at=clock_timestamp() where request_id=p_request;
 update furgo_ai.requests set state=case when e.outcome in ('completed','limit') then 'completed' else 'failed' end,
   updated_at=clock_timestamp() where id=p_request and state in ('created','processing','recovery_pending');
 return jsonb_build_object('charged',charge::text,'state','settled');
end;
$$;

-- Terminal release is privileged and never redispatches an uncertain request.
create function public.furgo_ai_release_stale(p_request uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare e furgo_ai.executions%rowtype;
begin
 select * into strict e from furgo_ai.executions where request_id=p_request for update;
 if e.state not in ('dispatched','unknown') or e.updated_at>clock_timestamp()-interval '5 minutes' then return false; end if;
 update furgo_ai.energy_wallets set balance=balance+e.reserved where user_id=e.user_id and service_id=e.service_id;
 insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,outcome)
 values(p_request,e.user_id,e.service_id,e.reserved,0,e.reserved,'unknown');
 update furgo_ai.executions set state='released',outcome='unknown',updated_at=clock_timestamp() where request_id=p_request;
 update furgo_ai.requests set state='failed',failure_code='timeout',updated_at=clock_timestamp() where id=p_request;
 return true;
end;
$$;
create function public.furgo_ai_execution_authorized(p_request uuid) returns boolean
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
create function public.furgo_ai_mark_unknown(p_request uuid) returns void
language sql security definer set search_path='' as $$
 update furgo_ai.executions set state='unknown',updated_at=clock_timestamp()
 where request_id=p_request and state='dispatched';
$$;
create function public.furgo_ai_capture_response(p_request uuid,p_text text,p_usage jsonb,p_outcome text)
returns void language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; e furgo_ai.executions%rowtype; valid boolean;
begin
 select * into strict e from furgo_ai.executions where request_id=p_request for update;
 if e.state in ('captured','settled') then return; end if;
 if e.state not in ('dispatched','unknown') then raise exception 'Execution unavailable'; end if;
 select * into strict r from furgo_ai.requests where id=p_request;
 valid:=public.furgo_ai_execution_authorized(p_request);
 if valid and p_outcome in ('completed','limit','cancelled') and char_length(p_text) between 1 and 16000 and nullif(btrim(p_text),'') is not null then
   perform public.furgo_ai_write_message(r.user_id,p_request,'assistant',p_text,r.selected_pet_id);
 else p_outcome:='failed'; end if;
 perform public.furgo_ai_capture_usage(p_request,p_usage,p_outcome);
end;
$$;
revoke all on function public.furgo_ai_execution_authorized(uuid),public.furgo_ai_mark_unknown(uuid),
 public.furgo_ai_capture_response(uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_execution_authorized(uuid),public.furgo_ai_mark_unknown(uuid),
 public.furgo_ai_capture_response(uuid,text,jsonb,text) to service_role;
-- The future scheduler invokes only this bounded, privileged work listing.
create function public.furgo_ai_recovery_candidates() returns setof uuid
language sql security definer set search_path='' as $$
 select request_id from furgo_ai.executions
 where state='captured' or (state in ('dispatched','unknown') and updated_at<clock_timestamp()-interval '5 minutes')
 order by updated_at limit 100;
$$;
revoke all on function public.furgo_ai_recovery_candidates() from public,anon,authenticated;
grant execute on function public.furgo_ai_recovery_candidates() to service_role;
create table furgo_ai.quick_replies (
 request_id uuid primary key references furgo_ai.requests(id), user_id uuid not null,
 service_id text not null, created_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.quick_replies enable row level security;
create function public.furgo_ai_quick_reply(p_user uuid,p_request uuid,p_reply text)
returns boolean language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;
begin
 select * into strict r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||r.service_id,7320));
 if not public.furgo_ai_execution_authorized(p_request) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_reply not in ('Hello! How can I help?', 'You''re welcome!') then raise exception 'Invalid reply'; end if;
 if exists(select from furgo_ai.quick_replies where request_id=p_request) then return false; end if;
 if exists(select from furgo_ai.executions where request_id=p_request) then raise exception 'Request already executed'; end if;
 if (select count(*) from furgo_ai.quick_replies where user_id=p_user and service_id=r.service_id
   and created_at>clock_timestamp()-interval '1 minute')>=20 then raise exception 'Rate limited' using errcode='54000'; end if;
 perform public.furgo_ai_write_message(p_user,p_request,'assistant',p_reply,r.selected_pet_id);
 insert into furgo_ai.quick_replies(request_id,user_id,service_id) values(p_request,p_user,r.service_id);
 update furgo_ai.requests set state='completed',updated_at=clock_timestamp() where id=p_request;
 return true;
end;
$$;
revoke all on function public.furgo_ai_quick_reply(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_quick_reply(uuid,uuid,text) to service_role;
-- Private cumulative checkpoints. Only the current dispatched worker may append.
alter table furgo_ai.executions add column stop_requested_at timestamptz;
create table furgo_ai.stream_checkpoints (
 request_id uuid primary key references furgo_ai.executions(request_id) on delete cascade,
 conversation_id uuid not null references furgo_ai.conversations(id) on delete cascade,
 generation bigint not null, sequence bigint not null check(sequence>0),
 content text not null check(char_length(content) between 1 and 16000),
 updated_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.stream_checkpoints enable row level security;
create function furgo_ai.clear_stream_checkpoints() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.generation is distinct from old.generation then
   delete from furgo_ai.stream_checkpoints where conversation_id=old.id;
 end if;
 return new;
end;
$$;
create trigger clear_stream_checkpoints after update of generation on furgo_ai.conversations
 for each row execute function furgo_ai.clear_stream_checkpoints();

create function public.furgo_ai_checkpoint(p_request uuid,p_sequence bigint,p_text text)
returns boolean language plpgsql security definer set search_path='' as $$
declare e furgo_ai.executions%rowtype; r furgo_ai.requests%rowtype; c furgo_ai.stream_checkpoints%rowtype;
begin
 select * into strict e from furgo_ai.executions where request_id=p_request for update;
 select * into strict r from furgo_ai.requests where id=p_request;
 perform 1 from furgo_ai.conversations where id=r.conversation_id for share;
 if e.state<>'dispatched' or e.stop_requested_at is not null
   or not public.furgo_ai_execution_authorized(p_request) then return false; end if;
 if p_sequence is null or p_sequence<1 or p_text is null or char_length(p_text) not between 1 and 16000
 then raise exception 'Invalid checkpoint'; end if;
 select * into c from furgo_ai.stream_checkpoints where request_id=p_request for update;
 if found then
   if p_sequence=c.sequence and p_text=c.content then return true; end if;
   if p_sequence<>c.sequence+1 or left(p_text,char_length(c.content))<>c.content
   then raise exception 'Checkpoint conflict' using errcode='23505'; end if;
   update furgo_ai.stream_checkpoints set sequence=p_sequence,content=p_text,updated_at=clock_timestamp()
     where request_id=p_request;
 else
   if p_sequence<>1 then raise exception 'Checkpoint sequence conflict'; end if;
   insert into furgo_ai.stream_checkpoints(request_id,conversation_id,generation,sequence,content)
     values(p_request,r.conversation_id,r.conversation_generation,p_sequence,p_text);
 end if;
 return true;
end;
$$;
-- User-facing lifecycle operations use auth.uid(), never a client-supplied owner.
create function public.furgo_ai_request_status(p_request uuid,p_service text,p_conversation uuid,p_pet uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; e furgo_ai.executions%rowtype; c furgo_ai.stream_checkpoints%rowtype;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=auth.uid()
   and service_id=p_service and conversation_id=p_conversation and selected_pet_id is not distinct from p_pet;
 if not found or public.furgo_ai_execution_authorized(p_request) is not true
 then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform 1 from furgo_ai.conversations where id=r.conversation_id for share;
 if public.furgo_ai_execution_authorized(p_request) is not true then raise exception 'Request expired' using errcode='42501'; end if;
 select * into e from furgo_ai.executions where request_id=p_request;
 select * into c from furgo_ai.stream_checkpoints where request_id=p_request and generation=r.conversation_generation;
 return jsonb_build_object('request_id',r.id,'conversation_id',r.conversation_id,'pet_id',r.selected_pet_id,
   'service',r.service_id,'generation',r.conversation_generation,'state',coalesce(e.state,r.state),
   'mode',r.mode,'outcome',e.outcome,'stop_requested',e.stop_requested_at is not null,'sequence',coalesce(c.sequence,0),
   'partial',c.content,'message',(with recursive ancestry as (
     select id,parent_id from furgo_ai.requests where id=r.id
     union all select p.id,p.parent_id from furgo_ai.requests p join ancestry a on p.id=a.parent_id
       where p.user_id=r.user_id and p.service_id=r.service_id and p.conversation_id=r.conversation_id
   ) select m.content from furgo_ai.messages m join ancestry a on a.id=m.request_id
     where m.role='user' and m.generation=r.conversation_generation limit 1),'additional_energy',case when e.state='paused' then
     greatest(0,(e.snapshot->>'buffered_energy')::numeric-coalesce((select balance from furgo_ai.energy_wallets
       where user_id=r.user_id and service_id=r.service_id),0))::text end,
   'response',(select content from furgo_ai.messages where request_id=r.id and role='assistant'));
end;
$$;
create function public.furgo_ai_stop_request(p_request uuid,p_service text,p_conversation uuid,p_pet uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; e furgo_ai.executions%rowtype;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=auth.uid()
   and service_id=p_service and conversation_id=p_conversation and selected_pet_id is not distinct from p_pet;
 if not found or public.furgo_ai_execution_authorized(p_request) is not true
 then raise exception 'Request unavailable' using errcode='42501'; end if;
 select * into e from furgo_ai.executions where request_id=p_request for update;
 if not found or e.state not in ('dispatched','unknown') then return false; end if;
 update furgo_ai.executions set stop_requested_at=coalesce(stop_requested_at,clock_timestamp())
   where request_id=p_request;
 return true;
end;
$$;
-- A paused parent may be explicitly continued with a new request and current prices.
create function public.furgo_ai_link_paused(p_user uuid,p_parent uuid,p_child uuid)
returns void language plpgsql security definer set search_path='' as $$
declare a furgo_ai.requests%rowtype; b furgo_ai.requests%rowtype;
begin
 select * into strict a from furgo_ai.requests where id=p_parent and user_id=p_user for update;
 select * into strict b from furgo_ai.requests where id=p_child and user_id=p_user for update;
 if a.id=b.id or b.state<>'created' or a.service_id<>b.service_id or a.conversation_id<>b.conversation_id or a.mode<>b.mode
   or a.conversation_generation is distinct from b.conversation_generation
   or a.fingerprint<>b.fingerprint or a.selected_pet_id is distinct from b.selected_pet_id
   or public.furgo_ai_execution_authorized(p_child) is not true
   or not exists(select from furgo_ai.executions where request_id=p_parent and state='paused')
 then raise exception 'Invalid continuation' using errcode='42501'; end if;
 if exists(select from furgo_ai.requests where parent_id=p_parent and id<>p_child) then
   raise exception 'Continuation already exists' using errcode='23505'; end if;
 update furgo_ai.requests set parent_id=p_parent where id=p_child and (parent_id is null or parent_id=p_parent);
end;
$$;
revoke all on function public.furgo_ai_checkpoint(uuid,bigint,text),public.furgo_ai_link_paused(uuid,uuid,uuid)
 from public,anon,authenticated;
grant execute on function public.furgo_ai_checkpoint(uuid,bigint,text),public.furgo_ai_link_paused(uuid,uuid,uuid) to service_role;
revoke all on function public.furgo_ai_request_status(uuid,text,uuid,uuid),public.furgo_ai_stop_request(uuid,text,uuid,uuid)
 from public,anon;
grant execute on function public.furgo_ai_request_status(uuid,text,uuid,uuid),public.furgo_ai_stop_request(uuid,text,uuid,uuid)
 to authenticated;
create function public.furgo_ai_worker_active(p_request uuid) returns boolean
language sql security definer set search_path='' as $$
 select exists(select from furgo_ai.executions where request_id=p_request
   and state='dispatched' and stop_requested_at is null)
   and public.furgo_ai_execution_authorized(p_request);
$$;
revoke all on function public.furgo_ai_worker_active(uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_worker_active(uuid) to service_role;
create function public.furgo_ai_begin_paused(p_user uuid,p_service text,p_pet uuid,p_client_request_id uuid,
 p_mode text,p_fingerprint text,p_parent uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; receipt jsonb;
begin
 perform 1 from furgo_ai.requests where id=p_parent and user_id=p_user for update;
 if not found then raise exception 'Parent unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where user_id=p_user and service_id=p_service and client_request_id=p_client_request_id;
 if found then
   if r.parent_id is distinct from p_parent or r.fingerprint<>p_fingerprint or r.mode<>p_mode
     or r.selected_pet_id is distinct from p_pet or public.furgo_ai_execution_authorized(r.id) is not true
   then raise exception 'Continuation conflict' using errcode='42501'; end if;
   return jsonb_build_object('id',r.id,'conversation_id',r.conversation_id,'created',false,
     'state',r.state,'config_version',r.config_version,'pricing_version',r.pricing_version,
     'configuration',furgo_ai.configuration(r.service_id,r.config_version));
 end if;
 receipt:=public.furgo_ai_begin_context_request(p_user,p_service,p_pet,p_client_request_id,p_mode,p_fingerprint,null);
 perform public.furgo_ai_link_paused(p_user,p_parent,(receipt->>'id')::uuid);
 return receipt;
end;
$$;
revoke all on function public.furgo_ai_begin_paused(uuid,text,uuid,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_begin_paused(uuid,text,uuid,uuid,text,text,uuid) to service_role;
create function public.furgo_ai_pending_requests(p_service text,p_conversation uuid,p_pet uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or furgo_ai.allowed(u,p_service) is not true or furgo_ai.consent_allowed(u,p_service) is not true
   or furgo_ai.owned_conversation(u,p_conversation) is not true
 then raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('request_id',q.id,'state',q.state) order by q.created_at desc),'[]'::jsonb)
 into result from (
   select r.id,e.state,r.created_at from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id
   join furgo_ai.conversations c on c.id=r.conversation_id
   where r.user_id=u and r.service_id=p_service and r.conversation_id=p_conversation
    and r.selected_pet_id is not distinct from p_pet and r.conversation_generation=c.generation
    and e.state in ('paused','dispatched','unknown','captured')
    and public.furgo_ai_execution_authorized(r.id) order by r.created_at desc limit 20
 ) q;
 return result;
end;
$$;
revoke all on function public.furgo_ai_pending_requests(text,uuid,uuid) from public,anon;
grant execute on function public.furgo_ai_pending_requests(text,uuid,uuid) to authenticated;
-- Usage capture must pass through response validation.
revoke execute on function public.furgo_ai_capture_usage(uuid,jsonb,text) from service_role;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_reserve_execution(uuid,uuid,integer),
 public.furgo_ai_capture_usage(uuid,jsonb,text),public.furgo_ai_settle_execution(uuid),
 public.furgo_ai_release_stale(uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_reserve_execution(uuid,uuid,integer),
 public.furgo_ai_settle_execution(uuid),
 public.furgo_ai_release_stale(uuid) to service_role;
commit;
