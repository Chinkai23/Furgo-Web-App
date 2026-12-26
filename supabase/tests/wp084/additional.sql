\set ON_ERROR_STOP on
begin;
do $$declare n integer;begin
 n:=furgo_ai.automation_evaluate_alerts();if n<>0 or(select count(*)from furgo_ai.alert_events)<>18 or(select count(*)from furgo_ai.alert_deliveries)<>36 then raise exception 'Budget deduplication failure';end if;
 if furgo_ai.automation_slot('retention','2026-12-22 16:14:59+00')<>'2026-12-21 16:15:00+00'::timestamptz or furgo_ai.automation_slot('retention','2026-12-22 16:15:00+00')<>'2026-12-22 16:15:00+00'::timestamptz then raise exception 'MYT daily scheduling boundary failure';end if;
 if furgo_ai.local_day('2026-12-31 16:00:00+00')<>'2027-01-01'::date then raise exception 'MYT month boundary failure';end if;
 if exists(select from furgo_ai.energy_reference_cache)or exists(select from furgo_ai.historical_provenance)then raise exception 'Synthetic provenance published';end if;
 if exists(select from furgo_ai.automation_jobs where enabled)then raise exception 'QA jobs left enabled';end if;
 raise notice 'PASS budget18/36 deduplicates to zero new deliveries; MYT midnight/month boundary; no synthetic historical cache/provenance; all jobs disabled';
end$$;
rollback;
