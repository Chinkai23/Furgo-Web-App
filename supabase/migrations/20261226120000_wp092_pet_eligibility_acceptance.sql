-- WP09.2: additive, disabled acceptance round. No existing customer state changes.
begin;
create function furgo_ai.has_owned_pet(u uuid) returns boolean language sql security definer set search_path='' as $$ select exists(select from public.pet_profiles where user_id=u); $$;
create function public.furgo_ai_pet_eligibility() returns boolean language sql security definer set search_path='' as $$ select auth.uid() is not null and furgo_ai.has_owned_pet(auth.uid()); $$;
revoke all on function public.furgo_ai_pet_eligibility() from public,anon;
grant execute on function public.furgo_ai_pet_eligibility() to authenticated;
create function furgo_ai.require_owned_pet() returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Admission is serialized with deletion of the qualifying profile for this transaction.
 perform 1 from public.pet_profiles where user_id=new.user_id order by id limit 1 for share;
 if not found then raise exception 'Add a pet profile' using errcode='42501'; end if;
 return new;
end $$;
create trigger wp092_request_pet before insert on furgo_ai.requests for each row execute function furgo_ai.require_owned_pet();
create trigger wp092_dispatch_pet before insert or update of state on furgo_ai.executions for each row when (new.state='dispatched') execute function furgo_ai.require_owned_pet();
alter function public.furgo_ai_execution_authorized(uuid) rename to furgo_ai_execution_authorized_wp092_base;
create function public.furgo_ai_execution_authorized(p_request uuid) returns boolean language sql security definer set search_path='' as $$
 select exists(select from furgo_ai.requests r where r.id=p_request and furgo_ai.has_owned_pet(r.user_id)) and public.furgo_ai_execution_authorized_wp092_base(p_request); $$;
revoke all on function public.furgo_ai_execution_authorized(uuid),public.furgo_ai_execution_authorized_wp092_base(uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_execution_authorized(uuid) to service_role;
-- A single lifetime acceptance round; no public configuration/reset API.
create table furgo_ai.acceptance_round(id boolean primary key default true check(id), enabled boolean not null default false, requests integer not null default 0 check(requests between 0 and 100), authorized_usd numeric not null default 0 check(authorized_usd between 0 and 0.50));
insert into furgo_ai.acceptance_round default values;
-- No certification is installed by this migration. Real dispatch therefore fails closed.
-- Certification must cover token bounds, ALL billable categories/premiums, and exact model/settings.
create table furgo_ai.acceptance_certificates(model text primary key, provenance text not null check(provenance in ('mock','real')), evidence text not null check(length(evidence)>0), valid_until timestamptz not null, max_input integer not null check(max_input>=4000), max_output integer not null check(max_output>=800), input_usd numeric not null check(input_usd>=0), cached_usd numeric not null check(cached_usd>=0), output_usd numeric not null check(output_usd>=0), maximum_usd numeric not null check(maximum_usd>0 and maximum_usd<=0.50));
create table furgo_ai.acceptance_permits(request_id uuid primary key references furgo_ai.executions(request_id), provenance text not null, reserved_usd numeric not null, actual_usd numeric, claimed boolean not null default false, rates jsonb not null);
alter table furgo_ai.acceptance_round enable row level security;
alter table furgo_ai.acceptance_certificates enable row level security;
alter table furgo_ai.acceptance_permits enable row level security;
create function public.furgo_ai_acceptance_reserve(p_user uuid,p_request uuid,p_input integer,p_provenance text) returns jsonb language plpgsql security definer set search_path='' as $$
declare g jsonb; c furgo_ai.acceptance_certificates%rowtype; a furgo_ai.acceptance_round%rowtype; m text;
begin
 if p_provenance not in ('mock','real') or p_provenance is null then raise exception 'Invalid provenance'; end if;
 select * into a from furgo_ai.acceptance_round where id for update;
 if not a.enabled then raise exception 'Acceptance disabled'; end if;
 if exists(select from furgo_ai.acceptance_permits where request_id=p_request) then return jsonb_build_object('dispatch',false,'state','acceptance_already_admitted'); end if;
 select case mode when 'instant' then 'gpt-6-luna' else 'gpt-6.1-terra' end into m from furgo_ai.requests where id=p_request and user_id=p_user;
 select * into c from furgo_ai.acceptance_certificates where model=m and provenance=p_provenance and valid_until>clock_timestamp();
 if not found or c.maximum_usd < (c.max_input*greatest(c.input_usd,c.cached_usd)+c.max_output*c.output_usd)/1000000 then raise exception 'Reliable cost authorization unavailable'; end if;
 if a.requests>=100 or a.authorized_usd+c.maximum_usd>0.50 then raise exception 'Acceptance limit'; end if;
 g:=public.furgo_ai_reserve_execution(p_user,p_request,p_input);
 if (g->>'dispatch')::boolean then
  insert into furgo_ai.acceptance_permits values(p_request,p_provenance,c.maximum_usd,null,false,jsonb_build_object('input',c.input_usd,'cached',c.cached_usd,'output',c.output_usd,'max_input',c.max_input,'max_output',c.max_output,'evidence',c.evidence));
  update furgo_ai.acceptance_round set requests=requests+1,authorized_usd=authorized_usd+c.maximum_usd where id;
 end if;
 return g;
end $$;
create function public.furgo_ai_acceptance_claim(p_request uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from furgo_ai.acceptance_round where id and enabled) or not public.furgo_ai_execution_authorized(p_request) then return false; end if;
 update furgo_ai.acceptance_permits set claimed=true where request_id=p_request and not claimed;
 return found;
end $$;
create function furgo_ai.reconcile_acceptance() returns trigger language plpgsql security definer set search_path='' as $$
declare p furgo_ai.acceptance_permits%rowtype; actual numeric;
begin
 select * into p from furgo_ai.acceptance_permits where request_id=new.request_id for update;
 if not found or new.usage is null then return new; end if;
 actual:=(((new.usage->>'input')::numeric-(new.usage->>'cached')::numeric)*(p.rates->>'input')::numeric+(new.usage->>'cached')::numeric*(p.rates->>'cached')::numeric+(new.usage->>'output')::numeric*(p.rates->>'output')::numeric)/1000000;
 if p.actual_usd is not null and p.actual_usd<>actual then raise exception 'Conflicting acceptance usage'; end if;
 update furgo_ai.acceptance_permits set actual_usd=actual where request_id=new.request_id;
 if actual>p.reserved_usd or (new.usage->>'input')::numeric>(p.rates->>'max_input')::numeric or (new.usage->>'output')::numeric>(p.rates->>'max_output')::numeric then update furgo_ai.acceptance_round set enabled=false where id; end if;
 -- Authorized exposure is never recycled, including terminal outcomes and process interruption.
 return new;
end $$;
create trigger wp092_acceptance_usage after update of usage on furgo_ai.executions for each row execute function furgo_ai.reconcile_acceptance();
revoke all on function public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text),public.furgo_ai_acceptance_claim(uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text),public.furgo_ai_acceptance_claim(uuid) to service_role;
revoke all on furgo_ai.acceptance_round,furgo_ai.acceptance_certificates,furgo_ai.acceptance_permits from public,anon,authenticated,service_role;
revoke all on function furgo_ai.has_owned_pet(uuid),furgo_ai.require_owned_pet(),furgo_ai.reconcile_acceptance() from public,anon,authenticated;
commit;
