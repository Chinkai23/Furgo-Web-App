-- Read-only deployment verification. The result contains no email addresses,
-- phone numbers, user IDs, secrets, token hashes, or encrypted OTP data.
begin read only;

select
  to_regprocedure('public.registration_state()') is not null as registration_rpc,
  to_regprocedure('public.furgo_registration_access_token(jsonb)') is not null as access_token_hook_function,
  (select s.enabled from furgo_registration.settings s) as registration_enabled,
  (select count(*) from furgo_registration.legacy_accounts) as legacy_accounts,
  (select count(*) from furgo_registration.customers where completed_at is not null) as completed_new_accounts,
  (select count(*) from furgo_registration.customers r join auth.users u on u.id = r.user_id
    where r.completed_at is not null and (u.email_confirmed_at is null or u.phone_confirmed_at is null
      or ltrim(u.phone,'+') is distinct from ltrim(r.verified_phone,'+'))) as completed_verification_mismatches;

select
  exists (select from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'furgo_guard_phone_confirmation'
    and tgenabled <> 'D') as phone_trigger_enabled,
  exists (select from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
    cross join lateral unnest(s.setconfig) setting where r.rolname = 'authenticator'
    and setting = 'pgrst.db_pre_request=public.furgo_registration_pre_request') as rest_gate_configured,
  exists (select from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'furgo_registration_required' and permissive = 'RESTRICTIVE') as storage_gate,
  has_function_privilege('supabase_auth_admin','public.furgo_registration_access_token(jsonb)','execute')
    and not has_function_privilege('authenticated','public.furgo_registration_access_token(jsonb)','execute')
    and not has_function_privilege('anon','public.furgo_registration_access_token(jsonb)','execute') as auth_hook_private;

select n.nspname as schema_name, c.relname as missing_registration_policy
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r','p') and c.relrowsecurity
  and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects')
    or (n.nspname = 'realtime' and c.relname = 'messages'))
  and not exists (select from pg_policy where polrelid = c.oid and polname = 'furgo_registration_required'
    and not polpermissive)
order by 1,2;

select channel,
  count(*) filter (where sent_at > now() - interval '1 hour') as last_hour,
  count(*) filter (where sent_at > now() - interval '24 hours') as last_24h,
  count(*) filter (where sent_at >= date_trunc('month',now(),'UTC')) as current_utc_month,
  sum(cost_minor) filter (where sent_at >= date_trunc('month',now(),'UTC')) as current_utc_month_reserved_minor
from furgo_registration.deliveries group by channel order by channel;

rollback;
