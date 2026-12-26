\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select public.furgo_ai_record_fx(null,now(),'network');
select public.furgo_ai_set_rollout('pet_assistant',6,'disabled');
select public.furgo_ai_evaluate_alerts();
do $$begin if not exists(select from furgo_ai.alert_events where category='ai_fx_failure')or not exists(select from furgo_ai.alert_events where category='ai_provider_availability')then raise exception 'category missing';end if;if public.furgo_ai_evaluate_alerts()<>0 then raise exception 'duplicate categories';end if;raise notice 'PASS FX failure and configured availability alerts deduplicate';end$$;
rollback;
