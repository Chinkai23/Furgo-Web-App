-- WP09.7R: count and generation are separate durable provider attempts.
-- Counting is free: https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens
-- No counters, balances, reservations, pricing, activation or existing history reset.
begin;
create table furgo_ai.text_count_attempts (
 request_id uuid primary key references furgo_ai.requests(id),
 user_id uuid not null, service_id text not null check(service_id in ('pet_assistant','nutritionist')),
 mode text not null check(mode in ('instant','think')),
 identity text not null check(identity ~ '^[0-9a-f]{64}$'),
 provenance text not null check(provenance in ('mock','real')),
 state text not null default 'claimed' check(state in ('claimed','counted','rejected','unknown')),
 input_tokens integer check(input_tokens between 1 and 4000),
 claimed_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '10 minutes'),
 stop_requested_at timestamptz,
 check((state='counted')=(input_tokens is not null))
);
alter table furgo_ai.text_count_attempts enable row level security;
create index text_count_rate on furgo_ai.text_count_attempts(user_id,service_id,claimed_at);
create function furgo_ai.guard_text_count() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Count evidence retained'; end if;
 if row(new.request_id,new.user_id,new.service_id,new.mode,new.identity,new.provenance,new.claimed_at,new.expires_at)
   is distinct from row(old.request_id,old.user_id,old.service_id,old.mode,old.identity,old.provenance,old.claimed_at,old.expires_at)
 or (old.stop_requested_at is not null and new.stop_requested_at is distinct from old.stop_requested_at)
 or (row(new.state,new.input_tokens) is distinct from row(old.state,old.input_tokens)
     and (old.state<>'claimed' or new.state='claimed'))
 then raise exception 'Count evidence immutable'; end if;
 return new;
end $$;
create trigger text_count_immutable before update or delete on furgo_ai.text_count_attempts
 for each row execute function furgo_ai.guard_text_count();

create function public.furgo_ai_text_count_claim(p_user uuid,p_request uuid,p_mode text,p_identity text,p_provenance text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a furgo_ai.acceptance_round%rowtype;r furgo_ai.requests%rowtype;c furgo_ai.text_count_attempts%rowtype;
begin
 if p_identity is null or p_identity!~'^[0-9a-f]{64}$' or p_provenance is null or p_provenance not in ('mock','real') then raise exception 'Invalid count identity';end if;
 select * into strict a from furgo_ai.acceptance_round where id for update;
 if not a.enabled then raise exception 'Acceptance disabled';end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if r.id is null or r.mode is distinct from p_mode or public.furgo_ai_execution_authorized(p_request) is not true
 then raise exception 'Request unavailable' using errcode='42501';end if;
 -- Serialize with deletion of the qualifying owned pet during this claim.
 perform 1 from public.pet_profiles where user_id=p_user order by id limit 1 for share;
 if not found then raise exception 'Add a pet profile' using errcode='42501';end if;
 select * into c from furgo_ai.text_count_attempts where request_id=p_request;
 if found then
  if row(c.identity,c.mode,c.provenance) is distinct from row(p_identity,p_mode,p_provenance) then raise exception 'Count identity conflict';end if;
  return jsonb_build_object('dispatch',false,'state',coalesce((select state from furgo_ai.executions where request_id=p_request),'recovery_pending'));
 end if;
 if exists(select from furgo_ai.executions where request_id=p_request) then return jsonb_build_object('dispatch',false,'state','execution_exists');end if;
 if a.requests>=100 or a.authorized_usd>=0.50 then raise exception 'Acceptance limit';end if;
 if (select count(*) from furgo_ai.text_count_attempts where user_id=p_user and service_id=r.service_id and claimed_at>clock_timestamp()-interval '1 minute')>=10
 or (select count(*) from furgo_ai.text_count_attempts where user_id=p_user and service_id=r.service_id and claimed_at>clock_timestamp()-interval '1 hour')>=100
 then raise exception 'Rate limited';end if;
 insert into furgo_ai.text_count_attempts(request_id,user_id,service_id,mode,identity,provenance)values(p_request,p_user,r.service_id,r.mode,p_identity,p_provenance);
 update furgo_ai.acceptance_round set requests=requests+1 where id;
 return jsonb_build_object('dispatch',true,'cost_usd','0');
end $$;

create function public.furgo_ai_text_count_record(p_user uuid,p_request uuid,p_identity text,p_input integer,p_state text)
returns void language plpgsql security definer set search_path='' as $$
declare c furgo_ai.text_count_attempts%rowtype;
begin
 select * into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity then raise exception 'Count unavailable';end if;
 if p_state is null or p_state not in ('counted','rejected','unknown') or (p_state='counted' and (p_input is null or p_input not between 1 and 4000))
 or (p_state<>'counted' and p_input is not null) then raise exception 'Invalid count result';end if;
 if c.state<>'claimed' then
  if row(c.state,c.input_tokens) is distinct from row(p_state,p_input) then raise exception 'Count result conflict';end if;
  return;
 end if;
 if p_state='counted' and (c.expires_at<=clock_timestamp() or c.stop_requested_at is not null or public.furgo_ai_execution_authorized(p_request) is not true)
 then raise exception 'Count authorization expired' using errcode='42501';end if;
 update furgo_ai.text_count_attempts set state=p_state,input_tokens=p_input where request_id=p_request;
end $$;

-- Preserve the exact generation/Energy algorithm; only its new trusted wrapper
-- can call it. Old deployed callers fail closed until the counted patch deploys.
alter function public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text) set schema furgo_ai;
alter function furgo_ai.furgo_ai_acceptance_reserve(uuid,uuid,integer,text) rename to counted_generation_base;
revoke all on function furgo_ai.counted_generation_base(uuid,uuid,integer,text) from public,anon,authenticated,service_role;
create function public.furgo_ai_acceptance_reserve(p_user uuid,p_request uuid,p_input integer,p_provenance text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin raise exception 'Qualified count identity required';end $$;

create function public.furgo_ai_acceptance_reserve_counted(p_user uuid,p_request uuid,p_identity text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c furgo_ai.text_count_attempts%rowtype;
begin
 -- Keep the established global-round -> request lock order.
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.requests where id=p_request and user_id=p_user for update;
 select * into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity or c.state<>'counted' or c.stop_requested_at is not null or c.expires_at<=clock_timestamp()
 then raise exception 'Qualified count unavailable';end if;
 return furgo_ai.counted_generation_base(p_user,p_request,c.input_tokens,c.provenance);
end $$;
create function public.furgo_ai_acceptance_claim_counted(p_user uuid,p_request uuid,p_identity text)
returns boolean language plpgsql security definer set search_path='' as $$
declare c furgo_ai.text_count_attempts%rowtype;
begin
 perform 1 from furgo_ai.acceptance_round where id for update;
 perform 1 from furgo_ai.requests where id=p_request and user_id=p_user for update;
 select * into c from furgo_ai.text_count_attempts where request_id=p_request and user_id=p_user for update;
 if c.request_id is null or c.identity is distinct from p_identity or c.state<>'counted' or c.stop_requested_at is not null or c.expires_at<=clock_timestamp()
 then return false;end if;
 return public.furgo_ai_acceptance_claim(p_request);
end $$;

-- Extend Stop only for the newly introduced pre-Energy count phase.
alter function public.furgo_ai_stop_request(uuid,text,uuid,uuid) set schema furgo_ai;
alter function furgo_ai.furgo_ai_stop_request(uuid,text,uuid,uuid) rename to stop_request_generation_base;
revoke all on function furgo_ai.stop_request_generation_base(uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
create function public.furgo_ai_stop_request(p_request uuid,p_service text,p_conversation uuid,p_pet uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=auth.uid() and service_id=p_service
 and conversation_id=p_conversation and selected_pet_id is not distinct from p_pet for update;
 if not found or public.furgo_ai_execution_authorized(p_request) is not true then raise exception 'Request unavailable' using errcode='42501';end if;
 if not exists(select from furgo_ai.executions where request_id=p_request) then
  update furgo_ai.text_count_attempts set stop_requested_at=coalesce(stop_requested_at,clock_timestamp()) where request_id=p_request;
  return found;
 end if;
 return furgo_ai.stop_request_generation_base(p_request,p_service,p_conversation,p_pet);
end $$;
revoke all on furgo_ai.text_count_attempts from public,anon,authenticated,service_role;
revoke all on function furgo_ai.guard_text_count() from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text),public.furgo_ai_text_count_record(uuid,uuid,text,integer,text),
 public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text),public.furgo_ai_acceptance_claim_counted(uuid,uuid,text),public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_text_count_claim(uuid,uuid,text,text,text),public.furgo_ai_text_count_record(uuid,uuid,text,integer,text),
 public.furgo_ai_acceptance_reserve_counted(uuid,uuid,text),public.furgo_ai_acceptance_claim_counted(uuid,uuid,text) to service_role;
revoke all on function public.furgo_ai_stop_request(uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_stop_request(uuid,text,uuid,uuid) to authenticated;
commit;
