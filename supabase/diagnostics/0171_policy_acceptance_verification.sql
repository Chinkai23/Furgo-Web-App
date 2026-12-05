-- Read-only verification. Run as the database owner after applying 0171.
begin read only;

select enabled as enrollment_enabled, policy_published, policy_version,
  terms_version, privacy_policy_version, required_terms_version, terms_url, privacy_url,
  terms_effective_date, terms_updated_date, privacy_effective_date, privacy_updated_date
from furgo_registration.settings where singleton;

select count(*) = 1 and bool_and(not enabled and not policy_published
  and policy_version = '1.0' and terms_version = '1.0' and privacy_policy_version = '1.0'
  and required_terms_version is null
  and terms_effective_date = date '2026-12-12' and terms_updated_date = date '2026-12-12'
  and privacy_effective_date = date '2026-12-12' and privacy_updated_date = date '2026-12-12'
  and terms_url = 'https://furgo.app/#terms?version=1.0'
  and privacy_url = 'https://furgo.app/#privacy?version=1.0') as confirmed_configuration_is_paused
from furgo_registration.settings;

select c.relrowsecurity as history_has_rls,
  not exists (
    select from unnest(array['anon','authenticated','service_role']) r(role_name)
    where has_table_privilege(r.role_name, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) as history_has_no_api_grants,
  to_regprocedure('public.save_registration_details(text,text,boolean,text)') is null as old_rpc_removed,
  to_regprocedure('public.save_registration_details(text,text,boolean,text,text)') is null as ageless_rpc_absent,
  not has_function_privilege('authenticated', 'furgo_registration.save_registration_details(text,text,boolean,text)', 'EXECUTE')
    as old_writer_is_private,
  not has_function_privilege('authenticated', 'furgo_registration.record_policy_acceptance(boolean,text,text)', 'EXECUTE')
    as receipt_writer_is_private,
  has_function_privilege('authenticated', 'public.save_registration_details(text,text,boolean,text,text,boolean)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.save_registration_details(text,text,boolean,text,text,boolean)', 'EXECUTE')
    as save_requires_authentication,
  has_function_privilege('authenticated', 'public.policy_acceptance_status()', 'EXECUTE')
    and not has_function_privilege('anon', 'public.policy_acceptance_status()', 'EXECUTE')
    as status_requires_authentication,
  has_function_privilege('authenticated', 'public.accept_current_policies(boolean,text,text)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.accept_current_policies(boolean,text,text)', 'EXECUTE')
    as explicit_reacceptance_requires_authentication,
  exists (select from pg_trigger t where t.tgrelid = 'furgo_registration.customers'::regclass
    and t.tgname = 'require_policy_acceptance_for_completion' and t.tgenabled in ('O','A')) as completion_guard_enabled,
  exists (select from information_schema.columns where table_schema = 'furgo_registration'
    and table_name = 'customers' and column_name = 'age_18_confirmed_at'
    and data_type = 'timestamp with time zone') as age_confirmation_timestamp_present
from pg_class c where c.oid = 'furgo_registration.policy_acceptances'::regclass;

select count(*) as accepted_version_pairs, count(distinct user_id) as users_with_receipts,
  count(*) filter (where terms_accepted_at is distinct from privacy_acknowledged_at) as inconsistent_receipt_timestamps
from furgo_registration.policy_acceptances;

rollback;
