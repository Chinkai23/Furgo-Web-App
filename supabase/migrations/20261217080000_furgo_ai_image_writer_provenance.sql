-- WP06A.8B.1. No terminal evidence is fabricated for existing upload attempts.
begin;
alter table furgo_ai.image_upload_attempts add column provenance_version integer not null default 0 check(provenance_version in (0,1));
alter table furgo_ai.image_upload_attempts alter column provenance_version set default 1;
create table furgo_ai.image_receipt_verifiers (
 id uuid primary key, secret bytea not null check(octet_length(secret)=32), created_at timestamptz not null default clock_timestamp()
);
-- Provision keys through trusted deployment tooling, separately from application roles.
-- No initial key, key reader RPC, or administrative settlement bypass is installed.
create table furgo_ai.image_writers (
 id uuid primary key default gen_random_uuid(), attachment_id uuid not null unique references furgo_ai.image_upload_attempts(attachment_id),
 nonce uuid not null unique default gen_random_uuid(), object_path text not null unique,
 user_id uuid not null, service_id text not null, request_id uuid not null, conversation_id uuid not null,
 conversation_generation bigint not null, pet_id uuid, bytes bigint not null check(bytes between 1 and 10485760),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'), issued_at timestamptz not null default clock_timestamp()
);
create table furgo_ai.image_writer_dispatches (
 writer_id uuid primary key references furgo_ai.image_writers(id), token uuid not null unique default gen_random_uuid(),
 dispatched_at timestamptz not null default clock_timestamp(), unique(writer_id,token)
);
create table furgo_ai.image_terminal_receipts (
 writer_id uuid primary key references furgo_ai.image_writers(id), receipt_id uuid not null unique,
 dispatch_token uuid not null, verifier_id uuid not null references furgo_ai.image_receipt_verifiers(id),
 object_id uuid not null, object_version uuid not null, http_status integer not null check(http_status in (200,201)),
 proof text not null, signature text not null check(signature ~ '^[0-9a-f]{64}$'),
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(writer_id,dispatch_token) references furgo_ai.image_writer_dispatches(writer_id,token)
);
do $$ declare t text; begin
 foreach t in array array['image_receipt_verifiers','image_writers','image_writer_dispatches','image_terminal_receipts'] loop
  execute format('alter table furgo_ai.%I enable row level security',t);
  execute format('revoke all on furgo_ai.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger immutable_writer_record before update or delete on furgo_ai.%I for each row execute function furgo_ai.immutable_record()',t);
 end loop;
end $$;
-- Same owner/service/consent/request/generation fence for both preparation and consumption.
create function furgo_ai.image_writer_live(p_user uuid,p_id uuid) returns furgo_ai.image_attachments
language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_id and user_id=p_user for update;
 if not found or a.state<>'pending' or a.expires_at<=clock_timestamp() or a.created_at<=clock_timestamp()-interval '1 hour' then raise exception 'Writer unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id and user_id=p_user for update;
 if not found then raise exception 'Writer unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
 if not found or r.state<>'created' or r.service_id<>a.service_id or r.conversation_id<>a.conversation_id or
 c.generation is distinct from a.generation or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,a.service_id) is not true or
 furgo_ai.consent_allowed(p_user,a.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then
 raise exception 'Writer unavailable' using errcode='42501'; end if;
 return a;
end $$;
revoke all on function furgo_ai.image_writer_live(uuid,uuid) from public,anon,authenticated,service_role;
create function public.furgo_ai_image_writer_prepare(p_user uuid,p_id uuid,p_path text,p_sha256 text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; t furgo_ai.image_upload_attempts%rowtype; w furgo_ai.image_writers%rowtype;
begin
 if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'Invalid digest' using errcode='22023'; end if;
 a:=furgo_ai.image_writer_live(p_user,p_id);
 select * into t from furgo_ai.image_upload_attempts where attachment_id=p_id for update;
 if not found or t.provenance_version<>1 or t.state<>'in_flight' or t.object_path is distinct from p_path or a.object_path is distinct from p_path then raise exception 'Writer unavailable' using errcode='55000'; end if;
 if exists(select from furgo_ai.image_writers where attachment_id=p_id) then raise exception 'Writer already issued' using errcode='55000'; end if;
 insert into furgo_ai.image_writers(attachment_id,object_path,user_id,service_id,request_id,conversation_id,conversation_generation,pet_id,bytes,sha256)
 values(a.id,a.object_path,a.user_id,a.service_id,a.request_id,a.conversation_id,a.generation,a.pet_provenance,a.reserved_bytes,p_sha256) returning * into w;
 return jsonb_build_object('writer',w.id,'attempt',w.attachment_id,'nonce',w.nonce,'path',w.object_path,'bytes',w.bytes,'sha256',w.sha256);
end $$;
create function public.furgo_ai_image_writer_dispatch(p_user uuid,p_writer uuid,p_nonce uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w furgo_ai.image_writers%rowtype; t furgo_ai.image_upload_attempts%rowtype; d furgo_ai.image_writer_dispatches%rowtype;
begin
 select * into w from furgo_ai.image_writers where id=p_writer and user_id=p_user;
 if not found or w.nonce is distinct from p_nonce then raise exception 'Writer unavailable' using errcode='42501'; end if;
 perform furgo_ai.image_writer_live(p_user,w.attachment_id);
 select * into t from furgo_ai.image_upload_attempts where attachment_id=w.attachment_id for update;
 if t.state<>'in_flight' or t.provenance_version<>1 or exists(select from furgo_ai.image_writer_dispatches where writer_id=w.id) then raise exception 'Dispatch already consumed or fenced' using errcode='55000'; end if;
 insert into furgo_ai.image_writer_dispatches(writer_id) values(w.id) returning * into d;
 return jsonb_build_object('writer',w.id,'attempt',w.attachment_id,'nonce',w.nonce,'path',w.object_path,'bytes',w.bytes,'sha256',w.sha256,'token',d.token);
end $$;
-- Canonical, versioned proof. HMAC key never readable by service_role, customers or staff.
-- The trusted verifier signs only the actual original single-dispatch successful response.
create function public.furgo_ai_image_terminal_receipt(p_writer uuid,p_attempt uuid,p_nonce uuid,p_token uuid,p_verifier uuid,p_receipt uuid,p_object uuid,p_version uuid,p_status integer,p_signature text) returns boolean
language plpgsql security definer set search_path='' as $$
declare w furgo_ai.image_writers%rowtype; t furgo_ai.image_upload_attempts%rowtype; k bytea; proof text; expected text; prior furgo_ai.image_terminal_receipts%rowtype;
begin
 select * into w from furgo_ai.image_writers where id=p_writer;
 if not found or w.attachment_id is distinct from p_attempt or w.nonce is distinct from p_nonce or
 p_token is null or p_verifier is null or p_receipt is null or p_object is null or p_version is null or p_status is null or p_status not in (200,201) then raise exception 'Receipt unavailable' using errcode='42501'; end if;
 select * into t from furgo_ai.image_upload_attempts where attachment_id=p_attempt for update;
 if not found or t.provenance_version<>1 or not exists(select from furgo_ai.image_writer_dispatches where writer_id=w.id and token=p_token) then raise exception 'Receipt unavailable' using errcode='42501'; end if;
 proof:=concat_ws(E'\n','furgo-image-terminal-v1',p_verifier::text,w.id::text,p_attempt::text,w.object_path,w.nonce::text,p_token::text,w.sha256,w.bytes::text,p_object::text,p_version::text,p_status::text,p_receipt::text);
 select secret into k from furgo_ai.image_receipt_verifiers where id=p_verifier;
 if k is null or p_signature is null or p_signature !~ '^[0-9a-f]{64}$' then raise exception 'Receipt unavailable' using errcode='42501'; end if;
 expected:=encode(extensions.hmac(convert_to(proof,'UTF8'),k,'sha256'),'hex');
 if expected<>p_signature then raise exception 'Receipt unavailable' using errcode='42501'; end if;
 select * into prior from furgo_ai.image_terminal_receipts where writer_id=w.id;
 if found then
  if prior.proof=proof and prior.signature=p_signature then return true; end if;
  raise exception 'Conflicting receipt' using errcode='55000';
 end if;
 if t.state='settled' then raise exception 'Stale receipt' using errcode='55000'; end if;
 insert into furgo_ai.image_terminal_receipts(writer_id,receipt_id,dispatch_token,verifier_id,object_id,object_version,http_status,proof,signature)
 values(w.id,p_receipt,p_token,p_verifier,p_object,p_version,p_status,proof,p_signature);
 return true;
end $$;
create or replace function public.furgo_ai_image_upload_outcome(p_id uuid,p_path text,p_outcome text) returns text
language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_upload_attempts%rowtype;
begin
 if p_outcome is null or p_outcome not in ('settled','uncertain') then raise exception 'Invalid outcome' using errcode='22023'; end if;
 select * into a from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path for update;
 if not found then raise exception 'Upload unavailable' using errcode='42501'; end if;
 if a.state='settled' then return 'settled'; end if;
 if p_outcome='settled' and (a.provenance_version<>1 or
 not exists(select from furgo_ai.image_writers where attachment_id=p_id) or
 exists(select from furgo_ai.image_writers w left join furgo_ai.image_writer_dispatches d on d.writer_id=w.id left join furgo_ai.image_terminal_receipts r on r.writer_id=w.id and r.dispatch_token=d.token where w.attachment_id=p_id and (d.writer_id is null or r.writer_id is null))) then
 raise exception 'Verified terminal evidence required' using errcode='55000'; end if;
 update furgo_ai.image_upload_attempts set state=p_outcome,outcome_generation=outcome_generation+1,settled_at=case when p_outcome='settled' then clock_timestamp() end where attachment_id=p_id;
 return p_outcome;
end $$;
revoke all on function public.furgo_ai_image_writer_prepare(uuid,uuid,text,text),public.furgo_ai_image_writer_dispatch(uuid,uuid,uuid),public.furgo_ai_image_terminal_receipt(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_image_writer_prepare(uuid,uuid,text,text),public.furgo_ai_image_writer_dispatch(uuid,uuid,uuid),public.furgo_ai_image_terminal_receipt(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,integer,text) to service_role;
commit;
