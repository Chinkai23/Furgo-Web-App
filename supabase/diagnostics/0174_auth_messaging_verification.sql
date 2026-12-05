begin read only;

select not enabled as enrollment_paused, policy_published as legal_publication_flag
from furgo_registration.settings where singleton;

select channel,enabled,recipient_hour,recipient_day,actor_hour,actor_day,ip_hour,ip_day,
  global_hour,global_day,global_month from furgo_registration.delivery_limits order by channel;

select not has_function_privilege('authenticated','public.reserve_auth_email(text,text[],boolean,uuid,text)','execute') as email_service_only,
  not has_function_privilege('service_role','public.reserve_auth_email(text,text[],boolean)','execute') as old_email_signature_disabled,
  not has_function_privilege('authenticated','public.arm_registration_phone(uuid,inet)','execute') as phone_service_only,
  not has_function_privilege('service_role','public.arm_registration_phone(uuid)','execute') as old_phone_arm_disabled,

  not has_function_privilege('authenticated','public.purge_auth_messaging_details()','execute') as purge_service_only;

-- Director columns are NULL immediately after 0173, and true after 0174.
select not has_function_privilege('anon',to_regprocedure('public.auth_messaging_overview()'),'execute') as anonymous_overview_denied,
  has_function_privilege('authenticated',to_regprocedure('public.auth_messaging_overview()'),'execute') as authenticated_can_request_overview,
  not has_function_privilege('anon',to_regprocedure('public.set_auth_messaging_limits(text,jsonb,jsonb,boolean)'),'execute') as anonymous_edit_denied,
  not has_function_privilege('authenticated',to_regprocedure('public.claim_auth_usage_alerts()'),'execute') as alerts_service_only;

select count(*) filter (where l.user_id is not null) as legacy_cohort,
  count(*) filter (where u.email_confirmed_at is not null and l.user_id is null
    and u.created_at >= timestamptz '2026-12-04 07:00:00+00') as confirmed_after_cutoff,
  count(*) filter (where u.email_confirmed_at >= timestamptz '2026-12-04 07:00:00+00'
    and u.created_at < timestamptz '2026-12-04 07:00:00+00' and l.user_id is null) as older_accounts_confirmed_late
from auth.users u left join furgo_registration.legacy_accounts l on l.user_id=u.id;

select channel,zone,day,attempts,reserved_minor from furgo_registration.delivery_days
where day >= current_date-31 order by day desc,channel,zone;
select channel,month,used,quota from furgo_registration.delivery_alerts order by month desc,channel;

rollback;
