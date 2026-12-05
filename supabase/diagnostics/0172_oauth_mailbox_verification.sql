-- SQL proves the guards and grants, while Dashboard verification confirms hook activation status.
begin read only;

select not enabled as enrollment_paused, not policy_published as policy_publication_paused
from furgo_registration.settings where singleton;

select has_function_privilege('supabase_auth_admin',
         'public.furgo_registration_access_token(jsonb)', 'execute') as auth_admin_can_run_hook,
       not has_function_privilege('authenticated',
         'public.furgo_registration_access_token(jsonb)', 'execute') as clients_cannot_run_hook,
       not has_function_privilege('authenticated',
         'furgo_registration.google_mailbox_authoritative(uuid)', 'execute') as authority_check_is_private,
       to_regprocedure('furgo_registration.registration_state_with_policies()') is not null as policy_state_wrapper_exists,
       exists (select from pg_trigger where tgrelid = 'auth.identities'::regclass
         and tgname = 'furgo_guard_google_identity_link' and tgenabled in ('O','A')) as google_link_guard_enabled;

rollback;
