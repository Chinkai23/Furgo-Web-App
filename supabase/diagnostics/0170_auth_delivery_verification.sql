-- Run immediately after 0170. 0173 deliberately changes two of these grants.
begin read only;

with functions(name) as (values
  ('public.reserve_auth_email(text,text[],boolean)'),
  ('public.arm_registration_phone(uuid)'),
  ('public.reserve_registration_whatsapp(uuid,text,text,uuid,text)'),
  ('public.begin_registration_phone_attempt(uuid)'),
  ('public.permit_registration_phone_confirmation(uuid,uuid)'),
  ('public.record_registration_password(uuid,text)'),
  ('public.record_registration_whatsapp_delivery(text,text,text)')
)
select name, has_function_privilege('service_role',to_regprocedure(name),'execute') as service_execute,
  not has_function_privilege('authenticated',to_regprocedure(name),'execute') as authenticated_denied,
  not has_function_privilege('anon',to_regprocedure(name),'execute') as anonymous_denied
from functions order by name;

select not enabled as enrollment_paused from furgo_registration.settings where singleton;

rollback;
