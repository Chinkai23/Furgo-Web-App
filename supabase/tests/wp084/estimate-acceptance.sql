\set ON_ERROR_STOP on
begin;
-- Explicitly synthetic rollback-only provenance and settlements; never externally published.
create function pg_temp.sample(s text,md text,amount numeric,images boolean,eligible boolean,age interval default interval '1 day',outcome text default 'completed')returns uuid language plpgsql as $$declare q furgo_ai.requests;e furgo_ai.executions;t furgo_ai.execution_entries;k uuid:=gen_random_uuid();begin
 select r.*into q from furgo_ai.requests r join furgo_ai.executions x on x.request_id=r.id where r.service_id=s and x.state='settled' limit 1;
 select x.*into e from furgo_ai.executions x where request_id=q.id;select x.*into t from furgo_ai.execution_entries x where request_id=q.id;
 q.id:=k;q.client_request_id:=gen_random_uuid();q.mode:=md;q.state:='completed';q.created_at:=statement_timestamp()-age;q.updated_at:=q.created_at;q.image_binding:=case when images then array[gen_random_uuid()]else '{}'::uuid[]end;insert into furgo_ai.requests select(q).*;
 e.request_id:=k;e.charged:=amount;e.reserved:=amount+1;e.outcome:=outcome;e.created_at:=q.created_at;e.updated_at:=q.created_at;insert into furgo_ai.executions select(e).*;
 t.request_id:=k;t.charged:=amount;t.reserved:=amount+1;t.released:=1;t.outcome:=outcome;t.created_at:=q.created_at;insert into furgo_ai.execution_entries select(t).*;
 if eligible then insert into furgo_ai.historical_provenance(request_id,source,usage_verified,evidence_reference,verified_at,verified_by) values(k,'verified_real_provider',true,gen_random_uuid(),statement_timestamp(),'91000000-0000-4000-8000-000000000001');end if;return k;end$$;
do $$declare n integer;j jsonb;begin
 perform pg_temp.sample('pet_assistant','instant',x,false,true)from generate_series(1,99)x;
 j:=furgo_ai.refresh_energy_references();if (j->>'groupsAvailable')::integer<>0 then raise exception '99 samples must be unavailable';end if;
 perform pg_temp.sample('pet_assistant','instant',100,false,true);
 perform pg_temp.sample('nutritionist','instant',7.5,false,true)from generate_series(1,100);
 perform pg_temp.sample('pet_assistant','think',3.25,false,true)from generate_series(1,100);
 perform pg_temp.sample('pet_assistant','instant',0.125,true,true)from generate_series(1,100);
 -- No provenance = mock/unverified, old settlement, partial completion and another service with <100.
 perform pg_temp.sample('pet_assistant','instant',999,false,false)from generate_series(1,120);
 perform pg_temp.sample('pet_assistant','instant',999,false,true,interval '31 days')from generate_series(1,120);
 perform pg_temp.sample('pet_assistant','instant',999,false,true,interval '1 day','partial')from generate_series(1,120);
 perform pg_temp.sample('nutritionist','think',999,false,true)from generate_series(1,99);
 j:=furgo_ai.refresh_energy_references();if(j->>'groupsAvailable')::integer<>4 or(j->>'eligibleSamples')::integer<>499 then raise exception 'Incorrect independent eligibility groups %',j;end if;
 if not exists(select from furgo_ai.energy_reference_cache where service_id='pet_assistant'and mode='instant'and not image_assisted and median_energy=50.5 and display_energy=51 and sample_count=100)then raise exception 'Wrong text median';end if;
 if not exists(select from furgo_ai.energy_reference_cache where service_id='pet_assistant'and mode='instant'and image_assisted and median_energy=.125 and display_energy=1 and sample_count=100)then raise exception 'Wrong independent image median';end if;
 if not exists(select from furgo_ai.energy_reference_cache where service_id='nutritionist'and median_energy=7.5 and display_energy=8)then raise exception 'Services merged';end if;
 if not exists(select from furgo_ai.energy_reference_cache where service_id='pet_assistant'and mode='think'and median_energy=3.25 and display_energy=3)then raise exception 'Modes/models merged';end if;
 perform set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
 j:=public.furgo_ai_energy_references('pet_assistant');if not exists(select from jsonb_array_elements(j->'groups')x where x->>'mode'='instant'and(x->>'image_assisted')::boolean=false and(x->>'available')::boolean and x->>'display_energy'='51')then raise exception 'Current exact-group reference unavailable %',j;end if;
 perform pg_temp.sample('nutritionist','think',7,true,true)from generate_series(1,99);
 update furgo_ai.fx_state set active_version=1 where singleton;
 perform pg_temp.sample('nutritionist','think',7,true,true);
 j:=furgo_ai.refresh_energy_references();if(j->>'groupsAvailable')::integer<>4 then raise exception 'Incompatible FX histories merged';end if;
 j:=public.furgo_ai_energy_references('pet_assistant');if exists(select from jsonb_array_elements(j->'groups')x where(x->>'available')::boolean)then raise exception 'FX configuration mismatch exposed estimate';end if;
 update furgo_ai.fx_state set active_version=(select max(version)from furgo_ai.fx_rates)where singleton;
 update furgo_ai.energy_reference_cache set refreshed_at=statement_timestamp()-interval '8 days'where true;
 j:=public.furgo_ai_energy_references('pet_assistant');if exists(select from jsonb_array_elements(j->'groups')x where(x->>'available')::boolean)then raise exception 'Expired reference exposed';end if;
 raise notice 'PASS rollback-only customer projection returns current estimate51 and rejects changed-FX or stale cache';
 raise notice 'PASS 99 and1 samples with different FX snapshots do not combine into an eligible group';
 raise notice 'PASS rollback-only 99/100 threshold, four independent service/mode/model/text-image groups, P50 rounding and exclusions; no synthetic history committed';
end$$;
rollback;
select case when count(*)=0 then 'PASS actual cache empty after rollback'else 'FAIL synthetic cache persisted'end from furgo_ai.energy_reference_cache;
