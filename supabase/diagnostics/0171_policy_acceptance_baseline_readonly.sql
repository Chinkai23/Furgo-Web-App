-- Read-only hosted preflight. Run before selecting any migration path.
begin read only;

select current_database() as database_name, current_user as checking_role,
  to_regclass('furgo_registration.settings') is not null as has_0169_settings,
  to_regprocedure('public.reserve_registration_whatsapp(uuid,text,text,uuid,text)') is not null as has_0170_delivery_rpc,
  to_regclass('furgo_registration.policy_acceptances') is not null as has_0171_acceptance_history,
  to_regprocedure('public.save_registration_details(text,text,boolean,text,text,boolean)') is not null as has_final_0171_rpc,
  to_regprocedure('public.save_registration_details(text,text,boolean,text,text)') is not null as has_prior_0171_rpc;

select table_schema, table_name, column_name, data_type
from information_schema.columns
where (table_schema = 'furgo_registration' and table_name in ('settings','customers','policy_acceptances'))
order by table_schema,table_name,ordinal_position;

select n.nspname as schema_name, p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where (n.nspname='public' and p.proname in
  ('registration_settings','registration_state','save_registration_details','policy_acceptance_status','accept_current_policies'))
   or (n.nspname='furgo_registration' and p.proname in
  ('record_policy_acceptance','save_registration_details','require_policy_acceptance_for_completion'))
order by 1,2,3;

select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon',c.oid,'SELECT') as anon_select,
  has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_select,
  has_table_privilege('authenticated',c.oid,'INSERT') as authenticated_insert,
  has_table_privilege('authenticated',c.oid,'UPDATE') as authenticated_update,
  has_table_privilege('authenticated',c.oid,'DELETE') as authenticated_delete
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='furgo_registration' and c.relname in ('settings','customers','policy_acceptances')
order by c.relname;

select t.tgname, n.nspname as schema_name, c.relname as table_name, t.tgenabled
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal and
  ((n.nspname='furgo_registration' and c.relname='customers')
    or (n.nspname='auth' and c.relname='users'))
order by 2,3,1;

rollback;
