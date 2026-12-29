-- OWNER-MANUAL POST-ACCEPTANCE CLEANUP / EMERGENCY SCOPE STOP.
-- First set FURGO_AI_EXECUTION_ENABLED=false through the existing secure workflow.
-- This SQL disables admission/scope even if unresolved holds prevent recovery.
-- It NEVER resets attempts/exposure, deletes history or releases uncertain holds.
begin;
do $$declare v_director uuid:=NULL;begin
 if v_director is null then raise exception 'Enter your actual Director UUID';end if;
 perform set_config('request.jwt.claim.sub',v_director::text,true);
 if furgo_ai.is_director() is not true then raise exception 'Director required';end if;
end$$;
select furgo_ai.close_wp097_test() as cleanup;
commit;
-- Expected scope/admission=false. pending_financial_reconciliation=false for
-- resolved tests;true means preserve isolated funds/holds and reconcile later.
