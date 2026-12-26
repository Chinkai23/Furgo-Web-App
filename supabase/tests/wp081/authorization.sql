\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'assertion failed'; end if; end $$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
-- Existing private tables remain ungranted; public RPC is authenticated-only.
select pg_temp.ok(not has_function_privilege('anon','public.furgo_ai_management_dashboard()','execute'));
select pg_temp.ok(not has_function_privilege('service_role','public.furgo_ai_management_dashboard()','execute'));
select pg_temp.ok(not has_table_privilege('authenticated','furgo_ai.dashboard_budgets','update'));
do $$ declare lvl text; begin
 foreach lvl in array array['manager','executive'] loop
 update public.portal_access set level=lvl::public.portal_level where user_id=auth.uid();
 begin perform public.furgo_ai_management_dashboard(); raise exception 'expected staff denial'; exception when insufficient_privilege then null; end;
 end loop;
 delete from public.portal_access where user_id=auth.uid();
 -- Marketplace Store and Driver application roles confer no portal Director grant.
 foreach lvl in array array['supplier','driver','customer'] loop
 begin perform public.furgo_ai_management_dashboard(); raise exception 'expected role denial: %',lvl; exception when insufficient_privilege then null; end;
 end loop;
end $$;
rollback;
