-- QA-only temporary synthetic verifier. Transaction rolls back; never deploy this fixture.
-- Allows historical SQL authorization regressions to model a successful writer under the
-- strengthened contract. This is not connected Storage evidence and is not a recovery bypass.
insert into furgo_ai.image_receipt_verifiers values ('88000000-0000-4000-8000-000000000002',decode(repeat('cd',32),'hex'),clock_timestamp());
create temp table contract_receipts(id uuid primary key,p jsonb);
create function pg_temp.contract_register(p_user uuid,p_request uuid,p_id uuid,p_bytes bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; d jsonb; p jsonb; o uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); rid uuid:=gen_random_uuid(); vid uuid:='88000000-0000-4000-8000-000000000002'; proof text;
begin
 r:=public.furgo_ai_image_register(p_user,p_request,p_id,p_bytes);
 d:=public.furgo_ai_image_writer_prepare(p_user,p_id,r->>'path',repeat('a',64));
 d:=public.furgo_ai_image_writer_dispatch(p_user,(d->>'writer')::uuid,(d->>'nonce')::uuid);
 proof:=concat_ws(E'\n','furgo-image-terminal-v1',vid::text,d->>'writer',p_id::text,d->>'path',d->>'nonce',d->>'token',d->>'sha256',d->>'bytes',o::text,v::text,'200',rid::text);
 p:=d||jsonb_build_object('verifier',vid,'receipt',rid,'object',o,'version',v,'status',200,'signature',encode(extensions.hmac(convert_to(proof,'UTF8'),decode(repeat('cd',32),'hex'),'sha256'),'hex'));
 insert into pg_temp.contract_receipts values(p_id,p);return r;
end $$;
create function pg_temp.contract_outcome(p_id uuid,p_path text,p_outcome text) returns text
language plpgsql security definer set search_path='' as $$
declare p jsonb; begin
 if p_outcome='settled' then
 select r.p into p from pg_temp.contract_receipts r where id=p_id;
 perform public.furgo_ai_image_terminal_receipt((p->>'writer')::uuid,p_id,(p->>'nonce')::uuid,(p->>'token')::uuid,(p->>'verifier')::uuid,(p->>'receipt')::uuid,(p->>'object')::uuid,(p->>'version')::uuid,200,p->>'signature');end if;
 return public.furgo_ai_image_upload_outcome(p_id,p_path,p_outcome);end $$;
