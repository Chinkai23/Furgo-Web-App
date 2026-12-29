-- OWNER-MANUAL ONLY. Furgo Dev / oefhrnzwyocslrtpgnia.
-- Run after the single new migration and HOSTED_INITIAL_FX_PRICING.sql.
-- Replace v_director with YOUR actual registered Director UUID privately.
-- Leaves admission/execution/rollouts/images/automation OFF;never grants consent.
begin;
do $$declare v_director uuid:=NULL;begin
 if v_director is null then raise exception 'Enter your actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 perform furgo_ai.setup_wp097_test();
end$$;
commit;
