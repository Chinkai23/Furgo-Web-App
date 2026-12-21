-- New disposable fixture only; never run against the retained WP06A.8A environment.
-- Explicitly models a pre-migration uncertain row. No real object or terminal proof is asserted.
begin;
create function pg_temp.denied(q text) returns void language plpgsql as $$
begin begin execute q; exception when sqlstate '55000' then return; end;raise exception 'Expected fail-closed legacy denial';end $$;
create temp table legacy_case as select gen_random_uuid() id;
insert into furgo_ai.image_upload_attempts(attachment_id,object_path,state,provenance_version)
select id,'legacy-contract-only/'||id||'.jpg','uncertain',0 from legacy_case;
insert into furgo_ai.image_cleanup_queue(object_path,attachment_id,reserved_bytes)
select 'legacy-contract-only/'||id||'.jpg',id,22 from legacy_case;
update furgo_ai.image_capacity set reserved_bytes=reserved_bytes+22;
create temp table before_proof as select (select to_jsonb(t) from furgo_ai.image_upload_attempts t where attachment_id=(select id from legacy_case)) attempt,
 (select reserved_bytes from furgo_ai.image_capacity) reserved;
grant select on legacy_case to service_role;
set local role service_role;
-- Caller has no terminal proof; a service-role assertion is insufficient.
select pg_temp.denied(format('select public.furgo_ai_image_upload_outcome(%L,%L,''settled'')',id,'legacy-contract-only/'||id||'.jpg')) from pg_temp.legacy_case;
select pg_temp.denied(format('select public.furgo_ai_image_cleanup_claim(%L,%L)', 'legacy-contract-only/'||id||'.jpg',id)) from pg_temp.legacy_case;
reset role;
do $$ begin
 if (select to_jsonb(t) from furgo_ai.image_upload_attempts t where attachment_id=(select id from legacy_case)) is distinct from (select attempt from before_proof) then raise exception 'Legacy attempt changed'; end if;
 if (select reserved_bytes from furgo_ai.image_capacity)<>(select reserved from before_proof) then raise exception 'Legacy reservation released'; end if;
 raise notice 'PASS legacy provenance=0 uncertain attempt and reservation remain unchanged; service assertion and cleanup claim denied';
end $$;
rollback;
